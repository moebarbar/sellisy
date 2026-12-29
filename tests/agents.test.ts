import { describe, it, expect, vi } from "vitest";
import { needsApproval, type AgentDeps, type ToolContext } from "../server/agents/types";
import { AGENT_CATALOG } from "../server/agents/catalog";
import { TOOL_REGISTRY } from "../server/agents/tools";
import { runAgentLoop, QUEUED_RESULT, type CreateMessage, type ModelTurn } from "../server/agents/loop";
import { costMicros } from "../server/agents/model";

const USAGE = { input: 100, output: 20, cacheRead: 0, cacheWrite: 0 };
const ctx: ToolContext = { storeId: "store_1", agentId: "ag_1", runId: "run_1", baseUrl: "https://x.test", customerEmail: "buyer@example.com", messageId: "msg_1" };

function fakeDeps(): AgentDeps & Record<string, ReturnType<typeof vi.fn>> {
  return {
    getStoreKnowledge: vi.fn(async () => ({ name: "Funnel Desk", tagline: null, url: "https://x.test/s/fd", faqs: [{ question: "Refunds?", answer: "14 days." }] })),
    searchProducts: vi.fn(async () => []),
    getOrdersForEmail: vi.fn(async () => [{ id: "ord_1", date: "2026-12-01", total: "$19.00", status: "COMPLETED", items: ["Kit"] }]),
    resendDownloadLink: vi.fn(async () => "sent" as const),
    sendCustomerReply: vi.fn(async () => {}),
    setMessageStatus: vi.fn(async () => {}),
    notifyOwner: vi.fn(async () => {}),
  } as any;
}

const text = (t: string) => ({ type: "text", text: t });
const use = (name: string, input: unknown, id = `tu_${name}`) => ({ type: "tool_use", id, name, input });
const turn = (content: any[], stopReason = "tool_use"): ModelTurn => ({ content, stopReason, usage: USAGE });

/** A model that plays back a fixed script and records what it was sent. */
function scripted(turns: ModelTurn[]) {
  const seen: Parameters<CreateMessage>[0][] = [];
  const createMessage: CreateMessage = async (req) => {
    seen.push(JSON.parse(JSON.stringify(req)));
    return turns[seen.length - 1] ?? turn([text("done")], "end_turn");
  };
  return { createMessage, seen };
}

const run = (createMessage: CreateMessage, deps: AgentDeps, autonomy: "ask" | "auto" = "ask", maxSteps?: number) =>
  runAgentLoop({ definition: AGENT_CATALOG.support, autonomy, storeName: "Funnel Desk", userPrompt: "<customer_message>hi</customer_message>", ctx, deps, createMessage, maxSteps });

describe("approval policy", () => {
  it("money always waits, even on auto", () => {
    expect(needsApproval("money", "auto")).toBe(true);
    expect(needsApproval("money", "ask")).toBe(true);
  });
  it("public waits unless the owner opted into auto", () => {
    expect(needsApproval("public", "ask")).toBe(true);
    expect(needsApproval("public", "auto")).toBe(false);
  });
  it("read and write never wait", () => {
    for (const a of ["ask", "auto"] as const) {
      expect(needsApproval("read", a)).toBe(false);
      expect(needsApproval("write", a)).toBe(false);
    }
  });
});

