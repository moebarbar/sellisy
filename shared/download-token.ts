/**
 * Pure gate for a download token: decides 404 (missing) / 410 (revoked or
 * expired) / pass. Extracted from GET /api/download/:token so the exact
 * enforcement point that protects refunded/expired-buyer access is unit
 * testable in isolation (no db). Returns null when the token is valid and the
 * download may proceed. Revocation is checked before expiry.
 */
export function downloadTokenGate(
  token: { revokedAt?: Date | null; expiresAt: Date } | null | undefined,
  now: Date = new Date(),
): { status: 404 | 410; message: string } | null {
  if (!token) return { status: 404, message: "Invalid download token" };
  if (token.revokedAt) return { status: 410, message: "Download link has been revoked (order was refunded)." };
  if (now > token.expiresAt) return { status: 410, message: "Download link expired" };
  return null;
}

/**
 * Whether an order entitles the buyer to what they bought. Only a paid order
 * does: a checkout that was started but never paid (PENDING), a failed one, or
 * a fully refunded one does not. A partial refund keeps access.
 *
 * Every place that hands out or honours a download link must ask this. A link
 * on its own proves nothing about payment.
 */
export function orderGrantsAccess(status: string | null | undefined): boolean {
  return status === "COMPLETED" || status === "PARTIALLY_REFUNDED";
}
