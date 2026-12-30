import type { Express, Request, RequestHandler } from "express";
import { clerkMiddleware, getAuth, clerkClient } from "@clerk/express";
import { authStorage } from "./storage";
import { audit, auditMeta } from "../../audit";
import { checkAgeAttestation, MIN_AGE } from "@shared/age";

declare global {
  namespace Express {
    interface Request {
      // Local Sellisy user UUID, resolved from Clerk userId on authenticated requests
      sellisyUserId?: string;
    }
  }
}

export function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  // clerkMiddleware verifies the session token (from cookie or Authorization header)
  // and attaches an `auth` object to req. It does NOT enforce auth on its own —
  // route-level `isAuthenticated` does that.
  app.use(clerkMiddleware());
}

// Resolve a Sellisy user row for the authenticated Clerk user.
// Creates the row on first sight (auto-provisioning) so we don't need a webhook
// to keep users in sync for the basic case.
//
// Performance: a fresh signup's first dashboard render fires several API
// requests in parallel, and ALL of them used to miss the DB lookup and each
// make their own Clerk API round trip (~150-400ms) before racing to insert
// the same row — the main reason signup felt slow. Two layers fix it:
//   1. single-flight: concurrent requests for the same clerkUserId share
//      ONE provisioning promise (one Clerk call total)
//   2. a short-TTL cache skips the per-request DB lookup on the hot path;
//      60s keeps multi-instance drift bounded
type LocalUser = Awaited<ReturnType<typeof authStorage.upsertUserByClerkId>>;

/** Thrown when a new account fails the COPPA age screen. */
export class AgeGateError extends Error {
  constructor(public code: "AGE_REQUIRED" | "UNDER_AGE", message: string) {
    super(message);
  }
}

type ClerkUserLike = {
  id: string;
  publicMetadata?: Record<string, unknown> | null;
  unsafeMetadata?: Record<string, unknown> | null;
};

/**
 * COPPA age screen for NEW seller accounts.
 *
 * The sign-up page collects a neutral birth month/year BEFORE showing Clerk's
 * form and passes it as `unsafeMetadata.ageAttestation`. That value is
 * client-writable, so it is only a carrier — the age is recomputed here. Once
 * it passes we promote it to `publicMetadata.ageVerified` (writable only by
 * our backend) and delete the birth date so we don't retain it.
 *
 * Under 13: the Clerk user is deleted outright, so nothing from the attempt is
 * kept, and no local row is ever written. Missing attestation (e.g. an OAuth
 * sign-up that skipped our page): refused with AGE_REQUIRED and the client
 * shows the age screen, which posts to /api/auth/verify-age.
 */
export async function enforceSignupAgeGate(clerkUser: ClerkUserLike): Promise<void> {
  if (clerkUser.publicMetadata?.ageVerified === true) return;

  const check = checkAgeAttestation(clerkUser.unsafeMetadata?.ageAttestation);
  if (check.ok) {
    await markAgeVerified(clerkUser.id);
    return;
  }
  if (check.code === "UNDER_AGE") {
    await purgeUnderAgeClerkUser(clerkUser.id);
  }
  throw new AgeGateError(check.code, check.message);
}

export async function markAgeVerified(clerkUserId: string): Promise<void> {
  await clerkClient.users.updateUserMetadata(clerkUserId, {
    publicMetadata: { ageVerified: true, ageVerifiedAt: new Date().toISOString(), minAge: MIN_AGE },
    // Clerk deep-merges metadata; null removes the key. Data minimization:
    // the birth month/year is not kept once the check has passed.
    unsafeMetadata: { ageAttestation: null },
  });
}

export async function purgeUnderAgeClerkUser(clerkUserId: string): Promise<void> {
  try {
    await clerkClient.users.deleteUser(clerkUserId);
  } catch (err) {
    console.error("[age-gate] failed to delete under-age Clerk user:", (err as Error).message);
  }
  // Audit without any personal data — just that a refusal happened.
  audit({ event: "auth.age_gate.refused", details: "under-age sign-up refused and identity deleted" });
}
const USER_CACHE_TTL_MS = 60_000;
const userCache = new Map<string, { user: LocalUser; at: number }>();
const inFlight = new Map<string, Promise<LocalUser>>();

async function provisionLocalUser(clerkUserId: string): Promise<LocalUser> {
  const cached = userCache.get(clerkUserId);
  if (cached && Date.now() - cached.at < USER_CACHE_TTL_MS) return cached.user;

  const flight = inFlight.get(clerkUserId);
  if (flight) return flight;

  const promise = (async () => {
    try {
      const existing = await authStorage.getUserByClerkId(clerkUserId);
      if (existing) {
        userCache.set(clerkUserId, { user: existing, at: Date.now() });
        return existing;
      }

      const clerkUser = await clerkClient.users.getUser(clerkUserId);
      // COPPA gate: no local account row is created until the Clerk identity
      // carries a server-validated 13+ attestation. Existing users (who already
      // have a row, above) are not re-gated.
      await enforceSignupAgeGate(clerkUser);
      const primaryEmail = clerkUser.emailAddresses.find(
        e => e.id === clerkUser.primaryEmailAddressId,
      )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress ?? null;

      // A row that already has this email is an older account being re-linked,
      // not a new seller, so it gets no welcome.
      const isNewAccount = !primaryEmail || !(await authStorage.getUserByEmail(primaryEmail));
      const user = await authStorage.upsertUserByClerkId({
        clerkUserId,
        email: primaryEmail,
        firstName: clerkUser.firstName ?? null,
        lastName: clerkUser.lastName ?? null,
        profileImageUrl: clerkUser.imageUrl ?? null,
      });
      if (isNewAccount && primaryEmail) {
        // Not awaited: a slow or failing mail provider must not block sign-in.
        void import("../../emails")
          .then((m) => m.sendWelcomeEmail({ email: primaryEmail, firstName: clerkUser.firstName ?? "there" }))
          .catch((err) => console.error("Failed to send welcome email:", err));
      }
      userCache.set(clerkUserId, { user, at: Date.now() });
      return user;
    } finally {
      inFlight.delete(clerkUserId);
    }
  })();

  inFlight.set(clerkUserId, promise);
  // Unbounded-growth guard — a blunt clear is fine, entries rebuild on demand.
  if (userCache.size > 5000) userCache.clear();
  return promise;
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const user = await provisionLocalUser(auth.userId);
    req.sellisyUserId = user.id;
    return next();
  } catch (err) {
    if (err instanceof AgeGateError) {
      return res.status(403).json({ code: err.code, message: err.message });
    }
    const meta = auditMeta(req as any);
    audit({ event: "auth.provision.failed", clerkUserId: auth.userId, details: (err as Error).message, ...meta });
    console.error("[auth] failed to provision local user:", err);
    return res.status(500).json({ message: "Authentication failed" });
  }
};
