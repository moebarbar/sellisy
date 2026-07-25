// Decide the object-key prefix for an upload. Display assets (thumbnails, hero
// banners, logos) stay under the public `u/<userId>` prefix so storefronts can
// render them with plain <img> URLs. DELIVERABLE files (what a buyer downloads
// after paying) go under `private/u/<userId>` — but ONLY when
// R2_PRIVATE_DELIVERABLES is enabled, so deploying this code changes nothing
// until the operator flips the env flag AND adds the Cloudflare rule blocking
// unsigned `/private/*`. Buyer downloads always resolve through signed URLs
// (signedDownloadUrlFor), so they keep working regardless of public/private.
export function resolveUploadPrefix(
  kind: unknown,
  userId: string | null,
  privateEnabled: boolean = process.env.R2_PRIVATE_DELIVERABLES === "1",
): string {
  const base = userId ? `u/${userId}` : "uploads";
  return kind === "deliverable" && privateEnabled ? `private/${base}` : base;
}
