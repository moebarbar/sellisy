// Agent engine API.
//
// Owner (authenticated, store-scoped):
//   GET  /api/stores/:id/agents                         catalog + this store's settings
//   PUT  /api/stores/:id/agents/:kind                   enable / configure an agent
//   GET  /api/stores/:id/agent-actions                  approvals inbox (pending first)
//   POST /api/stores/:id/agent-actions/:actionId/approve|reject
//   GET  /api/stores/:id/agent-runs                     run log with full trace + cost
//   POST /api/stores/:id/agents/growth/run              look for customers due a note now
//   GET  /api/stores/:id/economy                        customer-value scoreboard
//
// Public:
//   POST /api/storefront/:slug/contact                  buyer question → support agent
//
// Mounted in registerRoutes as: app.use(agentsRouter)

import { Router, type Request, type Response } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";

import { db } from "../db";
import { storage } from "../storage";
import { isAuthenticated } from "../replit_integrations/auth";
import { agentActions, agentRuns, agents, customerTouches, socialPosts, storeMessages } from "@shared/schema";
import { planTouches } from "../agents/lifecycle";
import { getUserId, getUserPlanTier } from "./_helpers";
import { MAX_AGENT_BUDGET_CENTS, clampBudget } from "../lib/ai-limits";
import { refuseIfUnderAge } from "../lib/age-gate";
import { AGENT_CATALOG } from "../agents/catalog";
import { emitAgentEvent } from "../agents/events";
import { decideAgentAction } from "../agents/runner";
import { realAgentDeps } from "../agents/deps";
import { AGENT_MODEL } from "../agents/model";

export const agentsRouter = Router();

/** Resolves the store only if the caller owns it; otherwise answers 404. */
export async function ownedStore(req: Request, res: Response) {
  const store = await storage.getStoreById(req.params.id as string);
  if (!store || store.ownerId !== getUserId(req)) {
    res.status(404).json({ message: "Store not found" });
    return null;
  }
  return store;
}

agentsRouter.get("/api/stores/:id/agents", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;

  const rows = await db.select().from(agents).where(eq(agents.storeId, store.id));
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const spend = await db
    .select({ agentId: agentRuns.agentId, micros: sql<number>`coalesce(sum(${agentRuns.costMicros}), 0)::int`, runs: sql<number>`count(*)::int` })
    .from(agentRuns)
    .where(and(eq(agentRuns.storeId, store.id), gte(agentRuns.createdAt, monthStart)))
    .groupBy(agentRuns.agentId);

  const maxBudgetCents = MAX_AGENT_BUDGET_CENTS[await getUserPlanTier(getUserId(req))];
  res.json({
    model: AGENT_MODEL,
    maxBudgetCents,
    agents: Object.values(AGENT_CATALOG).map((def) => {
      const row = rows.find((r) => r.kind === def.kind);
      const s = spend.find((x) => x.agentId === row?.id);
      return {
        kind: def.kind,
        title: def.title,
        description: def.description,
        tools: def.tools.map((t) => ({ name: t.name, risk: t.risk })),
        enabled: row?.enabled ?? false,
        autonomy: row?.autonomy ?? "ask",
        instructions: row?.instructions ?? "",
        monthlyBudgetCents: Math.min(row?.monthlyBudgetCents ?? 500, maxBudgetCents),
        monthSpendMicros: s?.micros ?? 0,
        monthRuns: s?.runs ?? 0,
      };
    }),
  });
});

const configSchema = z.object({
  enabled: z.boolean().optional(),
  autonomy: z.enum(["ask", "auto"]).optional(),
  instructions: z.string().max(2000).optional(),
  monthlyBudgetCents: z.number().int().min(0).max(100_000).optional(),
});

agentsRouter.put("/api/stores/:id/agents/:kind", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const kind = req.params.kind as string;
  if (!AGENT_CATALOG[kind]) return res.status(404).json({ message: "Unknown agent" });
  const parsed = configSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid settings" });

  // The ceiling comes from the seller's plan, not from the request: the
  // platform pays for the AI, so a seller cannot raise their own limit.
  const ceiling = MAX_AGENT_BUDGET_CENTS[await getUserPlanTier(getUserId(req))];
  const data = { ...parsed.data };
  if (data.monthlyBudgetCents != null) data.monthlyBudgetCents = clampBudget(data.monthlyBudgetCents, ceiling);
  const [row] = await db
    .insert(agents)
    .values({ storeId: store.id, kind, monthlyBudgetCents: Math.min(500, ceiling), ...data })
    .onConflictDoUpdate({ target: [agents.storeId, agents.kind], set: { ...data, updatedAt: new Date() } })
    .returning();
  res.json(row);
});

