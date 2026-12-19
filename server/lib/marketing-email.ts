import { createHmac, timingSafeEqual } from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import { getLinkSecret } from "../crypto/link-secret";

// ─────────────────────────────────────────────────────────────────────────
// COMMERCIAL (marketing) email — CAN-SPAM.
//
// EVERY commercial email must go through sendMarketingEmail(). It guarantees:
//   1. the opt-out list is checked immediately before the send
//   2. a working one-click unsubscribe link in the body
//   3. List-Unsubscribe + List-Unsubscribe-Post headers (RFC 8058)
//   4. our physical postal address in the footer
//
// Transactional email (receipts, download links, login links, replies to a
// customer's own question) uses sendEmail() directly and must contain NO
// promotional content. See the classification table at the top of emails.ts.
// ─────────────────────────────────────────────────────────────────────────

/** Postal address shown in every commercial email. Required by CAN-SPAM. */
export function postalAddress(): string | null {
  const a = process.env.SELLISY_POSTAL_ADDRESS?.trim();
  return a ? a : null;
}

const b64u = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64u = (s: string) => Buffer.from(s, "base64url").toString("utf8");

export function makeMarketingUnsubToken(email: string, storeId: string): string {
  return createHmac("sha256", getLinkSecret("unsubscribe"))
    .update(`mkt:${storeId}:${email.toLowerCase()}`)
    .digest("hex");
}

export function verifyMarketingUnsubToken(email: string, storeId: string, token: string): boolean {
  const expected = makeMarketingUnsubToken(email, storeId);
  if (typeof token !== "string" || expected.length !== token.length) return false;
  try {
    return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(token, "hex"));
  } catch {
    return false;
  }
}

/** Stateless, signed, never expires — an unsubscribe link must keep working. */
export function marketingUnsubscribeUrl(baseUrl: string, email: string, storeId: string): string {
  return `${baseUrl}/api/unsubscribe/marketing?e=${b64u(email.toLowerCase())}&s=${encodeURIComponent(storeId)}&t=${makeMarketingUnsubToken(email, storeId)}`;
}

export function parseUnsubscribeQuery(q: Record<string, unknown>): { email: string; storeId: string } | null {
  const { e, s, t } = q;
  if (typeof e !== "string" || typeof s !== "string" || typeof t !== "string") return null;
  let email: string;
  try { email = unb64u(e); } catch { return null; }
  if (!email.includes("@") || !verifyMarketingUnsubToken(email, s, t)) return null;
  return { email: email.toLowerCase(), storeId: s };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Footer block for a commercial email: why you got it, unsubscribe, address. */
export function marketingFooterHtml(opts: { storeName: string; unsubscribeUrl: string; address: string }): string {
  return `<p style="margin:12px 0 4px;color:#9ca3af;font-size:11px;text-align:center;">You're receiving this because you subscribed to or bought from ${esc(opts.storeName)}.
  <a href="${esc(opts.unsubscribeUrl)}" style="color:#6b7280;text-decoration:underline;">Unsubscribe</a> from ${esc(opts.storeName)} marketing emails.</p>
  <p style="margin:0;color:#c0c4cc;font-size:11px;text-align:center;">Sent via Sellisy, ${esc(opts.address)}</p>`;
}

export function marketingHeaders(unsubscribeUrl: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${unsubscribeUrl}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

export interface MarketingDeps {
  isOptedOut(email: string, storeId: string): Promise<boolean>;
  send(to: string, subject: string, html: string, headers: Record<string, string>): Promise<void>;
  address(): string | null;
}

export type MarketingSendResult = "sent" | "skipped_opted_out" | "skipped_no_address";

/**
 * The ONLY way to send commercial email. `render` receives the legally
 * required footer and must place it in the message.
 */
export async function sendMarketingEmail(
  params: {
    to: string;
    storeId: string;
    storeName: string;
    baseUrl: string;
    subject: string;
    render: (footerHtml: string) => string;
  },
  deps: MarketingDeps = realMarketingDeps,
): Promise<MarketingSendResult> {
  // Fail closed: without a postal address the email would be unlawful.
  const address = deps.address();
  if (!address) {
    console.error("[marketing-email] SELLISY_POSTAL_ADDRESS is not set — commercial email NOT sent. Set it to your physical mailing address.");
    return "skipped_no_address";
  }
  // Checked right before sending, so an unsubscribe takes effect immediately
  // (the law allows 10 business days; we honor it at once).
  if (await deps.isOptedOut(params.to, params.storeId)) return "skipped_opted_out";

  const url = marketingUnsubscribeUrl(params.baseUrl, params.to, params.storeId);
  const html = params.render(marketingFooterHtml({ storeName: params.storeName, unsubscribeUrl: url, address }));
  await deps.send(params.to, params.subject, html, marketingHeaders(url));
  return "sent";
}

// ── Database-backed pieces (lazy imports keep the pure parts testable) ──

export async function isMarketingOptedOut(email: string, storeId: string): Promise<boolean> {
  const { db } = await import("../db");
  const { marketingOptOuts, emailSuppression } = await import("@shared/schema");
  const addr = email.toLowerCase();
  const [optOut] = await db
    .select({ id: marketingOptOuts.id })
    .from(marketingOptOuts)
    .where(and(eq(marketingOptOuts.email, addr), inArray(marketingOptOuts.storeId, [storeId, ""])))
    .limit(1);
  if (optOut) return true;
  // Any suppression (bounce, complaint, provider-side unsubscribe) also stops marketing.
  const [suppressed] = await db.select({ email: emailSuppression.email }).from(emailSuppression).where(eq(emailSuppression.email, addr)).limit(1);
  return !!suppressed;
}

/**
 * Record an opt-out. storeId '' = all stores. The newsletter_subscribers row
 * is kept (subscriber records are never destroyed); the opt-out list is what
 * stops the sends.
 */
export async function recordMarketingOptOut(email: string, storeId: string): Promise<void> {
  const { db } = await import("../db");
  const { marketingOptOuts } = await import("@shared/schema");
  await db.insert(marketingOptOuts).values({ email: email.toLowerCase(), storeId }).onConflictDoNothing();
}

/** A fresh, explicit subscribe to a store overrides that store's earlier opt-out. */
export async function clearMarketingOptOut(email: string, storeId: string): Promise<void> {
  const { db } = await import("../db");
  const { marketingOptOuts } = await import("@shared/schema");
  await db.delete(marketingOptOuts).where(and(eq(marketingOptOuts.email, email.toLowerCase()), eq(marketingOptOuts.storeId, storeId)));
}

const realMarketingDeps: MarketingDeps = {
  isOptedOut: isMarketingOptedOut,
  address: postalAddress,
  async send(to, subject, html, headers) {
    const { sendEmail } = await import("../emailClient");
    await sendEmail(to, subject, html, headers);
  },
};
