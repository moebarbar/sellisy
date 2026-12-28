import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { readFileSync } from "fs";

// Integration tests against a REAL Postgres engine (PGlite, in-process).
// They run the actual migration files and the actual queries, so SQL that
// only type-checks is exercised for real: budget reservation, atomic claims,
// the agent run state machine, approvals, and opt-outs.

const h = vi.hoisted(() => ({ db: null as any, storage: { getStoreById: vi.fn() }, sendEmail: vi.fn(async () => {}) }));

vi.mock("../server/db", () => ({ get db() { return h.db; } }));
vi.mock("../server/storage", () => ({ storage: h.storage }));
vi.mock("../server/emailClient", () => ({ sendEmail: h.sendEmail }));
vi.mock("@clerk/express", () => ({ clerkClient: {}, clerkMiddleware: () => (_: any, __: any, n: any) => n(), getAuth: () => ({}) }));

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq, sql } from "drizzle-orm";
import * as schema from "@shared/schema";
import { agentActions, agentRuns, agents, customerTouches, sublevelProgress, sublevels, storeMessages, marketingOptOuts } from "@shared/schema";
import { planTouches, TRIGGER } from "../server/agents/lifecycle";
import { realAgentDeps } from "../server/agents/deps";
import { storeEconomy } from "../server/routes/agents";
import { sublevelSpec } from "@shared/sublevel";
import { processAgentRun, decideAgentAction, sweepStaleAgentWork } from "../server/agents/runner";
import { emitAgentEvent } from "../server/agents/events";
import type { AgentDeps } from "../server/agents/types";
import type { CreateMessage, ModelTurn } from "../server/agents/loop";
import { getProgress, markCompleted, reserveAiCall, settleSpend, refundPlayerCall, MAX_AI_CALLS_PER_PLAYER } from "../server/routes/sublevels";
import { isMarketingOptedOut, recordMarketingOptOut } from "../server/lib/marketing-email";
import { _resetPlatformSpend } from "../server/lib/ai-limits";

const MIGRATIONS = ["0030_agents.sql", "0031_marketing_opt_outs.sql", "0032_review_replies.sql", "0033_sublevels.sql", "0034_customer_touches.sql"];

