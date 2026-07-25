# R2 Private Deliverables — Runbook

Goal: close the security hole where a **refunded/expired buyer keeps permanent
access** to a purchased file, because paid files resolve to permanent, unsigned
`cdn.sellisy.com/...` public URLs. Token revocation/expiry is otherwise
cosmetic against someone who saved the URL.

## Chosen approach: private key-prefix + one Cloudflare rule

We do **not** flip the whole bucket private (that would break every product
image — images and deliverables share the same public bucket). Instead:

- **Display assets** (thumbnails, hero, logos) keep uploading to the public
  `u/<userId>/…` prefix and render via plain `<img src="cdn.sellisy.com/…">`.
- **Deliverable files** (paid downloads) upload to a **`private/u/<userId>/…`**
  prefix.
- A single Cloudflare rule blocks **unsigned** public access to
  `cdn.sellisy.com/private/*`.
- Buyer downloads already resolve through **signed** URLs
  (`signedDownloadUrlFor` → `getDownloadPresignedUrl`, signed against the R2 S3
  endpoint `…r2.cloudflarestorage.com`), so they keep working even when the
  public `/private/*` path is blocked. Revocation/expiry finally bite.

This is simpler than a dedicated second bucket (no second S3 client, no
per-key bucket resolution) and the download path is unchanged.

## Code — DONE (shipped)

- Signed downloads: `/api/download/:token` returns short-lived (1h) signed URLs
  for single-file (redirect + watermark fetch) and multi-file (JSON) — commit
  `91b402c` / `r2Storage.signedDownloadUrlFor`.
- Upload routing: the client marks deliverable uploads with `kind:"deliverable"`
  (`client/src/hooks/use-upload.ts`; call sites in my-products, library,
  gumroad-importer). The upload endpoint routes them via
  `resolveUploadPrefix()` (`server/lib/upload-prefix.ts`, tested in
  `tests/upload-prefix.test.ts`).
- **Gated by `R2_PRIVATE_DELIVERABLES=1`.** Until that env var is set,
  `resolveUploadPrefix` returns the old public prefix for everything — so
  deploying the code changes **nothing**. Images are never routed private.

## Operator cutover (infra — YOUR steps)

1. **Add the Cloudflare rule.** On the zone serving `cdn.sellisy.com`, add a
   WAF/Transform rule: **block** (or return 403) requests where the URL path
   starts with `/private/`. (Signed downloads bypass this — they hit the R2 S3
   endpoint, not `cdn.sellisy.com`.)
2. **Set the env var** `R2_PRIVATE_DELIVERABLES=1` on the API service (Railway)
   and redeploy. From now on, **new** deliverable uploads land under
   `private/…` and are protected.
3. (Optional, complete fix) **Migrate existing deliverables.** Old deliverables
   still live under the public prefix. One-time: copy each existing deliverable
   object to the `private/…` key and update its DB `fileUrl`/`storageKey`.
   **Copy, never move** — R2 objects are never deleted by policy. New uploads
   are already private after step 2; the migration only covers pre-existing
   files.

## Verify (all four must pass after cutover)

1. A raw `https://cdn.sellisy.com/private/u/<uid>/<file>` URL returns **403**.
2. A raw product **image** URL (`…/u/<uid>/…`, no `/private/`) still returns
   **200** and renders on the storefront.
3. Buying → `/api/download/:token` still downloads the file (via signed URL),
   and **PDF watermarking** still works.
4. After a **refund**, the download link returns **410** (token revoked) and the
   raw `/private/*` URL no longer resolves.

## Status

- Code (upload routing + signed downloads + gating + tests): **shipped**.
- Infra (Cloudflare `/private/*` rule + `R2_PRIVATE_DELIVERABLES=1` + optional
  migration): **operator action** — steps above.