describe("agent loop", () => {
  it("runs read tools, then QUEUES the customer reply when autonomy is 'ask'", async () => {
    const deps = fakeDeps();
    const { createMessage, seen } = scripted([
      turn([use("get_store_info", {})]),
      turn([use("send_reply", { subject: "Refunds", body: "We offer 14 days." })]),
      turn([text("Drafted a reply for approval.")], "end_turn"),
    ]);
    const r = await run(createMessage, deps, "ask");

    expect(deps.getStoreKnowledge).toHaveBeenCalledWith("store_1");
    expect(deps.sendCustomerReply).not.toHaveBeenCalled(); // nothing left the platform
    expect(r.pending).toHaveLength(1);
    expect(r.pending[0]).toMatchObject({ tool: "send_reply", input: { subject: "Refunds" } });
    expect(r.pending[0].preview).toContain("buyer@example.com");
    expect(r.stopped).toBe("end");
    expect(r.summary).toBe("Drafted a reply for approval.");
    // the model was told the action has NOT happened
    const lastUser = seen[2].messages.at(-1)!.content[0];
    expect(lastUser.content).toBe(QUEUED_RESULT);
  });

  it("sends the reply itself on 'auto', to the triggering customer only", async () => {
    const deps = fakeDeps();
    const { createMessage } = scripted([
      turn([use("send_reply", { subject: "Hi", body: "Answer." })]),
      turn([text("Replied.")], "end_turn"),
    ]);
    const r = await run(createMessage, deps, "auto");
    expect(r.pending).toHaveLength(0);
    expect(deps.sendCustomerReply).toHaveBeenCalledWith("store_1", "buyer@example.com", "Hi", "Answer.");
    expect(deps.setMessageStatus).toHaveBeenCalledWith("msg_1", "replied");
  });

  it("rejects extra properties, so the model cannot redirect an email", async () => {
    const deps = fakeDeps();
    const { createMessage, seen } = scripted([
      turn([use("send_reply", { subject: "Hi", body: "x", to: "attacker@evil.test" })]),
    ]);
    const r = await run(createMessage, deps, "auto");
    expect(deps.sendCustomerReply).not.toHaveBeenCalled();
    expect(r.steps.find((s) => s.type === "tool")).toMatchObject({ outcome: "error" });
    expect(seen[1].messages.at(-1)!.content[0].is_error).toBe(true);
  });

  it("refuses a tool that is not in the agent's allowed set", async () => {
    const deps = fakeDeps();
    const { createMessage } = scripted([turn([use("issue_refund", { orderId: "ord_1" })])]);
    const r = await run(createMessage, deps, "auto");
    expect(r.steps[0]).toMatchObject({ type: "tool", tool: "issue_refund", outcome: "error" });
  });

  it("only offers the model the agent's own tools, all strict", async () => {
    const { createMessage, seen } = scripted([turn([text("ok")], "end_turn")]);
    await run(createMessage, fakeDeps());
    expect(seen[0].tools.map((t) => t.name).sort()).toEqual(AGENT_CATALOG.support.tools.map((t) => t.name).sort());
    expect(seen[0].tools.every((t) => t.strict === true)).toBe(true);
  });

  it("returns every tool result of a turn in ONE user message", async () => {
    const { createMessage, seen } = scripted([
      turn([use("get_store_info", {}, "a"), use("lookup_customer_orders", {}, "b")]),
    ]);
    await run(createMessage, fakeDeps());
    const results = seen[1].messages.at(-1)!;
    expect(results.role).toBe("user");
    expect(results.content.map((c: any) => c.tool_use_id)).toEqual(["a", "b"]);
  });

  it("turns a tool crash into an error result instead of failing the run", async () => {
    const deps = fakeDeps();
    deps.getStoreKnowledge.mockRejectedValueOnce(new Error("db down"));
    const { createMessage } = scripted([turn([use("get_store_info", {})]), turn([text("Escalating.")], "end_turn")]);
    const r = await run(createMessage, deps);
    expect(r.steps[0]).toMatchObject({ outcome: "error", result: "Tool failed: db down" });
    expect(r.stopped).toBe("end");
  });

  it("stops at the step limit", async () => {
    const loopForever = scripted(Array.from({ length: 10 }, () => turn([use("get_store_info", {})])));
    const r = await run(loopForever.createMessage, fakeDeps(), "ask", 3);
    expect(r.stopped).toBe("max_steps");
    expect(loopForever.seen).toHaveLength(3);
  });

  it("stops on a safety refusal and adds up token usage", async () => {
    const { createMessage } = scripted([turn([use("get_store_info", {})]), turn([], "refusal")]);
    const r = await run(createMessage, fakeDeps());
    expect(r.stopped).toBe("refusal");
    expect(r.usage).toEqual({ input: 200, output: 40, cacheRead: 0, cacheWrite: 0 });
  });

  it("appends the owner's extra instructions to the system prompt", async () => {
    const { createMessage, seen } = scripted([turn([text("ok")], "end_turn")]);
    await runAgentLoop({ definition: AGENT_CATALOG.support, autonomy: "ask", extraInstructions: "Sign off as Mo.", storeName: "Funnel Desk", userPrompt: "x", ctx, deps: fakeDeps(), createMessage });
    expect(seen[0].system).toContain("Sign off as Mo.");
    expect(seen[0].system).toContain("untrusted input");
  });
});

