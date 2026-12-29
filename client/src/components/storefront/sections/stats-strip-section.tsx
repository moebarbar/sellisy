import type { Store, StoreReview } from "@shared/schema";
import { Layers, Package, ShieldCheck, Star, Users, Zap } from "lucide-react";
import type { StorefrontSublevel, StorefrontTheme, ThemeColors } from "../theme-types";

interface StatsStripSectionProps {
  store: Store;
  productCount: number;
  sublevels: StorefrontSublevel[];
  reviews: StoreReview[];
  subscriberCount: number;
  c: ThemeColors;
  theme: StorefrontTheme;
}

export function StatsStripSection({
  store,
  productCount,
  sublevels,
  reviews,
  subscriberCount,
  c,
  theme,
}: StatsStripSectionProps) {
  const items: Array<{ icon: typeof Package; label: string; value: string }> = [];

  if (productCount > 0) {
    items.push({
      icon: Package,
      label: productCount === 1 ? "Digital Product" : "Digital Products",
      value: `${productCount}`,
    });
  }

  if (sublevels.length > 0) {
    items.push({
      icon: Layers,
      label: sublevels.length === 1 ? "Interactive Sublevel" : "Interactive Sublevels",
      value: `${sublevels.length}`,
    });
  }

  if (store.reviewsEnabled && reviews.length > 0) {
    const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
    items.push({
      icon: Star,
      label: `${reviews.length} Verified Review${reviews.length === 1 ? "" : "s"}`,
      value: avg.toFixed(1),
    });
  }

  if (store.showSubscriberCount && subscriberCount > 0) {
    items.push({
      icon: Users,
      label: subscriberCount === 1 ? "Subscriber" : "Subscribers",
      value: subscriberCount.toLocaleString(),
    });
  }

  if (items.length === 0) return null;

  items.push({
    icon: Zap,
    label: "Delivery",
    value: "Instant",
  });

  if (items.length < 2) return null;

  return (
    <section
      className="relative z-10"
      style={{ borderTop: `1px solid ${c.divider}`, borderBottom: `1px solid ${c.divider}`, background: c.bgAlt }}
      data-testid="section-stats-strip"
    >
      <div className={`mx-auto ${theme.layout.maxWidth} px-6 py-5`}>
        <div className="flex flex-wrap items-center justify-center sm:justify-between gap-x-8 gap-y-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-2.5">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0"
                  style={{ background: c.badgeBg, border: `1px solid ${c.badgeBorder}` }}
                >
                  <Icon className="h-4 w-4" style={{ color: c.accent }} />
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-bold" style={{ color: c.text, fontFamily: theme.typography.headingFamily }}>
                    {item.value}
                  </div>
                  <div className="text-[11px]" style={{ color: c.textSecondary, fontFamily: theme.typography.bodyFamily }}>
                    {item.label}
                  </div>
                </div>
              </div>
            );
          })}
          <div className="hidden lg:flex items-center gap-1.5 text-xs font-medium" style={{ color: c.textSecondary }}>
            <ShieldCheck className="h-3.5 w-3.5" style={{ color: c.accent }} />
            Secure Checkout
          </div>
        </div>
      </div>
    </section>
  );
}