agentsRouter.get("/api/stores/:id/agent-actions", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const rows = await db
    .select()
    .from(agentActions)
    .where(eq(agentActions.storeId, store.id))
    .orderBy(sql`(${agentActions.status} = 'pending') desc`, desc(agentActions.createdAt))
    .limit(50);

  // Pins are approved by looking at them: attach the picture to each one.
  const pinIds = rows.filter((r) => r.tool === "publish_pin" && typeof r.input.pinId === "string").map((r) => r.input.pinId as string);
  const pins = pinIds.length
    ? await db.select({ id: socialPosts.id, imageUrl: socialPosts.imageUrl }).from(socialPosts).where(and(eq(socialPosts.storeId, store.id), inArray(socialPosts.id, pinIds)))
    : [];
  res.json(rows.map((r) => ({ ...r, imageUrl: pins.find((p) => p.id === r.input.pinId)?.imageUrl ?? null })));
});

for (const decision of ["approve", "reject"] as const) {
  agentsRouter.post(`/api/stores/:id/agent-actions/:actionId/${decision}`, isAuthenticated, async (req, res) => {
    const store = await ownedStore(req, res);
    if (!store) return;
    const out = await decideAgentAction(req.params.actionId as string, store.id, decision === "approve");
    if (out.status === "not_pending") return res.status(409).json({ message: "This action was already handled." });
    res.json(out);
  });
}

agentsRouter.get("/api/stores/:id/agent-runs", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const rows = await db
    .select({ run: agentRuns, message: storeMessages, touch: customerTouches })
    .from(agentRuns)
    .leftJoin(storeMessages, eq(agentRuns.triggerRef, storeMessages.id))
    .leftJoin(customerTouches, eq(agentRuns.triggerRef, customerTouches.id))
    .where(eq(agentRuns.storeId, store.id))
    .orderBy(desc(agentRuns.createdAt))
    .limit(30);
  res.json(rows.map((r) => ({
    ...r.run,
    message: r.message ? { email: r.message.email, name: r.message.name, body: r.message.body, status: r.message.status } : null,
    touch: r.touch ? { email: r.touch.email, kind: r.touch.kind, status: r.touch.status } : null,
  })));
});

// Run the growth agent's daily look-up right now (the owner's "try it" button).
// Safe to press repeatedly: the per-customer monthly cap still applies.
const growthRunLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 6, standardHeaders: true, legacyHeaders: false, message: { message: "Please wait a while before running it again." } });
agentsRouter.post("/api/stores/:id/agents/growth/run", isAuthenticated, growthRunLimiter, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const [growth] = await db.select().from(agents).where(and(eq(agents.storeId, store.id), eq(agents.kind, "growth"), eq(agents.enabled, true)));
  if (!growth) return res.status(409).json({ message: "Turn the customer growth agent on first." });
  res.json({ planned: await planTouches(store.id) });
});

// The scoreboard: what each customer is worth to this store, and what the
// growth agent added. "Earned by the agent" counts completed orders a customer
// placed within 14 days after the agent emailed them, net of refunds.
agentsRouter.get("/api/stores/:id/economy", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  res.json(await storeEconomy(store.id));
});

