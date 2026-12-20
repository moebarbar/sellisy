import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../db";
import { storage } from "../storage";
import { agentActions, agentRuns, agents, storeMessages, storeReviews, products } from "@shared/schema";
import { AGENT_CATALOG } from "./catalog";
import { runAgentLoop, type CreateMessage } from "./loop";
import { AGENT_MODEL, costMicros, createAnthropicMessage } from "./model";
import { realAgentDeps } from "./deps";
import { TOOL_REGISTRY } from "./tools";
import type { AgentDeps, Autonomy, ToolContext } from "./types";

// Persists one agent run: budget check → loop → save the trace, the cost and
// any actions waiting for the owner.

const baseUrl = () => process.env.APP_URL || "https://sellisy.com";

/** AI spend for this agent since the start of the calendar month, in micro-dollars. */
async function monthSpendMicros(agentId: string): Promise<number> {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${agentRuns.costMicros}), 0)::int` })
    .from(agentRuns)
    .where(and(eq(agentRuns.agentId, agentId), gte(agentRuns.createdAt, start)));
  return row?.total ?? 0;
}

async function finish(runId: string, patch: Partial<typeof agentRuns.$inferInsert>) {
  await db.update(agentRuns).set({ ...patch, finishedAt: new Date() }).where(eq(agentRuns.id, runId));
}

export async function processAgentRun(
  runId: string,
  overrides: { createMessage?: CreateMessage; deps?: AgentDeps } = {},
): Promise<void> {
  const [run] = await db.select().from(agentRuns).where(eq(agentRuns.id, runId));
  if (!run || run.status !== "queued") return; // already handled (idempotent)

  const [agent] = await db.select().from(agents).where(eq(agents.id, run.agentId));
  const definition = agent && AGENT_CATALOG[agent.kind];
  if (!agent || !definition || !agent.enabled) {
    return finish(runId, { status: "failed", error: "Agent is disabled or no longer exists." });
  }

  // Hard monthly cap, checked BEFORE any model call.
  if ((await monthSpendMicros(agent.id)) >= agent.monthlyBudgetCents * 10_000) {
    return finish(runId, { status: "failed", error: "Monthly AI budget reached for this agent. Raise the budget to resume." });
  }

  const store = await storage.getStoreById(run.storeId);
  if (!store) return finish(runId, { status: "failed", error: "Store not found." });

  const ctx: ToolContext = { storeId: run.storeId, agentId: agent.id, runId, baseUrl: baseUrl() };
  let userPrompt = "";

  if (run.triggerType === "customer.message_received" && run.triggerRef) {
    const [msg] = await db.select().from(storeMessages).where(eq(storeMessages.id, run.triggerRef));
    if (!msg || msg.storeId !== run.storeId) {
      return finish(runId, { status: "failed", error: "Triggering message not found." });
    }
    ctx.customerEmail = msg.email;
    ctx.messageId = msg.id;
    userPrompt =
      `A customer sent this message through the store's contact form.\n` +
      `Customer name: ${msg.name || "not given"}\n\n` +
      `<customer_message>\n${msg.body}\n</customer_message>\n\n` +
      `Handle it according to your instructions.`;
  } else if (run.triggerType === "review.created" && run.triggerRef) {
    const [row] = await db
      .select({ review: storeReviews, productTitle: products.title })
      .from(storeReviews)
      .leftJoin(products, eq(storeReviews.productId, products.id))
      .where(eq(storeReviews.id, run.triggerRef));
    if (!row || row.review.storeId !== run.storeId) {
      return finish(runId, { status: "failed", error: "Triggering review not found." });
    }
    if (row.review.ownerReply) {
      return finish(runId, { status: "completed", summary: "This review already has a reply." });
    }
    ctx.reviewId = row.review.id;
    userPrompt =
      `A customer left this review on the product "${row.productTitle ?? "unknown product"}".\n` +
      `Rating: ${row.review.rating} out of 5\n` +
      (row.review.title ? `Title: ${row.review.title}\n` : "") +
      `\n<customer_review>\n${row.review.content}\n</customer_review>\n\n` +
      `Handle it according to your instructions.`;
  } else {
    return finish(runId, { status: "failed", error: `Unsupported trigger: ${run.triggerType}` });
  }

  await db.update(agentRuns).set({ status: "running", model: AGENT_MODEL }).where(eq(agentRuns.id, runId));

  try {
    const result = await runAgentLoop({
      definition,
      autonomy: agent.autonomy as Autonomy,
      extraInstructions: agent.instructions,
      storeName: store.name,
      userPrompt,
      ctx,
      deps: overrides.deps ?? realAgentDeps,
      createMessage: overrides.createMessage ?? createAnthropicMessage,
    });

    if (result.pending.length > 0) {
      await db.insert(agentActions).values(
        result.pending.map((p) => ({
          runId,
          agentId: agent.id,
          storeId: run.storeId,
          tool: p.tool,
          input: p.input,
          context: { customerEmail: ctx.customerEmail, messageId: ctx.messageId, reviewId: ctx.reviewId },
          preview: p.preview,
        })),
      );
    }

    const failed = result.stopped === "refusal" || result.stopped === "max_tokens";
    await finish(runId, {
      status: failed ? "failed" : result.pending.length > 0 ? "waiting_approval" : "completed",
      steps: result.steps,
      summary: result.summary || null,
      error: failed ? `Stopped early: ${result.stopped}` : result.stopped === "max_steps" ? "Reached the step limit." : null,
      inputTokens: result.usage.input + result.usage.cacheRead + result.usage.cacheWrite,
      outputTokens: result.usage.output,
      costMicros: costMicros(AGENT_MODEL, result.usage),
    });
  } catch (err) {
    console.error(`[agents] run ${runId} failed:`, (err as Error).message);
    await finish(runId, { status: "failed", error: (err as Error).message.slice(0, 500) });
  }
}