beforeAll(async () => {
  const pg = new PGlite();
  // Minimal stand-ins for the pre-existing tables these migrations touch.
  await pg.exec(`
    CREATE TYPE email_suppression_reason AS ENUM ('bounce','complaint','unsubscribe','manual');
    CREATE TABLE email_suppression (email varchar(255) PRIMARY KEY, reason email_suppression_reason NOT NULL, detail text, suppressed_at timestamp NOT NULL DEFAULT now());
    CREATE TABLE store_reviews (id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(), store_id varchar(64) NOT NULL, customer_id varchar(64) NOT NULL, product_id varchar(64) NOT NULL, order_id varchar(64) NOT NULL, rating integer NOT NULL, title text, content text NOT NULL, created_at timestamp NOT NULL DEFAULT now());
    CREATE TYPE order_status AS ENUM ('PENDING','COMPLETED','FAILED','REFUNDED','PARTIALLY_REFUNDED');
    CREATE TABLE orders (id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(), store_id varchar(64) NOT NULL, buyer_email text NOT NULL, customer_id varchar(64), total_cents integer NOT NULL DEFAULT 0, currency varchar(3) NOT NULL DEFAULT 'USD', stripe_session_id text, paypal_order_id text, gumroad_sale_id text, coupon_id varchar(64), status order_status NOT NULL DEFAULT 'PENDING', email_sent boolean NOT NULL DEFAULT false, recovery_email_sent_at timestamp, refunded_at timestamp, refunded_amount_cents integer NOT NULL DEFAULT 0, refund_reason text, stripe_refund_id text, paypal_refund_id text, affiliate_id varchar(64), affiliate_rate_bps integer, comment_notifications_enabled boolean NOT NULL DEFAULT true, deleted_at timestamp, created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now());
    CREATE TABLE order_items (id varchar(64) PRIMARY KEY DEFAULT gen_random_uuid(), order_id varchar(64) NOT NULL, product_id varchar(64) NOT NULL, price_cents integer NOT NULL DEFAULT 0);
    CREATE TABLE products (id varchar(64) PRIMARY KEY, title text NOT NULL);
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
    getCustomerProfile: vi.fn(async () => ({ firstOrderDate: null, lastOrderDate: null, daysSinceLastOrder: null, orderCount: 0, lifetimeSpend: "$0.00", purchases: [], reviews: [], messagesSent: 0, refundedOrders: 0 })),
    getRecommendableProduct: vi.fn(async () => null),
    sendGrowthEmail: vi.fn(async () => "sent" as const),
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

describe("growth agent (real DB)", () => {
  const NOW = new Date("2026-12-20T12:00:00Z");
  const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString().replace("Z", "");
  const order = (storeId: string, email: string, ago: number, cents = 2000, status = "COMPLETED") =>
    h.db.execute(sql`INSERT INTO orders (store_id, buyer_email, total_cents, status, created_at) VALUES (${storeId}, ${email}, ${cents}, ${status}::order_status, ${daysAgo(ago)}::timestamp) RETURNING id`);
  const touchesOf = async (storeId: string) => h.db.select().from(customerTouches).where(eq(customerTouches.storeId, storeId));
  const send = (productId = "") => turn([{ type: "tool_use", id: "g1", name: "send_growth_email", input: { subject: "A next step", body: "Thought of you.", productId } }]);

  async function seedStore() {
    const storeId = `growth_${++n}`;
    h.storage.getStoreById.mockImplementation(async (id: string) => ({ id, name: "Shop", ownerId: "owner", slug: "shop" }));
    const [agent] = await h.db.insert(agents).values({ storeId, kind: "growth", enabled: true, autonomy: "ask" }).returning();
    return { storeId, agent };
  }
  async function plannedRun(storeId: string, agentId: string, email: string, ago = 20) {
    await order(storeId, email, ago);
    const emit = vi.fn(async () => {});
    await planTouches(storeId, NOW, 20, emit);
    const [touch] = (await touchesOf(storeId)).filter((t: any) => t.email === email.toLowerCase());
    const [run] = await h.db.insert(agentRuns).values({ agentId, storeId, triggerType: TRIGGER, triggerRef: touch.id }).returning();
    const touchNow = async () => (await h.db.select().from(customerTouches).where(eq(customerTouches.id, touch.id)))[0];
    const runNow = async () => (await h.db.select().from(agentRuns).where(eq(agentRuns.id, run.id)))[0];
    return { touch, run, touchNow, runNow };
  }
  const withRealSend = () => ({ ...fakeDeps(), sendGrowthEmail: vi.fn(realAgentDeps.sendGrowthEmail) });

  beforeEach(() => {
    process.env.UNSUBSCRIBE_SECRET = "test-secret-for-unsubscribe-links";
    process.env.SELLISY_POSTAL_ADDRESS = "1 Test Street, Testville";
  });

  it("plans one contact for customers at the right moment, and no one else", async () => {
    const { storeId } = await seedStore();
    await order(storeId, "Two.Weeks@x.co", 20);
    await order(storeId, "quiet@x.co", 70);
    await order(storeId, "recent@x.co", 5);
    await order(storeId, "between@x.co", 40);
    await order(storeId, "refunded@x.co", 20, 2000, "REFUNDED");
    await order(storeId, "optout@x.co", 20);
    await recordMarketingOptOut("optout@x.co", storeId);
    // bought 70 days ago AND again 3 days ago: an active customer, not a win-back
    await order(storeId, "active@x.co", 70);
    await order(storeId, "active@x.co", 3);
    await order("another_store", "elsewhere@x.co", 20);

    const emit = vi.fn(async () => {});
    expect(await planTouches(storeId, NOW, 20, emit)).toBe(2);
    const rows = await touchesOf(storeId);
    expect(rows.map((t: any) => `${t.email}:${t.kind}`).sort()).toEqual(["quiet@x.co:winback", "two.weeks@x.co:next_step"]);
    expect(emit).toHaveBeenCalledTimes(2);

    // Running it again (same day, next day, next month) never plans a second contact too soon.
    expect(await planTouches(storeId, NOW, 20, emit)).toBe(0);
    expect(await planTouches(storeId, new Date(NOW.getTime() + 5 * 86_400_000), 20, emit)).toBe(0);
    expect((await touchesOf(storeId)).length).toBe(2);
  });

  it("the database refuses a second contact in the same month", async () => {
    const { storeId } = await seedStore();
    await h.db.insert(customerTouches).values({ storeId, email: "a@x.co", kind: "next_step", period: "2026-12" });
    const dup = await h.db.insert(customerTouches).values({ storeId, email: "a@x.co", kind: "winback", period: "2026-12" }).onConflictDoNothing().returning();
    expect(dup).toEqual([]);
  });

  it("respects the per-sweep limit", async () => {
    const { storeId } = await seedStore();
    for (let i = 0; i < 6; i++) await order(storeId, `c${i}@x.co`, 20);
    expect(await planTouches(storeId, NOW, 4, vi.fn(async () => {}))).toBe(4);
  });

  it("waits for approval by default, then sends exactly once", async () => {
    const { storeId, agent } = await seedStore();
    const s = await plannedRun(storeId, agent.id, "buyer@x.co");
    const deps = withRealSend();
    await processAgentRun(s.run.id, { createMessage: scripted([send()]), deps });
    expect((await s.runNow()).status).toBe("waiting_approval");
    expect((await s.touchNow()).status).toBe("queued");
    expect(h.sendEmail).not.toHaveBeenCalled();

    const [action] = await h.db.select().from(agentActions).where(eq(agentActions.runId, s.run.id));
    const results = await Promise.all([decideAgentAction(action.id, storeId, true, deps), decideAgentAction(action.id, storeId, true, deps)]);
    expect(results.filter((r) => r.status === "executed").length).toBe(1);
    expect(h.sendEmail).toHaveBeenCalledOnce();
    const [to, , html, headers] = h.sendEmail.mock.calls[0] as any[];
    expect(to).toBe("buyer@x.co");
    expect(html).toContain("Unsubscribe");
    expect(html).toContain("1 Test Street");
    expect(headers["List-Unsubscribe"]).toContain("/api/unsubscribe/marketing");
    expect((await s.touchNow()).status).toBe("sent");
  });

  it("a rejected draft closes the contact; nothing is sent", async () => {
    const { storeId, agent } = await seedStore();
    const s = await plannedRun(storeId, agent.id, "buyer@x.co");
    const deps = withRealSend();
    await processAgentRun(s.run.id, { createMessage: scripted([send()]), deps });
    const [action] = await h.db.select().from(agentActions).where(eq(agentActions.runId, s.run.id));
    await decideAgentAction(action.id, storeId, false, deps);
    expect((await s.touchNow()).status).toBe("skipped");
    expect(h.sendEmail).not.toHaveBeenCalled();
  });

  it("when the agent decides not to write, the contact is closed", async () => {
    const { storeId, agent } = await seedStore();
    const s = await plannedRun(storeId, agent.id, "buyer@x.co");
    await processAgentRun(s.run.id, { createMessage: scripted([turn([{ type: "text", text: "Nothing fits this customer." }], "end_turn")]), deps: withRealSend() });
    expect((await s.runNow()).status).toBe("completed");
    const t = await s.touchNow();
    expect(t.status).toBe("skipped");
    expect(t.note).toContain("Nothing fits");
  });

  it("a customer who unsubscribes after planning costs no AI and gets no email", async () => {
    const { storeId, agent } = await seedStore();
    const s = await plannedRun(storeId, agent.id, "buyer@x.co");
    await recordMarketingOptOut("buyer@x.co", storeId);
    const createMessage = vi.fn(scripted([send()]));
    await processAgentRun(s.run.id, { createMessage, deps: withRealSend() });
    expect(createMessage).not.toHaveBeenCalled();
    expect((await s.runNow()).costMicros).toBe(0);
    expect((await s.touchNow()).status).toBe("skipped");
    expect(h.sendEmail).not.toHaveBeenCalled();
  });

  it("an unsubscribe between drafting and approval still wins", async () => {
    const { storeId, agent } = await seedStore();
    const s = await plannedRun(storeId, agent.id, "buyer@x.co");
    const deps = withRealSend();
    await processAgentRun(s.run.id, { createMessage: scripted([send()]), deps });
    await recordMarketingOptOut("buyer@x.co", storeId);
    const [action] = await h.db.select().from(agentActions).where(eq(agentActions.runId, s.run.id));
    const out = await decideAgentAction(action.id, storeId, true, deps);
    expect(out).toMatchObject({ ok: false, status: "failed" }); // the owner is told it did not go out
    expect(h.sendEmail).not.toHaveBeenCalled();
    expect((await s.touchNow()).status).toBe("skipped");
  });

  it("sends nothing when the platform postal address is missing", async () => {
    delete process.env.SELLISY_POSTAL_ADDRESS;
    const { storeId, agent } = await seedStore();
    const s = await plannedRun(storeId, agent.id, "buyer@x.co");
    const r = await realAgentDeps.sendGrowthEmail({ storeId, touchId: s.touch.id, to: "buyer@x.co", subject: "s", body: "b", productId: null, baseUrl: "https://x.test" });
    expect(r).toBe("unavailable");
    expect(h.sendEmail).not.toHaveBeenCalled();
  });

  it("a contact planned for one customer cannot be used to email another", async () => {
    const { storeId, agent } = await seedStore();
    const s = await plannedRun(storeId, agent.id, "buyer@x.co");
    const r = await realAgentDeps.sendGrowthEmail({ storeId, touchId: s.touch.id, to: "victim@x.co", subject: "s", body: "b", productId: null, baseUrl: "https://x.test" });
    expect(r).toBe("already_handled");
    const other = await realAgentDeps.sendGrowthEmail({ storeId: "another_store", touchId: s.touch.id, to: "buyer@x.co", subject: "s", body: "b", productId: null, baseUrl: "https://x.test" });
    expect(other).toBe("already_handled");
    expect(h.sendEmail).not.toHaveBeenCalled();
  });

  it("builds the customer's history from the store's own records", async () => {
    const { storeId } = await seedStore();
    await h.db.execute(sql`INSERT INTO products (id, title) VALUES (${`p_${storeId}`}, 'Starter Kit') ON CONFLICT DO NOTHING`);
    const first = await order(storeId, "Fan@x.co", 80, 3000);
    await order(storeId, "fan@x.co", 20, 1000);
    await order(storeId, "fan@x.co", 2, 9900, "PENDING");
    await order(storeId, "someone.else@x.co", 20, 5000);
    await h.db.execute(sql`INSERT INTO order_items (order_id, product_id, price_cents) VALUES (${(first.rows[0] as any).id}, ${`p_${storeId}`}, 3000)`);
    const p = await realAgentDeps.getCustomerProfile(storeId, "FAN@x.co");
    expect(p.orderCount).toBe(2);
    expect(p.lifetimeSpend).toBe("$40.00");
    expect(p.purchases).toEqual([expect.objectContaining({ title: "Starter Kit", price: "$30.00" })]);
    expect(p.refundedOrders).toBe(0);
  });

  it("scoreboard credits only orders placed within 14 days after an agent email", async () => {
    const { storeId } = await seedStore();
    await order(storeId, "back@x.co", 40, 2000);       // first purchase
    await order(storeId, "back@x.co", 7, 5000);        // 3 days after the email → credited
    await order(storeId, "late@x.co", 40, 2000);
    await order(storeId, "late@x.co", 1, 7000);        // no email was sent to them
    await order(storeId, "once@x.co", 30, 1000);
    const sentAt = new Date(NOW.getTime() - 10 * 86_400_000); // relative to the same fixed clock as the orders
    await h.db.insert(customerTouches).values({ storeId, email: "back@x.co", kind: "next_step", period: "2026-11", status: "sent", sentAt });
    await h.db.insert(customerTouches).values({ storeId, email: "late@x.co", kind: "next_step", period: "2026-11", status: "skipped" });
    const e = await storeEconomy(storeId);
    expect(e.customers).toBe(3);
    expect(e.repeatCustomers).toBe(2);
    expect(e.revenueCents).toBe(17000);
    expect(e.valuePerCustomerCents).toBe(5667);
    expect(e.agent).toMatchObject({ emailsSent: 1, ordersAfter: 1, earnedCents: 5000 });
  });
});
