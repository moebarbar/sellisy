import { z } from "zod";
import type { AgentTool } from "./types";

// The tool registry. Each store action is written ONCE here and can be
// offered to any agent (and, later, to the MCP connector and public API).
//
// Rules every tool follows:
//   - store and customer scope come from ToolContext, never from model input
//   - the handler returns a short string the model reads as the result
//   - risk is declared here; whether it needs approval is decided by
//     needsApproval() in types.ts, not by the tool

const obj = (properties: Record<string, unknown>, required: string[]) =>
  ({ type: "object" as const, properties, required, additionalProperties: false as const });

export const getStoreInfo: AgentTool<Record<string, never>> = {
  name: "get_store_info",
  description: "Get this store's name, tagline, public URL and its FAQ entries (question + answer). Call this first when a customer asks about policies, delivery, refunds or how the store works.",
  risk: "read",
  schema: z.object({}).strict(),
  inputSchema: obj({}, []),
  preview: () => "Look up store info",
  async execute(_input, ctx, deps) {
    return JSON.stringify(await deps.getStoreKnowledge(ctx.storeId));
  },
};

export const searchProducts: AgentTool<{ query: string }> = {
  name: "search_products",
  description: "Search this store's published products by keyword. Returns id, title, price, URL and a short summary. Use an empty query to list everything.",
  risk: "read",
  schema: z.object({ query: z.string().max(200) }).strict(),
  inputSchema: obj({ query: { type: "string", description: "Keyword, or empty string for all products" } }, ["query"]),
  preview: (i) => `Search products for "${i.query}"`,
  async execute(input, ctx, deps) {
    const rows = await deps.searchProducts(ctx.storeId, input.query);
    return rows.length ? JSON.stringify(rows.slice(0, 12)) : "No matching products.";
  },
};

export const lookupCustomerOrders: AgentTool<Record<string, never>> = {
  name: "lookup_customer_orders",
  description: "List the orders THIS customer (the person who wrote in) has placed at this store: order id, date, total, status and item titles. Takes no input — it always looks up the customer who sent the message.",
  risk: "read",
  schema: z.object({}).strict(),
  inputSchema: obj({}, []),
  preview: () => "Look up the customer's orders",
  async execute(_input, ctx, deps) {
    if (!ctx.customerEmail) return "No customer is attached to this run.";
    const orders = await deps.getOrdersForEmail(ctx.storeId, ctx.customerEmail);
    return orders.length ? JSON.stringify(orders) : "This customer has no orders at this store under this email address.";
  },
};

export const resendDownloadLink: AgentTool<{ orderId: string }> = {
  name: "resend_download_link",
  description: "Email the customer a fresh download link for one of THEIR OWN completed orders (get the order id from lookup_customer_orders). Use when they say they lost the link or it expired.",
  risk: "write",
  schema: z.object({ orderId: z.string().min(1).max(64) }).strict(),
  inputSchema: obj({ orderId: { type: "string", description: "Order id from lookup_customer_orders" } }, ["orderId"]),
  preview: (i, ctx) => `Re-send the download link for order ${i.orderId} to ${ctx.customerEmail}`,
  async execute(input, ctx, deps) {
    if (!ctx.customerEmail) return "No customer is attached to this run.";
    // The handler re-checks that the order belongs to this store AND this
    // customer — the model can't fetch someone else's files by guessing an id.
    const r = await deps.resendDownloadLink(ctx.storeId, input.orderId, ctx.customerEmail, ctx.baseUrl);
    return r === "sent"
      ? "A fresh download link was emailed to the customer."
      : "No completed order with that id belongs to this customer.";
  },
};

export const sendReply: AgentTool<{ subject: string; body: string }> = {
  name: "send_reply",
  description: "Send the email reply to the customer who wrote in. Plain text only. Call this exactly once, as your final action, when you can fully answer. The reply goes only to the customer who sent the message.",
  risk: "public",
  schema: z.object({ subject: z.string().min(1).max(150), body: z.string().min(1).max(4000) }).strict(),
  inputSchema: obj({
    subject: { type: "string", description: "Email subject line" },
    body: { type: "string", description: "Plain-text email body, friendly and concise" },
  }, ["subject", "body"]),
  preview: (i, ctx) => `Reply to ${ctx.customerEmail}: "${i.subject}"\n\n${i.body}`,
  async execute(input, ctx, deps) {
    if (!ctx.customerEmail) return "No customer is attached to this run.";
    await deps.sendCustomerReply(ctx.storeId, ctx.customerEmail, input.subject, input.body);
    if (ctx.messageId) await deps.setMessageStatus(ctx.messageId, "replied");
    return "Reply sent to the customer.";
  },
};

