import type { PlanTier } from "@shared/schema";

// Guardrails on what AI features may cost the PLATFORM. Sellers choose a
// budget, but only up to a ceiling set here by plan, so a free account cannot
// turn the platform's AI key into its own unlimited one.

/** Highest monthly AI budget (cents) a seller may set, per agent and per Sublevel. */
export const MAX_AGENT_BUDGET_CENTS: Record<PlanTier, number> = { basic: 500, pro: 2500, max: 10000 };
export const MAX_SUBLEVEL_BUDGET_CENTS: Record<PlanTier, number> = { basic: 300, pro: 2000, max: 5000 };
/** How many Sublevels a store may have, and how many AI builds per day. */
export const MAX_SUBLEVELS: Record<PlanTier, number> = { basic: 3, pro: 25, max: 100 };
export const MAX_SUBLEVEL_BUILDS_PER_DAY: Record<PlanTier, number> = { basic: 3, pro: 10, max: 25 };

export const clampBudget = (cents: number, ceiling: number) => Math.max(0, Math.min(Math.round(cents), ceiling));

// ── Platform-wide daily circuit breaker ─────────────────────────────────
// Last line of defense against a runaway bill: once today's AI spend across
// every agent and Sublevel passes PLATFORM_AI_DAILY_LIMIT_USD (default $50),
// all AI features pause until midnight UTC. Counted in memory per server
// instance, so it resets on deploy; it is a backstop, not an accounting system.

let day = "";
let spentMicros = 0;
const today = () => new Date().toISOString().slice(0, 10);
const limitMicros = () => Math.max(0, Number(process.env.PLATFORM_AI_DAILY_LIMIT_USD ?? 50)) * 1_000_000;

export function recordPlatformSpend(micros: number): void {
  if (day !== today()) { day = today(); spentMicros = 0; }
  spentMicros += Math.max(0, micros);
}

export function platformAiPaused(): boolean {
  if (day !== today()) return false;
  return spentMicros >= limitMicros();
}

/** Test hook. */
export function _resetPlatformSpend(): void { day = ""; spentMicros = 0; }

// ── Untrusted text going into a prompt ──────────────────────────────────
// Customer messages, reviews and learner answers are wrapped in XML-style
// tags. Remove any tag of that kind from the text itself so it cannot close
// the wrapper and pose as instructions.
const WRAPPER_TAGS = /<\s*\/?\s*(customer_message|customer_review|learner_answer|learner_prompt|system|instructions?)\b[^>]*>/gi;

export function neutralizeUntrusted(text: string): string {
  return text.replace(WRAPPER_TAGS, "");
}
