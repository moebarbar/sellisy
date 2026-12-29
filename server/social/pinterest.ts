import { createHmac, timingSafeEqual } from "crypto";
import { getLinkSecret } from "../crypto/link-secret";

// Pinterest API v5 client: connect an account (OAuth), list boards, create a
// pin. Field names and limits follow Pinterest's published API description
// (github.com/pinterest/api-description, v5/openapi.yaml).
//
//   PINTEREST_APP_ID / PINTEREST_APP_SECRET   from the Pinterest developer app
//   PINTEREST_API_BASE   default https://api.pinterest.com/v5
//                        Under Trial access set https://api-sandbox.pinterest.com/v5
//
// Redirect URI to register in the Pinterest app:
//   {APP_URL}/api/social/pinterest/callback

const API_BASE = () => (process.env.PINTEREST_API_BASE || "https://api.pinterest.com/v5").replace(/\/$/, "");
const AUTHORIZE_URL = "https://www.pinterest.com/oauth/";
export const PINTEREST_SCOPES = ["user_accounts:read", "boards:read", "pins:read", "pins:write"];

export const PIN_LIMITS = { title: 100, description: 800, altText: 500, link: 2048 } as const;

export const isPinterestConfigured = () => !!(process.env.PINTEREST_APP_ID && process.env.PINTEREST_APP_SECRET);

export const pinterestRedirectUri = () =>
  `${(process.env.APP_URL || "https://sellisy.com").replace(/\/$/, "")}/api/social/pinterest/callback`;

export class PinterestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
  /** The stored token no longer works: the owner has to connect again. */
  get needsReconnect() {
    return this.status === 401;
  }
}

// ── OAuth state ─────────────────────────────────────────────────────────
//
// The callback arrives without our session guarantees, so the state itself
// says which store and which signed-in user started the flow, and is signed
// so it cannot be forged or replayed after ten minutes.

const sign = (payload: string) => createHmac("sha256", getLinkSecret("social-oauth")).update(payload).digest("base64url");

export function makeOAuthState(storeId: string, userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ s: storeId, u: userId, e: now + 10 * 60 * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readOAuthState(state: string, now = Date.now()): { storeId: string; userId: string } | null {
  const [payload, mac] = state.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { s, u, e } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof s !== "string" || typeof u !== "string" || typeof e !== "number" || e < now) return null;
    return { storeId: s, userId: u };
  } catch {
    return null;
  }
}

export function authorizeUrl(state: string): string {
  const q = new URLSearchParams({
    client_id: process.env.PINTEREST_APP_ID || "",
    redirect_uri: pinterestRedirectUri(),
    response_type: "code",
    scope: PINTEREST_SCOPES.join(","),
    state,
  });
  return `${AUTHORIZE_URL}?${q}`;
}

// ── HTTP ────────────────────────────────────────────────────────────────

async function readError(res: Response): Promise<PinterestError> {
  const text = await res.text().catch(() => "");
  let message = text.slice(0, 300);
  try {
    message = String(JSON.parse(text)?.message ?? message).slice(0, 300);
  } catch { /* not JSON */ }
  return new PinterestError(message || `Pinterest answered ${res.status}`, res.status);
}

export interface PinterestTokens {
  accessToken: string;
  refreshToken: string | null;
  accessExpiresAt: Date;
  refreshExpiresAt: Date | null;
  scope: string | null;
}

async function tokenRequest(fields: Record<string, string>, fetchImpl: typeof fetch): Promise<PinterestTokens> {
  const basic = Buffer.from(`${process.env.PINTEREST_APP_ID}:${process.env.PINTEREST_APP_SECRET}`).toString("base64");
  const res = await fetchImpl(`${API_BASE()}/oauth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw await readError(res);
  const j = (await res.json()) as Record<string, any>;
  if (typeof j.access_token !== "string") throw new PinterestError("Pinterest did not return an access token.", 502);
  const now = Date.now();
  return {
    accessToken: j.access_token,
    refreshToken: typeof j.refresh_token === "string" ? j.refresh_token : null,
    accessExpiresAt: new Date(now + (Number(j.expires_in) || 0) * 1000),
    refreshExpiresAt: j.refresh_token_expires_in ? new Date(now + Number(j.refresh_token_expires_in) * 1000) : null,
    scope: typeof j.scope === "string" ? j.scope : null,
  };
}

export const exchangeCode = (code: string, fetchImpl: typeof fetch = fetch) =>
  tokenRequest({ grant_type: "authorization_code", code, redirect_uri: pinterestRedirectUri() }, fetchImpl);

export const refreshTokens = (refreshToken: string, fetchImpl: typeof fetch = fetch) =>
  tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken }, fetchImpl);

async function api<T>(accessToken: string, path: string, init: RequestInit, fetchImpl: typeof fetch): Promise<T> {
  const res = await fetchImpl(`${API_BASE()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as T;
}

export async function getAccountName(accessToken: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const j = await api<{ username?: string }>(accessToken, "/user_account", { method: "GET" }, fetchImpl);
  return j.username ?? null;
}

export interface PinterestBoard { id: string; name: string; privacy: string }

/** The account's boards (first 100; enough for a picker). */
export async function listBoards(accessToken: string, fetchImpl: typeof fetch = fetch): Promise<PinterestBoard[]> {
  const j = await api<{ items?: { id: string; name: string; privacy?: string }[] }>(accessToken, "/boards?page_size=100", { method: "GET" }, fetchImpl);
  return (j.items ?? []).map((b) => ({ id: String(b.id), name: b.name, privacy: b.privacy ?? "PUBLIC" }));
}

export interface PinInput {
  boardId: string;
  title: string;
  description: string;
  altText?: string | null;
  link: string;
  imageUrl: string;
}

/** The exact JSON body sent to POST /pins. Exported for tests. */
export function pinBody(pin: PinInput) {
  return {
    board_id: pin.boardId,
    title: pin.title.slice(0, PIN_LIMITS.title),
    description: pin.description.slice(0, PIN_LIMITS.description),
    ...(pin.altText ? { alt_text: pin.altText.slice(0, PIN_LIMITS.altText) } : {}),
    link: pin.link.slice(0, PIN_LIMITS.link),
    media_source: { source_type: "image_url", url: pin.imageUrl },
    // The image is AI-generated: declare it, as Pinterest asks creators to.
    ai_disclosures: { values: ["AI_MODIFIED"] },
  };
}

export async function createPin(accessToken: string, pin: PinInput, fetchImpl: typeof fetch = fetch): Promise<{ id: string }> {
  const j = await api<{ id?: string }>(accessToken, "/pins", { method: "POST", body: JSON.stringify(pinBody(pin)) }, fetchImpl);
  if (!j.id) throw new PinterestError("Pinterest did not return a pin id.", 502);
  return { id: String(j.id) };
}

export const pinUrl = (pinId: string) => `https://www.pinterest.com/pin/${encodeURIComponent(pinId)}/`;
