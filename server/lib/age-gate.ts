import type { Response } from "express";
import { checkAgeAttestation } from "@shared/age";

/**
 * COPPA gate for endpoints that collect a name/email WITHOUT an account
 * (checkout, free claims, newsletter, affiliate applications, customer
 * magic-link login). Call it FIRST — before any DB read/write — so a refused
 * request stores nothing.
 *
 * Expects `body.ageAttestation = { birthYear, birthMonth }` from the client's
 * neutral age screen. The age is recomputed server-side; the attestation is
 * never persisted.
 *
 * Returns true when it has already sent a refusal (caller must `return`).
 */
export function refuseIfUnderAge(body: unknown, res: Response): boolean {
  const raw = (body as { ageAttestation?: unknown } | null | undefined)?.ageAttestation;
  const check = checkAgeAttestation(raw);
  if (check.ok) return false;
  res.status(check.code === "UNDER_AGE" ? 403 : 400).json({ code: check.code, message: check.message });
  return true;
}
