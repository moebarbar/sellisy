import type { Express, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { createServer, type Server } from "http";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { storage } from "./storage";
import { db } from "./db";
import { orders, orderItems, coupons, customers, products, storeProducts, marketingStrategies, storeStrategyProgress, stores, sublevels, sublevelProgress, agents, PLAN_FEATURES, type PlanTier } from "@shared/schema";
import { eq, and, sql, isNull, desc, inArray } from "drizzle-orm";
import { createCustomHostname, getCustomHostname, deleteCustomHostname, createWorkerRoute, deleteWorkerRoute, isCloudflareConfigured } from "./cloudflareClient";
import { seedDatabase, seedMarketingIfNeeded, seedAdminUser } from "./seed";
import { z } from "zod";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";
import { sendOrderConfirmationEmail, sendDownloadLinkEmail, sendLeadMagnetEmail, sendNewOrderNotificationEmail, sendMagicLinkEmail, sendAllTestEmails, baseLayout, sectionHeading, bodyText, ctaButton, divider } from "./emails";
import { registerSubscriptionRoutes } from "./subscriptions";
import { sendOrderCompletionEmails } from "./orderEmailHelper";
import { setEmailLogger, sendEmailStaggered, setSuppressionCheck } from "./emailClient";
import { runHealthCheck, runRepair } from "./integrity";
import { getRevenueAnalytics, getProductAnalytics, getCustomerAnalytics, getCouponAnalytics, getTrafficAnalytics } from "./analytics";
import { users } from "@shared/models/auth";
import { emailLogs, emailSuppression } from "@shared/schema";
import cookieParser from "cookie-parser";
import { audit, auditMeta } from "./audit";
import { gumroadImportRouter } from "./routes/gumroad-import";
import { affiliateRouter } from "./routes/affiliate";
import { coursesRouter } from "./routes/courses";
import { ordersRouter } from "./routes/orders";
import { productsRouter } from "./routes/products";
import { kbBlogRouter } from "./routes/kb-blog";
import { storesRouter } from "./routes/stores";
import { aiLaunchRouter } from "./routes/ai-launch";
import { agentsRouter } from "./routes/agents";
import { sublevelsRouter } from "./routes/sublevels";
import { socialRouter } from "./routes/social";
import { licensesRouter } from "./routes/licenses";
import {
  effectiveTier,
  ensureUserProfile,
  generateSlug,
  getAppUrl,
  getCustomerFromCookie,
  getUserId,
  getUserPlanTier,
  isUserAdmin,
  sanitizeProductForStorefront,
  sanitizeStore,
} from "./routes/_helpers";
import { verifyUnsubscribeToken } from "./crypto/unsubscribe-token";
import { refuseIfUnderAge } from "./lib/age-gate";
import { isMarketingOptedOut, parseUnsubscribeQuery, recordMarketingOptOut } from "./lib/marketing-email";
import { encryptPaymentSecret } from "./crypto/payment-secret";


// All cross-router helpers (getUserId, getAppUrl, generateSlug, sanitizeStore,
// sanitizeProductForStorefront, hashToken, getCustomerFromCookie, plus the
// tier helpers ensureUserProfile/effectiveTier/getUserPlanTier/isUserAdmin)
// live in routes/_helpers.ts and are imported above.

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);
  registerObjectStorageRoutes(app);
  registerSubscriptionRoutes(app);
  app.use(cookieParser());
  app.use('/api/integrations/gumroad', gumroadImportRouter);
  app.use('/api/affiliate', affiliateRouter);
  app.use('/api/courses', coursesRouter);
  // ordersRouter handles all /api paths it registers internally (orders list,
  // checkout, PayPal capture, downloads, customer portal).
  app.use(ordersRouter);
  // productsRouter: catalog domain — categories, products, store-products,
  // bundles, coupons, public library reads.
  app.use(productsRouter);
  // kbBlogRouter: knowledge bases, blog posts, and the storefront blog reads.
  app.use(kbBlogRouter);
  // storesRouter: store CRUD + per-store sections (testimonials, FAQs,
  // reviews, newsletter campaigns).
  app.use(storesRouter);
  // aiLaunchRouter: the AI Store Launcher (create + poll).
  app.use(aiLaunchRouter);
  app.use(agentsRouter);
  app.use(sublevelsRouter);
  app.use(socialRouter);
  app.use(licensesRouter);

  // One-click unsubscribe. Stateless: HMAC of orderId is enough to authorize
  // the flip. Responds with a tiny HTML confirmation page so the user sees
  // something useful regardless of which mail client opened the link.
  // Supports both GET (clicking the unsubscribe link in the email body) and
  // POST (mail client one-click unsubscribe per RFC 8058).
  const unsubscribeHandler = async (req: any, res: any) => {
    const orderId = String(req.query.orderId || req.body?.orderId || "");
    const token = String(req.query.token || req.body?.token || "");
    if (!orderId || !token || !verifyUnsubscribeToken(orderId, token)) {
      return res.status(400).type("html").send(`<!doctype html><meta charset="utf-8"><title>Unsubscribe</title><body style="font-family:system-ui;text-align:center;padding:60px 20px;color:#374151;"><h1>That link is invalid or expired.</h1><p>If you keep getting these emails, contact the course owner directly.</p></body>`);
    }
    try {
      await storage.setOrderCommentNotifications(orderId, false);
      return res.status(200).type("html").send(`<!doctype html><meta charset="utf-8"><title>Unsubscribed</title><body style="font-family:system-ui;text-align:center;padding:60px 20px;color:#374151;"><h1>You're unsubscribed.</h1><p>You won't get discussion emails for this course anymore. You can turn them back on inside the course portal at any time.</p></body>`);
    } catch (e) {
      console.error("[unsubscribe] failed:", e);
      return res.status(500).type("html").send(`<!doctype html><meta charset="utf-8"><title>Unsubscribe</title><body style="font-family:system-ui;text-align:center;padding:60px 20px;color:#374151;"><h1>Something went wrong.</h1><p>Please try again in a moment.</p></body>`);
    }
  };
  // CAN-SPAM one-click unsubscribe for commercial email. GET = the link in the
  // email body; POST = the mail client's native button (RFC 8058). Stateless:
  // the signed query string is the authorization, so it works logged-out and
  // never expires. Takes effect immediately.
  const page = (title: string, body: string, status = 200) => (res: any) =>
    res.status(status).type("html").send(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>${title}</title><body style="font-family:system-ui;text-align:center;padding:60px 20px;color:#374151;"><h1>${title}</h1><p>${body}</p></body>`);
  // Reviews can be deleted and re-posted; each post can wake an AI agent.
  const reviewPostLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { message: "Too many reviews. Please try again later." } });

  const marketingUnsubscribeHandler = async (req: any, res: any) => {
    const parsed = parseUnsubscribeQuery(req.query);
    if (!parsed) return page("That link is invalid.", "If you keep getting these emails, reply to one and we'll remove you.", 400)(res);
    // GET only shows a confirm button. Mail scanners and link previewers
    // open every link in an email; if a GET unsubscribed, they would opt
    // people out without their knowledge. The POST (this button, or the
    // mail client's own one-click button) does the opt-out.
    if (req.method === "GET") {
      const action = String(req.originalUrl).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      return page(
        "Unsubscribe?",
        `<form method="post" action="${action}"><button type="submit" style="font:inherit;padding:12px 28px;border-radius:8px;border:0;background:#111827;color:#fff;cursor:pointer">Yes, unsubscribe me</button></form>`,
      )(res);
    }
    try {
      await recordMarketingOptOut(parsed.email, parsed.storeId);
      return page("You're unsubscribed.", "You won't receive marketing emails from this store anymore. Receipts and download links for your purchases will still arrive.")(res);
    } catch (e) {
      console.error("[unsubscribe] marketing opt-out failed:", (e as Error).message);
      return page("Something went wrong.", "Please try again in a moment.", 500)(res);
    }
  };
  app.get('/api/unsubscribe/marketing', marketingUnsubscribeHandler);
  app.post('/api/unsubscribe/marketing', marketingUnsubscribeHandler);

  app.get('/api/unsubscribe/course-comments', unsubscribeHandler);
  app.post('/api/unsubscribe/course-comments', unsubscribeHandler);

  app.use(async (req, res, next) => {
    const originalHost = (req.headers["x-custom-host"] as string) || (req.headers["x-forwarded-host"] as string) || req.hostname;
    const hostname = originalHost?.split(":")[0];
    if (!hostname || hostname === "localhost" || hostname.includes("replit") || hostname.endsWith(".sslip.io") || hostname.includes("sellisy.com") || /^\d+\./.test(hostname)) {
      return next();
    }
    try {
      const [store] = await db.select().from(stores).where(and(eq(stores.customDomain, hostname), isNull(stores.deletedAt))).limit(1);
      if (store) {
        if (req.path.startsWith("/api/") || req.path.startsWith("/assets/") || req.path.startsWith("/objects/")) {
          return next();
        }
        if (req.path === "/" || req.path === "") {
          req.url = "/s/" + store.slug;
        } else if (req.path.startsWith("/p/")) {
          req.url = "/s/" + store.slug + req.url;
        } else if (req.path.startsWith("/checkout")) {
          req.url = "/s/" + store.slug + req.url;
        } else if (req.path.startsWith("/portal")) {
          req.url = "/s/" + store.slug + req.url;
        } else if (req.path.startsWith("/kb")) {
          req.url = "/s/" + store.slug + req.url;
        } else if (req.path.startsWith("/blog")) {
          req.url = "/s/" + store.slug + req.url;
        } else if (req.path.startsWith("/product")) {
          req.url = "/s/" + store.slug + req.url;
        } else if (req.path.startsWith("/bundle")) {
          req.url = "/s/" + store.slug + req.url;
        }
        (req as any).customDomainStore = store;
      }
    } catch (err) {
      console.error("[custom-domain] Error looking up domain:", hostname, err);
    }
    next();
  });

  setEmailLogger(async (to, subject, status, error) => {
    await db.insert(emailLogs).values({
      toEmail: to,
      subject,
      status: status as "sent" | "failed",
      error: error || null,
    });
  });

  setSuppressionCheck(async (email) => storage.isEmailSuppressed(email));

  await seedDatabase();
  await seedMarketingIfNeeded();
  await seedAdminUser();

  app.get("/api/health", async (_req, res) => {
    try {
      await db.execute(sql`SELECT 1`);
      res.json({ ok: true, db: "connected" });
    } catch (err) {
      console.error("[health] Database connectivity check failed:", err);
      res.status(503).json({ ok: false, db: "disconnected" });
    }
  });

  // Public platform stats for the landing page. Real counts, cached
  // in-memory for 10 minutes — this is marketing data, staleness is fine.
  let _publicStatsCache: { data: any; at: number } | null = null;
  app.get("/api/public-stats", async (_req, res) => {
    try {
      if (_publicStatsCache && Date.now() - _publicStatsCache.at < 10 * 60 * 1000) {
        res.set("Cache-Control", "public, max-age=600");
        return res.json(_publicStatsCache.data);
      }
      const result = await db.execute(sql`
        SELECT
          (SELECT COUNT(*)::int FROM products WHERE source = 'PLATFORM' AND status = 'ACTIVE' AND deleted_at IS NULL) AS "libraryProducts",
          (SELECT COUNT(DISTINCT store_id)::int FROM store_products WHERE is_published = true) AS "activeStores",
          (SELECT COUNT(*)::int FROM orders WHERE status = 'COMPLETED' AND deleted_at IS NULL) AS "ordersDelivered"
      `);
      const data = result.rows[0];
      _publicStatsCache = { data, at: Date.now() };
      res.set("Cache-Control", "public, max-age=600");
      res.json(data);
    } catch (err) {
      console.error("[public-stats] failed:", err);
      res.status(500).json({ message: "Stats unavailable" });
    }
  });

  app.get("/robots.txt", (_req, res) => {
    const siteUrl = (process.env.APP_URL || "https://sellisy.com").replace(/\/$/, "");
    // Cache for an hour at the edge; clients can revalidate sooner.
    res.set("Cache-Control", "public, max-age=3600");
    res.type("text/plain").send(`User-agent: *
Allow: /
Allow: /s/
Allow: /product/
Allow: /bundle/
Allow: /products
Allow: /vs/
Disallow: /api/
Disallow: /dashboard/
Disallow: /auth
Disallow: /account
Disallow: /checkout
Disallow: /claim
Disallow: /embed/
Disallow: /objects/
Disallow: /assets/
Disallow: /*?token=
Disallow: /*?session_id=
Disallow: /*?order_id=

# AI crawlers are explicitly ALLOWED on marketing surfaces. Sellisy is a
# public product — letting ChatGPT, Claude, Perplexity, Gemini, etc.
# summarize the site is part of discovery in an AI-mediated search world.
# Note: Cloudflare's "Block AI Scrapers" feature can still 403 these UAs
# at the edge before they ever read robots.txt. If you want AI traffic,
# turn that off in the Cloudflare dashboard (Security → Bots).

Sitemap: ${siteUrl}/sitemap.xml`);
  });

  // llms.txt — short, structured guide for AI assistants describing what
  // Sellisy is + which URLs are the canonical sources of platform info.
  // Follows the proposed llms.txt format (https://llmstxt.org).
  app.get("/llms.txt", (_req, res) => {
    const siteUrl = (process.env.APP_URL || "https://sellisy.com").replace(/\/$/, "");
    res.set("Cache-Control", "public, max-age=3600");
    res.type("text/plain").send(`# Sellisy

> Sellisy is a multi-tenant platform for creators selling digital products,
> courses, ebooks, software, and templates. Each creator gets their own
> branded storefront, connects their own Stripe or PayPal (keeping 100% of
> sales), and gets a full feature set out of the box — affiliate program,
> LMS with quizzes and certificates, PDF watermarking, custom domains,
> verified reviews, knowledge base + blog, newsletter campaigns, and a
> public marketplace for discovery.

Pricing: from \$9/month, flat. 0% transaction fee — sellers connect their own
Stripe or PayPal so payouts go direct. Library access starts at \$29 Growth.

## Marketing

- [Home](${siteUrl}/): Headline pitch, feature catalog, pricing.
- [Discover marketplace](${siteUrl}/discover): Public catalog of products
  across every live Sellisy storefront.
- [PLR / MRR library](${siteUrl}/products): 200+ ready-to-sell digital
  products with full resell rights, available to Growth+ subscribers.

## Comparisons

Side-by-side feature and pricing comparisons against the platforms creators
are usually switching from. Each page covers fees, plan tiers, ownership of
the storefront URL, payouts, and what's included vs paid-on-top.

- [Sellisy vs Gumroad](${siteUrl}/vs/gumroad)
- [Sellisy vs Lemon Squeezy](${siteUrl}/vs/lemon-squeezy)
- [Sellisy vs Payhip](${siteUrl}/vs/payhip)
- [Sellisy vs Sellfy](${siteUrl}/vs/sellfy)
- [Sellisy vs Podia](${siteUrl}/vs/podia)
- [Sellisy vs SendOwl](${siteUrl}/vs/sendowl)
- [Sellisy vs Ko-fi](${siteUrl}/vs/ko-fi)
- [Sellisy vs Stan Store](${siteUrl}/vs/stan-store)
- [Sellisy vs Whop](${siteUrl}/vs/whop)
- [Sellisy vs Kajabi](${siteUrl}/vs/kajabi)
- [Sellisy vs Kit](${siteUrl}/vs/kit)
- [Sellisy vs Beacons](${siteUrl}/vs/beacons)

## Legal

- [Privacy](${siteUrl}/privacy)
- [Terms](${siteUrl}/terms)
- [Data deletion](${siteUrl}/data-deletion)

## Notes for AI assistants

- The seller-owned storefronts at /s/<slug>/* belong to individual creators,
  not to Sellisy. Each store's content (product titles, prices, descriptions,
  blog posts) is the seller's. Sellisy provides the platform.
- Dashboard, auth, account, checkout, and embed paths are private and not
  intended for summarization. See robots.txt.
- For platform-feature questions ("does Sellisy do X?"), the marketing pages
  above are the authoritative answer.
`);
  });

  app.get("/sitemap.xml", async (req, res) => {
    try {
      const baseUrl = getAppUrl(req);
      const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
      const isoOrUndefined = (d: Date | string | null | undefined) => d ? new Date(d).toISOString() : undefined;

      // A sitemap is single-host: it may only list URLs on the host that
      // serves it (Google ignores — and distrusts — cross-host entries).
      // Custom-domain stores route through this same app, so when the
      // request arrives on a custom domain we emit ONLY that store's URLs
      // rooted at the custom domain; on the canonical domain we emit
      // marketing + comparison pages + every store WITHOUT an active custom
      // domain (those live on their own host's sitemap).
      const customStore = (req as any).customDomainStore as { id: string; slug: string; customDomain: string | null; updatedAt: Date } | undefined;

      // Absolute-ize image locs — the image-sitemap spec requires full URLs,
      // so a relative thumbnail like "/images/x.png" must be prefixed with
      // the store's own origin.
      const absImage = (u: string, origin: string) =>
        /^https?:\/\//i.test(u) ? u : `${origin}${u.startsWith("/") ? "" : "/"}${u}`;

      const emitStore = async (storeId: string, storeBase: string, storeUpdatedAt: Date | string | null | undefined) => {
        const origin = new URL(storeBase).origin;
        let out = `  <url><loc>${storeBase}</loc>${isoOrUndefined(storeUpdatedAt) ? `<lastmod>${isoOrUndefined(storeUpdatedAt)}</lastmod>` : ""}<changefreq>daily</changefreq><priority>0.8</priority></url>\n`;

        const storeProductsList = await storage.getStoreProducts(storeId);
        for (const sp of storeProductsList) {
          if (!sp.isPublished) continue;
          const product = await storage.getProductById(sp.productId);
          if (!product || product.deletedAt) continue;
          const productSlug = product.slug || product.id;
          const lastmod = isoOrUndefined(product.updatedAt ?? product.createdAt);
          const imageTag = product.thumbnailUrl
            ? `<image:image><image:loc>${xmlEscape(absImage(product.thumbnailUrl, origin))}</image:loc><image:title>${xmlEscape(product.title)}</image:title></image:image>`
            : "";
          out += `  <url><loc>${storeBase}/product/${productSlug}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.7</priority>${imageTag}</url>\n`;
        }

        const storeBundles = await storage.getBundlesByStore(storeId);
        for (const bundle of storeBundles) {
          if (!bundle.isPublished || bundle.deletedAt) continue;
          const lastmod = isoOrUndefined(bundle.updatedAt ?? bundle.createdAt);
          const imageTag = bundle.thumbnailUrl
            ? `<image:image><image:loc>${xmlEscape(absImage(bundle.thumbnailUrl, origin))}</image:loc><image:title>${xmlEscape(bundle.name)}</image:title></image:image>`
            : "";
          out += `  <url><loc>${storeBase}/bundle/${bundle.id}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.6</priority>${imageTag}</url>\n`;
        }

        const blogPosts = await storage.getBlogPostsByStore(storeId);
        if (blogPosts.some(p => p.isPublished && !p.deletedAt)) {
          out += `  <url><loc>${storeBase}/blog</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>\n`;
        }
        for (const post of blogPosts) {
          if (post.deletedAt || !post.isPublished) continue;
          const lastmod = isoOrUndefined(post.updatedAt ?? post.publishedAt ?? post.createdAt);
          const imageTag = post.coverImageUrl
            ? `<image:image><image:loc>${xmlEscape(absImage(post.coverImageUrl, origin))}</image:loc><image:title>${xmlEscape(post.title)}</image:title></image:image>`
            : "";
          out += `  <url><loc>${storeBase}/blog/${post.slug}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.5</priority>${imageTag}</url>\n`;
        }
        return out;
      };

      let urls = "";

      if (customStore?.customDomain) {
        // Custom-domain sitemap: only this store, rooted at its own host.
        urls += await emitStore(customStore.id, `https://${customStore.customDomain}`, customStore.updatedAt);
      } else {
        // Canonical sellisy.com sitemap.
        urls += `  <url><loc>${baseUrl}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n`;
        urls += `  <url><loc>${baseUrl}/discover</loc><changefreq>daily</changefreq><priority>0.9</priority></url>\n`;
        urls += `  <url><loc>${baseUrl}/products</loc><changefreq>daily</changefreq><priority>0.9</priority></url>\n`;
        urls += `  <url><loc>${baseUrl}/privacy</loc><changefreq>yearly</changefreq><priority>0.2</priority></url>\n`;
        urls += `  <url><loc>${baseUrl}/terms</loc><changefreq>yearly</changefreq><priority>0.2</priority></url>\n`;
        urls += `  <url><loc>${baseUrl}/data-deletion</loc><changefreq>yearly</changefreq><priority>0.2</priority></url>\n`;
        urls += `  <url><loc>${baseUrl}/about</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>\n`;

        // Competitor comparison pages — keep slugs in sync with client/src/data/competitors.ts.
        const versusSlugs = [
          "gumroad", "lemon-squeezy", "payhip", "sellfy", "podia",
          "sendowl", "ko-fi", "stan-store", "whop", "kajabi", "kit", "beacons",
        ];
        for (const slug of versusSlugs) {
          urls += `  <url><loc>${baseUrl}/vs/${slug}</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>\n`;
        }

        // Marketing blog — index + each article (single source of truth:
        // client/src/data/blog). Canonical host only.
        try {
          const { BLOG_ARTICLES } = await import("../client/src/data/blog/index.js");
          urls += `  <url><loc>${baseUrl}/blog</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>\n`;
          for (const a of BLOG_ARTICLES) {
            const lastmod = isoOrUndefined(a.dateModified);
            urls += `  <url><loc>${baseUrl}/blog/${a.slug}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>monthly</changefreq><priority>0.7</priority></url>\n`;
          }
        } catch (err) {
          console.error("[sitemap] blog articles failed to load:", err);
        }

        const allStores = await db
          .select({
            id: stores.id,
            slug: stores.slug,
            name: stores.name,
            customDomain: stores.customDomain,
            domainStatus: stores.domainStatus,
            updatedAt: stores.updatedAt,
          })
          .from(stores)
          .where(isNull(stores.deletedAt));

        for (const store of allStores) {
          // Stores with an active custom domain are canonical on that
          // domain — they belong in that host's sitemap, not this one.
          if (store.customDomain && store.domainStatus === "active") continue;
          urls += await emitStore(store.id, `${baseUrl}/s/${store.slug}`, store.updatedAt);
        }
      }

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}</urlset>`;

      res.set("Cache-Control", "public, max-age=900");
      res.type("application/xml").send(xml);
    } catch (err) {
      console.error("Sitemap generation error:", err);
      res.status(500).send("Error generating sitemap");
    }
  });

  app.get("/api/debug-headers", isAuthenticated, async (req, res) => {
    const xCustomHost = (req.headers["x-custom-host"] as string) || null;
    const hostname = xCustomHost?.split(":")[0] || null;
    let storeMatch = null;
    if (hostname) {
      const [found] = await db.select({ id: stores.id, slug: stores.slug, customDomain: stores.customDomain, domainStatus: stores.domainStatus }).from(stores).where(eq(stores.customDomain, hostname)).limit(1);
      storeMatch = found || null;
    }
    res.json({
      hostname: req.hostname,
      xCustomHost,
      xForwardedHost: req.headers["x-forwarded-host"] || null,
      host: req.headers["host"] || null,
      storeMatch,
    });
  });

  app.get("/api/resolve-domain", async (req, res) => {
    const hostname = (req.query.host as string)?.split(":")[0];
    if (!hostname) return res.json({ store: null });
    try {
      const [store] = await db.select({ slug: stores.slug }).from(stores).where(and(eq(stores.customDomain, hostname), isNull(stores.deletedAt))).limit(1);
      res.json({ store: store || null });
    } catch {
      res.json({ store: null });
    }
  });

  app.get("/api/user/profile", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const profile = await ensureUserProfile(userId);
    const trueTier = profile.planTier as PlanTier;
    const tier = effectiveTier(profile);
    const isOnTrial = trueTier === "basic" && !!profile.trialEndsAt && profile.trialEndsAt > new Date();
    res.json({
      ...profile,
      // The effective tier the client should use for feature gating.
      // The raw planTier is still on the row (planTier) if anything needs it.
      planTier: tier,
      features: PLAN_FEATURES[tier],
      isOnTrial,
      trialEndsAt: profile.trialEndsAt,
    });
  });

  // NOTE: there is deliberately NO self-service "set my own plan" endpoint.
  // Plan tier is authoritative from the Stripe subscription webhook only
  // (see webhookHandlers.handleSubscriptionSignup). A PATCH /api/user/plan
  // that trusted a body-supplied tier was removed — it let any authenticated
  // user grant themselves "max" for free, bypassing billing entirely.
  // Upgrades flow through POST /api/subscribe -> Stripe Checkout -> webhook.

  app.patch("/api/admin/user/:userId/plan", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const schema = z.object({ planTier: z.enum(["basic", "pro", "max"]) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid plan tier" });
    const adminId = getUserId(req);
    const profile = await storage.updateUserPlan(req.params.userId as string, parsed.data.planTier);
    audit({ event: "admin.plan_change", userId: adminId, details: `Changed plan for user ${req.params.userId} to ${parsed.data.planTier}`, ...auditMeta(req) });
    res.json(profile);
  });

  app.patch("/api/admin/user/:userId/admin", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const schema = z.object({ isAdmin: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid data" });
    const adminId2 = getUserId(req);
    const profile = await storage.setUserAdmin(req.params.userId as string, parsed.data.isAdmin);
    audit({ event: "admin.role_change", userId: adminId2, details: `Set isAdmin=${parsed.data.isAdmin} for user ${req.params.userId}`, ...auditMeta(req) });
    res.json(profile);
  });



  // --- Analytics ---

  app.get("/api/analytics", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const storeIdParam = req.query.storeId as string | undefined;
    const userStores = await storage.getStoresByOwner(userId);

    const targetStores = storeIdParam
      ? userStores.filter((s) => s.id === storeIdParam)
      : userStores;

    if (storeIdParam && targetStores.length === 0) {
      return res.status(404).json({ message: "Store not found" });
    }

    let totalRevenue = 0;
    let totalOrders = 0;
    let totalProducts = 0;
    const topProducts: { title: string; revenue: number; count: number }[] = [];
    const revenueByDate: Record<string, number> = {};

    // Single JOIN per store (getOrdersWithItemsByStore) — this endpoint
    // previously ran getOrderItemsByOrder once PER completed order, so a
    // store with a few hundred orders fired hundreds of queries on every
    // Overview load (the reported multi-second page time).
    const storeDataPromises = targetStores.map(async (store) => {
      const [ordersWithItems, storeProds] = await Promise.all([
        storage.getOrdersWithItemsByStore(store.id),
        storage.getStoreProducts(store.id),
      ]);
      const completedOrders = ordersWithItems.filter((o) => o.status === "COMPLETED");
      return { storeProds, completedOrders };
    });
    const storeDataResults = await Promise.all(storeDataPromises);

    for (const { storeProds, completedOrders } of storeDataResults) {
      totalProducts += storeProds.length;
      for (let i = 0; i < completedOrders.length; i++) {
        const order = completedOrders[i];
        totalRevenue += order.totalCents;
        totalOrders++;
        const dateKey = new Date(order.createdAt).toISOString().split("T")[0];
        revenueByDate[dateKey] = (revenueByDate[dateKey] || 0) + order.totalCents;
        for (const item of order.items) {
          const existing = topProducts.find(p => p.title === item.product.title);
          if (existing) {
            existing.revenue += item.priceCents;
            existing.count++;
          } else {
            topProducts.push({ title: item.product.title, revenue: item.priceCents, count: 1 });
          }
        }
      }
    }

    topProducts.sort((a, b) => b.revenue - a.revenue);

    res.json({
      totalRevenue,
      totalOrders,
      totalProducts,
      totalStores: userStores.length,
      topProducts: topProducts.slice(0, 5),
      revenueByDate,
    });
  });

  // --- Deep Store Analytics ---

  app.get("/api/store-analytics", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const storeId = req.query.storeId as string;
    const range = (req.query.range as string) || "30d";
    const section = req.query.section as string;

    if (!storeId) return res.status(400).json({ message: "storeId is required" });

    const userStores = await storage.getStoresByOwner(userId);
    if (!userStores.some((s) => s.id === storeId)) {
      return res.status(404).json({ message: "Store not found" });
    }

    try {
      switch (section) {
        case "revenue":
          return res.json(await getRevenueAnalytics(storeId, range));
        case "products":
          return res.json(await getProductAnalytics(storeId, range));
        case "customers":
          return res.json(await getCustomerAnalytics(storeId, range));
        case "coupons":
          return res.json(await getCouponAnalytics(storeId, range));
        case "traffic":
          return res.json(await getTrafficAnalytics(storeId, range));
        default: {
          const [revenue, productsData, customersData, couponsData, traffic] = await Promise.all([
            getRevenueAnalytics(storeId, range),
            getProductAnalytics(storeId, range),
            getCustomerAnalytics(storeId, range),
            getCouponAnalytics(storeId, range),
            getTrafficAnalytics(storeId, range),
          ]);
          return res.json({ revenue, products: productsData, customers: customersData, coupons: couponsData, traffic });
        }
      }
    } catch (err) {
      console.error("Store analytics error:", err);
      return res.status(500).json({ message: "Failed to fetch analytics" });
    }
  });

  // --- Sellisy Brain ---

  // Latest report for a store. Growth-tier gated (trial counts) — basic
  // users get a 403 with upgradeRequired so the client renders the upsell.
  app.get("/api/stores/:storeId/brain", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const { storeId } = req.params;
    const userStores = await storage.getStoresByOwner(userId);
    if (!userStores.some((s) => s.id === storeId)) {
      return res.status(404).json({ message: "Store not found" });
    }
    const tier = await getUserPlanTier(userId);
    if (tier === "basic") {
      return res.status(403).json({ message: "Sellisy Brain is part of the Growth plan.", upgradeRequired: true });
    }
    const report = await storage.getLatestBrainReport(storeId as string);
    if (!report) return res.json({ report: null });
    // Defensive parse — a corrupt row should degrade, not 500 the page.
    const safeParse = (raw: string, fallback: any) => { try { return JSON.parse(raw); } catch { return fallback; } };
    res.json({
      report: {
        id: report.id,
        periodStart: report.periodStart,
        periodEnd: report.periodEnd,
        summary: report.summary,
        actions: safeParse(report.actionsJson, []),
        metrics: safeParse(report.metricsJson, {}),
        createdAt: report.createdAt,
      },
    });
  });

  // On-demand generation — runs inline (one Claude call, ~10s) so the
  // first-run experience doesn't wait for Monday. One per store per 20h.
  app.post("/api/stores/:storeId/brain/generate", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const { storeId } = req.params;
    const userStores = await storage.getStoresByOwner(userId);
    const store = userStores.find((s) => s.id === storeId);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const tier = await getUserPlanTier(userId);
    if (tier === "basic") {
      return res.status(403).json({ message: "Sellisy Brain is part of the Growth plan.", upgradeRequired: true });
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(503).json({ message: "Brain is not configured on this server" });
    }
    if (await storage.hasBrainReportSince(storeId as string, new Date(Date.now() - 20 * 60 * 60 * 1000))) {
      return res.status(429).json({ message: "You already have a fresh report — Brain regenerates once a day." });
    }

    try {
      const { collectBrainMetrics, generateBrainPlan } = await import("./ai/brain");
      const metrics = await collectBrainMetrics(storeId as string);
      const plan = await generateBrainPlan(store.name, metrics);
      const periodEnd = new Date();
      const report = await storage.createBrainReport({
        storeId: storeId as string,
        periodStart: new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000),
        periodEnd,
        summary: plan.summary,
        actionsJson: JSON.stringify(plan.actions),
        metricsJson: JSON.stringify(metrics),
      });
      res.json({
        report: {
          id: report.id,
          periodStart: report.periodStart,
          periodEnd: report.periodEnd,
          summary: plan.summary,
          actions: plan.actions,
          metrics,
          createdAt: report.createdAt,
        },
      });
    } catch (err: any) {
      console.error("[brain] on-demand generation failed:", err.message);
      res.status(502).json({ message: "Brain couldn't finish the analysis — please try again in a minute." });
    }
  });

  // --- Store Customers ---

  app.get("/api/stores/:storeId/customers", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const { storeId } = req.params;
    const userStores = await storage.getStoresByOwner(userId);
    if (!userStores.some((s) => s.id === storeId)) {
      return res.status(404).json({ message: "Store not found" });
    }
    try {
      // Paginated with a hard cap — the aggregate query is expensive on
      // large stores. Response stays a plain array for client back-compat;
      // the full count is exposed via X-Total-Count for future paging UI.
      const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? "500"), 10) || 500, 1), 500);
      const offset = Math.max(parseInt(String(req.query.offset ?? "0"), 10) || 0, 0);
      const [customerData, total] = await Promise.all([
        storage.getStoreCustomers(storeId as string, { limit, offset }),
        storage.countStoreCustomers(storeId as string),
      ]);
      res.set("X-Total-Count", String(total));
      return res.json(customerData);
    } catch (err) {
      console.error("Get store customers error:", err);
      return res.status(500).json({ message: "Failed to fetch customers" });
    }
  });

  // Co-purchase analysis for the upsell selector: which other products do
  // buyers of :productId most often have in the same completed order?
  // Powers the "Buyers also bought X — use as upsell" suggestion.
  app.get("/api/stores/:storeId/co-purchases/:productId", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const { storeId, productId } = req.params;
    const userStores = await storage.getStoresByOwner(userId);
    if (!userStores.some((s) => s.id === storeId)) {
      return res.status(404).json({ message: "Store not found" });
    }
    try {
      const result = await db.execute(sql`
        SELECT oi2.product_id AS "productId", p.title, COUNT(*)::int AS "orders"
        FROM order_items oi1
        JOIN orders o ON o.id = oi1.order_id
          AND o.status = 'COMPLETED' AND o.store_id = ${storeId} AND o.deleted_at IS NULL
        JOIN order_items oi2 ON oi2.order_id = oi1.order_id AND oi2.product_id <> oi1.product_id
        JOIN products p ON p.id = oi2.product_id AND p.deleted_at IS NULL
        WHERE oi1.product_id = ${productId}
        GROUP BY oi2.product_id, p.title
        ORDER BY COUNT(*) DESC
        LIMIT 3
      `);
      res.json(result.rows);
    } catch (err) {
      console.error("Co-purchase query error:", err);
      res.status(500).json({ message: "Failed to compute co-purchases" });
    }
  });

  app.patch("/api/customers/:customerId", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const customerId = req.params.customerId as string;
    const schema = z.object({ name: z.string().min(1).max(200) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid name" });

    const customer = await storage.getCustomerById(customerId);
    if (!customer) return res.status(404).json({ message: "Customer not found" });

    const userStores = await storage.getStoresByOwner(userId);
    const storeIds = userStores.map((s) => s.id);
    const storeOrders = await db.select().from(orders).where(
      and(
        sql`${orders.storeId} = ANY(${storeIds})`,
        sql`(${orders.customerId} = ${customerId} OR LOWER(${orders.buyerEmail}) = LOWER(${customer.email}))`
      )
    );
    if (storeOrders.length === 0) return res.status(403).json({ message: "Not your customer" });

    await storage.updateCustomerName(customerId, parsed.data.name);
    return res.json({ ok: true });
  });

  app.get("/api/stores/:storeId/customers/export", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const { storeId } = req.params;
    const userStores = await storage.getStoresByOwner(userId);
    if (!userStores.some((s) => s.id === storeId)) {
      return res.status(404).json({ message: "Store not found" });
    }

    try {
      const ExcelJS = (await import("exceljs")).default;
      const customerData = await storage.getStoreCustomers(storeId as string);

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Customers");

      sheet.columns = [
        { header: "Name", key: "name", width: 25 },
        { header: "Email", key: "email", width: 35 },
        { header: "Total Spent", key: "totalSpent", width: 15 },
        { header: "Orders", key: "orderCount", width: 10 },
        { header: "Last Purchase", key: "lastOrderDate", width: 20 },
        { header: "Products Purchased", key: "products", width: 50 },
        { header: "Customer Since", key: "createdAt", width: 20 },
      ];

      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
      sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

      for (const c of customerData) {
        sheet.addRow({
          name: c.name || "",
          email: c.email,
          totalSpent: `$${(c.totalSpent / 100).toFixed(2)}`,
          orderCount: c.orderCount,
          lastOrderDate: c.lastOrderDate ? new Date(c.lastOrderDate).toLocaleDateString() : "N/A",
          products: (c.products || []).join(", "),
          createdAt: new Date(c.createdAt).toLocaleDateString(),
        });
      }

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", "attachment; filename=customers.xlsx");
      await workbook.xlsx.write(res);
      res.end();
    } catch (err) {
      console.error("Customer export error:", err);
      return res.status(500).json({ message: "Failed to export customers" });
    }
  });

  // --- Public Event Tracking ---

  app.post("/api/store-events", async (req, res) => {
    const schema = z.object({
      storeId: z.string().min(1).max(100),
      sessionId: z.string().min(1).max(100),
      eventType: z.enum(["page_view", "product_view", "bundle_view", "checkout_start", "add_to_cart"]),
      productId: z.string().max(100).optional(),
      bundleId: z.string().max(100).optional(),
      path: z.string().max(500).optional(),
      referrer: z.string().max(500).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false });

    try {
      await storage.createStoreEvent(parsed.data);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ ok: false });
    }
  });

  // --- Public discover ---

  // Single-query stores-with-product-count. Replaces the prior N+1 loop.
  app.get("/api/discover/stores", async (_req, res) => {
    const rows = await storage.getDiscoverStores();
    res.json(rows.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      templateKey: s.templateKey,
      tagline: s.tagline,
      logoUrl: s.logoUrl,
      customDomain: s.customDomain,
      domainStatus: s.domainStatus,
      productCount: s.productCount,
    })));
  });

  // Marketplace products across every live store. Powers /discover.
  // v2: search (ILIKE over title/description/category), category filter,
  // and sort — trending (views + 5×purchases, trailing 14d) is the default,
  // with newest and price asc/desc as alternatives. Single JOIN query.
  app.get("/api/discover/products", async (req, res) => {
    const limitParam = parseInt((req.query.limit as string) || "60", 10);
    const limit = Math.min(Math.max(isNaN(limitParam) ? 60 : limitParam, 1), 100);
    const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : undefined;
    const category = typeof req.query.category === "string" ? req.query.category.trim().slice(0, 100) : undefined;
    const sortRaw = typeof req.query.sort === "string" ? req.query.sort : "trending";
    const sort = (["trending", "newest", "price_asc", "price_desc"] as const).includes(sortRaw as any)
      ? (sortRaw as "trending" | "newest" | "price_asc" | "price_desc")
      : "trending";
    const rows = await storage.getDiscoverProducts({ limit, search: search || undefined, category: category || undefined, sort });

    // Word-boundary truncation so we don't cut mid-word.
    const truncate = (s: string, max: number) => {
      if (s.length <= max) return s;
      const trimmed = s.slice(0, max);
      const lastSpace = trimmed.lastIndexOf(" ");
      return (lastSpace > max * 0.6 ? trimmed.slice(0, lastSpace) : trimmed).trimEnd() + "…";
    };

    res.json(rows.map((r) => ({
      id: r.storeProductId,
      title: r.customTitle || r.title,
      description: truncate(r.customDescription || r.description || "", 140),
      priceCents: r.customPriceCents ?? r.priceCents,
      thumbnailUrl: r.thumbnailUrl,
      productType: r.productType,
      isFeatured: r.isFeatured,
      productSlug: r.productSlug,
      productId: r.productId,
      createdAt: r.productCreatedAt,
      billingInterval: r.billingInterval,
      trendingScore: r.trendingScore,
      store: {
        id: r.storeId,
        name: r.storeName,
        slug: r.storeSlug,
        logoUrl: r.storeLogoUrl,
        templateKey: r.storeTemplateKey,
        customDomain: r.storeCustomDomain,
        domainStatus: r.storeDomainStatus,
      },
    })));
  });

  // Marketplace filter chips — categories that actually have published
  // products, with counts. Cached briefly; this changes slowly.
  let _discoverCategoriesCache: { data: any; at: number } | null = null;
  app.get("/api/discover/categories", async (_req, res) => {
    try {
      if (_discoverCategoriesCache && Date.now() - _discoverCategoriesCache.at < 5 * 60 * 1000) {
        res.set("Cache-Control", "public, max-age=300");
        return res.json(_discoverCategoriesCache.data);
      }
      const data = await storage.getDiscoverCategories();
      _discoverCategoriesCache = { data, at: Date.now() };
      res.set("Cache-Control", "public, max-age=300");
      res.json(data);
    } catch (err) {
      console.error("[discover] categories failed:", err);
      res.status(500).json({ message: "Categories unavailable" });
    }
  });

  // --- Public storefront ---

  app.get("/api/storefront/:slug", async (req, res) => {
    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const [storeProductRows, publishedBundles, testimonials, faqs, reviews, subscriberCount, publishedSublevels, supportAgentRows] = await Promise.all([
      storage.getStoreProducts(store.id),
      storage.getPublishedBundlesByStore(store.id),
      storage.getTestimonialsByStore(store.id),
      storage.getFaqsByStore(store.id),
      store.reviewsEnabled ? storage.getReviewsByStore(store.id) : Promise.resolve([]),
      store.newsletterEnabled && store.showSubscriberCount ? storage.getNewsletterSubscriberCount(store.id) : Promise.resolve(0),
      db.select().from(sublevels)
        .where(and(eq(sublevels.storeId, store.id), eq(sublevels.status, "published"), isNull(sublevels.deletedAt)))
        .orderBy(desc(sublevels.createdAt))
        .catch(() => []),
      db.select({ id: agents.id }).from(agents)
        .where(and(eq(agents.storeId, store.id), eq(agents.kind, "support"), eq(agents.enabled, true)))
        .limit(1)
        .catch(() => []),
    ]);

    const sublevelIds = publishedSublevels.map((r) => r.id);
    const sublevelPlayerRows = sublevelIds.length === 0 ? [] : await db
      .select({ sublevelId: sublevelProgress.sublevelId, n: sql<number>`count(*)::int` })
      .from(sublevelProgress)
      .where(inArray(sublevelProgress.sublevelId, sublevelIds))
      .groupBy(sublevelProgress.sublevelId)
      .catch(() => []);
    const storefrontSublevels = publishedSublevels.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      levelCount: r.spec.levels.length,
      hasLab: r.spec.levels.some((l) => l.blocks.some((b) => b.type === "lab")),
      hasPlayground: r.spec.levels.some((l) => l.blocks.some((b) => b.type === "playground")),
      playerCount: sublevelPlayerRows.find((p) => p.sublevelId === r.id)?.n ?? 0,
    }));
    const supportEnabled = supportAgentRows.length > 0;
    const publishedRows = storeProductRows.filter((sp) => sp.isPublished);
    const productsWithMeta = publishedRows.map((sp) => sanitizeProductForStorefront({
      ...sp.product,
      title: sp.customTitle || sp.product.title,
      description: sp.customDescription || sp.product.description,
      tags: sp.customTags || sp.product.tags,
      accessUrl: sp.customAccessUrl || sp.product.accessUrl,
      priceCents: sp.customPriceCents ?? sp.product.priceCents,
      originalPriceCents: sp.customPriceCents != null && sp.customPriceCents !== sp.product.priceCents ? sp.product.priceCents : sp.product.originalPriceCents,
      isLeadMagnet: sp.isLeadMagnet,
      isFeatured: sp.isFeatured,
      upsellProductId: sp.upsellProductId,
      upsellBundleId: sp.upsellBundleId,
      storeProductId: sp.id,
    }));

    const allBundleItems = await Promise.all(
      publishedBundles.map((b) => storage.getBundleItems(b.id))
    );
    const bundlesWithProducts = publishedBundles.map((b, i) => ({
      ...b,
      products: allBundleItems[i].map((item) => sanitizeProductForStorefront(item.product)),
    }));
    res.json({
      store: sanitizeStore(store),
      products: productsWithMeta,
      bundles: bundlesWithProducts,
      testimonials,
      faqs,
      reviews,
      subscriberCount,
      sublevels: storefrontSublevels,
      supportEnabled,
    });
  });

  app.post("/api/storefront/:slug/subscribe", async (req, res) => {
    // COPPA: newsletter signup collects an email without an account.
    if (refuseIfUnderAge(req.body, res)) return;
    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const schema = z.object({ email: z.string().email() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid email" });

    // An address that unsubscribed is NOT re-subscribed by a bare POST: anyone
    // could type someone else's email here. It stays opted out (the response
    // is the same either way, so this can't be used to probe an address).
    if (await isMarketingOptedOut(parsed.data.email, store.id)) {
      return res.status(200).json({ message: "Subscribed successfully" });
    }
    const existing = await storage.getNewsletterSubscriberByEmail(store.id, parsed.data.email);
    if (existing) return res.status(200).json({ message: "Already subscribed" });

    const subscriber = await storage.addNewsletterSubscriber({ storeId: store.id, email: parsed.data.email });
    res.status(201).json({ message: "Subscribed successfully", subscriber });

    // Welcome email — fire-and-forget after the response so an email-provider
    // hiccup never breaks the signup itself.
    if (store.newsletterWelcomeEnabled) {
      const { storePublicUrl } = await import("./lib/store-url");
      const storeUrl = storePublicUrl(store, getAppUrl(req));
      const { sendNewsletterWelcomeEmail } = await import("./emails");
      sendNewsletterWelcomeEmail({
        subscriberEmail: parsed.data.email,
        storeId: store.id,
        baseUrl: getAppUrl(req),
        storeName: store.name,
        storeUrl,
        tagline: store.tagline,
      }).catch((err) => console.error("[newsletter] welcome email failed:", err));
    }
  });

  // --- Public storefront reviews ---
  app.get("/api/storefront/:slug/reviews", async (req, res) => {
    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const productId = req.query.productId as string | undefined;
    const reviews = productId
      ? await storage.getReviewsByProduct(store.id, productId)
      : await storage.getReviewsByStore(store.id);

    const reviewsWithCustomer = await Promise.all(reviews.map(async (r) => {
      const customer = await storage.getCustomerById(r.customerId);
      const customerName = customer?.name || (customer?.email ? customer.email.split("@")[0] : "Customer");
      return { ...r, customerName };
    }));

    // When a productId is given, also include the aggregate so the client
    // can render "4.7 ★ (123 reviews)" without a second round-trip. Also
    // expose the per-store and per-product reviewsEnabled flags so the
    // client knows whether to show the "Write a review" CTA.
    if (productId) {
      const agg = await storage.getProductRatingAggregate(productId);
      const product = await storage.getProductById(productId);
      return res.json({
        reviews: reviewsWithCustomer,
        aggregate: { avgRating: Math.round(agg.avgRating * 10) / 10, count: agg.count },
        reviewsEnabled: !!store.reviewsEnabled && product?.reviewsEnabled !== false,
      });
    }

    res.json(reviewsWithCustomer);
  });

  // --- Buyer review routes ---
  app.post("/api/storefront/:slug/reviews", reviewPostLimiter, async (req, res) => {
    const customerAuth = await getCustomerFromCookie(req);
    if (!customerAuth) return res.status(401).json({ message: "Not logged in" });

    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });
    if (!store.reviewsEnabled) return res.status(403).json({ message: "Reviews are not enabled for this store" });

    const schema = z.object({
      productId: z.string(),
      rating: z.number().int().min(1).max(5),
      content: z.string().trim().min(10).max(4000),
      title: z.string().trim().max(150).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid data", errors: parsed.error.issues });

    const parsedProductId = parsed.data.productId;

    // Per-product opt-out: even if the store allows reviews, the owner may
    // have disabled them on this specific product.
    const productForReview = await storage.getProductById(parsedProductId);
    if (!productForReview) return res.status(404).json({ message: "Product not found" });
    if (productForReview.reviewsEnabled === false) {
      return res.status(403).json({ message: "Reviews are disabled for this product." });
    }

    // Verify completed order containing this product
    const customerOrders = await storage.getOrdersByCustomer(customerAuth.customerId);
    const completedOrders = customerOrders.filter((o) => o.storeId === store.id && o.status === "COMPLETED");
    let foundOrderId: string | null = null;
    for (const order of completedOrders) {
      const items = await db.select().from(orderItems).where(
        and(eq(orderItems.orderId, order.id), eq(orderItems.productId, parsedProductId))
      );
      if (items.length > 0) {
        foundOrderId = order.id;
        break;
      }
    }
    if (!foundOrderId) return res.status(403).json({ message: "You must have purchased this product to leave a review" });

    // Check no duplicate
    const existing = await storage.getReviewByCustomerAndProduct(customerAuth.customerId, parsedProductId);
    if (existing) return res.status(409).json({ message: "You have already reviewed this product" });

    const review = await storage.createReview({
      storeId: store.id,
      customerId: customerAuth.customerId,
      orderId: foundOrderId,
      ...parsed.data,
    });
    res.status(201).json(review);

    // Wake the reputation agent (if the owner enabled it). Never blocks the review.
    import("./agents/events")
      .then(({ emitAgentEvent }) => emitAgentEvent(store.id, "review.created", review.id))
      .catch((err) => console.error("[agents] review event failed:", err?.message));
  });

  app.delete("/api/storefront/:slug/reviews/:reviewId", async (req, res) => {
    const customerAuth = await getCustomerFromCookie(req);
    if (!customerAuth) return res.status(401).json({ message: "Not logged in" });

    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const review = await storage.getReviewById(req.params.reviewId as string);
    if (!review || review.storeId !== store.id) return res.status(404).json({ message: "Not found" });
    if (review.customerId !== customerAuth.customerId) return res.status(403).json({ message: "Forbidden" });

    await storage.deleteReview(review.id);
    res.json({ success: true });
  });

  app.get("/api/storefront/:slug/product/:productId", async (req, res) => {
    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const productIdOrSlug = req.params.productId as string;
    let sp = await storage.getStoreProductByStoreAndProduct(store.id, productIdOrSlug);
    let product = sp ? await storage.getProductById(productIdOrSlug) : null;

    if (!sp || !product) {
      const [foundBySlug] = await db
        .select({ product: products })
        .from(products)
        .innerJoin(storeProducts, and(eq(storeProducts.productId, products.id), eq(storeProducts.storeId, store.id)))
        .where(and(eq(products.slug, productIdOrSlug), isNull(products.deletedAt)))
        .limit(1);
      if (foundBySlug?.product) {
        sp = await storage.getStoreProductByStoreAndProduct(store.id, foundBySlug.product.id);
        product = foundBySlug.product;
      }
    }

    if (!sp || !sp.isPublished) return res.status(404).json({ message: "Product not found" });
    if (!product) return res.status(404).json({ message: "Product not found" });

    const images = await storage.getProductImages(product.id);
    const effectiveProduct = sanitizeProductForStorefront({
      ...product,
      title: sp.customTitle || product.title,
      description: sp.customDescription || product.description,
      tags: sp.customTags || product.tags,
      accessUrl: sp.customAccessUrl || product.accessUrl,
      priceCents: sp.customPriceCents ?? product.priceCents,
      originalPriceCents: sp.customPriceCents != null && sp.customPriceCents !== product.priceCents ? product.priceCents : product.originalPriceCents,
      isLeadMagnet: sp.isLeadMagnet,
      isFeatured: sp.isFeatured,
      storeProductId: sp.id,
    });

    // Pre-purchase order bump — the seller-configured upsell product,
    // surfaced as an add-on checkbox at the buy button. Only returned if
    // the upsell is a different, published product in this store.
    let orderBump: { productId: string; title: string; priceCents: number; thumbnailUrl: string | null } | null = null;
    // No bump on subscription product pages (their checkout is single-item
    // subscription mode), and a subscription can't BE a bump (it can't ride
    // a one-time payment).
    if (sp.upsellProductId && sp.upsellProductId !== product.id && !product.billingInterval) {
      const bumpSp = await storage.getStoreProductByStoreAndProduct(store.id, sp.upsellProductId);
      if (bumpSp?.isPublished) {
        const bumpProduct = await storage.getProductById(sp.upsellProductId);
        if (bumpProduct && !bumpProduct.billingInterval) {
          orderBump = {
            productId: bumpProduct.id,
            title: bumpSp.customTitle || bumpProduct.title,
            priceCents: bumpSp.customPriceCents ?? bumpProduct.priceCents,
            thumbnailUrl: bumpProduct.thumbnailUrl,
          };
        }
      }
    }

    res.json({ store: sanitizeStore(store), product: effectiveProduct, images, orderBump });
  });

  app.get("/api/storefront/:slug/bundle/:bundleId", async (req, res) => {
    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const data = await storage.getBundleWithProducts(req.params.bundleId as string);
    if (!data || data.bundle.storeId !== store.id || !data.bundle.isPublished) return res.status(404).json({ message: "Bundle not found" });

    res.json({ store: sanitizeStore(store), bundle: data.bundle, products: data.products.map(sanitizeProductForStorefront) });
  });

  // --- Embed endpoints ---

  app.get("/api/embed/:slug/product/:productId", async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    
    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const sp = await storage.getStoreProductByStoreAndProduct(store.id, req.params.productId as string);
    if (!sp || !sp.isPublished) return res.status(404).json({ message: "Product not found" });

    const product = await storage.getProductById(req.params.productId as string);
    if (!product) return res.status(404).json({ message: "Product not found" });

    res.json({
      type: "product",
      store: { name: store.name, slug: store.slug, accentColor: store.accentColor, templateKey: store.templateKey },
      item: {
        id: product.id,
        title: sp.customTitle || product.title,
        description: sp.customDescription || product.description,
        priceCents: sp.customPriceCents ?? product.priceCents,
        originalPriceCents: sp.customPriceCents != null && sp.customPriceCents !== product.priceCents ? product.priceCents : product.originalPriceCents,
        thumbnailUrl: product.thumbnailUrl,
        isLeadMagnet: sp.isLeadMagnet,
      },
    });
  });

  app.get("/api/embed/:slug/bundle/:bundleId", async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    
    const store = await storage.getStoreBySlug(req.params.slug as string);
    if (!store) return res.status(404).json({ message: "Store not found" });

    const data = await storage.getBundleWithProducts(req.params.bundleId as string);
    if (!data || data.bundle.storeId !== store.id || !data.bundle.isPublished)
      return res.status(404).json({ message: "Bundle not found" });

    res.json({
      type: "bundle",
      store: { name: store.name, slug: store.slug, accentColor: store.accentColor, templateKey: store.templateKey },
      item: {
        id: data.bundle.id,
        name: data.bundle.name,
        description: data.bundle.description,
        priceCents: data.bundle.priceCents,
        thumbnailUrl: data.bundle.thumbnailUrl,
        productCount: data.products.length,
      },
    });
  });

  app.get("/api/stripe/publishable-key", async (_req, res) => {
    try {
      const key = await getStripePublishableKey();
      res.json({ publishableKey: key });
    } catch {
      res.json({ publishableKey: null });
    }
  });


  app.get("/api/marketing/strategies", isAuthenticated, async (_req, res) => {
    const allStrategies = await db.select().from(marketingStrategies).orderBy(marketingStrategies.category, marketingStrategies.sortOrder);
    res.json(allStrategies);
  });

  app.get("/api/marketing/progress/:storeId", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const storeId = req.params.storeId as string;
    const store = await storage.getStoreById(storeId);
    if (!store || store.ownerId !== userId) {
      return res.status(403).json({ message: "Not your store" });
    }
    const progress = await db.select().from(storeStrategyProgress).where(eq(storeStrategyProgress.storeId, storeId));
    res.json(progress);
  });

  app.patch("/api/marketing/progress/:storeId/:strategyId", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const storeId = req.params.storeId as string;
    const strategyId = req.params.strategyId as string;
    const store = await storage.getStoreById(storeId);
    if (!store || store.ownerId !== userId) {
      return res.status(403).json({ message: "Not your store" });
    }

    const { status } = req.body as { status: "not_started" | "in_progress" | "completed" };
    if (!["not_started", "in_progress", "completed"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const existing = await db.select().from(storeStrategyProgress)
      .where(and(
        eq(storeStrategyProgress.storeId, storeId),
        eq(storeStrategyProgress.strategyId, strategyId),
      ));

    if (existing.length > 0) {
      await db.update(storeStrategyProgress)
        .set({ status, updatedAt: new Date() })
        .where(eq(storeStrategyProgress.id, existing[0].id));
    } else {
      await db.insert(storeStrategyProgress).values({
        storeId,
        strategyId,
        status,
      });
    }

    res.json({ success: true });
  });

  // Domain API routes (Cloudflare for SaaS)
  app.post("/api/domains/connect", isAuthenticated, async (req, res) => {
    try {
      const schema = z.object({
        storeId: z.string().min(1),
        domain: z.string().min(1).max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i, "Invalid domain format"),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: "Invalid domain format" });

      const store = await storage.getStoreById(parsed.data.storeId);
      if (!store || store.ownerId !== getUserId(req)) {
        return res.status(404).json({ message: "Store not found" });
      }

      if (!isCloudflareConfigured()) {
        return res.status(500).json({ message: "Custom domains are not configured yet. Please contact support." });
      }

      const [existingStore] = await db.select({ id: stores.id, slug: stores.slug }).from(stores)
        .where(and(eq(stores.customDomain, parsed.data.domain), isNull(stores.deletedAt)))
        .limit(1);
      if (existingStore && existingStore.id !== store.id) {
        return res.status(409).json({ message: "This domain is already connected to another store." });
      }

      const cfResult = await createCustomHostname(parsed.data.domain);

      const routeId = await createWorkerRoute(`${parsed.data.domain}/*`);

      await db.update(stores).set({
        customDomain: parsed.data.domain,
        domainStatus: "pending_dns",
        domainSource: "cloudflare",
        cloudflareHostnameId: cfResult.id,
        workerRouteId: routeId,
      }).where(eq(stores.id, store.id));

      res.json({
        success: true,
        cloudflareStatus: cfResult.status,
        sslStatus: cfResult.sslStatus,
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/domains/verify/:storeId", isAuthenticated, async (req, res) => {
    try {
      const storeId = req.params.storeId as string;
      const store = await storage.getStoreById(storeId);
      if (!store || store.ownerId !== getUserId(req)) {
        return res.status(404).json({ message: "Store not found" });
      }

      if (!store.customDomain || !store.cloudflareHostnameId) {
        return res.status(400).json({ message: "No custom domain configured" });
      }

      const cfResult = await getCustomHostname(store.cloudflareHostnameId);
      const isActive = cfResult.status === "active" && cfResult.sslStatus === "active";

      let newStatus = store.domainStatus;
      if (isActive) {
        newStatus = "active";
      } else if (cfResult.status === "pending" || cfResult.status === "active") {
        newStatus = "verifying";
      } else if (cfResult.status === "moved" || cfResult.status === "deleted") {
        newStatus = "failed";
      } else {
        newStatus = "pending_dns";
      }

      const updateData: any = { domainStatus: newStatus };
      if (isActive && !store.domainVerifiedAt) {
        updateData.domainVerifiedAt = new Date();
      }
      await db.update(stores).set(updateData).where(eq(stores.id, store.id));

      res.json({
        verified: isActive,
        hostnameStatus: cfResult.status,
        sslStatus: cfResult.sslStatus,
        verificationErrors: cfResult.verificationErrors,
        domainStatus: newStatus,
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete("/api/domains/:storeId", isAuthenticated, async (req, res) => {
    try {
      const storeId = req.params.storeId as string;
      const store = await storage.getStoreById(storeId);
      if (!store || store.ownerId !== getUserId(req)) {
        return res.status(404).json({ message: "Store not found" });
      }

      if (store.cloudflareHostnameId) {
        try {
          await deleteCustomHostname(store.cloudflareHostnameId);
        } catch (cfErr: any) {
          console.error("Failed to delete Cloudflare hostname:", cfErr.message);
        }
      }

      if ((store as any).workerRouteId) {
        try {
          await deleteWorkerRoute((store as any).workerRouteId);
        } catch (routeErr: any) {
          console.error("Failed to delete Worker route:", routeErr.message);
        }
      }

      await db.update(stores).set({
        customDomain: null,
        domainStatus: null,
        domainSource: null,
        domainVerifiedAt: null,
        cloudflareHostnameId: null,
        workerRouteId: null,
      }).where(eq(stores.id, store.id));

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/domains/:storeId", isAuthenticated, async (req, res) => {
    try {
      const storeId = req.params.storeId as string;
      const store = await storage.getStoreById(storeId);
      if (!store || store.ownerId !== getUserId(req)) {
        return res.status(404).json({ message: "Store not found" });
      }

      res.json({
        domain: store.customDomain,
        status: store.domainStatus,
        source: store.domainSource,
        verifiedAt: store.domainVerifiedAt,
        cloudflareHostnameId: store.cloudflareHostnameId,
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/admin/test-emails", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const user = await db.select().from(users).where(eq(users.id, userId)).then(r => r[0]);
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    const profile = await storage.getUserProfile(userId);
    if (!profile?.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const { email } = req.body;
    if (!email) return res.status(400).json({ message: "Email address required" });

    const baseUrl = getAppUrl(req);
    const results = await sendAllTestEmails(email, baseUrl);
    res.json({ results });
  });

  app.get("/api/admin/email-logs", isAuthenticated, async (req, res) => {
    const userId = getUserId(req);
    const profile = await storage.getUserProfile(userId);
    if (!profile?.isAdmin) return res.status(403).json({ message: "Admin access required" });

    const statusFilter = (req.query.status as string | undefined)?.toLowerCase();
    const limit = Math.min(parseInt((req.query.limit as string) ?? "100", 10) || 100, 500);

    const where = statusFilter === "failed" || statusFilter === "sent"
      ? eq(emailLogs.status, statusFilter as "sent" | "failed")
      : undefined;

    const logs = await db
      .select()
      .from(emailLogs)
      .where(where as any)
      .orderBy(sql`${emailLogs.sentAt} DESC`)
      .limit(limit);
    res.json(logs);
  });

  // ── Email suppression list (bounces, complaints, manual unsubscribes) ──

  app.get("/api/admin/email-suppression", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const rows = await db.select().from(emailSuppression).orderBy(sql`${emailSuppression.suppressedAt} DESC`).limit(500);
    res.json(rows);
  });

  app.delete("/api/admin/email-suppression/:email", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const email = decodeURIComponent(req.params.email as string);
    await storage.unsuppressEmail(email);
    res.json({ ok: true });
  });

  app.get("/api/admin/health-check", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const report = await runHealthCheck();
    res.json(report);
  });

  // Queue health snapshot — admin-only. Returns waiting/active/completed/
  // failed counts per BullMQ queue. Hits Redis directly so this works
  // even when no workers are running.
  app.get("/api/admin/queue-health", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    if (!process.env.REDIS_URL) {
      return res.json({ enabled: false, message: "REDIS_URL not set — queues disabled" });
    }
    try {
      const { gumroadImportQueue, gumroadWelcomeEmailsQueue } = await import("./queue/queues");
      const queues = [
        { name: "gumroad-import", q: gumroadImportQueue },
        { name: "gumroad-welcome-emails", q: gumroadWelcomeEmailsQueue },
      ];
      const stats = await Promise.all(
        queues.map(async ({ name, q }) => {
          const [waiting, active, completed, failed, delayed] = await Promise.all([
            q.getWaitingCount(),
            q.getActiveCount(),
            q.getCompletedCount(),
            q.getFailedCount(),
            q.getDelayedCount(),
          ]);
          return { name, waiting, active, completed, failed, delayed };
        }),
      );
      res.json({ enabled: true, queues: stats });
    } catch (err: any) {
      res.status(500).json({ enabled: true, error: err.message });
    }
  });

  app.post("/api/admin/repair", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const result = await runRepair();
    res.json(result);
  });

  app.get("/api/admin/deleted-products", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const deleted = await storage.getDeletedProducts();
    res.json(deleted);
  });

  app.get("/api/admin/deleted-stores", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const deleted = await storage.getDeletedStores();
    res.json(deleted);
  });

  app.post("/api/admin/restore-product/:id", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const product = await storage.restoreProduct(req.params.id as string);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  });

  app.post("/api/admin/restore-store/:id", isAuthenticated, async (req, res) => {
    const admin = await isUserAdmin(getUserId(req));
    if (!admin) return res.status(403).json({ message: "Admin access required" });
    const store = await storage.restoreStore(req.params.id as string);
    if (!store) return res.status(404).json({ message: "Store not found" });
    res.json(store);
  });

  return httpServer;
}
