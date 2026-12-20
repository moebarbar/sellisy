// Sublevels API.
//
// Owner (authenticated, store-scoped):
//   GET  /api/stores/:id/sublevels               list
//   POST /api/stores/:id/sublevels/generate      AI builds a draft from a topic
//   GET  /api/sublevels/:sid                     full spec (answers + rubrics)
//   PUT  /api/sublevels/:sid                     edit, publish, set AI budget
//
// Public player (no account; progress keyed by a random id in the browser):
//   GET  /api/sublevels/:sid/play?player=KEY     spec WITHOUT answers/rubrics
//   POST /api/sublevels/:sid/quiz                graded by code
//   POST /api/sublevels/:sid/review              lab answer → AI review
//   POST /api/sublevels/:sid/playground          run + coach a prompt
//
// Mounted in registerRoutes as: app.use(sublevelsRouter)

import { Router, type Request, type Response } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";

import { db } from "../db";
import { storage } from "../storage";
import { isAuthenticated } from "../replit_integrations/auth";
import { sublevelProgress, sublevels, type Sublevel } from "@shared/schema";
import { findBlock, isGating, isLevelUnlocked, sublevelSpec, toPublicSpec, type SublevelSpec } from "@shared/sublevel";
import { getUserId, getUserPlanTier } from "./_helpers";
import { MAX_SUBLEVELS, MAX_SUBLEVEL_BUDGET_CENTS, MAX_SUBLEVEL_BUILDS_PER_DAY, clampBudget, platformAiPaused, recordPlatformSpend } from "../lib/ai-limits";
import { refuseIfUnderAge } from "../lib/age-gate";
import { AiDeclinedError, generateSublevel, reviewLab, runPlayground } from "../sublevels/ai";

export const sublevelsRouter = Router();

/** AI calls one learner may make in one Sublevel. Stops a course being used as a free chatbot. */
export const MAX_AI_CALLS_PER_PLAYER = 40;
const currentPeriod = () => new Date().toISOString().slice(0, 7);

// ── Owner ─────────────────────────────────────────────────────────────

async function ownedStore(req: Request, res: Response, storeId: string) {
  const store = await storage.getStoreById(storeId);
  if (!store || store.ownerId !== getUserId(req)) {
    res.status(404).json({ message: "Not found" });
    return null;
  }
  return store;
}

async function ownedSublevel(req: Request, res: Response): Promise<Sublevel | null> {
  const [row] = await db.select().from(sublevels).where(and(eq(sublevels.id, req.params.sid as string), isNull(sublevels.deletedAt)));
  if (!row) { res.status(404).json({ message: "Not found" }); return null; }
  return (await ownedStore(req, res, row.storeId)) ? row : null;
}

sublevelsRouter.get("/api/stores/:id/sublevels", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res, req.params.id as string);
  if (!store) return;
  const rows = await db.select().from(sublevels).where(and(eq(sublevels.storeId, store.id), isNull(sublevels.deletedAt))).orderBy(desc(sublevels.createdAt));
  const ids = rows.map((r) => r.id);
  const players = ids.length === 0 ? [] : await db
    .select({ sublevelId: sublevelProgress.sublevelId, n: sql<number>`count(*)::int` })
    .from(sublevelProgress)
    .where(inArray(sublevelProgress.sublevelId, ids))
    .groupBy(sublevelProgress.sublevelId);
  const maxBudgetCents = MAX_SUBLEVEL_BUDGET_CENTS[await getUserPlanTier(getUserId(req))];
  res.json(rows.map((r) => ({
    id: r.id, title: r.title, description: r.description, status: r.status,
    levelCount: r.spec.levels.length,
    players: players.find((p) => p.sublevelId === r.id)?.n ?? 0,
    aiBudgetCents: Math.min(r.aiBudgetCents, maxBudgetCents),
    aiSpendMicros: r.aiSpendPeriod === currentPeriod() ? r.aiSpendMicros : 0,
    createdAt: r.createdAt,
  })));
});

// AI generation costs real money: cap it per user, per hour.
const generateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, max: 10,
  keyGenerator: (req) => (req as Request).sellisyUserId ?? "anon",
  message: { message: "You've built a lot of Sublevels this hour. Try again later." },
  standardHeaders: true, legacyHeaders: false,
});

const generateSchema = z.object({
  topic: z.string().trim().min(3).max(300),
  audience: z.string().trim().max(200).default(""),
  levelCount: z.number().int().min(2).max(8).default(4),
});

