import type { Express } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import rateLimit from "express-rate-limit";
import { authStorage } from "./storage";
import { isAuthenticated, markAgeVerified, purgeUnderAgeClerkUser } from "./replitAuth";
import { checkAgeAttestation } from "@shared/age";

const verifyAgeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again later." },
});

export function registerAuthRoutes(app: Express): void {
  // Returns the Sellisy user record for the authenticated Clerk user.
  app.get("/api/auth/user", isAuthenticated, async (req, res) => {
    try {
      const user = await authStorage.getUser(req.sellisyUserId!);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // COPPA age screen for Clerk identities that reached us WITHOUT an
  // attestation (e.g. "Continue with Google" from the sign-in tab, which can
  // create an account). Deliberately NOT behind isAuthenticated: that would
  // try to provision the local user, which is exactly what is blocked until
  // this passes. Requires a valid Clerk session only.
  app.post("/api/auth/verify-age", verifyAgeLimiter, async (req, res) => {
    const auth = getAuth(req);
    if (!auth.userId) return res.status(401).json({ message: "Unauthorized" });

    // Only identities still blocked at the gate (no local account yet) can be
    // screened here. An established account is never re-screened, so a stray
    // or forged request can't delete a real seller's identity.
    if (await authStorage.getUserByClerkId(auth.userId)) {
      return res.json({ ok: true, alreadyVerified: true });
    }

    const check = checkAgeAttestation(req.body?.ageAttestation);
    if (!check.ok) {
      if (check.code === "UNDER_AGE") {
        // Refuse and delete the identity — keep nothing from the attempt.
        await purgeUnderAgeClerkUser(auth.userId);
        return res.status(403).json({ code: check.code, message: check.message });
      }
      return res.status(400).json({ code: check.code, message: check.message });
    }

    try {
      const clerkUser = await clerkClient.users.getUser(auth.userId);
      if (clerkUser.publicMetadata?.ageVerified !== true) {
        await markAgeVerified(auth.userId);
      }
      return res.json({ ok: true });
    } catch (err) {
      console.error("[age-gate] verify-age failed:", (err as Error).message);
      return res.status(500).json({ message: "Could not verify age. Please try again." });
    }
  });
}