export const escalateToOwner: AgentTool<{ reason: string; suggestedReply: string }> = {
  name: "escalate_to_owner",
  description: "Hand the conversation to the store owner. Use for refund or billing requests, complaints, legal or safety issues, anything you are unsure about, or anything the store info does not cover. Do not promise the customer an outcome.",
  risk: "write",
  schema: z.object({ reason: z.string().min(1).max(500), suggestedReply: z.string().max(4000) }).strict(),
  inputSchema: obj({
    reason: { type: "string", description: "Why the owner needs to handle this" },
    suggestedReply: { type: "string", description: "A draft reply the owner could send, or empty string" },
  }, ["reason", "suggestedReply"]),
  preview: (i) => `Escalate to owner: ${i.reason}`,
  async execute(input, ctx, deps) {
    await deps.notifyOwner(
      ctx.storeId,
      "A customer message needs your attention",
      `${ctx.reviewId ? "About: a customer review" : `From: ${ctx.customerEmail ?? "unknown"}`}\n\nWhy the agent escalated: ${input.reason}` +
        (input.suggestedReply ? `\n\nSuggested reply (drafted by AI from the customer's own words; check it before sending):\n${input.suggestedReply}` : ""),
    );
    if (ctx.messageId) await deps.setMessageStatus(ctx.messageId, "escalated");
    return "The store owner has been notified and will follow up.";
  },
};

export const postReviewReply: AgentTool<{ body: string }> = {
  name: "post_review_reply",
  description: "Publish the store's public reply under the review that triggered this run. Plain text, 1 to 4 sentences, visible to everyone on the product page. Call it at most once.",
  risk: "public",
  schema: z.object({ body: z.string().min(1).max(1200) }).strict(),
  inputSchema: obj({ body: { type: "string", description: "The public reply text" } }, ["body"]),
  preview: (i) => `Post this public reply to the review:\n\n${i.body}`,
  async execute(input, ctx, deps) {
    if (!ctx.reviewId) return "No review is attached to this run.";
    // Scoped to the triggering review in this store; the model can't pick another.
    const r = await deps.postReviewReply(ctx.storeId, ctx.reviewId, input.body);
    return r === "posted" ? "The reply is now public under the review." : "That review no longer exists.";
  },
};

export const getCustomerProfile: AgentTool<Record<string, never>> = {
  name: "get_customer_profile",
  description: "Get what this store knows about THE customer this run is about: every product they bought (with product ids and dates), lifetime spend, days since their last order, the star ratings they left, and whether they had refunds. Takes no input.",
  risk: "read",
  schema: z.object({}).strict(),
  inputSchema: obj({}, []),
  preview: () => "Look up the customer's history",
  async execute(_input, ctx, deps) {
    if (!ctx.customerEmail) return "No customer is attached to this run.";
    return JSON.stringify(await deps.getCustomerProfile(ctx.storeId, ctx.customerEmail));
  },
};

const BAD_PRODUCT = "That productId is not a published product of this store, or the customer already owns it. Pick another id from search_products, or send with an empty productId.";

export const sendGrowthEmail: AgentTool<{ subject: string; body: string; productId: string }> = {
  name: "send_growth_email",
  description: "Send ONE marketing email to the customer this run is about. Plain text body, under 120 words. To recommend a product, pass its id from search_products as productId: a button linking to it is added for you, so do not write URLs or prices in the body. Pass an empty productId for a check-in with no recommendation. An unsubscribe link and the legal footer are added automatically. Call at most once.",
  risk: "public",
  schema: z.object({ subject: z.string().min(1).max(120), body: z.string().min(1).max(1500), productId: z.string().max(64) }).strict(),
  inputSchema: obj({
    subject: { type: "string", description: "Email subject line, specific and honest" },
    body: { type: "string", description: "Plain-text body, personal and short" },
    productId: { type: "string", description: "Product id from search_products, or empty string" },
  }, ["subject", "body", "productId"]),
  preview: (i, ctx) => `Email ${ctx.customerEmail}: "${i.subject}"\n\n${i.body}`,
  async prepare(input, ctx, deps) {
    if (!ctx.customerEmail || !ctx.touchId) return { error: "No customer is attached to this run." };
    let button = "No product button.";
    if (input.productId) {
      const product = await deps.getRecommendableProduct(ctx.storeId, ctx.customerEmail, input.productId);
      if (!product) return { error: BAD_PRODUCT };
      button = `Button: View ${product.title} (${product.price})`;
    }
    return { preview: `Email ${ctx.customerEmail}: "${input.subject}"\n\n${input.body}\n\n${button}\nAn unsubscribe link is added automatically.` };
  },
  failed: (result) => !result.startsWith("The email was sent"),
  async execute(input, ctx, deps) {
    if (!ctx.customerEmail || !ctx.touchId) return "No customer is attached to this run.";
    const r = await deps.sendGrowthEmail({
      storeId: ctx.storeId, touchId: ctx.touchId, to: ctx.customerEmail,
      subject: input.subject, body: input.body, productId: input.productId || null, baseUrl: ctx.baseUrl,
    });
    switch (r) {
      case "sent": return "The email was sent to the customer.";
      case "invalid_product": return BAD_PRODUCT;
      case "opted_out": return "This customer has unsubscribed from marketing email. Nothing was sent. Finish the run.";
      case "unavailable": return "Marketing email is not available right now. Nothing was sent. Finish the run.";
      default: return "This contact was already handled. Nothing more to send. Finish the run.";
    }
  },
};

export const TOOL_REGISTRY: Record<string, AgentTool> = Object.fromEntries(
  [getStoreInfo, searchProducts, lookupCustomerOrders, resendDownloadLink, sendReply, escalateToOwner, postReviewReply, getCustomerProfile, sendGrowthEmail].map((t) => [t.name, t]),
);
