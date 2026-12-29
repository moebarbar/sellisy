import type { Product, Store } from "@shared/schema";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import type { StorefrontTheme, ThemeColors } from "../theme-types";

interface BookingSectionProps {
  store: Store;
  products: Product[];
  c: ThemeColors;
  theme: StorefrontTheme;
  basePath: string;
}

const BOOKING_URL_PATTERN = /(cal\.com|calendly\.com|topmate\.io|tidycal\.com|savvycal\.com|acuityscheduling\.com|intro\.co|\/book)/i;
const COACHING_PRODUCT_PATTERN = /(coaching|consultation|1:1|strategy\s*call|mentorship|audit\s*call)/i;

function isSafeHttpUrl(url: string | null | undefined): url is string {
  return !!url && /^https?:\/\//i.test(url.trim());
}

export function BookingSection({ store, products, c, theme, basePath }: BookingSectionProps) {
  const candidateUrls = [store.aboutCtaUrl, store.socialWebsite];
  const bookingUrl = candidateUrls.find((u) => isSafeHttpUrl(u) && BOOKING_URL_PATTERN.test(u));

  const coachingProduct = products.find(
    (p) =>
      COACHING_PRODUCT_PATTERN.test(p.productType || "") ||
      COACHING_PRODUCT_PATTERN.test(p.category || "") ||
      COACHING_PRODUCT_PATTERN.test(p.title || "")
  );

  if (!bookingUrl && !coachingProduct) return null;

  const targetHref = bookingUrl || `${basePath}/product/${coachingProduct!.slug || coachingProduct!.id}`;
  const isExternal = !!bookingUrl;
  const heading = coachingProduct ? coachingProduct.title : `Book a 1:1 with ${store.name}`;
  const body =
    coachingProduct?.description?.slice(0, 220) ||
    "Reserve dedicated time for tailored feedback, strategy, and a clear action plan.";

  return (
    <section
      id="booking"
      className={`mx-auto ${theme.layout.maxWidth} px-6 py-14 relative z-10`}
      style={{ scrollMarginTop: 80 }}
      data-testid="section-booking"
    >
      <div
        className={`${theme.effects.cardClass} p-8 md:p-10`}
        style={{ background: `linear-gradient(135deg, ${c.accent}10, ${c.card})` }}
      >
        <div className="grid gap-8 md:grid-cols-[1.5fr_1fr] items-center">
          <div>
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-4"
              style={{ background: c.badgeBg, border: `1px solid ${c.badgeBorder}`, color: c.accent }}
            >
              <Calendar className="h-3 w-3" />
              1:1 Coaching &amp; Calls
            </div>
            <h2
              className="text-2xl md:text-3xl font-bold mb-3"
              style={{ color: c.text, fontFamily: theme.typography.headingFamily }}
            >
              {heading}
            </h2>
            <p
              className="text-sm md:text-base leading-relaxed max-w-xl"
              style={{ color: c.textSecondary, fontFamily: theme.typography.bodyFamily }}
            >
              {body}
            </p>
          </div>

          <div
            className="p-6 flex flex-col items-start md:items-end justify-center gap-4"
            style={{
              background: c.bgAlt,
              border: `1px solid ${c.cardBorder}`,
              borderRadius: theme.layout.cardBorderRadius,
            }}
          >
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: c.textSecondary }}>
              <Clock className="h-4 w-4" style={{ color: c.accent }} />
              {coachingProduct && coachingProduct.priceCents > 0
                ? `$${(coachingProduct.priceCents / 100).toFixed(2)} per session`
                : "Direct calendar scheduling"}
            </div>
            <a
              href={targetHref}
              {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={`${theme.effects.buyBtnClass} inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold`}
              style={{ borderRadius: theme.layout.buttonBorderRadius }}
              data-testid="link-booking-cta"
            >
              Book a Session <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
