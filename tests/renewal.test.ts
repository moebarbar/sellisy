import { describe, it, expect } from "vitest";
import { BUYER_CANCEL_HOW, SELLER_CANCEL_HOW, formatRenewalPrice, renewalTermsText, PLAN_PRICES_CENTS } from "../shared/renewal";

describe("automatic-renewal terms", () => {
  const text = renewalTermsText({ priceCents: 2900, interval: "month", cancelHow: SELLER_CANCEL_HOW });

  it("states the price and the renewal interval", () => {
    expect(text).toContain("$29.00 per month");
    expect(text).toContain("every month");
  });
  it("says it renews automatically until cancelled", () => {
    expect(text).toMatch(/renews automatically until you cancel/);
  });
  it("says how to cancel, online, without email", () => {
    expect(text).toContain("Cancel plan");
    expect(text).toMatch(/No email or phone call is needed/);
    expect(BUYER_CANCEL_HOW).toMatch(/customer portal/);
  });
  it("handles yearly memberships", () => {
    expect(renewalTermsText({ priceCents: 9900, interval: "year", cancelHow: BUYER_CANCEL_HOW })).toContain("$99.00 per year");
    expect(formatRenewalPrice(500, "year")).toBe("$5.00 per year");
  });
  it("plan prices match the amounts charged", () => {
    expect(PLAN_PRICES_CENTS).toEqual({ basic: 900, pro: 2900, max: 4900 });
  });
});
