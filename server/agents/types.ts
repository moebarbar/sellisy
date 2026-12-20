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
}

/** Side-effecting services, injected so the loop is testable without a DB. */
export interface AgentDeps {
  getStoreKnowledge(storeId: string): Promise<{ name: string; tagline: string | null; url: string; faqs: { question: string; answer: string }[] }>;
  searchProducts(storeId: string, query: string): Promise<{ title: string; price: string; url: string; summary: string }[]>;
  getOrdersForEmail(storeId: string, email: string): Promise<{ id: string; date: string; total: string; status: string; items: string[] }[]>;
  resendDownloadLink(storeId: string, orderId: string, email: string, baseUrl: string): Promise<"sent" | "not_found">;
  sendCustomerReply(storeId: string, to: string, subject: string, body: string): Promise<void>;
  setMessageStatus(messageId: string, status: "replied" | "escalated"): Promise<void>;
  notifyOwner(storeId: string, subject: string, body: string): Promise<void>;
  postReviewReply(storeId: string, reviewId: string, body: string): Promise<"posted" | "not_found">;
}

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
}
