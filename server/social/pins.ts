import { randomUUID } from "crypto";
import { and, eq, gte, inArray, ne, sql } from "drizzle-orm";
import { db } from "../db";
import { storage } from "../storage";
import { agentRuns, agents, socialAccounts, socialPosts, type SocialAccount, type SocialPost } from "@shared/schema";
import { decryptToken, encryptToken } from "../crypto/token-encryption";
import { storePublicUrl } from "../lib/store-url";
import { getPublicUrl, isR2Available, putObject } from "../r2Storage";
import { buildPinImagePrompt, generateImage, ImageGenError, isImageGenConfigured } from "../ai/image-gen";
import { emitAgentEvent } from "../agents/events";
import { createPin, PinterestError, refreshTokens, type PinterestTokens } from "./pinterest";

// Pinterest pins made by the finder agent: planning which product gets a pin,
// drafting it (text from Claude, image from Gemini), and publishing it once
// the owner approves.
//
// Limits, enforced here:
//   - at most MAX_PER_WEEK drafts per store in any 7 days (each costs an image)
//   - one pin per product every PRODUCT_GAP_DAYS days
//   - one draft per agent run
//   - nothing is published without the owner's approval

export const PIN_TRIGGER = "social.pin_due";
export const MAX_PER_WEEK = 5;
export const PRODUCT_GAP_DAYS = 14;

const baseUrl = () => process.env.APP_URL || "https://sellisy.com";
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

// ── Connection ──────────────────────────────────────────────────────────

export async function getPinterestAccount(storeId: string): Promise<SocialAccount | null> {
  const [row] = await db.select().from(socialAccounts).where(and(eq(socialAccounts.storeId, storeId), eq(socialAccounts.platform, "pinterest")));
  return row ?? null;
}

export const isPostable = (a: SocialAccount | null): a is SocialAccount =>
  !!a && a.status === "active" && !!a.accessTokenEnc && !!a.boardId;

export async function savePinterestConnection(storeId: string, tokens: PinterestTokens, accountName: string | null): Promise<void> {
  const values = {
    accountName,
    accessTokenEnc: encryptToken(tokens.accessToken),
    refreshTokenEnc: tokens.refreshToken ? encryptToken(tokens.refreshToken) : null,
    accessExpiresAt: tokens.accessExpiresAt,
    refreshExpiresAt: tokens.refreshExpiresAt,
    scope: tokens.scope,
    status: "active",
    updatedAt: new Date(),
  };
  await db
    .insert(socialAccounts)
    .values({ storeId, platform: "pinterest", ...values })
    // A re-connect may be a different Pinterest account: the old board no
    // longer applies, so it is cleared and the owner picks again.
    .onConflictDoUpdate({ target: [socialAccounts.storeId, socialAccounts.platform], set: { ...values, boardId: null, boardName: null } });
}

export async function disconnectPinterest(storeId: string): Promise<void> {
  await db
    .update(socialAccounts)
    .set({ status: "disconnected", accessTokenEnc: null, refreshTokenEnc: null, boardId: null, boardName: null, updatedAt: new Date() })
    .where(and(eq(socialAccounts.storeId, storeId), eq(socialAccounts.platform, "pinterest")));
}

/** A working access token, refreshed first when it is about to expire. */
export async function accessTokenFor(account: SocialAccount, fetchImpl: typeof fetch = fetch): Promise<string> {
  if (!account.accessTokenEnc) throw new PinterestError("Pinterest is not connected.", 401);
  const expiresSoon = !account.accessExpiresAt || account.accessExpiresAt.getTime() < Date.now() + 5 * 60 * 1000;
  if (!expiresSoon) return decryptToken(account.accessTokenEnc);
  if (!account.refreshTokenEnc) throw new PinterestError("The Pinterest connection has expired.", 401);

  const fresh = await refreshTokens(decryptToken(account.refreshTokenEnc), fetchImpl);
  await db
    .update(socialAccounts)
    .set({
      accessTokenEnc: encryptToken(fresh.accessToken),
      // Pinterest may or may not rotate the refresh token; keep the old one if not.
      ...(fresh.refreshToken ? { refreshTokenEnc: encryptToken(fresh.refreshToken), refreshExpiresAt: fresh.refreshExpiresAt } : {}),
      accessExpiresAt: fresh.accessExpiresAt,
      updatedAt: new Date(),
    })
    .where(eq(socialAccounts.id, account.id));
  return fresh.accessToken;
}