sublevelsRouter.post("/api/stores/:id/sublevels/generate", isAuthenticated, generateLimiter, async (req, res) => {
  const store = await ownedStore(req, res, req.params.id as string);
  if (!store) return;
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Tell us the topic (at least 3 characters)." });
  // Plan limits, counted in the database so they hold across restarts and
  // server instances (the in-memory limiter above is only a first line).
  const tier = await getUserPlanTier(getUserId(req));
  const existing = await db
    .select({ createdAt: sublevels.createdAt })
    .from(sublevels)
    .where(and(eq(sublevels.storeId, store.id), isNull(sublevels.deletedAt)));
  if (existing.length >= MAX_SUBLEVELS[tier]) {
    return res.status(403).json({ message: `Your plan includes up to ${MAX_SUBLEVELS[tier]} Sublevels. Upgrade to add more.` });
  }
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  if (existing.filter((r) => r.createdAt.getTime() > dayAgo).length >= MAX_SUBLEVEL_BUILDS_PER_DAY[tier]) {
    return res.status(429).json({ message: "You've reached today's AI build limit for your plan. Try again tomorrow." });
  }
  if (platformAiPaused()) return res.status(503).json({ message: "AI features are paused for today. Please try again tomorrow." });

  try {
    const built = await generateSublevel(parsed.data);
    recordPlatformSpend(built.micros);
    const [row] = await db.insert(sublevels).values({
      storeId: store.id, title: built.title, description: built.description, spec: built.spec,
      aiBudgetCents: Math.min(300, MAX_SUBLEVEL_BUDGET_CENTS[tier]),
    }).returning();
    res.status(201).json({ id: row.id });
  } catch (err) {
    if (err instanceof AiDeclinedError) recordPlatformSpend(err.micros);
    if (err instanceof AiDeclinedError) return res.status(422).json({ message: "The AI couldn't build a Sublevel for that topic. Try rephrasing it." });
    console.error("[sublevels] generate failed:", (err as Error).message);
    res.status(502).json({ message: "Building failed. Please try again." });
  }
});

sublevelsRouter.get("/api/sublevels/:sid", isAuthenticated, async (req, res) => {
  const row = await ownedSublevel(req, res);
  if (row) res.json(row);
});

const updateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(600).optional(),
  status: z.enum(["draft", "published"]).optional(),
  aiBudgetCents: z.number().int().min(0).max(100_000).optional(),
  spec: sublevelSpec.optional(),
});

sublevelsRouter.put("/api/sublevels/:sid", isAuthenticated, async (req, res) => {
  const row = await ownedSublevel(req, res);
  if (!row) return;
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid Sublevel", path: parsed.error.issues[0]?.path });
  }
  const data = { ...parsed.data };
  // The AI budget ceiling comes from the seller's plan, not from the request.
  if (data.aiBudgetCents != null) {
    data.aiBudgetCents = clampBudget(data.aiBudgetCents, MAX_SUBLEVEL_BUDGET_CENTS[await getUserPlanTier(getUserId(req))]);
  }
  // While published, the quizzes and tasks learners have already completed
  // must keep their ids, or their progress would silently re-lock.
  const staysPublished = (data.status ?? row.status) === "published" && row.status === "published";
  if (data.spec && staysPublished) {
    const kept = new Set(data.spec.levels.flatMap((l) => l.blocks.filter(isGating).map((b) => b.id)));
    const removed = row.spec.levels.flatMap((l) => l.blocks.filter(isGating)).filter((b) => !kept.has(b.id));
    if (removed.length > 0) {
      return res.status(409).json({ message: "Unpublish this Sublevel before removing a quiz or task, so learners' progress isn't broken." });
    }
  }
  const [updated] = await db.update(sublevels).set({ ...data, updatedAt: new Date() }).where(eq(sublevels.id, row.id)).returning();
  res.json(updated);
});

// ── Player ────────────────────────────────────────────────────────────

const playerKey = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

// Per-IP ceilings. The AI endpoints are also guarded by the per-learner cap
// and the Sublevel's budget below; a learner id is chosen by the browser, so
// it is NOT a security boundary — the budget reservation is.
const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, max: 30,
  message: { message: "You're going fast. Take a short break and try again." },
  standardHeaders: true, legacyHeaders: false,
});
const playLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, max: 240,
  message: { message: "Too many requests. Please slow down." },
  standardHeaders: true, legacyHeaders: false,
});

async function publishedSublevel(req: Request, res: Response): Promise<Sublevel | null> {
  const [row] = await db.select().from(sublevels).where(and(eq(sublevels.id, req.params.sid as string), isNull(sublevels.deletedAt)));
  if (!row || row.status !== "published") { res.status(404).json({ message: "This Sublevel isn't available." }); return null; }
  return row;
}

/** Create-or-fetch a learner's progress row. Only called from POST actions. */
export async function getProgress(sublevelId: string, key: string) {
  const [row] = await db
    .insert(sublevelProgress)
    .values({ sublevelId, playerKey: key })
    .onConflictDoUpdate({ target: [sublevelProgress.sublevelId, sublevelProgress.playerKey], set: { updatedAt: new Date() } })
    .returning();
  return row;
}

