# Deployment (Coolify)

Sellisy is deployed with Coolify from the `Dockerfile` in this repo. Set the variables below on the application in Coolify (Environment Variables tab).

## Database

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (from the Postgres database you created in Coolify: use its internal URL) |

## Application

| Variable | Description |
|---|---|
| `SESSION_SECRET` | Random string for Express session encryption |
| `APP_URL` | Public URL of the deployed app (e.g., `https://sellisy.com`) |
| `PORT` | Server port (defaults to 5000; must match the port exposed in Coolify) |
| `ADMIN_EMAIL` | Email for the platform admin account |
| `ADMIN_PASSWORD` | Password for the platform admin account |

## Auth (Clerk)

| Variable | Description |
|---|---|
| `CLERK_SECRET_KEY` | Clerk secret key (`sk_...`) |
| `CLERK_PUBLISHABLE_KEY` | Clerk publishable key (`pk_...`) |
| `CLERK_AUTH_DOMAIN` | Custom auth domain — defaults to `clerk.sellisy.com` |

## Stripe (Platform-level)

| Variable | Description |
|---|---|
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (**required in production** — webhook will reject events without it) |

**Webhook setup**: at https://dashboard.stripe.com/webhooks add an endpoint pointing to `{APP_URL}/api/stripe/webhook`. Subscribe to:
- `checkout.session.completed`
- `charge.refunded`
- `refund.created`
- `refund.updated`

## PayPal (Platform-level webhooks)

Store owners still configure their own PayPal credentials **per store** (for accepting payments). The platform-level credentials below are only needed for **receiving refund/chargeback webhooks**.

| Variable | Description |
|---|---|
| `PAYPAL_CLIENT_ID` | Platform-level PayPal app client ID (used to authenticate webhook verification calls) |
| `PAYPAL_CLIENT_SECRET` | Platform-level PayPal app client secret |
| `PAYPAL_WEBHOOK_ID` | Webhook resource ID from the PayPal dashboard (generated when you create the webhook below) |
| `PAYPAL_API_BASE` | Defaults to `https://api-m.paypal.com` (live). Set to `https://api-m.sandbox.paypal.com` for sandbox testing |

**Webhook setup**: at https://developer.paypal.com/dashboard/applications, open your app → Webhooks → Add. URL: `{APP_URL}/api/paypal/webhook`. Event types:
- `PAYMENT.CAPTURE.REFUNDED`
- `PAYMENT.CAPTURE.REVERSED`

Copy the generated Webhook ID into `PAYPAL_WEBHOOK_ID`.

⚠️ If `PAYPAL_WEBHOOK_ID` is unset, the webhook route fails closed (rejects every event).

## SendGrid

| Variable | Description |
|---|---|
| `SENDGRID_API_KEY` | SendGrid API key |
| `SENDGRID_FROM_EMAIL` | Verified sender email address |

**Event webhook setup** (bounce / complaint / unsubscribe → suppression list): at https://app.sendgrid.com/settings/mail_settings → Event Webhook:
- HTTP POST URL: `{APP_URL}/api/sendgrid/webhook`
- Enable: **Bounced**, **Dropped**, **Spam Reports**, **Unsubscribes**, **Group Unsubscribes**
- Toggle the webhook **on**

Bounced / spam-reported addresses are automatically added to `email_suppression` and skipped on subsequent sends.

## Cloudflare R2 (Object Storage)

| Variable | Description |
|---|---|
| `R2_ACCESS_KEY_ID` | R2 API token access key ID |
| `R2_SECRET_ACCESS_KEY` | R2 API token secret access key |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_BUCKET_NAME` | R2 bucket name (default: `sellisy-storage`) |
| `R2_PUBLIC_URL` | Public URL for the bucket (default: `https://cdn.sellisy.com`) |

## Cloudflare (Custom Domains)

| Variable | Description |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with Zone and SSL permissions |
| `CLOUDFLARE_ZONE_ID` | Zone ID for the Cloudflare domain |

## Gumroad (Optional — required only for the one-click "Connect Gumroad" import flow)

Without these set, the importer falls back to letting users paste a personal access token manually.

| Variable | Description |
|---|---|
| `GUMROAD_CLIENT_ID` | OAuth Application ID from your Gumroad app |
| `GUMROAD_CLIENT_SECRET` | OAuth Application Secret from your Gumroad app |
| `GUMROAD_OAUTH_REDIRECT_URI` | Optional override; defaults to `${APP_URL}/api/integrations/gumroad/oauth/callback` |

### Registering the Gumroad app

