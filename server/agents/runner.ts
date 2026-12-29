import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "../db";
import { storage } from "../storage";
import { agentActions, agentRuns, agents, customerTouches, storeMessages, storeReviews, products } from "@shared/schema";
import { closeTouch, TRIGGER as LIFECYCLE_TRIGGER } from "./lifecycle";
import { closeRunDrafts, PIN_TRIGGER, runImageCostMicros } from "../social/pins";
import { isMarketingOptedOut } from "../lib/marketing-email";
import { AGENT_CATALOG } from "./catalog";
import { runAgentLoop, type CreateMessage } from "./loop";
import { AGENT_MODEL, costMicros, createAnthropicMessage } from "./model";
import { realAgentDeps } from "./deps";
import { TOOL_REGISTRY } from "./tools";
import type { AgentDeps, Autonomy, ToolContext } from "./types";
import { neutralizeUntrusted, platformAiPaused, recordPlatformSpend } from "../lib/ai-limits";

// Persists one agent run: claim → budget check → loop → save the trace, the
// cost and any actions waiting for the owner.
//
// Invariants:
//   - a run executes at most once (atomic queued→running claim)
//   - a run always reaches a terminal state (interrupted runs are swept)
//   - a customer's message is never silently dropped: if the agent can't
//     handle it, the owner is emailed the original message

const baseUrl = () => process.env.APP_URL || "https://sellisy.com";

/** AI spend for this agent since the start of the calendar month (UTC), in micro-dollars. */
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

/**
 * Safety net for the support agent: if a run ends and the customer's message
 * is still unhandled (status "new"), forward it to the owner. Covers budget
 * reached, AI outage, refusals, and runs that ended without replying.
 */
async function forwardUnhandledMessage(run: { storeId: string; triggerType: string; triggerRef: string | null }, why: string, deps: AgentDeps) {
  if (run.triggerType !== "customer.message_received" || !run.triggerRef) return;
  try {
    // Claim it so a retry or the sweep can't forward the same message twice.
    const [msg] = await db
      .update(storeMessages)
      .set({ status: "escalated" })
      .where(and(eq(storeMessages.id, run.triggerRef), eq(storeMessages.storeId, run.storeId), eq(storeMessages.status, "new")))
      .returning();
    if (!msg) return;
    await deps.notifyOwner(
      run.storeId,
      "A customer message needs your reply",
      `From: ${msg.email}${msg.name ? ` (${msg.name})` : ""}\n\n${msg.body}\n\nYour support agent did not handle this one: ${why}`,
    );
  } catch (err) {
    console.error("[agents] could not forward unhandled message:", (err as Error).message);
  }
}

