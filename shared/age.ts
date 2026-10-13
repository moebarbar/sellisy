import { z } from "zod";

// COPPA age screen. Shared by the client gate and every server endpoint that
// creates an account or collects a name/email without one.
//
// The screen is NEUTRAL (asks birth month + year, never "are you 13+?"), per
// FTC guidance, and the server recomputes the age itself — the client's
// answer is never trusted as a boolean. The attestation is validated and then
// discarded: we do not store a birth date anywhere.

/** Minimum age to create an account or submit personal info. COPPA = 13. */
export const MIN_AGE = 13;

export const ageAttestationSchema = z.object({
  birthYear: z.number().int().min(1900).max(2100),
  birthMonth: z.number().int().min(1).max(12),
});

export type AgeAttestation = z.infer<typeof ageAttestationSchema>;

/**
 * Age in whole years. Only month + year are known, so we assume the LATEST
 * possible birthday in the birth month: if the current month is the birth
 * month (or earlier in the year), the birthday may not have happened yet and
 * we subtract one. This errs toward "younger", which is the safe direction.
 */
export function ageFromAttestation(a: AgeAttestation, now: Date = new Date()): number {
  const nowYear = now.getUTCFullYear();
  const nowMonth = now.getUTCMonth() + 1;
  const birthdayPassed = nowMonth > a.birthMonth;
  return nowYear - a.birthYear - (birthdayPassed ? 0 : 1);
}

export type AgeCheckResult =
  | { ok: true }
  | { ok: false; code: "AGE_REQUIRED" | "UNDER_AGE"; message: string };

/**
 * Validate a raw (untrusted) attestation from a request body or Clerk
 * metadata. AGE_REQUIRED = missing/malformed; UNDER_AGE = under MIN_AGE, or a
 * birth date in the future.
 */
export function checkAgeAttestation(raw: unknown, now: Date = new Date()): AgeCheckResult {
  const parsed = ageAttestationSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: "AGE_REQUIRED", message: "Please confirm your date of birth to continue." };
  }
  const age = ageFromAttestation(parsed.data, now);
  if (age < MIN_AGE) {
    return { ok: false, code: "UNDER_AGE", message: `You must be at least ${MIN_AGE} years old to use this service.` };
  }
  return { ok: true };
}