/** Atomic append: two completions landing at once can't overwrite each other. */
export async function markCompleted(progressId: string, blockId: string): Promise<string[]> {
  const [row] = await db
    .update(sublevelProgress)
    .set({
      completed: sql`CASE WHEN ${sublevelProgress.completed} @> ${JSON.stringify([blockId])}::jsonb THEN ${sublevelProgress.completed} ELSE ${sublevelProgress.completed} || ${JSON.stringify([blockId])}::jsonb END`,
      updatedAt: new Date(),
    })
    .where(eq(sublevelProgress.id, progressId))
    .returning({ completed: sublevelProgress.completed });
  return row?.completed ?? [];
}

sublevelsRouter.get("/api/sublevels/:sid/play", playLimiter, async (req, res) => {
  const row = await publishedSublevel(req, res);
  if (!row) return;
  const key = playerKey.safeParse(req.query.player);
  if (!key.success) return res.status(400).json({ message: "Missing player id" });
  // Read-only: a GET never creates a row, so the table can't be grown by
  // requesting this URL with made-up ids.
  const [progress] = await db
    .select()
    .from(sublevelProgress)
    .where(and(eq(sublevelProgress.sublevelId, row.id), eq(sublevelProgress.playerKey, key.data)));
  const store = await storage.getStoreById(row.storeId);
  res.json({
    id: row.id, title: row.title, description: row.description,
    storeName: store?.name ?? "", storeSlug: store?.slug ?? "",
    spec: toPublicSpec(row.spec),
    completed: progress?.completed ?? [],
    aiCallsLeft: Math.max(0, MAX_AI_CALLS_PER_PLAYER - (progress?.aiCalls ?? 0)),
  });
});

/** Shared guards for a block action: valid player, block exists, right type, level unlocked. */
async function blockContext<T extends "quiz" | "lab" | "playground">(req: Request, res: Response, row: Sublevel, type: T) {
  const base = z.object({ player: playerKey, blockId: z.string().max(40) }).safeParse(req.body);
  if (!base.success) { res.status(400).json({ message: "Invalid request" }); return null; }
  const found = findBlock(row.spec as SublevelSpec, base.data.blockId);
  if (!found || found.block.type !== type) { res.status(404).json({ message: "Block not found" }); return null; }
  const progress = await getProgress(row.id, base.data.player);
  if (!isLevelUnlocked(row.spec, found.levelIndex, new Set(progress.completed))) {
    res.status(403).json({ message: "Finish the earlier levels first." });
    return null;
  }
  return { block: found.block as Extract<SublevelSpec["levels"][number]["blocks"][number], { type: T }>, progress };
}

sublevelsRouter.post("/api/sublevels/:sid/quiz", playLimiter, async (req, res) => {
  const row = await publishedSublevel(req, res);
  if (!row) return;
  const ctx = await blockContext(req, res, row, "quiz");
  if (!ctx) return;
  const choice = z.number().int().min(0).safeParse(req.body?.choice);
  if (!choice.success) return res.status(400).json({ message: "Pick an answer." });
  const correct = choice.data === ctx.block.answerIndex;
  // The explanation is only revealed with a correct answer, so it can't be
  // used to read off the solution.
  const completed = correct ? await markCompleted(ctx.progress.id, ctx.block.id) : ctx.progress.completed;
  res.json({ correct, explanation: correct ? ctx.block.explanation : "", completed });
});

// What one AI call is assumed to cost when it is reserved, in micro-dollars.
// The real cost replaces it once the call returns.
const RESERVE_MICROS = 20_000;

/**
 * Reserve one AI call. Both checks are single atomic UPDATEs, so parallel
 * requests cannot slip past either limit:
 *   - the Sublevel's monthly AI budget (set by the creator, capped by plan)
 *   - the learner's own cap (MAX_AI_CALLS_PER_PLAYER)
 * Returns an error message, or null when the call may proceed.
 */
export async function reserveAiCall(row: Sublevel, progressId: string): Promise<string | null> {
  if (platformAiPaused()) return "AI feedback is paused for today. Please try again tomorrow.";
  const period = currentPeriod();
  const spent = sql`(CASE WHEN ${sublevels.aiSpendPeriod} = ${period} THEN ${sublevels.aiSpendMicros} ELSE 0 END)`;
  const budget = await db
    .update(sublevels)
    .set({ aiSpendPeriod: period, aiSpendMicros: sql`${spent} + ${RESERVE_MICROS}` })
    .where(and(eq(sublevels.id, row.id), sql`${spent} + ${RESERVE_MICROS} <= ${sublevels.aiBudgetCents} * 10000`))
    .returning({ id: sublevels.id });
  if (budget.length === 0) return "AI feedback for this Sublevel is paused until next month.";

  const claimed = await db
    .update(sublevelProgress)
    .set({ aiCalls: sql`${sublevelProgress.aiCalls} + 1` })
    .where(and(eq(sublevelProgress.id, progressId), sql`${sublevelProgress.aiCalls} < ${MAX_AI_CALLS_PER_PLAYER}`))
    .returning({ id: sublevelProgress.id });
  if (claimed.length === 0) {
    await settleSpend(row.id, 0); // give the reservation back
    return "You've used all the AI feedback included with this Sublevel.";
  }
  return null;
}