export async function processAgentRun(
  runId: string,
  overrides: { createMessage?: CreateMessage; deps?: AgentDeps } = {},
): Promise<void> {
  const deps = overrides.deps ?? realAgentDeps;

  // Atomic claim: only one worker can move a run out of "queued".
  const [run] = await db
    .update(agentRuns)
    .set({ status: "running", model: AGENT_MODEL })
    .where(and(eq(agentRuns.id, runId), eq(agentRuns.status, "queued")))
    .returning();

  if (!run) {
    // Re-delivered after a crash mid-run: do NOT run it again (a tool may
    // already have sent an email). Close it out instead of leaving it stuck.
    const [stuck] = await db
      .update(agentRuns)
      .set({ status: "failed", error: "Interrupted before finishing; not retried to avoid repeating an action.", finishedAt: new Date() })
      .where(and(eq(agentRuns.id, runId), eq(agentRuns.status, "running")))
      .returning();
    if (stuck) await forwardUnhandledMessage(stuck, "the run was interrupted.", deps);
    return;
  }

  const fail = async (error: string) => {
    await finish(runId, { status: "failed", error });
    await forwardUnhandledMessage(run, error, deps);
    if (run.triggerType === LIFECYCLE_TRIGGER && run.triggerRef) await closeTouch(run.triggerRef, error);
  };

  try {
    const [agent] = await db.select().from(agents).where(eq(agents.id, run.agentId));
    const definition = agent && AGENT_CATALOG[agent.kind];
    if (!agent || !definition || !agent.enabled) return await fail("Agent is disabled or no longer exists.");

    // Hard monthly cap, checked BEFORE any model call.
    if ((await monthSpendMicros(agent.id)) >= agent.monthlyBudgetCents * 10_000) {
      return await fail("Monthly AI budget reached for this agent. Raise the budget to resume.");
    }

    if (platformAiPaused()) return await fail("AI features are paused for today (platform safety limit).");

    const store = await storage.getStoreById(run.storeId);
    if (!store) return await fail("Store not found.");

    // "auto" lets the agent send customer-facing text without approval. It is
    // only honored when that is safe for THIS trigger (set below); otherwise
    // the action is queued for the owner regardless of the setting.
    let autonomy: Autonomy = agent.autonomy as Autonomy;

    const ctx: ToolContext = { storeId: run.storeId, agentId: agent.id, runId, baseUrl: baseUrl() };
    let userPrompt = "";

    if (run.triggerType === "customer.message_received" && run.triggerRef) {
      const [msg] = await db.select().from(storeMessages).where(eq(storeMessages.id, run.triggerRef));
      if (!msg || msg.storeId !== run.storeId) return await fail("Triggering message not found.");
      ctx.customerEmail = msg.email;
      ctx.messageId = msg.id;
      // The contact form does not verify the email address, so anyone could
      // type someone else's. Only auto-send to an address that has actually
      // bought from this store; everyone else's reply waits for the owner.
      if (autonomy === "auto") {
        const orders = await deps.getOrdersForEmail(run.storeId, msg.email);
        if (!orders.some((o) => o.status === "COMPLETED")) autonomy = "ask";
      }
      userPrompt =
        `A customer sent this message through the store's contact form.\n\n` +
        `<customer_message>\nName given: ${neutralizeUntrusted(msg.name || "not given")}\n\n${neutralizeUntrusted(msg.body)}\n</customer_message>\n\n` +
        `Handle it according to your instructions.`;
    } else if (run.triggerType === "review.created" && run.triggerRef) {
      const [row] = await db
        .select({ review: storeReviews, productTitle: products.title })
        .from(storeReviews)
        .leftJoin(products, eq(storeReviews.productId, products.id))
        .where(eq(storeReviews.id, run.triggerRef));
      if (!row || row.review.storeId !== run.storeId) return await fail("Triggering review not found.");
      if (row.review.ownerReply) return await finish(runId, { status: "completed", summary: "This review already has a reply." });
      ctx.reviewId = row.review.id;
      // A public reply to an unhappy review is always the owner's call.
      if (row.review.rating <= 3) autonomy = "ask";
      userPrompt =
        `A customer left this review on the product "${row.productTitle ?? "unknown product"}".\n` +
        `Rating: ${row.review.rating} out of 5\n` +
        `\n<customer_review>\n${row.review.title ? `Title: ${neutralizeUntrusted(row.review.title).slice(0, 200)}\n\n` : ""}${neutralizeUntrusted(row.review.content).slice(0, 6000)}\n</customer_review>\n\n` +
        `Handle it according to your instructions.`;
    } else if (run.triggerType === LIFECYCLE_TRIGGER && run.triggerRef) {
      const [touch] = await db.select().from(customerTouches).where(eq(customerTouches.id, run.triggerRef));
      if (!touch || touch.storeId !== run.storeId) return await fail("Planned contact not found.");
      if (touch.status !== "queued") return await finish(runId, { status: "completed", summary: "This contact was already handled." });
      // Checked before any AI spend: no point drafting for someone who opted out.
      if (await isMarketingOptedOut(touch.email, run.storeId)) {
        await closeTouch(touch.id, "Customer has unsubscribed.");
        return await finish(runId, { status: "completed", summary: "Skipped: this customer has unsubscribed from marketing email." });
      }
      ctx.customerEmail = touch.email;
      ctx.touchId = touch.id;
      userPrompt =
        (touch.kind === "winback"
          ? `This customer bought from the store before but has not ordered in about two to three months.`
          : `This customer bought from the store two to four weeks ago and has had time to use what they bought.`) +
        ` Decide whether there is something worth writing to them about, and act according to your instructions.`;
    } else if (run.triggerType === PIN_TRIGGER && run.triggerRef) {
      const product = await deps.getPinnableProduct(run.storeId, run.triggerRef);
      if (!product) return await fail("That product is no longer published in this store.");
      ctx.productId = product.id;
      // A generated picture posted in the seller's name is always their call.
      autonomy = "ask";
      userPrompt =
        `Make one Pinterest pin for this product.\n\n` +
        `<product>\nTitle: ${neutralizeUntrusted(product.title).slice(0, 200)}\nPrice: ${product.price}\n` +
        `Description: ${neutralizeUntrusted(product.summary) || "none given"}\n</product>\n\n` +
        `Act according to your instructions.`;
    } else {
      return await fail(`Unsupported trigger: ${run.triggerType}`);
    }

    const result = await runAgentLoop({
      definition,
      autonomy,
      extraInstructions: agent.instructions,
      storeName: store.name,
      userPrompt,
      ctx,
      deps,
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
          context: { customerEmail: ctx.customerEmail, messageId: ctx.messageId, reviewId: ctx.reviewId, touchId: ctx.touchId },
          preview: p.preview,
        })),
      );
    }

    // Pictures cost money too: they count toward the same monthly budget.
    const isPinRun = run.triggerType === PIN_TRIGGER;
    const totalCostMicros = costMicros(AGENT_MODEL, result.usage) + (isPinRun ? await runImageCostMicros(runId) : 0);

    const failed = result.stopped === "refusal" || result.stopped === "max_tokens" || result.stopped === "error";
    const error = result.stopped === "error" ? `The AI call failed: ${(result.errorMessage ?? "unknown error").slice(0, 300)}`
      : failed ? `Stopped early: ${result.stopped}`
      : result.stopped === "max_steps" ? "Reached the step limit." : null;

    // The trace and the cost are saved even on failure: earlier steps may have
    // acted, and the spend counts against the monthly budget either way.
    await finish(runId, {
      status: failed ? "failed" : result.pending.length > 0 ? "waiting_approval" : "completed",
      steps: result.steps,
      summary: result.summary || null,
      error,
      inputTokens: result.usage.input + result.usage.cacheRead + result.usage.cacheWrite,
      outputTokens: result.usage.output,
      costMicros: totalCostMicros,
    });
    recordPlatformSpend(totalCostMicros);

    // A draft the agent never submitted for approval would sit unseen: close it.
    if (isPinRun && result.pending.length === 0) await closeRunDrafts(runId, "The agent did not submit this draft.");

    // The agent chose not to write (or could not): close the planned contact.
    if (result.pending.length === 0 && ctx.touchId) {
      await closeTouch(ctx.touchId, error ?? result.summary ?? "The agent decided not to send anything.");
    }

    // Nothing queued and the message still untouched → the owner must see it.
    if (result.pending.length === 0) {
      await forwardUnhandledMessage(run, error ?? "it finished without replying or escalating.", deps);
    }
  } catch (err) {
    console.error(`[agents] run ${runId} failed:`, (err as Error).message);
    try {
      await fail((err as Error).message.slice(0, 500));
    } catch (finishErr) {
      console.error(`[agents] run ${runId} could not be closed out:`, (finishErr as Error).message);
    }
  }
}

