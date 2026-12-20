import { describe, it, expect } from "vitest";
import { maskEmail, redactEmails } from "../server/lib/redact";

describe("log redaction", () => {
  it("masks the local part and keeps the domain", () => {
    expect(maskEmail("john.doe@example.com")).toBe("j***@example.com");
  });
  it("handles empty and malformed input", () => {
    expect(maskEmail(null)).toBe("");
    expect(maskEmail("not-an-email")).toBe("***");
  });
  it("masks every address inside free text", () => {
    expect(redactEmails("Recovery email sent for order 12 (buyer@x.co) cc owner@shop.io"))
      .toBe("Recovery email sent for order 12 (b***@x.co) cc o***@shop.io");
  });
  it("leaves text without addresses alone", () => {
    expect(redactEmails("order ord_1 completed")).toBe("order ord_1 completed");
  });
});
