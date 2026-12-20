import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { readFileSync } from "fs";

// Integration tests against a REAL Postgres engine (PGlite, in-process).
// They run the actual migration files and the actual queries, so SQL that
// only type-checks is exercised for real: budget reservation, atomic claims,
// the agent run state machine, approvals, and opt-outs.

const h = vi.hoisted(() => ({ db: null as any, storage: { getStoreById: vi.fn() } }));

vi.mock("../server/db", () => ({ get db() { return h.db; } }));
vi.mock("../server/storage", () => ({ storage: h.storage }));
vi.mock("@clerk/express", () => ({ clerkClient: {}, clerkMiddleware: () => (_: any, __: any, n: any) => n(), getAuth: () => ({}) }));

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq, sql } from "drizzle-orm";
import * as schema from "@shared/schema";
import { agentActions, agentRuns, agents, sublevelProgress, sublevels, storeMessages, marketingOptOuts } from "@shared/schema";
import { sublevelSpec } from "@shared/sublevel";
import { processAgentRun, decideAgentAction, sweepStaleAgentWork } from "../server/agents/runner";
import { emitAgentEvent } from "../server/agents/events";
import type { AgentDeps } from "../server/agents/types";
import type { CreateMessage, ModelTurn } from "../server/agents/loop";
import { getProgress, markCompleted, reserveAiCall, settleSpend, refundPlayerCall, MAX_AI_CALLS_PER_PLAYER } from "../server/routes/sublevels";
import { isMarketingOptedOut, recordMarketingOptOut } from "../server/lib/marketing-email";
import { _resetPlatformSpend } from "../server/lib/ai-limits";

const MIGRATIONS = ["0030_agents.sql", "0031_marketing_opt_outs.sql", "0032_review_replies.sql", "0033_sublevels.sql"];

beforeAll(async () => {
  const pg = new PGlite();
  // Minimal stand-ins for the pre-existing tables these migrations touch.
  await pg.exec(`
    CREATE TYPE email_suppression_reason AS ENUM ('bounce','complaint','unsubscribe','manual');
    CREATE TABLE email_suppression (email varchar(255) PRIMARY KEY, reason email_suppression_reason NOT NULL, detail text, suppressed_at timestamp NOT NULL DEFAULT now());
    CREATE TABLE store_reviews (id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(), store_id varchar(64) NOT NULL, customer_id varchar(64) NOT NULL, product_id varchar(64) NOT NULL, order_id varchar(64) NOT NULL, rating integer NOT NULL, title text, content text NOT NULL, created_at timestamp NOT NULL DEFAULT now());
    INSERT INTO email_suppression (email, reason) VALUES ('Gone@X.co', 'unsubscribe'), ('bounced@x.co', 'bounce');
  `);
  // Apply each migration TWICE: they must be safe to re-run.
  for (let pass = 0; pass < 2; pass++) {
    for (const f of MIGRATIONS) await pg.exec(readFileSync(`migrations/${f}`, "utf8"));
  }
  h.db = drizzle(pg, { schema });
});

const USAGE = { input: 1000, output: 100, cacheRead: 0, cacheWrite: 0 };
const turn = (content: any[], stopReason = "tool_use"): ModelTurn => ({ content, stopReason, usage: USAGE });
const scripted = (turns: ModelTurn[]): CreateMessage => {
  let i = 0;
  return async () => turns[i++] ?? turn([{ type: "text", text: "done" }], "end_turn");
};

function fakeDeps(orders: { status: string }[] = []) {
  return {
    getStoreKnowledge: vi.fn(async () => ({ name: "Shop", tagline: null, url: "u", faqs: [] })),
    searchProducts: vi.fn(async () => []),
    getOrdersForEmail: vi.fn(async () => orders.map((o, i) => ({ id: `o${i}`, date: "2026-01-01", total: "$1.00", status: o.status, items: [] }))),
    resendDownloadLink: vi.fn(async () => "sent" as const),
    sendCustomerReply: vi.fn(async () => {}),
    setMessageStatus: vi.fn(async (id: string, status: string) => { await h.db.update(storeMessages).set({ status }).where(eq(storeMessages.id, id)); }),
    notifyOwner: vi.fn(async () => {}),
    postReviewReply: vi.fn(async () => "posted" as const),
  } satisfies AgentDeps;
}