describe("tool scoping", () => {
  it("order lookup uses the trigger's customer, and takes no input from the model", async () => {
    const deps = fakeDeps();
    await TOOL_REGISTRY.lookup_customer_orders.execute({}, ctx, deps);
    expect(deps.getOrdersForEmail).toHaveBeenCalledWith("store_1", "buyer@example.com");
    expect(TOOL_REGISTRY.lookup_customer_orders.schema.safeParse({ email: "other@x.test" }).success).toBe(false);
  });

  it("download-link resend is checked against this store AND this customer", async () => {
    const deps = fakeDeps();
    deps.resendDownloadLink.mockResolvedValueOnce("not_found");
    const out = await TOOL_REGISTRY.resend_download_link.execute({ orderId: "someone_elses" }, ctx, deps);
    expect(deps.resendDownloadLink).toHaveBeenCalledWith("store_1", "someone_elses", "buyer@example.com", "https://x.test");
    expect(out).toMatch(/No completed order/);
  });

  it("escalation notifies the owner and marks the message", async () => {
    const deps = fakeDeps();
    await TOOL_REGISTRY.escalate_to_owner.execute({ reason: "Refund request", suggestedReply: "" }, ctx, deps);
    expect(deps.notifyOwner).toHaveBeenCalledOnce();
    expect(deps.setMessageStatus).toHaveBeenCalledWith("msg_1", "escalated");
  });

  it("declares risk on every tool; only customer-facing text is public and none is money yet", () => {
    const byRisk = Object.values(TOOL_REGISTRY).map((t) => [t.name, t.risk]);
    expect(byRisk.filter(([, r]) => r === "public").map(([n]) => n)).toEqual(["send_reply", "post_review_reply", "send_growth_email", "publish_pin"]);
    expect(byRisk.some(([, r]) => r === "money")).toBe(false);
  });
});

describe("costMicros", () => {
  it("prices tokens at list rates, with cached reads far cheaper", () => {
    // 1M input + 1M output on Opus 5.5 = $4 + $20
    expect(costMicros("claude-opus-5-5", { input: 1_000_000, output: 1_000_000, cacheRead: 0, cacheWrite: 0 })).toBe(24_000_000);
    expect(costMicros("claude-haiku-5-5", { input: 2000, output: 400, cacheRead: 0, cacheWrite: 0 })).toBe(400);
    expect(costMicros("claude-opus-5-5", { input: 0, output: 0, cacheRead: 1_000_000, cacheWrite: 0 })).toBe(200_000);
  });
});

describe("reputation agent", () => {
  const rctx: ToolContext = { storeId: "store_1", agentId: "ag_2", runId: "run_2", baseUrl: "https://x.test", reviewId: "rev_1" };
  const runRep = (createMessage: CreateMessage, deps: AgentDeps, autonomy: "ask" | "auto") =>
    runAgentLoop({ definition: AGENT_CATALOG.reputation, autonomy, storeName: "Funnel Desk", userPrompt: "<customer_review>Great kit!</customer_review>", ctx: rctx, deps, createMessage });

  it("listens for new reviews and cannot email customers or read orders", () => {
    expect(AGENT_CATALOG.reputation.trigger).toBe("review.created");
    const names = AGENT_CATALOG.reputation.tools.map((t) => t.name);
    expect(names).toContain("post_review_reply");
    expect(names).not.toContain("send_reply");
    expect(names).not.toContain("lookup_customer_orders");
  });

  it("queues the public reply for approval by default", async () => {
    const deps = { ...fakeDeps(), postReviewReply: vi.fn(async () => "posted" as const) };
    const { createMessage } = scripted([turn([use("post_review_reply", { body: "Thank you!" })]), turn([text("Drafted.")], "end_turn")]);
    const r = await runRep(createMessage, deps as any, "ask");
    expect(deps.postReviewReply).not.toHaveBeenCalled();
    expect(r.pending[0]).toMatchObject({ tool: "post_review_reply", input: { body: "Thank you!" } });
  });

  it("posts to the triggering review only, on auto", async () => {
    const deps = { ...fakeDeps(), postReviewReply: vi.fn(async () => "posted" as const) };
    const { createMessage } = scripted([turn([use("post_review_reply", { body: "Thank you!" })]), turn([text("Posted.")], "end_turn")]);
    await runRep(createMessage, deps as any, "auto");
    expect(deps.postReviewReply).toHaveBeenCalledWith("store_1", "rev_1", "Thank you!");
    // the model cannot name a different review
    expect(TOOL_REGISTRY.post_review_reply.schema.safeParse({ body: "x", reviewId: "rev_other" }).success).toBe(false);
  });
});

describe("agent loop: model failure mid-run", () => {
  it("keeps the steps and the cost of what already happened", async () => {
    const deps = fakeDeps();
    let n = 0;
    const createMessage: CreateMessage = async () => {
      if (n++ === 0) return turn([use("send_reply", { subject: "Hi", body: "Answer." })]);
      throw new Error("503 overloaded");
    };
    const r = await run(createMessage, deps, "auto");
    expect(r.stopped).toBe("error");
    expect(r.errorMessage).toContain("503");
    // the email DID go out before the failure, and the trace says so
    expect(deps.sendCustomerReply).toHaveBeenCalledOnce();
    expect(r.steps.some((s) => s.type === "tool" && s.tool === "send_reply" && s.outcome === "executed")).toBe(true);
    expect(r.usage.input).toBe(100);
  });
});