/**
 * Close out work left behind by a crash or deploy, so nothing stays stuck:
 * runs "running" > 10 min or "queued" > 1 h, and approved actions stuck in
 * "executing" > 10 min. Never re-executes anything. Cheap; called on each new
 * event and at worker start.
 */
export async function sweepStaleAgentWork(deps: AgentDeps = realAgentDeps): Promise<void> {
  const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  try {
    const stale = await db
      .update(agentRuns)
      .set({ status: "failed", error: "Interrupted before finishing; not retried to avoid repeating an action.", finishedAt: new Date() })
      .where(sql`(${agentRuns.status} = 'running' AND ${agentRuns.createdAt} < ${tenMinAgo}) OR (${agentRuns.status} = 'queued' AND ${agentRuns.createdAt} < ${hourAgo})`)
      .returning();
    for (const run of stale) await forwardUnhandledMessage(run, "the run was interrupted.", deps);

    const stuckActions = await db
      .update(agentActions)
      .set({ status: "failed", result: "Interrupted while running. Check whether it took effect before trying again." })
      .where(and(eq(agentActions.status, "executing"), lt(agentActions.decidedAt, tenMinAgo)))
      .returning({ runId: agentActions.runId });
    for (const a of stuckActions) await settleRun(a.runId);
  } catch (err) {
    console.error("[agents] sweep failed:", (err as Error).message);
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

  const c = claimed.context as { customerEmail?: string; messageId?: string; reviewId?: string; touchId?: string };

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
        result = await tool.execute(
          parsed.data,
          { storeId, agentId: claimed.agentId, runId: claimed.runId, baseUrl: baseUrl(), customerEmail: c.customerEmail, messageId: c.messageId, reviewId: c.reviewId, touchId: c.touchId },
          deps,
        );
        // e.g. the customer unsubscribed while the draft was waiting.
        if (tool.failed?.(result)) status = "failed";
      } catch (err) {
        status = "failed";
        result = (err as Error).message.slice(0, 500);
      }
    }
    await db.update(agentActions).set({ status, result }).where(eq(agentActions.id, actionId));
    if (status === "failed" && c.touchId) await closeTouch(c.touchId, result);
    await settleRun(claimed.runId);
    return { ok: status === "executed", status, result };
  }

  await settleRun(claimed.runId);
  if (c.touchId) await closeTouch(c.touchId, "You rejected the email the agent drafted.");
  if (claimed.tool === "publish_pin" && typeof claimed.input.pinId === "string") {
    await deps.closePinDraft(storeId, claimed.input.pinId, "You rejected this pin.");
  }
  // A rejected reply means the customer still has no answer: hand it to the owner.
  if (claimed.tool === "send_reply" && c.messageId) {
    await forwardUnhandledMessage(
      { storeId, triggerType: "customer.message_received", triggerRef: c.messageId },
      "you rejected the reply it drafted.",
      deps,
    );
  }
  return { ok: true, status: "rejected" };
}

/** A run leaves waiting_approval once none of its actions are still open. */
async function settleRun(runId: string) {
  const [open] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(agentActions)
    .where(and(eq(agentActions.runId, runId), inArray(agentActions.status, ["pending", "executing"])));
  if ((open?.n ?? 0) === 0) {
    await db.update(agentRuns).set({ status: "completed" }).where(and(eq(agentRuns.id, runId), eq(agentRuns.status, "waiting_approval")));
  }
}