let n = 0;
async function seedRun(opts: { autonomy?: "ask" | "auto"; budgetCents?: number; enabled?: boolean } = {}) {
  const storeId = `store_${++n}`;
  h.storage.getStoreById.mockImplementation(async (id: string) => ({ id, name: "Shop", ownerId: "owner" }));
  const [agent] = await h.db.insert(agents).values({ storeId, kind: "support", enabled: opts.enabled ?? true, autonomy: opts.autonomy ?? "ask", monthlyBudgetCents: opts.budgetCents ?? 500 }).returning();
  const [msg] = await h.db.insert(storeMessages).values({ storeId, email: "buyer@example.com", name: "Bo", body: "Where is my download?" }).returning();
  const [run] = await h.db.insert(agentRuns).values({ agentId: agent.id, storeId, triggerType: "customer.message_received", triggerRef: msg.id }).returning();
  const get = async () => (await h.db.select().from(agentRuns).where(eq(agentRuns.id, run.id)))[0];
  const message = async () => (await h.db.select().from(storeMessages).where(eq(storeMessages.id, msg.id)))[0];
  return { storeId, agent, msg, run, get, message };
}
const reply = turn([{ type: "tool_use", id: "t1", name: "send_reply", input: { subject: "Hi", body: "Here you go." } }]);

beforeEach(() => { _resetPlatformSpend(); vi.clearAllMocks(); });

describe("migrations 0030-0033", () => {
  it("apply cleanly and are re-runnable; provider unsubscribes are carried over as opt-outs", async () => {
    const rows = await h.db.select().from(marketingOptOuts);
    expect(rows.map((r: any) => r.email)).toEqual(["gone@x.co"]); // lower-cased, bounce not copied
    expect(rows[0].storeId).toBe("");
  });
});

