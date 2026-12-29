import { randomBytes } from "crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { storage } from "../storage";
import { authStorage } from "../replit_integrations/auth/storage";
import { customerTouches, downloadTokens, orderItems, orders, products, storeMessages, storeReviews } from "@shared/schema";
import { sendEmail } from "../emailClient";
import { baseLayout, ctaButton, sectionHeading, sendDownloadLinkEmail } from "../emails";
import { sendMarketingEmail } from "../lib/marketing-email";
import { storePublicUrl } from "../lib/store-url";
import type { AgentDeps } from "./types";
import { closePinDraft, createPinDraft, getPinDraft, getPinnableProduct, publishPin } from "../social/pins";

// Production implementations of the services the tools call. Every function
// takes the storeId from the server-side context and scopes its query by it.

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const textToHtml = (s: string) =>
  `<p style="margin:0 0 20px;color:#4b5563;font-size:15px;line-height:1.6;white-space:pre-wrap;">${esc(s)}</p>`;
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const baseUrl = () => process.env.APP_URL || "https://sellisy.com";

export const realAgentDeps: AgentDeps = {
  async getStoreKnowledge(storeId) {
    const store = await storage.getStoreById(storeId);
    if (!store) throw new Error("Store not found");
    const faqs = await storage.getFaqsByStore(storeId);
    return {
      name: store.name,
      tagline: store.tagline ?? null,
      url: storePublicUrl(store, baseUrl()),
      faqs: faqs.map((f) => ({ question: f.question, answer: f.answer })),
    };
  },

  async searchProducts(storeId, query) {
    const store = await storage.getStoreById(storeId);
    if (!store) return [];
    const q = query.trim().toLowerCase();
    const products = await storage.getPublishedStoreProducts(storeId);
    return products
      .filter((p) => !q || `${p.title} ${p.description ?? ""} ${p.tagline ?? ""}`.toLowerCase().includes(q))
      .map((p) => ({
        id: p.id,
        title: p.title,
        price: money(p.priceCents),
        url: storePublicUrl(store, baseUrl(), `/product/${p.id}`),
        summary: (p.tagline || p.description || "").replace(/\s+/g, " ").slice(0, 240),
      }));
  },

  async getOrdersForEmail(storeId, email) {
    const rows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.storeId, storeId), sql`lower(${orders.buyerEmail}) = ${email.toLowerCase()}`, isNull(orders.deletedAt)))
      .orderBy(desc(orders.createdAt))
      .limit(10);
    return Promise.all(
      rows.map(async (o) => ({
        id: o.id,
        date: o.createdAt.toISOString().slice(0, 10),
        total: money(o.totalCents),
        status: o.status,
        items: (await storage.getOrderItemsByOrder(o.id)).map((i) => i.product.title),
      })),
    );
  },

  async resendDownloadLink(storeId, orderId, email, appUrl) {
    const order = await storage.getOrderById(orderId);
    // Re-verify ownership here, not in the prompt: right store, right
    // customer, and actually paid.
    if (
      !order ||
      order.storeId !== storeId ||
      order.status !== "COMPLETED" ||
      (order.buyerEmail ?? "").toLowerCase() !== email.toLowerCase()
    ) {
      return "not_found";
    }
    // At most one fresh link per order every 10 minutes, so the tool can't be
    // used to flood a buyer's inbox.
    const [recent] = await db
      .select({ id: downloadTokens.id })
      .from(downloadTokens)
      .where(and(eq(downloadTokens.orderId, order.id), sql`${downloadTokens.createdAt} > now() - interval '10 minutes'`))
      .limit(1);
    if (recent) return "sent";
    const store = await storage.getStoreById(storeId);
    const tokenRaw = randomBytes(32).toString("hex");
    await storage.createDownloadToken({
      orderId: order.id,
      tokenHash: tokenRaw,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    await sendDownloadLinkEmail({ buyerEmail: email, storeName: store?.name ?? "the store", downloadToken: tokenRaw, baseUrl: appUrl });
    return "sent";
  },

  // TRANSACTIONAL: a direct reply to a question the customer asked. Do not add
  // promotional content here (CAN-SPAM).
  async sendCustomerReply(storeId, to, subject, body) {
    const store = await storage.getStoreById(storeId);
    const name = store?.name ?? "the store";
    const html = baseLayout(
      `${sectionHeading(esc(`A reply from ${name}`))}${textToHtml(body)}
       <p style="margin:0;color:#9ca3af;font-size:12px;">You're receiving this because you contacted ${esc(name)}.</p>`,
    );
    await sendEmail(to, subject.replace(/[\r\n\0]/g, " "), html);
  },

  async setMessageStatus(messageId, status) {
    await db.update(storeMessages).set({ status }).where(eq(storeMessages.id, messageId));
  },

  async postReviewReply(storeId, reviewId, body) {
    const updated = await db
      .update(storeReviews)
      .set({ ownerReply: body, ownerReplyAt: new Date() })
      // Never overwrite a reply that is already there (e.g. the owner wrote one
      // while this draft was waiting for approval).
      .where(and(eq(storeReviews.id, reviewId), eq(storeReviews.storeId, storeId), isNull(storeReviews.ownerReply)))
      .returning({ id: storeReviews.id });
    return updated.length > 0 ? "posted" : "not_found";
  },

  async getCustomerProfile(storeId, email) {
    const addr = email.toLowerCase();
    const rows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.storeId, storeId), sql`lower(${orders.buyerEmail}) = ${addr}`, isNull(orders.deletedAt)))
      .orderBy(orders.createdAt);
    const paid = rows.filter((o) => o.status === "COMPLETED" || o.status === "PARTIALLY_REFUNDED");
    const day = (d: Date) => d.toISOString().slice(0, 10);

    const items = paid.length
      ? await db
          .select({ orderId: orderItems.orderId, productId: orderItems.productId, priceCents: orderItems.priceCents, title: products.title })
          .from(orderItems)
          .innerJoin(products, eq(products.id, orderItems.productId))
          .where(inArray(orderItems.orderId, paid.map((o) => o.id)))
      : [];
    const reviews = rows.length
      ? await db
          .select({ rating: storeReviews.rating, createdAt: storeReviews.createdAt, title: products.title })
          .from(storeReviews)
          .leftJoin(products, eq(products.id, storeReviews.productId))
          .where(and(eq(storeReviews.storeId, storeId), inArray(storeReviews.orderId, rows.map((o) => o.id))))
      : [];
    const [msgs] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(storeMessages)
      .where(and(eq(storeMessages.storeId, storeId), eq(storeMessages.email, addr)));

    const last = paid[paid.length - 1]?.createdAt ?? null;
    return {
      firstOrderDate: paid[0] ? day(paid[0].createdAt) : null,
      lastOrderDate: last ? day(last) : null,
      daysSinceLastOrder: last ? Math.floor((Date.now() - last.getTime()) / 86_400_000) : null,
      orderCount: paid.length,
      lifetimeSpend: money(paid.reduce((sum, o) => sum + o.totalCents - o.refundedAmountCents, 0)),
      purchases: items.map((i) => ({
        productId: i.productId,
        title: i.title,
        date: day(paid.find((o) => o.id === i.orderId)!.createdAt),
        price: money(i.priceCents),
      })),
      reviews: reviews.map((r) => ({ product: r.title ?? "unknown", rating: r.rating, date: day(r.createdAt) })),
      messagesSent: msgs?.n ?? 0,
      refundedOrders: rows.filter((o) => o.status === "REFUNDED" || o.status === "PARTIALLY_REFUNDED" || o.refundedAmountCents > 0).length,
    };
  },

  async getRecommendableProduct(storeId, email, productId) {
    const store = await storage.getStoreById(storeId);
    const sp = store ? await storage.getStoreProductByStoreAndProduct(storeId, productId) : null;
    const product = sp?.isPublished ? await storage.getProductById(productId) : null;
    if (!store || !sp || !product) return null;
    const [owned] = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orderItems.productId, productId), eq(orders.storeId, storeId), eq(orders.status, "COMPLETED"), sql`lower(${orders.buyerEmail}) = ${email.toLowerCase()}`))
      .limit(1);
    if (owned) return null;
    return {
      title: sp.customTitle || product.title,
      price: money(sp.customPriceCents ?? product.priceCents),
      url: storePublicUrl(store, baseUrl(), `/product/${productId}`),
    };
  },

  // COMMERCIAL: goes through sendMarketingEmail (opt-out check, unsubscribe
  // link, postal address). The recommended product is re-validated here, and
  // the touch row is claimed atomically so one contact can never send twice.
  async sendGrowthEmail({ storeId, touchId, to, subject, body, productId, baseUrl: appUrl }) {
    const store = await storage.getStoreById(storeId);
    if (!store) return "already_handled";

    let card = "";
    if (productId) {
      const product = await realAgentDeps.getRecommendableProduct(storeId, to, productId);
      if (!product) return "invalid_product";
      card = `<div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:16px 20px;margin-bottom:8px;text-align:center;">
        <p style="margin:0 0 4px;color:#111827;font-weight:700;font-size:16px;">${esc(product.title)}</p>
        <p style="margin:0;color:#374151;font-size:14px;">${product.price}</p>
      </div>${ctaButton(`View ${esc(product.title)}`, product.url)}`;
    }

    const [claimed] = await db
      .update(customerTouches)
      .set({ status: "sent", sentAt: new Date(), productId })
      .where(and(eq(customerTouches.id, touchId), eq(customerTouches.storeId, storeId), eq(customerTouches.email, to.toLowerCase()), eq(customerTouches.status, "queued")))
      .returning({ id: customerTouches.id });
    if (!claimed) return "already_handled";

    const unsend = (status: "skipped" | "failed", note: string) =>
      db.update(customerTouches).set({ status, sentAt: null, note }).where(eq(customerTouches.id, touchId));
    try {
      const result = await sendMarketingEmail({
        to,
        storeId,
        storeName: store.name,
        baseUrl: appUrl,
        subject: subject.replace(/[\r\n\0]/g, " "),
        render: (footer) => baseLayout(`${sectionHeading(esc(`A note from ${store.name}`))}${textToHtml(body)}${card}`, undefined, footer),
      });
      if (result === "skipped_opted_out") { await unsend("skipped", "Customer has unsubscribed."); return "opted_out"; }
      if (result === "skipped_no_address") { await unsend("skipped", "Marketing email is not configured."); return "unavailable"; }
      return "sent";
    } catch (err) {
      await unsend("failed", (err as Error).message.slice(0, 300));
      throw err;
    }
  },

  getPinnableProduct,
  createPinDraft: (p) => createPinDraft(p),
  async getPinDraft(storeId, pinId) {
    const d = await getPinDraft(storeId, pinId);
    return d && { title: d.title, description: d.description, link: d.link, imageUrl: d.imageUrl, boardName: d.boardName };
  },
  publishPin: (storeId, pinId) => publishPin(storeId, pinId),
  closePinDraft,

  async notifyOwner(storeId, subject, body) {
    const store = await storage.getStoreById(storeId);
    if (!store) return;
    const owner = await authStorage.getUser(store.ownerId);
    if (!owner?.email) return;
    const html = baseLayout(
      `${sectionHeading(esc(subject))}${textToHtml(body)}
       <p style="margin:0;color:#9ca3af;font-size:12px;">Sent by your Sellisy support agent for ${esc(store.name)}. Review it under Agents in your dashboard.</p>`,
    );
    await sendEmail(owner.email, `[${store.name}] ${subject}`.replace(/[\r\n\0]/g, " "), html);
  },
};
