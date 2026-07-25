import { describe, it, expect } from "vitest";
import { resolveUploadPrefix } from "../server/lib/upload-prefix";

// Routing deliverables to a private key prefix is the code half of closing the
// "refunded buyer keeps the permanent public URL" hole. The behavior is gated
// so deploying it is a no-op until R2_PRIVATE_DELIVERABLES is turned on.
describe("resolveUploadPrefix", () => {
  const uid = "user_123";

  it("keeps display assets public under u/<userId> (even when private is enabled)", () => {
    expect(resolveUploadPrefix("asset", uid, true)).toBe(`u/${uid}`);
    expect(resolveUploadPrefix(undefined, uid, true)).toBe(`u/${uid}`);
  });

  it("routes deliverables to private/u/<userId> ONLY when enabled", () => {
    expect(resolveUploadPrefix("deliverable", uid, true)).toBe(`private/u/${uid}`);
    expect(resolveUploadPrefix("deliverable", uid, false)).toBe(`u/${uid}`);
  });

  it("is a no-op for every kind when the flag is off (deploy-safe default)", () => {
    expect(resolveUploadPrefix("deliverable", uid, false)).toBe(`u/${uid}`);
    expect(resolveUploadPrefix("asset", uid, false)).toBe(`u/${uid}`);
  });

  it("falls back to 'uploads' when there is no userId", () => {
    expect(resolveUploadPrefix("asset", null, true)).toBe("uploads");
    expect(resolveUploadPrefix("deliverable", null, true)).toBe("private/uploads");
  });

  it("never treats an unknown/spoofed kind as a deliverable", () => {
    expect(resolveUploadPrefix("DELIVERABLE", uid, true)).toBe(`u/${uid}`);
    expect(resolveUploadPrefix("private", uid, true)).toBe(`u/${uid}`);
  });
});