describe("agent run state machine (real DB)", () => {
  it("ask mode: queues the reply, waits, then executes exactly once on approval", async () => {
    const s = await seedRun();
    const deps = fakeDeps();
    await processAgentRun(s.run.id, { createMessage: scripted([reply]), deps });
    expect((await s.get()).status).toBe("waiting_approval");
    expect(deps.sendCustomerReply).not.toHaveBeenCalled();
    expect((await s.get()).costMicros).toBeGreaterThan(0);

    const [action] = await h.db.select().from(agentActions).where(eq(agentActions.runId, s.run.id));
    // Two approvals racing (double click / two tabs): only one may execute.
    const results = await Promise.all([decideAgentAction(action.id, s.storeId, true, deps), decideAgentAction(action.id, s.storeId, true, deps)]);
    expect(results.filter((r) => r.status === "executed")).toHaveLength(1);
    expect(results.filter((r) => r.status === "not_pending")).toHaveLength(1);
    expect(deps.sendCustomerReply).toHaveBeenCalledOnce();
    expect(deps.sendCustomerReply).toHaveBeenCalledWith(s.storeId, "buyer@example.com", "Hi", "Here you go.");
    expect((await s.get()).status).toBe("completed");
    expect((await s.message()).status).toBe("replied");
  });

  it("another store cannot approve this store's action", async () => {
    const s = await seedRun();
    const deps = fakeDeps();
    await processAgentRun(s.run.id, { createMessage: scripted([reply]), deps });
    const [action] = await h.db.select().from(agentActions).where(eq(agentActions.runId, s.run.id));
    expect((await decideAgentAction(action.id, "some_other_store", true, deps)).status).toBe("not_pending");
    expect(deps.sendCustomerReply).not.toHaveBeenCalled();
  });

  it("auto mode still waits when the email has never bought from the store", async () => {
    const s = await seedRun({ autonomy: "auto" });
    const deps = fakeDeps([]); // no orders: the address is unverified
    await processAgentRun(s.run.id, { createMessage: scripted([reply]), deps });
    expect(deps.sendCustomerReply).not.toHaveBeenCalled();
    expect((await s.get()).status).toBe("waiting_approval");
  });

  it("auto mode sends directly to a real past buyer", async () => {
    const s = await seedRun({ autonomy: "auto" });
    const deps = fakeDeps([{ status: "COMPLETED" }]);
    await processAgentRun(s.run.id, { createMessage: scripted([reply]), deps });
    expect(deps.sendCustomerReply).toHaveBeenCalledOnce();
    expect((await s.get()).status).toBe("completed");
  });

  it("runs once: a second delivery of the same run does nothing", async () => {
    const s = await seedRun({ autonomy: "auto" });
    const deps = fakeDeps([{ status: "COMPLETED" }]);
    await Promise.all([
      processAgentRun(s.run.id, { createMessage: scripted([reply]), deps }),
      processAgentRun(s.run.id, { createMessage: scripted([reply]), deps }),
    ]);
    expect(deps.sendCustomerReply).toHaveBeenCalledOnce();
  });

  it("budget reached: no model call, and the message is forwarded to the owner", async () => {
    const s = await seedRun({ budgetCents: 0 });
    const deps = fakeDeps();
    const createMessage = vi.fn(scripted([reply]));
    await processAgentRun(s.run.id, { createMessage, deps });
    expect(createMessage).not.toHaveBeenCalled();
    expect((await s.get()).status).toBe("failed");
    expect(deps.notifyOwner).toHaveBeenCalledOnce();
    expect((deps.notifyOwner.mock.calls[0] as any[])[2]).toContain("Where is my download?");
    expect((await s.message()).status).toBe("escalated");
  });

  it("AI outage mid-run: run fails, cost is kept, the owner still gets the message", async () => {
    const s = await seedRun();
    const deps = fakeDeps();
    let i = 0;
    const createMessage: CreateMessage = async () => { if (i++ === 0) return turn([{ type: "tool_use", id: "a", name: "get_store_info", input: {} }]); throw new Error("overloaded"); };
    await processAgentRun(s.run.id, { createMessage, deps });
    const run = await s.get();
    expect(run.status).toBe("failed");
    expect(run.costMicros).toBeGreaterThan(0);
    expect(run.steps.length).toBeGreaterThan(0);
    expect(deps.notifyOwner).toHaveBeenCalledOnce();
  });

  it("a run that ends without replying or escalating is forwarded too", async () => {
    const s = await seedRun();
    const deps = fakeDeps();
    await processAgentRun(s.run.id, { createMessage: scripted([turn([{ type: "text", text: "I looked into it." }], "end_turn")]), deps });
    expect((await s.get()).status).toBe("completed");
    expect(deps.notifyOwner).toHaveBeenCalledOnce();
  });

  it("rejecting a drafted reply hands the message to the owner", async () => {
    const s = await seedRun();
    const deps = fakeDeps();
    await processAgentRun(s.run.id, { createMessage: scripted([reply]), deps });
    const [action] = await h.db.select().from(agentActions).where(eq(agentActions.runId, s.run.id));
    await decideAgentAction(action.id, s.storeId, false, deps);
    expect(deps.sendCustomerReply).not.toHaveBeenCalled();
    expect(deps.notifyOwner).toHaveBeenCalledOnce();
    expect((await s.get()).status).toBe("completed");
  });

  it("sweep closes interrupted runs and stuck approvals without re-running them", async () => {
    const s = await seedRun();
    const deps = fakeDeps();
    const old = new Date(Date.now() - 30 * 60 * 1000);
    await h.db.update(agentRuns).set({ status: "running", createdAt: old }).where(eq(agentRuns.id, s.run.id));
    await sweepStaleAgentWork(deps);
    expect((await s.get()).status).toBe("failed");
    expect(deps.notifyOwner).toHaveBeenCalledOnce(); // the customer's message was not lost
    expect(deps.sendCustomerReply).not.toHaveBeenCalled();
  });

  it("events only wake enabled agents", async () => {
    const s = await seedRun({ enabled: false });
    const before = (await h.db.select().from(agentRuns).where(eq(agentRuns.storeId, s.storeId))).length;
    await emitAgentEvent(s.storeId, "customer.message_received", s.msg.id);
    expect((await h.db.select().from(agentRuns).where(eq(agentRuns.storeId, s.storeId))).length).toBe(before);
  });
});

