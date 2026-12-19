// Automatic-renewal terms (California ARL and similar state laws).
//
// One source of truth, shown next to every subscribe button AND repeated in the
// confirmation email: the price, the renewal interval, that it renews
// automatically until cancelled, and how to cancel.

export type RenewalInterval = "month" | "year";

export function formatRenewalPrice(priceCents: number, interval: RenewalInterval): string {
  return `$${(priceCents / 100).toFixed(2)} per ${interval}`;
}

/** Where a BUYER cancels a store membership. */
export const BUYER_CANCEL_HOW =
  "Cancel anytime online from your customer portal (My Purchases, then Subscriptions, then Cancel). No email or phone call is needed.";

/** Where a SELLER cancels their Sellisy plan. */
export const SELLER_CANCEL_HOW =
  "Cancel anytime online in your dashboard (Settings, then Plan & billing, then Cancel plan). No email or phone call is needed.";

export function renewalTermsText(opts: { priceCents: number; interval: RenewalInterval; cancelHow: string }): string {
  return (
    `You will be charged ${formatRenewalPrice(opts.priceCents, opts.interval)} today and again every ${opts.interval}. ` +
    `Your subscription renews automatically until you cancel. ${opts.cancelHow} ` +
    `If you cancel, you keep access until the end of the period you already paid for.`
  );
}

/** Seller plan prices, in cents per month. Must match PLAN_CONFIG in server/subscriptions.ts. */
export const PLAN_PRICES_CENTS = { basic: 900, pro: 2900, max: 4900 } as const;
export const PLAN_LABELS = { basic: "Starter", pro: "Growth", max: "Empire" } as const;
