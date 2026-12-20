import type { Express, Request, Response } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { getUncachableStripeClient } from "./stripeClient";
import { authStorage, isAuthenticated } from "./replit_integrations/auth";
import type { PlanTier } from "@shared/schema";
import { PLAN_LABELS, PLAN_PRICES_CENTS } from "@shared/renewal";
import { audit } from "./audit";

const PLAN_CONFIG: Record<string, { name: string; price: number; tier: PlanTier }> = {
  basic: { name: "Sellisy Starter", price: 900, tier: "basic" },
  pro: { name: "Sellisy Growth", price: 2900, tier: "pro" },
  max: { name: "Sellisy Empire", price: 4900, tier: "max" },
};

let cachedPriceIds: Record<string, string> = {};

async function ensureStripePrices(): Promise<Record<string, string>> {
  if (Object.keys(cachedPriceIds).length === 3) return cachedPriceIds;

  const stripe = await getUncachableStripeClient();
  const result: Record<string, string> = {};

  for (const [tier, config] of Object.entries(PLAN_CONFIG)) {
    const products = await stripe.products.search({
      query: `name:'${config.name}' AND active:'true'`,
    });

    let productId: string;

    if (products.data.length > 0) {
      productId = products.data[0].id;
    } else {
      const product = await stripe.products.create({
        name: config.name,
        metadata: { tier },
      });
      productId = product.id;
    }

    const prices = await stripe.prices.list({
      product: productId,
      active: true,
      type: "recurring",
    });

    const matchingPrice = prices.data.find(
      (p) => p.unit_amount === config.price && p.recurring?.interval === "month"
    );

    if (matchingPrice) {
      result[tier] = matchingPrice.id;
    } else {
      const price = await stripe.prices.create({
        product: productId,
        unit_amount: config.price,
        currency: "usd",
        recurring: { interval: "month" },
      });
      result[tier] = price.id;
    }
  }

  cachedPriceIds = result;
  console.log("[subscriptions] Stripe prices ready:", Object.keys(result).join(", "));
  return result;
}

const subscribeSchema = z.object({
  plan: z.enum(["basic", "pro", "max"]),
  // Affirmative consent to the automatic-renewal terms shown beside the button.
  acceptedRenewalTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the renewal terms to continue." }) }),
});

/**
 * The seller's live Sellisy-plan subscription, found by the user id that
 * checkout stamps into the subscription's metadata. No local column needed.
 * (Stripe's search index can lag about a minute behind a brand-new signup.)
 */
export async function findPlanSubscription(userId: string, excludeId?: string) {
  // The id is our own UUID, but never interpolate unchecked input into a query.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(userId)) return null;
  const stripe = await getUncachableStripeClient();
  const found = await stripe.subscriptions.search({
    query: `metadata['sellisyUserId']:'${userId}' AND metadata['sellisy_signup']:'true'`,
    limit: 10,
  });
  return found.data.find((s) => s.id !== excludeId && ["active", "trialing", "past_due"].includes(s.status)) ?? null;
}

function describePlanSubscription(sub: any) {
  const periodEnd = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null;
  const tier = (sub.metadata?.planTier ?? "basic") as keyof typeof PLAN_PRICES_CENTS;
  return {
    active: true,
    plan: tier,
    planLabel: PLAN_LABELS[tier] ?? tier,
    priceCents: PLAN_PRICES_CENTS[tier] ?? null,
    interval: "month" as const,
    status: sub.status as string,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
  };
}

const subscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: "Too many subscription attempts. Please try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

export function registerSubscriptionRoutes(app: Express) {
  app.use("/api/subscribe", subscribeLimiter);
  // Each of these calls Stripe; keep them from being hammered.
  app.use("/api/subscription", rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false }));

  app.post("/api/subscribe", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const parsed = subscribeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0].message });
      }

      const { plan } = parsed.data;

      // One plan at a time: a second subscription would bill twice and make
      // "cancel" ambiguous.
      if (await findPlanSubscription(req.sellisyUserId!)) {
        return res.status(409).json({ message: "You already have a paid plan. Cancel it under Settings, then choose a new one." });
      }

      const user = await authStorage.getUser(req.sellisyUserId!);
      if (!user) return res.status(404).json({ message: "User not found" });

      const priceIds = await ensureStripePrices();
      const priceId = priceIds[plan];
      if (!priceId) {
        return res.status(500).json({ message: "Pricing configuration error" });
      }

      const stripe = await getUncachableStripeClient();

      const baseUrl = process.env.APP_URL ||
        (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "http://localhost:5000");

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: `${baseUrl}/dashboard?subscribed=true&plan=${plan}`,
        cancel_url: `${baseUrl}/#pricing`,
        metadata: {
          sellisy_signup: "true",
          sellisyUserId: user.id,
          planTier: plan,
        },
        customer_email: user.email ?? undefined,
        subscription_data: {
          metadata: {
            sellisy_signup: "true",
            sellisyUserId: user.id,
            planTier: plan,
          },
        },
      });

      return res.json({ url: session.url });
    } catch (error: any) {
      console.error("[subscriptions] Error creating checkout session:", error);
      return res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  // ── Plan & billing: view, cancel, resume ────────────────────────────
  // Automatic-renewal law requires cancelling to be as easy as signing up:
  // one click, online, no email. Cancelling schedules the end at the close of
  // the paid period (access continues until then) and can be undone.

  app.get("/api/subscription", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const sub = await findPlanSubscription(req.sellisyUserId!);
      if (!sub) return res.json({ active: false });
      res.json(describePlanSubscription(sub));
    } catch (error: any) {
      console.error("[subscriptions] status error:", error?.message);
      res.status(500).json({ message: "Could not load your plan." });
    }
  });

  for (const action of ["cancel", "resume"] as const) {
    app.post(`/api/subscription/${action}`, isAuthenticated, async (req: Request, res: Response) => {
      try {
        const sub = await findPlanSubscription(req.sellisyUserId!);
        if (!sub) return res.status(404).json({ message: "You don't have an active paid plan." });
        const stripe = await getUncachableStripeClient();
        const updated = await stripe.subscriptions.update(sub.id, { cancel_at_period_end: action === "cancel" });
        audit({ event: "subscription.cancel_requested", details: `plan subscription ${action === "cancel" ? "cancel requested" : "cancellation undone (resumed)"} by user ${req.sellisyUserId}` });
        res.json(describePlanSubscription(updated));
      } catch (error: any) {
        console.error(`[subscriptions] ${action} error:`, error?.message);
        res.status(500).json({ message: action === "cancel" ? "Could not cancel. Please try again." : "Could not resume. Please try again." });
      }
    });
  }

  ensureStripePrices().catch((err) => {
    console.error("[subscriptions] Failed to initialize Stripe prices:", err.message);
  });
}