describe("Sublevel cost controls (real DB)", () => {
  const spec = sublevelSpec.parse({ levels: [{ id: "L1", title: "One", blocks: [{ type: "lab", id: "b1", task: "Do it", rubric: ["Specific"] }, { type: "quiz", id: "b2", question: "?", options: ["a", "b"], answerIndex: 0 }] }] });
  async function seed(budgetCents: number) {
    const [row] = await h.db.insert(sublevels).values({ storeId: "s", title: "T", spec, status: "published", aiBudgetCents: budgetCents }).returning();
    const progress = await getProgress(row.id, "player_key_0000000001");
    const fresh = async () => (await h.db.select().from(sublevels).where(eq(sublevels.id, row.id)))[0];
    return { row, progress, fresh };
  }

  it("budget reservation cannot be raced past the limit", async () => {
    // 5 cents = 50,000 micros; each reservation holds 20,000 → only 2 fit.
    const s = await seed(5);
    const results = await Promise.all(Array.from({ length: 10 }, () => reserveAiCall(s.row, s.progress.id)));
    expect(results.filter((r) => r === null)).toHaveLength(2);
    expect((await s.fresh()).aiSpendMicros).toBe(40_000);
  });

  it("settling replaces the reservation with the real cost", async () => {
    const s = await seed(300);
    expect(await reserveAiCall(s.row, s.progress.id)).toBeNull();
    await settleSpend(s.row.id, 350);
    expect((await s.fresh()).aiSpendMicros).toBe(350);
  });

  it("a new month starts the budget from zero", async () => {
    const s = await seed(5);
    await h.db.update(sublevels).set({ aiSpendPeriod: "2020-01", aiSpendMicros: 9_999_999 }).where(eq(sublevels.id, s.row.id));
    expect(await reserveAiCall(await s.fresh(), s.progress.id)).toBeNull();
    expect((await s.fresh()).aiSpendMicros).toBe(20_000);
  });

  it("the per-learner cap holds, gives the money reservation back, and refunds work", async () => {
    const s = await seed(100_000);
    await h.db.update(sublevelProgress).set({ aiCalls: MAX_AI_CALLS_PER_PLAYER }).where(eq(sublevelProgress.id, s.progress.id));
    expect(await reserveAiCall(s.row, s.progress.id)).toMatch(/used all/);
    expect((await s.fresh()).aiSpendMicros).toBe(0);
    await refundPlayerCall(s.progress.id);
    expect(await reserveAiCall(s.row, s.progress.id)).toBeNull();
  });

  it("two completions landing together are both kept, with no duplicates", async () => {
    const s = await seed(300);
    await Promise.all([markCompleted(s.progress.id, "b1"), markCompleted(s.progress.id, "b2"), markCompleted(s.progress.id, "b1")]);
    const [p] = await h.db.select().from(sublevelProgress).where(eq(sublevelProgress.id, s.progress.id));
    expect([...p.completed].sort()).toEqual(["b1", "b2"]);
  });

  it("the same learner always gets the same progress row", async () => {
    const s = await seed(300);
    const again = await getProgress(s.row.id, "player_key_0000000001");
    expect(again.id).toBe(s.progress.id);
  });
});

describe("marketing opt-outs (real DB)", () => {
  it("a store opt-out blocks that store only; a platform opt-out blocks all", async () => {
    await recordMarketingOptOut("One@Store.co", "store_a");
    await recordMarketingOptOut("One@Store.co", "store_a"); // idempotent
    expect(await isMarketingOptedOut("one@store.co", "store_a")).toBe(true);
    expect(await isMarketingOptedOut("one@store.co", "store_b")).toBe(false);
    expect(await isMarketingOptedOut("gone@x.co", "any_store")).toBe(true);
  });
  it("a bounced address is also excluded from marketing", async () => {
    expect(await isMarketingOptedOut("bounced@x.co", "store_a")).toBe(true);
  });
  it("an unknown address is not opted out", async () => {
    expect(await isMarketingOptedOut("fresh@x.co", "store_a")).toBe(false);
    const [c] = await h.db.select({ n: sql<number>`count(*)::int` }).from(marketingOptOuts);
    expect(c.n).toBeGreaterThan(0);
  });
});
