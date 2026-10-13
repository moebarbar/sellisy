import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  clerk: { users: { updateUserMetadata: vi.fn(), deleteUser: vi.fn(), getUser: vi.fn() } },
  audit: vi.fn(),
}));

vi.mock("@clerk/express", () => ({ clerkClient: h.clerk, clerkMiddleware: () => (_: any, __: any, n: any) => n(), getAuth: vi.fn() }));
vi.mock("../server/replit_integrations/auth/storage", () => ({ authStorage: {} }));
vi.mock("../server/audit", () => ({ audit: h.audit, auditMeta: () => ({}) }));

import { enforceSignupAgeGate, AgeGateError } from "../server/replit_integrations/auth/replitAuth";
import { refuseIfUnderAge } from "../server/lib/age-gate";

const ADULT = { birthYear: 1990, birthMonth: 3 };
const CHILD = { birthYear: new Date().getUTCFullYear() - 8, birthMonth: 1 };

function mockRes() {
  const res: any = { statusCode: 0, body: undefined };
  res.status = (c: number) => { res.statusCode = c; return res; };
  res.json = (b: unknown) => { res.body = b; return res; };
  return res;
}

beforeEach(() => vi.clearAllMocks());

describe("refuseIfUnderAge (email-collecting endpoints)", () => {
  it("lets an adult attestation through without responding", () => {
    const res = mockRes();
    expect(refuseIfUnderAge({ email: "a@b.co", ageAttestation: ADULT }, res)).toBe(false);
    expect(res.statusCode).toBe(0);
  });

  it("refuses a child with 403 UNDER_AGE", () => {
    const res = mockRes();
    expect(refuseIfUnderAge({ email: "kid@b.co", ageAttestation: CHILD }, res)).toBe(true);
    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe("UNDER_AGE");
  });

  it("refuses a request with no attestation (400 AGE_REQUIRED) — a bare boolean is not accepted", () => {
    for (const body of [{ email: "a@b.co" }, { email: "a@b.co", ageAttestation: true }, null]) {
      const res = mockRes();
      expect(refuseIfUnderAge(body, res)).toBe(true);
      expect(res.statusCode).toBe(400);
      expect(res.body.code).toBe("AGE_REQUIRED");
    }
  });
});

describe("enforceSignupAgeGate (new seller accounts)", () => {
  it("passes an already-verified identity without touching Clerk", async () => {
    await enforceSignupAgeGate({ id: "u1", publicMetadata: { ageVerified: true } });
    expect(h.clerk.users.updateUserMetadata).not.toHaveBeenCalled();
    expect(h.clerk.users.deleteUser).not.toHaveBeenCalled();
  });

  it("promotes a valid attestation to publicMetadata and deletes the birth date", async () => {
    await enforceSignupAgeGate({ id: "u2", unsafeMetadata: { ageAttestation: ADULT } });
    const [, payload] = h.clerk.users.updateUserMetadata.mock.calls[0];
    expect(payload.publicMetadata.ageVerified).toBe(true);
    expect(payload.unsafeMetadata.ageAttestation).toBeNull();
  });

  it("deletes the Clerk identity and refuses an under-13 sign-up", async () => {
    await expect(enforceSignupAgeGate({ id: "u3", unsafeMetadata: { ageAttestation: CHILD } }))
      .rejects.toMatchObject({ code: "UNDER_AGE" });
    expect(h.clerk.users.deleteUser).toHaveBeenCalledWith("u3");
    expect(h.audit).toHaveBeenCalled();
  });

  it("refuses (without deleting) an identity that never saw the age screen", async () => {
    const err = await enforceSignupAgeGate({ id: "u4", unsafeMetadata: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(AgeGateError);
    expect(err.code).toBe("AGE_REQUIRED");
    expect(h.clerk.users.deleteUser).not.toHaveBeenCalled();
  });

  it("does not trust a client-written ageVerified flag in unsafeMetadata", async () => {
    await expect(enforceSignupAgeGate({ id: "u5", unsafeMetadata: { ageVerified: true } }))
      .rejects.toMatchObject({ code: "AGE_REQUIRED" });
  });
});