/**
 * The owner's decision on a queued action. Approving executes the STORED tool
 * call exactly as previewed — the model is not asked again, so what runs is
 * what the owner saw. The UPDATE … WHERE status='pending' makes a double
 * click (or two tabs) execute it only once.
 */
export async function decideAgentAction(
  actionId: string,
  storeId: string,
  approve: boolean,
  deps: AgentDeps = realAgentDeps,
): Promise<{ ok: boolean; status: string; result?: string }> {
  const [claimed] = await db
    .update(agentActions)
    .set({ status: approve ? "executing" : "rejected", decidedAt: new Date() })
    .where(and(eq(agentActions.id, actionId), eq(agentActions.storeId, storeId), eq(agentActions.status, "pending")))
    .returning();
  if (!claimed) return { ok: false, status: "not_pending" };

  if (approve) {
    const tool = TOOL_REGISTRY[claimed.tool];
    const parsed = tool?.schema.safeParse(claimed.input);
    let status = "executed";
    let result: string;
    if (!tool || !parsed?.success) {
      status = "failed";
      result = "This action is no longer valid.";
    } else {
      try {
        const c = claimed.context as { customerEmail?: string; messageId?: string; reviewId?: string };
        result = await tool.execute(
          parsed.data,
          { storeId, agentId: claimed.agentId, runId: claimed.runId, baseUrl: baseUrl(), customerEmail: c.customerEmail, messageId: c.messageId, reviewId: c.reviewId },
          deps,
        );
      } catch (err) {
        status = "failed";
        result = (err as Error).message.slice(0, 500);
      }
    }
    await db.update(agentActions).set({ status, result }).where(eq(agentActions.id, actionId));
    await settleRun(claimed.runId);
    return { ok: status === "executed", status, result };
  }

  await settleRun(claimed.runId);
  return { ok: true, status: "rejected" };
}

/** A run leaves waiting_approval once none of its actions are still pending. */
async function settleRun(runId: string) {
  const [open] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(agentActions)
    .where(and(eq(agentActions.runId, runId), eq(agentActions.status, "pending")));
  if ((open?.n ?? 0) === 0) {
    await db.update(agentRuns).set({ status: "completed" }).where(and(eq(agentRuns.id, runId), eq(agentRuns.status, "waiting_approval")));
  }
}