async function markNeedsReconnect(accountId: string) {
  await db.update(socialAccounts).set({ status: "needs_reconnect", updatedAt: new Date() }).where(eq(socialAccounts.id, accountId));
}

// ── Products ────────────────────────────────────────────────────────────

export interface PinnableProduct { id: string; title: string; price: string; url: string; summary: string }

export async function getPinnableProduct(storeId: string, productId: string): Promise<PinnableProduct | null> {
  const store = await storage.getStoreById(storeId);
  if (!store) return null;
  const product = (await storage.getPublishedStoreProducts(storeId)).find((p) => p.id === productId);
  if (!product) return null;
  return {
    id: product.id,
    title: product.title,
    price: money(product.priceCents),
    // Tagged so visits and orders from pins can be told apart from other traffic.
    url: `${storePublicUrl(store, baseUrl(), `/product/${product.id}`)}?utm_source=pinterest&utm_medium=social&utm_campaign=finder`,
    summary: (product.tagline || product.description || "").replace(/\s+/g, " ").slice(0, 600),
  };
}

// ── Drafting ────────────────────────────────────────────────────────────

export type DraftResult =
  | { status: "ok"; id: string; imageUrl: string }
  | { status: "unavailable" | "invalid_product" | "already_drafted" | "weekly_limit" | "image_failed"; message: string };

const weekAgo = (now: Date) => new Date(now.getTime() - 7 * 86_400_000);

async function draftsThisWeek(storeId: string, now: Date): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(socialPosts)
    .where(and(eq(socialPosts.storeId, storeId), gte(socialPosts.createdAt, weekAgo(now))));
  return row?.n ?? 0;
}

export async function createPinDraft(
  p: { storeId: string; runId: string; productId: string; title: string; description: string; altText: string; imageIdea: string },
  io: { generate?: typeof generateImage; put?: typeof putObject; now?: Date } = {},
): Promise<DraftResult> {
  const now = io.now ?? new Date();
  if (!isImageGenConfigured() && !io.generate) return { status: "unavailable", message: "Image generation is not set up on this platform yet." };
  if (!isR2Available() && !io.put) return { status: "unavailable", message: "File storage is not set up on this platform yet." };

  const product = await getPinnableProduct(p.storeId, p.productId);
  if (!product) return { status: "invalid_product", message: "That product is not published in this store." };

  // One image per run, and a weekly ceiling per store: both cap what a
  // misbehaving run could spend on images.
  const [mine] = await db.select({ n: sql<number>`count(*)::int` }).from(socialPosts).where(eq(socialPosts.runId, p.runId));
  if ((mine?.n ?? 0) > 0) return { status: "already_drafted", message: "This run has already drafted its pin." };
  if ((await draftsThisWeek(p.storeId, now)) >= MAX_PER_WEEK) {
    return { status: "weekly_limit", message: `This store has reached its limit of ${MAX_PER_WEEK} pins in 7 days.` };
  }

  const prompt = buildPinImagePrompt(p.imageIdea);
  let image;
  try {
    image = await (io.generate ?? generateImage)({ prompt, aspectRatio: "3:4" });
  } catch (err) {
    const message = err instanceof ImageGenError ? err.message : "The image could not be generated.";
    return { status: "image_failed", message };
  }

  // Written once under a random name and never overwritten or deleted.
  const key = `social/${p.storeId}/${randomUUID()}.${image.mimeType === "image/png" ? "png" : "jpg"}`;
  await (io.put ?? putObject)(key, image.data, image.mimeType);
  const imageUrl = getPublicUrl(key);

  const [row] = await db
    .insert(socialPosts)
    .values({
      storeId: p.storeId,
      platform: "pinterest",
      productId: product.id,
      runId: p.runId,
      title: p.title,
      description: p.description,
      altText: p.altText || null,
      link: product.url,
      imageKey: key,
      imageUrl,
      imagePrompt: prompt,
      imageModel: image.model,
      imageCostMicros: image.costMicros,
    })
    .returning({ id: socialPosts.id });
  return { status: "ok", id: row.id, imageUrl };
}

