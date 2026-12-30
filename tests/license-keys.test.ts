import { describe, it, expect, vi } from "vitest";

vi.mock("../server/db", () => ({ db: {} }));

import { generateLicenseKey, judgeLicense, LICENSE_KEY_PATTERN, normalizeLicenseKey } from "../server/lib/license-keys";

describe("licence key format", () => {
  it("makes keys of five groups of five, with no look-alike characters", () => {
    const keys = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const key = generateLicenseKey();
      expect(key).toMatch(LICENSE_KEY_PATTERN);
      expect(key).not.toMatch(/[01OIL]/);
      keys.add(key);
    }
    expect(keys.size).toBe(500);
  });

  it("reads keys the way people paste them", () => {
    const key = generateLicenseKey();
    expect(normalizeLicenseKey(key)).toBe(key);
    expect(normalizeLicenseKey(key.toLowerCase())).toBe(key);
    expect(normalizeLicenseKey(`  ${key.replace(/-/g, "")}\n`)).toBe(key);
    expect(normalizeLicenseKey(key.replace(/-/g, " "))).toBe(key);
  });

  it("rejects anything that cannot be a key", () => {
    for (const bad of ["", "short", "AAAAA-BBBBB-CCCCC-DDDDD", "AAAAA-BBBBB-CCCCC-DDDDD-EEEE0", "x".repeat(81), 42, null, undefined, {}]) {
      expect(normalizeLicenseKey(bad)).toBeNull();
    }
  });
});

describe("judgeLicense", () => {
  const row = { productId: "p1", revokedAt: null, createdAt: new Date("2026-12-01"), orderStatus: "COMPLETED" };

  it("accepts a key on a paid order", () => {
    expect(judgeLicense(row)).toEqual({ valid: true, productId: "p1", issuedAt: row.createdAt });
    expect(judgeLicense(row, "p1")).toMatchObject({ valid: true });
    expect(judgeLicense({ ...row, orderStatus: "PARTIALLY_REFUNDED" })).toMatchObject({ valid: true });
  });

  it("gives the reason when it refuses", () => {
    expect(judgeLicense(null)).toEqual({ valid: false, reason: "not_found" });
    expect(judgeLicense(row, "p2")).toEqual({ valid: false, reason: "wrong_product" });
    expect(judgeLicense({ ...row, revokedAt: new Date() })).toEqual({ valid: false, reason: "revoked" });
    expect(judgeLicense({ ...row, orderStatus: "REFUNDED" })).toEqual({ valid: false, reason: "refunded" });
    expect(judgeLicense({ ...row, orderStatus: "PENDING" })).toEqual({ valid: false, reason: "refunded" });
  });
});
