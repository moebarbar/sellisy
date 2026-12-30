import { describe, it, expect } from "vitest";
import { downloadTokenGate, orderGrantsAccess } from "../shared/download-token";

// The gate that protects paid deliverables: a refunded buyer's token is
// revoked, an old token expires, and an unknown token 404s. This is the exact
// enforcement point behind "a refunded/expired buyer can no longer download",
// so it must never silently regress.
describe("downloadTokenGate", () => {
  const future = new Date(Date.now() + 60 * 60 * 1000);
  const past = new Date(Date.now() - 60 * 60 * 1000);

  it("passes (null) for a live, unrevoked, unexpired token", () => {
    expect(downloadTokenGate({ revokedAt: null, expiresAt: future })).toBeNull();
  });

  it("404s when the token doesn't exist", () => {
    expect(downloadTokenGate(null)).toEqual({ status: 404, message: expect.any(String) });
    expect(downloadTokenGate(undefined)?.status).toBe(404);
  });

  it("410s a revoked token (refunded order) even if not yet expired", () => {
    const gate = downloadTokenGate({ revokedAt: past, expiresAt: future });
    expect(gate?.status).toBe(410);
    expect(gate?.message).toMatch(/revoked/i);
  });

  it("410s an expired token", () => {
    const gate = downloadTokenGate({ revokedAt: null, expiresAt: past });
    expect(gate?.status).toBe(410);
    expect(gate?.message).toMatch(/expired/i);
  });

  it("prioritizes revocation over expiry when both apply", () => {
    const gate = downloadTokenGate({ revokedAt: past, expiresAt: past });
    expect(gate?.status).toBe(410);
    expect(gate?.message).toMatch(/revoked/i);
  });

  it("treats the exact expiry boundary as still valid (now === expiresAt)", () => {
    const now = new Date("2026-07-25T00:00:00Z");
    // now > expiresAt is false at equality → not expired
    expect(downloadTokenGate({ revokedAt: null, expiresAt: now }, now)).toBeNull();
  });
});

// A link is not proof of payment. Anyone can start a checkout and learn the
// order's id, so every place that makes or honours a link asks this first.
describe("orderGrantsAccess", () => {
  it("grants access only to paid orders", () => {
    expect(orderGrantsAccess("COMPLETED")).toBe(true);
    expect(orderGrantsAccess("PARTIALLY_REFUNDED")).toBe(true);
  });

  it("refuses an order that was started but never paid, failed, or was refunded", () => {
    for (const status of ["PENDING", "FAILED", "REFUNDED", "", "completed", null, undefined]) {
      expect(orderGrantsAccess(status)).toBe(false);
    }
  });
});
