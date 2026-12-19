import { describe, it, expect, vi, beforeAll } from "vitest";

beforeAll(() => { process.env.UNSUBSCRIBE_SECRET = "test-secret-for-unsubscribe-links"; });

import {
  marketingFooterHtml, marketingHeaders, marketingUnsubscribeUrl, parseUnsubscribeQuery,
  sendMarketingEmail, verifyMarketingUnsubToken, makeMarketingUnsubToken, type MarketingDeps,
} from "../server/lib/marketing-email";

const BASE = "https://sellisy.test";
const queryOf = (url: string) => Object.fromEntries(new URL(url).searchParams);

function deps(over: Partial<MarketingDeps> = {}): MarketingDeps & { send: ReturnType<typeof vi.fn> } {
  return { isOptedOut: vi.fn(async () => false), address: () => "1 Main St, Austin, TX 78701, USA", send: vi.fn(async () => {}), ...over } as any;
}
const send = (d: MarketingDeps) =>
  sendMarketingEmail({ to: "Buyer@Example.com", storeId: "store_1", storeName: "Funnel Desk", baseUrl: BASE, subject: "Hi", render: (f) => `<body>${f}</body>` }, d);

describe("unsubscribe links", () => {
  it("round-trips: the signed link identifies the address and store", () => {
    const url = marketingUnsubscribeUrl(BASE, "Buyer@Example.com", "store_1");
    expect(parseUnsubscribeQuery(queryOf(url))).toEqual({ email: "buyer@example.com", storeId: "store_1" });
  });

  it("rejects a link edited to unsubscribe someone else or another store", () => {
    const q = queryOf(marketingUnsubscribeUrl(BASE, "buyer@example.com", "store_1"));
    expect(parseUnsubscribeQuery({ ...q, e: Buffer.from("victim@example.com").toString("base64url") })).toBeNull();
    expect(parseUnsubscribeQuery({ ...q, s: "store_2" })).toBeNull();
    expect(parseUnsubscribeQuery({ ...q, t: "00" })).toBeNull();
    expect(parseUnsubscribeQuery({})).toBeNull();
  });

  it("tokens are per address and per store", () => {
    const t = makeMarketingUnsubToken("a@x.co", "s1");
    expect(verifyMarketingUnsubToken("A@X.co", "s1", t)).toBe(true);
    expect(verifyMarketingUnsubToken("a@x.co", "s2", t)).toBe(false);
    expect(verifyMarketingUnsubToken("b@x.co", "s1", t)).toBe(false);
  });
});

describe("sendMarketingEmail", () => {
  it("sends with the unsubscribe link, both List-Unsubscribe headers and the postal address", async () => {
    const d = deps();
    expect(await send(d)).toBe("sent");
    const [to, , html, headers] = d.send.mock.calls[0];
    expect(to).toBe("Buyer@Example.com");
    expect(html).toContain("/api/unsubscribe/marketing?");
    expect(html).toContain("1 Main St, Austin, TX 78701, USA");
    expect(headers["List-Unsubscribe"]).toMatch(/^<https:\/\/sellisy\.test\/api\/unsubscribe\/marketing\?.+>$/);
    expect(headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  });

  it("checks the opt-out list before sending and sends nothing to an opted-out address", async () => {
    const d = deps({ isOptedOut: vi.fn(async () => true) });
    expect(await send(d)).toBe("skipped_opted_out");
    expect(d.isOptedOut).toHaveBeenCalledWith("Buyer@Example.com", "store_1");
    expect(d.send).not.toHaveBeenCalled();
  });

  it("fails closed when no postal address is configured", async () => {
    const d = deps({ address: () => null });
    expect(await send(d)).toBe("skipped_no_address");
    expect(d.send).not.toHaveBeenCalled();
  });
});

describe("footer + headers", () => {
  it("escapes the store name", () => {
    const html = marketingFooterHtml({ storeName: `<script>x</script>`, unsubscribeUrl: "https://x.test/u", address: "A" });
    expect(html).not.toContain("<script>");
  });
  it("uses an https one-click URL, not a mailto", () => {
    expect(marketingHeaders("https://x.test/u")["List-Unsubscribe"]).toBe("<https://x.test/u>");
  });
});