1. Sign in to Gumroad as the platform owner
2. Go to **Settings → Advanced → Applications** (https://app.gumroad.com/settings/advanced)
3. Click **Create application**
4. **Name:** `Sellisy` (or any name your users will see on the consent screen)
5. **Redirect URI:** `https://sellisy.com/api/integrations/gumroad/oauth/callback` — must match `GUMROAD_OAUTH_REDIRECT_URI` exactly (or `${APP_URL}/api/integrations/gumroad/oauth/callback` if you didn't set the override)
6. **Icon:** upload your logo (optional, shown on the consent screen)
7. Save → copy the **Application ID** to `GUMROAD_CLIENT_ID` and **Application Secret** to `GUMROAD_CLIENT_SECRET` in Coolify
8. Restart the service so the new env vars load

## Sentry (Optional — error monitoring)

Opt-in. With `SENTRY_DSN` unset, both the server and client SDKs no-op
and no requests fire to Sentry.

| Variable | Where | Description |
|---|---|---|
| `SENTRY_DSN` | Coolify env (runtime) | DSN from your Sentry project — server-side errors report here |
| `VITE_SENTRY_DSN` | Coolify env, "Available at Buildtime" ticked | DSN for the browser SDK. Inlined into the client bundle by Vite at build. Often the same project as `SENTRY_DSN` |
| `VITE_RELEASE` | Optional, build time | Tag client errors with a release name; defaults to Vite mode if unset |

The server uses Coolify's `SOURCE_COMMIT` as its release name.

## Discord (Optional — auto-role granting, scaffold only)

The schema + product-editor UI for Discord auto-role are shipped, but the
bot worker that actually grants roles isn't yet. See
[docs/discord-integration.md](docs/discord-integration.md) for full plan.
When you wire up the worker, you'll need:

| Variable | Description |
|---|---|
| `DISCORD_BOT_TOKEN` | Bot user token from a Sellisy-owned Discord app |
| `DISCORD_CLIENT_ID` | OAuth client ID (used for buyer-side Connect Discord flow) |
| `DISCORD_CLIENT_SECRET` | OAuth client secret |

Leave all three unset until the worker ships — the product-editor UI
will still let owners enter guild/role IDs, but no grants will fire.

## Migration policy (post-May 22 incident)

**Do not enable `RUN_MIGRATIONS=true`** in Coolify. `drizzle-kit push`
has demonstrated it silently no-ops or destructively renames on
schema deltas it can't disambiguate. Always:

1. Land schema.ts changes in the same PR as a numbered `migrations/*.sql`
   file. (The GitHub Actions check `schema-migration-check.yml` enforces
   this — PRs that miss the migration fail CI.)
2. Apply the migration against prod **before** merging the PR:
   ```bash
   psql $DATABASE_URL -f migrations/####_*.sql
   ```
3. Then merge → Coolify redeploys → new code runs against the migrated DB.

The Coolify database is normally not reachable from the internet. Run `psql` from the server itself (SSH in, or use the database's Terminal tab in Coolify), or temporarily enable the database's public port, apply, and turn it off again.

## Quick Setup

1. In Coolify, create a PostgreSQL database and a Redis database in the same project as the app.
2. Create the application from this Git repository. Build pack: **Dockerfile**. Port: **5000**.
3. Add the environment variables above. Tick **Available at Buildtime** for every `VITE_*` variable, or the browser bundle is built without it.
4. Set the health check to `GET /api/health` (it returns 200 only when the database answers), so a redeploy switches traffic only once the new container is ready.
5. Set `APP_URL` to the public URL and deploy.

### Behind Cloudflare

Nothing to configure. The app recognises Cloudflare's published addresses and works out each visitor's real address on its own, with or without Cloudflare in front, and request headers cannot fake it. Leave `TRUST_PROXY_HOPS` unset.

Recommended anyway: restrict the server's firewall for ports 80/443 to Cloudflare's IP ranges, so nobody can reach the server while skipping Cloudflare's protection (this is also what stops floods such as HTTP/2 Rapid Reset before they reach you).

## Compliance and AI (added December 2026)

| Variable | Required | What it does |
|---|---|---|
| `SELLISY_POSTAL_ADDRESS` | **Yes, for any marketing email** | Physical postal address printed in every commercial email (CAN-SPAM). While empty, newsletters, cart recovery, cross-sell and review-request emails are not sent. Receipts and login emails are unaffected. |
| `AGENT_MODEL` | No | Model behind store agents. Default `claude-opus-5-5`. Set `claude-haiku-5-5` for the lowest cost per run. |
| `SUBLEVEL_MODEL` | No | Model for building Sublevels and reviewing learner answers. Falls back to `AGENT_MODEL`. |
| `AGENT_EFFORT` | No | Reasoning effort for agents (`low` default). |
| `TRUST_PROXY_HOPS` | No | How many proxies of your own sit directly in front of the app. Default `1` (Coolify's proxy). Cloudflare is detected automatically and is not counted. |
| `PLATFORM_AI_DAILY_LIMIT_USD` | No | Safety breaker: when a server instance has spent this much on AI in one UTC day, all AI features pause until midnight. Default `50`. |

Migrations to apply, in order: `0030_agents.sql`, `0031_marketing_opt_outs.sql`, `0032_review_replies.sql`, `0033_sublevels.sql`, `0034_customer_touches.sql`, `0035_social.sql`, `0036_license_keys.sql`.

`0036_license_keys.sql` adds licence keys in two tables of their own. Until it is applied the rest of the app runs unchanged and the licence key switch on a product shows as not available.

## Finder agent: AI images and Pinterest (added December 2026)

| Variable | Required | What it does |
|---|---|---|
| `GEMINI_API_KEY` | For any AI image | Google Gemini key used to generate pictures. Needs a paid tier: image output is not on the free tier. Without it, no pins can be made. |
| `GEMINI_IMAGE_MODEL` | No | Image model. Default `gemini-nano-banana-3`. |
| `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET` | For Pinterest | From your app at developers.pinterest.com. |
| `PINTEREST_API_BASE` | No | Default `https://api.pinterest.com/v5`. While the app only has Trial access, set `https://api-sandbox.pinterest.com/v5`. |
| `GUMROAD_TOKEN_ENCRYPTION_KEY` | For Pinterest | Already used for Gumroad import. The same key encrypts stored Pinterest tokens. 64 hex characters. |

In the Pinterest developer app, register this redirect URI exactly: `{APP_URL}/api/social/pinterest/callback`.

Generated pictures are saved under `social/` in the R2 bucket and must be publicly readable at `R2_PUBLIC_URL`, because Pinterest downloads the picture from that address.

Stripe: enable the `customer.subscription.deleted` event on the platform webhook endpoint, so an ended plan returns the account to the base tier.
