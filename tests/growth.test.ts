import { describe, it, expect, vi } from "vitest";

vi.mock("../server/db", () => ({ db: {} }));

import { lifecycleKind, periodOf } from "../server/agents/lifecycle";
import { AGENT_CATALOG, agentsForTrigger } from "../server/agents/catalog";
import { TOOL_REGISTRY } from "../server/agents/tools";
import { runAgentLoop, type CreateMessage, type ModelTurn } from "../server/agents/loop";
import type { ToolContext } from "../server/agents/types";

const USAGE = { input: 100, output: 20, cacheRead: 0, cacheWrite: 0 };
const turn = (content: any[], stopReason = "tool_use"): ModelTurn => ({ content, stopReason, usage: USAGE });
const scripted = (turns: ModelTurn[]): CreateMessage => { let i = 0; return async () => turns[i++] ?? turn([{ type: "text", text: "done" }], "end_turn"); };
const ctx: ToolContext = { storeId: "store_1", agentId: "ag", runId: "run", baseUrl: "https://x.test", customerEmail: "buyer@x.co", touchId: "touch_1" };
const deps = (result = "sent") => ({
  getCustomerProfile: vi.fn(async () => ({ orderCount: 1 })),
  searchProducts: vi.fn(async () => [{ id: "p2", title: "Next", price: "$9.00", url: "u", summary: "" }]),
  getStoreKnowledge: vi.fn(async () => ({ name: "Shop", tagline: null, url: "u", faqs: [] })),
  sendGrowthEmail: vi.fn(async () => result),
  getRecommendableProduct: vi.fn(async (_s: string, _e: string, id: string) => (id === "p2" ? { title: "Next", price: "$9.00", url: "u" } : null)),
}) as any;
const sendCall = (input: Record<string, unknown>) => turn([{ type: "tool_use", id: "t", name: "send_growth_email", input }]);
const run = (d: any, autonomy: "ask" | "auto", turns: ModelTurn[]) =>
  runAgentLoop({ definition: AGENT_CATALOG.growth, autonomy, storeName: "Shop", userPrompt: "A customer is due.", ctx, deps: d, createMessage: scripted(turns) });

describe("lifecycle moments", () => {
  it("picks the moment from days since the last order", () => {
    expect([0, 13, 28, 45, 59, 90, 400].map(lifecycleKind)).toEqual([null, null, null, null, null, null, null]);
    expect([14, 20, 27].map(lifecycleKind)).toEqual(["next_step", "next_step", "next_step"]);
    expect([60, 75, 89].map(lifecycleKind)).toEqual(["winback", "winback", "winback"]);
  });
  it("uses the UTC calendar month as the contact period", () => {
    expect(periodOf(new Date("2026-12-31T23:59:59Z"))).toBe("2026-12");
    expect(periodOf(new Date("2027-01-01T00:00:00Z"))).toBe("2027-01");
  });
});

describe("growth agent", () => {
  it("wakes on lifecycle moments and has no support, review or money tools", () => {
    expect(agentsForTrigger("customer.lifecycle_due").map((a) => a.kind)).toEqual(["growth"]);
    const tools = AGENT_CATALOG.growth.tools;
    expect(tools.every(Boolean)).toBe(true);
    expect(tools.map((t) => t.name).sort()).toEqual(["get_customer_profile", "get_store_info", "search_products", "send_growth_email"]);
    expect(tools.some((t) => t.risk === "money")).toBe(false);
    expect(TOOL_REGISTRY.send_growth_email.risk).toBe("public");
  });

  it("queues the email for the owner unless they chose auto", async () => {
    const d = deps();
    const r = await run(d, "ask", [sendCall({ subject: "Hi", body: "Hello", productId: "p2" })]);
    expect(d.sendGrowthEmail).not.toHaveBeenCalled();
    expect(r.pending[0]).toMatchObject({ tool: "send_growth_email", input: { productId: "p2" } });
    expect(r.pending[0].preview).toContain("buyer@x.co");
    expect(r.pending[0].preview).toContain("View Next ($9.00)"); // the owner sees the product by name, not an id
  });

  it("on auto, sends only to the customer and contact fixed by the server", async () => {
    const d = deps();
    await run(d, "auto", [sendCall({ subject: "Hi", body: "Hello", productId: "" })]);
    expect(d.sendGrowthEmail).toHaveBeenCalledWith({ storeId: "store_1", touchId: "touch_1", to: "buyer@x.co", subject: "Hi", body: "Hello", productId: null, baseUrl: "https://x.test" });
    // the model cannot name a recipient, a store or another contact
    const schema = TOOL_REGISTRY.send_growth_email.schema;
    for (const extra of [{ to: "x@y.co" }, { storeId: "other" }, { touchId: "other" }]) {
      expect(schema.safeParse({ subject: "s", body: "b", productId: "", ...extra }).success).toBe(false);
    }
    expect(schema.safeParse({ subject: "s", body: "x".repeat(1501), productId: "" }).success).toBe(false);
  });

  it("corrects a bad product pick while drafting, instead of showing the owner a draft that cannot be sent", async () => {
    const d = deps();
    const r = await run(d, "ask", [sendCall({ subject: "Hi", body: "Hello", productId: "made_up" }), sendCall({ subject: "Hi", body: "Hello", productId: "p2" })]);
    expect(r.pending.length).toBe(1);
    expect(r.pending[0].input).toMatchObject({ productId: "p2" });
    expect(r.steps.filter((s) => s.type === "tool").map((s: any) => s.outcome)).toEqual(["error", "queued_for_approval"]);
  });

  it("tells the model plainly when nothing was sent", async () => {
    for (const [result, expected] of [["invalid_product", "Pick another id"], ["opted_out", "unsubscribed"], ["unavailable", "not available"], ["already_handled", "already handled"]] as const) {
      const out = await TOOL_REGISTRY.send_growth_email.execute({ subject: "s", body: "b", productId: "p" }, ctx, deps(result));
      expect(out).toContain(expected);
      expect(out).not.toContain("was sent to the customer");
      expect(TOOL_REGISTRY.send_growth_email.failed!(out)).toBe(true);
    }
  });

  it("refuses to act without a planned contact", async () => {
    const d = deps();
    const out = await TOOL_REGISTRY.send_growth_email.execute({ subject: "s", body: "b", productId: "" }, { ...ctx, touchId: undefined }, d);
    expect(out).toContain("No customer");
    expect(d.sendGrowthEmail).not.toHaveBeenCalled();
  });
});
