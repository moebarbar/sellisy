// Social connections and the finder agent's pins.
//
// Owner (authenticated, store-scoped):
//   GET    /api/stores/:id/social                       connection state + recent pins
//   POST   /api/stores/:id/social/pinterest/connect     → { url } to send the browser to
//   GET    /api/stores/:id/social/pinterest/boards      boards to choose from
//   PUT    /api/stores/:id/social/pinterest/board       choose the board pins go to
//   DELETE /api/stores/:id/social/pinterest             disconnect
//   POST   /api/stores/:id/agents/finder/run            draft pins now
//
// Pinterest redirects the browser back to:
//   GET    /api/social/pinterest/callback
//
// Mounted in registerRoutes as: app.use(socialRouter)

import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { and, eq } from "drizzle-orm";

import { db } from "../db";
import { storage } from "../storage";
import { isAuthenticated } from "../replit_integrations/auth";
import { agents, socialAccounts } from "@shared/schema";
import { getUserId } from "./_helpers";
import { ownedStore } from "./agents";
import { isImageGenConfigured } from "../ai/image-gen";
import {
  authorizeUrl, exchangeCode, getAccountName, isPinterestConfigured, listBoards, makeOAuthState, pinUrl, readOAuthState,
} from "../social/pinterest";
import {
  accessTokenFor, disconnectPinterest, getPinterestAccount, MAX_PER_WEEK, planPins, recentPins, savePinterestConnection,
} from "../social/pins";

export const socialRouter = Router();

socialRouter.get("/api/stores/:id/social", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const account = await getPinterestAccount(store.id);
  const connected = !!account && account.status !== "disconnected" && !!account.accessTokenEnc;
  res.json({
    imagesConfigured: isImageGenConfigured(),
    maxPerWeek: MAX_PER_WEEK,
    pinterest: {
      configured: isPinterestConfigured(),
      connected,
      // Tokens are never sent to the browser.
      accountName: connected ? account!.accountName : null,
      boardId: connected ? account!.boardId : null,
      boardName: connected ? account!.boardName : null,
      needsReconnect: account?.status === "needs_reconnect",
    },
    pins: (await recentPins(store.id)).map((p) => ({ ...p, url: p.externalId ? pinUrl(p.externalId) : null })),
  });
});

socialRouter.post("/api/stores/:id/social/pinterest/connect", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  if (!isPinterestConfigured()) return res.status(503).json({ message: "Pinterest is not set up on this platform yet." });
  res.json({ url: authorizeUrl(makeOAuthState(store.id, getUserId(req))) });
});

// Pinterest sends the browser here after the owner approves (or declines).
// The signed state says which store and which user started the flow; it is
// the proof of intent, so this route does not depend on session cookies.
const callbackLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
socialRouter.get("/api/social/pinterest/callback", callbackLimiter, async (req, res) => {
  const back = (outcome: string) => res.redirect(`/dashboard/agents?pinterest=${outcome}`);
  try {
    const state = readOAuthState(String(req.query.state ?? ""));
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!state || !code || code.length > 2000) return back("failed");

    const store = await storage.getStoreById(state.storeId);
    if (!store || store.ownerId !== state.userId) return back("failed");

    const tokens = await exchangeCode(code);
    const name = await getAccountName(tokens.accessToken).catch(() => null);
    await savePinterestConnection(store.id, tokens, name);
    back("connected");
  } catch (err) {
    console.error("[social] Pinterest connect failed:", (err as Error).message);
    back("failed");
  }
});

socialRouter.get("/api/stores/:id/social/pinterest/boards", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const account = await getPinterestAccount(store.id);
  if (!account?.accessTokenEnc || account.status !== "active") return res.status(409).json({ message: "Connect Pinterest first." });
  try {
    res.json(await listBoards(await accessTokenFor(account)));
  } catch (err) {
    console.error("[social] could not list boards:", (err as Error).message);
    res.status(502).json({ message: "Pinterest did not answer. Try again, or reconnect your account." });
  }
});

const boardSchema = z.object({ boardId: z.string().regex(/^\d{1,40}$/) });
socialRouter.put("/api/stores/:id/social/pinterest/board", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const parsed = boardSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Choose a board." });
  const account = await getPinterestAccount(store.id);
  if (!account?.accessTokenEnc || account.status !== "active") return res.status(409).json({ message: "Connect Pinterest first." });
  try {
    // The board must be one of THIS account's boards; its name comes from Pinterest, not the request.
    const board = (await listBoards(await accessTokenFor(account))).find((b) => b.id === parsed.data.boardId);
    if (!board) return res.status(400).json({ message: "That board is not in your Pinterest account." });
    await db.update(socialAccounts).set({ boardId: board.id, boardName: board.name.slice(0, 200), updatedAt: new Date() }).where(eq(socialAccounts.id, account.id));
    res.json({ boardId: board.id, boardName: board.name });
  } catch (err) {
    console.error("[social] could not set board:", (err as Error).message);
    res.status(502).json({ message: "Pinterest did not answer. Try again." });
  }
});

socialRouter.delete("/api/stores/:id/social/pinterest", isAuthenticated, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  await disconnectPinterest(store.id);
  res.json({ ok: true });
});

// The owner's "make pins now" button. Each pin costs an image, so this is
// rate-limited here and capped per week in planPins.
const finderRunLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 6, standardHeaders: true, legacyHeaders: false, message: { message: "Please wait a while before running it again." } });
socialRouter.post("/api/stores/:id/agents/finder/run", isAuthenticated, finderRunLimiter, async (req, res) => {
  const store = await ownedStore(req, res);
  if (!store) return;
  const [finder] = await db.select().from(agents).where(and(eq(agents.storeId, store.id), eq(agents.kind, "finder"), eq(agents.enabled, true)));
  if (!finder) return res.status(409).json({ message: "Turn the finder agent on first." });
  if (!isImageGenConfigured()) return res.status(503).json({ message: "Image generation is not set up on this platform yet." });
  res.json(await planPins(store.id, 2));
});
