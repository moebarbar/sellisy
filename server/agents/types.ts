import type { z } from "zod";

// ── Risk + approval policy ──────────────────────────────────────────────
//
//   read    looks things up, changes nothing
//   write   a low-stakes, templated change (e.g. re-sending a buyer their
//           own download link)
//   public  free-form text that leaves the platform in the seller's name
//           (e.g. an email reply to a customer)
//   money   moves or commits money (refunds, discounts, ad spend)
//
// The policy is deliberately tiny and lives in ONE place so it can't drift:
export type ToolRisk = "read" | "write" | "public" | "money";
export type Autonomy = "ask" | "auto";

/** Money ALWAYS waits for the owner. Public waits unless the owner opted into auto. */
export function needsApproval(risk: ToolRisk, autonomy: Autonomy): boolean {
  if (risk === "money") return true;
  if (risk === "public") return autonomy !== "auto";
  return false;
}

// ── Tool context ────────────────────────────────────────────────────────
//
// Everything that scopes a tool call comes from HERE — set by the server from
// the trigger — never from the model's tool input. The model cannot pick a
// different store, or a different customer to email.
export interface ToolContext {
  storeId: string;
  agentId: string;
  runId: string;
  baseUrl: string;
  /** The customer whose message triggered the run (if any). */
  customerEmail?: string;
  messageId?: string;
  /** The review that triggered the run (reputation agent). */
  reviewId?: string;
  /** The planned customer contact that triggered the run (growth agent). */
  touchId?: string;
  /** The product a social post is being made for (finder agent). */
  productId?: string;
}

/** Side-effecting services, injected so the loop is testable without a DB. */
export interface AgentDeps {
  getStoreKnowledge(storeId: string): Promise<{ name: string; tagline: string | null; url: string; faqs: { question: string; answer: string }[] }>;
  searchProducts(storeId: string, query: string): Promise<{ id?: string; title: string; price: string; url: string; summary: string }[]>;
  getOrdersForEmail(storeId: string, email: string): Promise<{ id: string; date: string; total: string; status: string; items: string[] }[]>;
  resendDownloadLink(storeId: string, orderId: string, email: string, baseUrl: string): Promise<"sent" | "not_found">;
  sendCustomerReply(storeId: string, to: string, subject: string, body: string): Promise<void>;
  setMessageStatus(messageId: string, status: "replied" | "escalated"): Promise<void>;
  notifyOwner(storeId: string, subject: string, body: string): Promise<void>;
  postReviewReply(storeId: string, reviewId: string, body: string): Promise<"posted" | "not_found">;
  getCustomerProfile(storeId: string, email: string): Promise<CustomerProfile>;
  /** A published product of this store the customer does not own yet, or null. */
  getRecommendableProduct(storeId: string, email: string, productId: string): Promise<{ title: string; price: string; url: string } | null>;
  /** A published product of this store, with its tagged public link, or null. */
  getPinnableProduct(storeId: string, productId: string): Promise<{ id: string; title: string; price: string; url: string; summary: string } | null>;
  /** Generates the image and saves a pin draft. Publishes nothing. */
  createPinDraft(p: { storeId: string; runId: string; productId: string; title: string; description: string; altText: string; imageIdea: string }): Promise<PinDraftResult>;
  getPinDraft(storeId: string, pinId: string): Promise<{ title: string; description: string; link: string; imageUrl: string; boardName: string | null } | null>;
  publishPin(storeId: string, pinId: string): Promise<{ status: "posted"; externalId: string } | { status: "not_found" | "not_connected" | "failed"; message: string }>;
  closePinDraft(storeId: string, pinId: string, note: string): Promise<void>;
  sendGrowthEmail(p: { storeId: string; touchId: string; to: string; subject: string; body: string; productId: string | null; baseUrl: string }): Promise<GrowthSendResult>;
}

/** Everything a store knows about one customer, built from its own records. */
export interface CustomerProfile {
  firstOrderDate: string | null;
  lastOrderDate: string | null;
  daysSinceLastOrder: number | null;
  orderCount: number;
  lifetimeSpend: string;
  purchases: { productId: string; title: string; date: string; price: string }[];
  reviews: { product: string; rating: number; date: string }[];
  messagesSent: number;
  refundedOrders: number;
}

export type PinDraftResult =
  | { status: "ok"; id: string; imageUrl: string }
  | { status: "unavailable" | "invalid_product" | "already_drafted" | "weekly_limit" | "image_failed"; message: string };

export type GrowthSendResult =
  | "sent"
  | "already_handled"   // this contact was already sent, skipped or failed
  | "opted_out"         // the customer unsubscribed; nothing was sent
  | "unavailable"       // marketing email is not configured on the platform
  | "invalid_product";  // not a published product of this store, or already owned

export interface AgentTool<I = any> {
  name: string;
  description: string;
  risk: ToolRisk;
  /** Runtime validation of the model's input. */
  schema: z.ZodType<I>;
  /** JSON Schema sent to the model (strict: no extra properties). */
  inputSchema: { type: "object"; properties: Record<string, unknown>; required: string[]; additionalProperties: false };
  /** One-line human summary shown in the approvals inbox. */
  preview(input: I, ctx: ToolContext): string;
  execute(input: I, ctx: ToolContext, deps: AgentDeps): Promise<string>;
  /**
   * Optional check run BEFORE an action is queued for approval, so the owner
   * is never shown a draft that cannot be carried out. Return an error for
   * the model to correct, or a fuller preview for the approvals inbox.
   */
  prepare?(input: I, ctx: ToolContext, deps: AgentDeps): Promise<{ error: string } | { preview: string }>;
  /** True when execute()'s result means the action did NOT happen. */
  failed?(result: string): boolean;
}