export async function getPinDraft(storeId: string, pinId: string): Promise<(SocialPost & { boardName: string | null }) | null> {
  const [post] = await db
    .select()
    .from(socialPosts)
    .where(and(eq(socialPosts.id, pinId), eq(socialPosts.storeId, storeId), eq(socialPosts.status, "draft")));
  if (!post) return null;
  const account = await getPinterestAccount(storeId);
  return { ...post, boardName: isPostable(account) ? account.boardName : null };
}

/** The owner said no, or the run ended without submitting it. */
export async function closePinDraft(storeId: string, pinId: string, note: string): Promise<void> {
  await db
    .update(socialPosts)
    .set({ status: "rejected", error: note.slice(0, 300) })
    .where(and(eq(socialPosts.id, pinId), eq(socialPosts.storeId, storeId), eq(socialPosts.status, "draft")));
}

export async function closeRunDrafts(runId: string, note: string): Promise<void> {
  await db
    .update(socialPosts)
    .set({ status: "rejected", error: note.slice(0, 300) })
    .where(and(eq(socialPosts.runId, runId), eq(socialPosts.status, "draft")));
}

/** Image spend of one run, added to its text cost for the monthly budget. */
export async function runImageCostMicros(runId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${socialPosts.imageCostMicros}), 0)::int` })
    .from(socialPosts)
    .where(eq(socialPosts.runId, runId));
  return row?.total ?? 0;
}

// ── Publishing ──────────────────────────────────────────────────────────

export type PublishResult =
  | { status: "posted"; externalId: string }
  | { status: "not_found" | "not_connected" | "failed"; message: string };

export async function publishPin(storeId: string, pinId: string, fetchImpl: typeof fetch = fetch): Promise<PublishResult> {
  // Atomic claim: a double click or two tabs can only publish once.
  const [post] = await db
    .update(socialPosts)
    .set({ status: "posting" })
    .where(and(eq(socialPosts.id, pinId), eq(socialPosts.storeId, storeId), eq(socialPosts.status, "draft")))
    .returning();
  if (!post) return { status: "not_found", message: "This pin was already handled or no longer exists." };

  const account = await getPinterestAccount(storeId);
  if (!isPostable(account)) {
    const message = "Pinterest is not connected, or no board is chosen. Nothing was posted.";
    await db.update(socialPosts).set({ status: "failed", error: message }).where(eq(socialPosts.id, post.id));
    return { status: "not_connected", message };
  }

  try {
    const token = await accessTokenFor(account, fetchImpl);
    const pin = await createPin(
      token,
      { boardId: account.boardId!, title: post.title, description: post.description, altText: post.altText, link: post.link, imageUrl: post.imageUrl },
      fetchImpl,
    );
    await db.update(socialPosts).set({ status: "posted", externalId: pin.id, postedAt: new Date(), error: null }).where(eq(socialPosts.id, post.id));
    return { status: "posted", externalId: pin.id };
  } catch (err) {
    const message = (err as Error).message.slice(0, 300);
    if (err instanceof PinterestError && err.needsReconnect) await markNeedsReconnect(account.id);
    await db.update(socialPosts).set({ status: "failed", error: message }).where(eq(socialPosts.id, post.id));
    return { status: "failed", message: `Pinterest did not accept the pin: ${message}` };
  }
}

// ── Planning ────────────────────────────────────────────────────────────

/**
 * Pick the products that should get a pin now and wake the finder agent for
 * each. Never-pinned products come first, then the ones pinned longest ago.
 */
export async function planPins(
  storeId: string,
  limit = 1,
  now = new Date(),
  emit: (storeId: string, type: string, ref: string) => Promise<void> = emitAgentEvent,
): Promise<{ planned: number; reason?: "not_connected" | "weekly_limit" | "nothing_due" }> {
  if (!isPostable(await getPinterestAccount(storeId))) return { planned: 0, reason: "not_connected" };

  const room = MAX_PER_WEEK - (await draftsThisWeek(storeId, now));
  if (room <= 0) return { planned: 0, reason: "weekly_limit" };

  const products = await storage.getPublishedStoreProducts(storeId);
  if (products.length === 0) return { planned: 0, reason: "nothing_due" };

  // Latest pin per product, ignoring ones that failed or were turned down.
  const posts = await db
    .select({ productId: socialPosts.productId, last: sql<string>`max(${socialPosts.createdAt})` })
    .from(socialPosts)
    .where(and(eq(socialPosts.storeId, storeId), inArray(socialPosts.status, ["draft", "posting", "posted"])))
    .groupBy(socialPosts.productId);
  const lastPinned = new Map(posts.map((p) => [p.productId, new Date(p.last).getTime()]));

  // Runs already on their way (a second click, or the daily job overlapping).
  const inFlight = await db
    .select({ ref: agentRuns.triggerRef })
    .from(agentRuns)
    .where(and(eq(agentRuns.storeId, storeId), eq(agentRuns.triggerType, PIN_TRIGGER), inArray(agentRuns.status, ["queued", "running"])));
  const busy = new Set(inFlight.map((r) => r.ref));

  const gapStart = now.getTime() - PRODUCT_GAP_DAYS * 86_400_000;
  const due = products
    .filter((p) => !busy.has(p.id) && (lastPinned.get(p.id) ?? 0) < gapStart)
    .sort((a, b) => (lastPinned.get(a.id) ?? 0) - (lastPinned.get(b.id) ?? 0))
    .slice(0, Math.min(limit, room - busy.size));

  for (const product of due) await emit(storeId, PIN_TRIGGER, product.id);
  return due.length > 0 ? { planned: due.length } : { planned: 0, reason: "nothing_due" };
}

/** The scheduled job: one pin for every store whose finder agent is on. */
export async function runPinSweep(now = new Date()): Promise<{ stores: number; planned: number }> {
  const enabled = await db.select({ storeId: agents.storeId }).from(agents).where(and(eq(agents.kind, "finder"), eq(agents.enabled, true)));
  let planned = 0;
  for (const { storeId } of enabled) {
    try {
      planned += (await planPins(storeId, 1, now)).planned;
    } catch (err) {
      console.error(`[finder] sweep failed for store ${storeId}:`, (err as Error).message);
    }
  }
  return { stores: enabled.length, planned };
}

/** Recent pins for the dashboard, newest first. Rejected drafts are left out. */
export async function recentPins(storeId: string) {
  return db
    .select({
      id: socialPosts.id, title: socialPosts.title, imageUrl: socialPosts.imageUrl, link: socialPosts.link,
      status: socialPosts.status, externalId: socialPosts.externalId, error: socialPosts.error,
      createdAt: socialPosts.createdAt, postedAt: socialPosts.postedAt,
    })
    .from(socialPosts)
    .where(and(eq(socialPosts.storeId, storeId), ne(socialPosts.status, "rejected")))
    .orderBy(sql`${socialPosts.createdAt} desc`)
    .limit(12);
}