/** Replace the reservation with what the call really cost. */
export async function settleSpend(sublevelId: string, actualMicros: number) {
  recordPlatformSpend(actualMicros);
  await db
    .update(sublevels)
    .set({ aiSpendMicros: sql`greatest(${sublevels.aiSpendMicros} - ${RESERVE_MICROS} + ${Math.round(actualMicros)}, 0)` })
    .where(eq(sublevels.id, sublevelId));
}

/** The learner should not lose one of their reviews to an outage. */
export async function refundPlayerCall(progressId: string) {
  await db.update(sublevelProgress).set({ aiCalls: sql`greatest(${sublevelProgress.aiCalls} - 1, 0)` }).where(eq(sublevelProgress.id, progressId));
}

async function callsLeft(progressId: string): Promise<number> {
  const [p] = await db.select({ aiCalls: sublevelProgress.aiCalls }).from(sublevelProgress).where(eq(sublevelProgress.id, progressId));
  return Math.max(0, MAX_AI_CALLS_PER_PLAYER - (p?.aiCalls ?? 0));
}

/** After a failed AI call: settle the money actually spent, refund the learner. */
async function aiFailure(res: Response, err: unknown, sublevelId: string, progressId: string) {
  const declined = err instanceof AiDeclinedError;
  await settleSpend(sublevelId, declined ? err.micros : 0).catch(() => {});
  await refundPlayerCall(progressId).catch(() => {});
  const aiCallsLeft = await callsLeft(progressId).catch(() => 0);
  if (declined) return res.status(422).json({ message: "The AI couldn't respond to that. Try rewording it.", aiCallsLeft });
  console.error("[sublevels] AI call failed:", (err as Error).message);
  return res.status(502).json({ message: "The AI is unavailable right now. Please try again.", aiCallsLeft });
}

sublevelsRouter.post("/api/sublevels/:sid/review", aiLimiter, async (req, res) => {
  // Free text can contain personal information: same age screen as elsewhere.
  if (refuseIfUnderAge(req.body, res)) return;
  const row = await publishedSublevel(req, res);
  if (!row) return;
  const ctx = await blockContext(req, res, row, "lab");
  if (!ctx) return;
  const submission = z.string().trim().min(10).max(4000).safeParse(req.body?.submission);
  if (!submission.success) return res.status(400).json({ message: "Write at least a sentence or two (4,000 characters max)." });
  const blocked = await reserveAiCall(row, ctx.progress.id);
  if (blocked) return res.status(429).json({ message: blocked, aiCallsLeft: await callsLeft(ctx.progress.id) });
  try {
    const { review, micros } = await reviewLab({ task: ctx.block.task, rubric: ctx.block.rubric, submission: submission.data });
    await settleSpend(row.id, micros);
    const completed = review.passed ? await markCompleted(ctx.progress.id, ctx.block.id) : ctx.progress.completed;
    res.json({ review, completed, aiCallsLeft: await callsLeft(ctx.progress.id) });
  } catch (err) {
    await aiFailure(res, err, row.id, ctx.progress.id);
  }
});

sublevelsRouter.post("/api/sublevels/:sid/playground", aiLimiter, async (req, res) => {
  if (refuseIfUnderAge(req.body, res)) return;
  const row = await publishedSublevel(req, res);
  if (!row) return;
  const ctx = await blockContext(req, res, row, "playground");
  if (!ctx) return;
  const prompt = z.string().trim().min(5).max(2000).safeParse(req.body?.prompt);
  if (!prompt.success) return res.status(400).json({ message: "Write a prompt first (2,000 characters max)." });
  const blocked = await reserveAiCall(row, ctx.progress.id);
  if (blocked) return res.status(429).json({ message: blocked, aiCallsLeft: await callsLeft(ctx.progress.id) });
  try {
    const { result, micros } = await runPlayground({ instructions: ctx.block.instructions, goal: ctx.block.goal, prompt: prompt.data });
    await settleSpend(row.id, micros);
    res.json({ ...result, aiCallsLeft: await callsLeft(ctx.progress.id) });
  } catch (err) {
    await aiFailure(res, err, row.id, ctx.progress.id);
  }
});