export async function storeEconomy(storeId: string) {
  const base = await db.execute(sql`
    SELECT count(*)::int AS customers,
           count(*) FILTER (WHERE n >= 2)::int AS "repeatCustomers",
           coalesce(sum(net), 0)::bigint AS "revenueCents"
    FROM (
      SELECT lower(buyer_email) AS email, count(*) AS n, sum(total_cents - refunded_amount_cents) AS net
      FROM orders
      WHERE store_id = ${storeId} AND status IN ('COMPLETED', 'PARTIALLY_REFUNDED') AND deleted_at IS NULL
        AND buyer_email <> 'pending@checkout.com'
      GROUP BY 1
    ) c
  `);
  const agent = await db.execute(sql`
    SELECT
      (SELECT count(*)::int FROM customer_touches WHERE store_id = ${storeId} AND status = 'sent') AS "emailsSent",
      (SELECT count(*)::int FROM orders o
         WHERE o.store_id = ${storeId} AND o.status IN ('COMPLETED', 'PARTIALLY_REFUNDED') AND o.deleted_at IS NULL
           AND EXISTS (SELECT 1 FROM customer_touches t WHERE t.store_id = o.store_id AND t.status = 'sent'
                         AND t.email = lower(o.buyer_email) AND o.created_at > t.sent_at AND o.created_at <= t.sent_at + interval '14 days')) AS "ordersAfter",
      (SELECT coalesce(sum(o.total_cents - o.refunded_amount_cents), 0)::bigint FROM orders o
         WHERE o.store_id = ${storeId} AND o.status IN ('COMPLETED', 'PARTIALLY_REFUNDED') AND o.deleted_at IS NULL
           AND EXISTS (SELECT 1 FROM customer_touches t WHERE t.store_id = o.store_id AND t.status = 'sent'
                         AND t.email = lower(o.buyer_email) AND o.created_at > t.sent_at AND o.created_at <= t.sent_at + interval '14 days')) AS "earnedCents",
      (SELECT coalesce(sum(cost_micros), 0)::bigint FROM agent_runs WHERE store_id = ${storeId}) AS "aiCostMicros"
  `);
  const b = base.rows[0] as any;
  const a = agent.rows[0] as any;
  const customers = Number(b.customers);
  const revenueCents = Number(b.revenueCents);
  return {
    customers,
    repeatCustomers: Number(b.repeatCustomers),
    repeatRate: customers ? Number(b.repeatCustomers) / customers : 0,
    revenueCents,
    valuePerCustomerCents: customers ? Math.round(revenueCents / customers) : 0,
    agent: {
      emailsSent: Number(a.emailsSent),
      ordersAfter: Number(a.ordersAfter),
      earnedCents: Number(a.earnedCents),
      aiCostMicros: Number(a.aiCostMicros),
    },
  };
}

// ── Public contact form ────────────────────────────────────────────────

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { message: "Too many messages. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const contactSchema = z.object({
  email: z.string().email().max(255),
  name: z.string().max(120).optional(),
  message: z.string().min(5).max(4000),
});

agentsRouter.post("/api/storefront/:slug/contact", contactLimiter, async (req, res) => {
  // COPPA: collects a name + email without an account.
  if (refuseIfUnderAge(req.body, res)) return;

  const store = await storage.getStoreBySlug(req.params.slug as string);
  if (!store) return res.status(404).json({ message: "Store not found" });
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Please enter a valid email and a message." });

  const [msg] = await db
    .insert(storeMessages)
    .values({ storeId: store.id, email: parsed.data.email.toLowerCase(), name: parsed.data.name?.trim() || null, body: parsed.data.message.trim() })
    .returning({ id: storeMessages.id });
  res.status(201).json({ ok: true });

  // After the response: wake the support agent if the owner enabled one;
  // otherwise forward the message so it is never silently dropped.
  const forward = () =>
    realAgentDeps.notifyOwner(store.id, "New message from your storefront", `From: ${parsed.data.email}\n\n${parsed.data.message.trim()}`);
  try {
    // Per-STORE flood guard (the per-IP limiter above can be spread across
    // addresses): past 30 messages an hour, messages are still saved to the
    // inbox but trigger neither AI runs nor emails to the owner.
    const [recent] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(storeMessages)
      .where(and(eq(storeMessages.storeId, store.id), gte(storeMessages.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
    if ((recent?.n ?? 0) > 30) return;

    const [support] = await db.select().from(agents).where(and(eq(agents.storeId, store.id), eq(agents.kind, "support"), eq(agents.enabled, true)));
    if (support) await emitAgentEvent(store.id, "customer.message_received", msg.id);
    else await forward();
  } catch (err) {
    console.error("[agents] contact dispatch failed:", (err as Error).message);
    // The message must still reach the owner if the agent could not be started.
    await forward().catch(() => {});
  }
});
