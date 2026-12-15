import Anthropic from "@anthropic-ai/sdk";
import type { CreateMessage, ModelUsage } from "./loop";

// The model behind the agents. One switch:
//
//   AGENT_MODEL   default "claude-opus-5-5"
//                 Set to "claude-sonnet-5-5" or "claude-haiku-5-5" to trade
//                 some judgment for a much lower cost per run.
//   AGENT_EFFORT  default "low" (support replies are short, well-scoped work)
//
// Everything else in the engine is model-agnostic: it only sees CreateMessage.

export const AGENT_MODEL = process.env.AGENT_MODEL || "claude-opus-5-5";
const AGENT_EFFORT = (process.env.AGENT_EFFORT || "low") as "low" | "medium" | "high" | "xhigh" | "max";

// List prices in USD per million tokens = micro-dollars per token.
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
};

/** Cost of a run in micro-dollars (1e-6 USD), at list price. */
export function costMicros(model: string, u: ModelUsage): number {
  const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
  return Math.ceil(u.input * p.input + u.output * p.output + u.cacheRead * p.cacheRead + u.cacheWrite * p.input * 1.25);
}

// Models that accept the server-side refusal fallback. On a safety decline the
// API re-runs the request on a fallback model inside the same call.
const SUPPORTS_FALLBACK = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

let _client: Anthropic | null = null;
function client(): Anthropic {
  if (!_client) _client = new Anthropic(); // reads ANTHROPIC_API_KEY
  return _client;
}

export const createAnthropicMessage: CreateMessage = async ({ system, messages, tools }) => {
  const useFallback = SUPPORTS_FALLBACK.has(AGENT_MODEL);
  const res = await client().beta.messages.create({
    model: AGENT_MODEL,
    max_tokens: 4000,
    // The system prompt is identical for every run of an agent kind, so it is
    // cached: repeat runs read it at a fraction of the input price.
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    tools: tools as any,
    messages: messages as any,
    output_config: { effort: AGENT_EFFORT },
    ...(useFallback
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
  });

  const usage = res.usage;
  return {
    content: res.content,
    stopReason: res.stop_reason,
    usage: {
      input: usage.input_tokens ?? 0,
      output: usage.output_tokens ?? 0,
      cacheRead: usage.cache_read_input_tokens ?? 0,
      cacheWrite: usage.cache_creation_input_tokens ?? 0,
    },
  };
};
