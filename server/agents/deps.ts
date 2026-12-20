import { randomBytes } from "crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { storage } from "../storage";
import { authStorage } from "../replit_integrations/auth/storage";
import { downloadTokens, orders, storeMessages, storeReviews } from "@shared/schema";
import { sendEmail } from "../emailClient";
import { baseLayout, sectionHeading, sendDownloadLinkEmail } from "../emails";
import { storePublicUrl } from "../lib/store-url";
import type { AgentDeps } from "./types";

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
