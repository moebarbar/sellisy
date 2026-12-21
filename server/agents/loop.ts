import type { AgentRunStep } from "@shared/schema";
import type { AgentDefinition } from "./catalog";
import { needsApproval, type AgentDeps, type Autonomy, type ToolContext } from "./types";

// The agent loop, independent of any SDK or database so it can be unit-tested
// with a scripted model. It:
//   - offers the agent ONLY its allowed tools
//   - validates every tool input
//   - executes safe tools, and QUEUES risky ones for the owner instead
//   - stops at a hard step limit

export interface ModelUsage { input: number; output: number; cacheRead: number; cacheWrite: number }

export interface ModelTurn {
  /** Raw content blocks; appended back to the conversation unchanged. */
  content: any[];
  stopReason: string | null;
  usage: ModelUsage;
}

export type CreateMessage = (req: {
  system: string;
  messages: { role: "user" | "assistant"; content: any }[];
  tools: { name: string; description: string; input_schema: unknown; strict: true }[];
}) => Promise<ModelTurn>;

export interface PendingAction { tool: string; input: Record<string, unknown>; preview: string }

export interface LoopResult {
  steps: AgentRunStep[];
  pending: PendingAction[];
  summary: string;
  usage: ModelUsage;
  /** "end" = finished normally; anything else is why it stopped early. */
  stopped: "end" | "max_steps" | "refusal" | "max_tokens" | "error";
  /** Set when stopped === "error": the model call failed mid-run. */
  errorMessage?: string;
}

export const QUEUED_RESULT =
  "Queued for the store owner's approval. This action has NOT been carried out yet. Do not retry it; finish with a brief summary.";

export async function runAgentLoop(params: {
  definition: AgentDefinition;
  autonomy: Autonomy;
  extraInstructions?: string | null;
  storeName: string;
  userPrompt: string;
  ctx: ToolContext;
  deps: AgentDeps;
  createMessage: CreateMessage;
  maxSteps?: number;
}): Promise<LoopResult> {
  const { definition, autonomy, ctx, deps, createMessage } = params;
  const maxSteps = params.maxSteps ?? 6;
  const now = () => new Date().toISOString();

  const system =
    definition.system(params.storeName) +
    (params.extraInstructions?.trim()
      ? `\n\nExtra instructions from the store owner:\n${params.extraInstructions.trim()}`
      : "");
  const tools = definition.tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.inputSchema,
    strict: true as const,
  }));
  const allowed = new Map(definition.tools.map((t) => [t.name, t]));

  const messages: { role: "user" | "assistant"; content: any }[] = [{ role: "user", content: params.userPrompt }];
  const steps: AgentRunStep[] = [];
  const pending: PendingAction[] = [];
  const usage: ModelUsage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  let summary = "";
  let stopped: LoopResult["stopped"] = "max_steps";

  for (let step = 0; step < maxSteps; step++) {
    // A failed model call must not discard what already happened: earlier
    // steps may have had side effects (an email sent) and cost money. Stop
    // and return the partial trace + usage so both are recorded.
    let turn: ModelTurn;
    try {
      turn = await createMessage({ system, messages, tools });
    } catch (err) {
      return { steps, pending, summary, usage, stopped: "error", errorMessage: (err as Error).message };
    }
    usage.input += turn.usage.input;
    usage.output += turn.usage.output;
    usage.cacheRead += turn.usage.cacheRead;
    usage.cacheWrite += turn.usage.cacheWrite;

    const text = turn.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    if (text) {
      steps.push({ type: "model", text, at: now() });
      summary = text;
    }

    if (turn.stopReason === "refusal") { stopped = "refusal"; break; }
    if (turn.stopReason === "max_tokens") { stopped = "max_tokens"; break; }

    const toolUses = turn.content.filter((b) => b.type === "tool_use");
    if (toolUses.length === 0) { stopped = "end"; break; }

    messages.push({ role: "assistant", content: turn.content });
    const results: any[] = [];

    for (const call of toolUses) {
      const tool = allowed.get(call.name);
      const reply = (content: string, isError = false) =>
        results.push({ type: "tool_result", tool_use_id: call.id, content, ...(isError ? { is_error: true } : {}) });

      if (!tool) {
        steps.push({ type: "tool", tool: call.name, input: call.input, outcome: "error", result: "Tool not available to this agent.", at: now() });
        reply("That tool is not available.", true);
        continue;
      }
      const parsed = tool.schema.safeParse(call.input);
      if (!parsed.success) {
        const msg = `Invalid input: ${parsed.error.issues.map((i) => i.message).join("; ")}`;
        steps.push({ type: "tool", tool: tool.name, input: call.input, outcome: "error", result: msg, at: now() });
        reply(msg, true);
        continue;
      }

      if (needsApproval(tool.risk, autonomy)) {
        let preview = tool.preview(parsed.data, ctx);
        if (tool.prepare) {
          let prepared: { error: string } | { preview: string };
          try {
            prepared = await tool.prepare(parsed.data, ctx, deps);
          } catch (err) {
            prepared = { error: `Could not check this action: ${(err as Error).message}` };
          }
          if ("error" in prepared) {
            steps.push({ type: "tool", tool: tool.name, input: parsed.data, outcome: "error", result: prepared.error, at: now() });
            reply(prepared.error, true);
            continue;
          }
          preview = prepared.preview;
        }
        pending.push({ tool: tool.name, input: parsed.data, preview });
        steps.push({ type: "tool", tool: tool.name, input: parsed.data, outcome: "queued_for_approval", result: QUEUED_RESULT, at: now() });
        reply(QUEUED_RESULT);
        continue;
      }

      try {
        const result = await tool.execute(parsed.data, ctx, deps);
        steps.push({ type: "tool", tool: tool.name, input: parsed.data, outcome: "executed", result, at: now() });
        reply(result);
      } catch (err) {
        const msg = `Tool failed: ${(err as Error).message}`;
        steps.push({ type: "tool", tool: tool.name, input: parsed.data, outcome: "error", result: msg, at: now() });
        reply(msg, true);
      }
    }

    // All tool results go back in ONE user message.
    messages.push({ role: "user", content: results });
  }

  return { steps, pending, summary, usage, stopped };
}
