import type { Product } from "@shared/schema";
import { ArrowRight, Check, Repeat } from "lucide-react";
import type { StorefrontTheme, ThemeColors } from "../theme-types";

type MembershipProduct = Product & { isFeatured?: boolean };

interface MembershipsSectionProps {
  products: MembershipProduct[];
  c: ThemeColors;
  theme: StorefrontTheme;
  basePath: string;
}

function formatInterval(interval: string | null | undefined): string {
  if (!interval) return "";
  const lower = interval.toLowerCase();
  if (lower.startsWith("year")) return "/yr";
  if (lower.startsWith("week")) return "/wk";
  return "/mo";
}

function extractHighlights(product: Product): string[] {
  if (product.tagline && product.tagline.trim().length > 0) {
    const rest = (product.description || "")
      .split(/\n+/)
      .map((l) => l.replace(/^[-•*]\s*/, "").trim())
      .filter((l) => l.length > 4 && l.length <= 90)
      .slice(0, 3);
    return [product.tagline.trim(), ...rest].slice(0, 4);
  }
  const lines = (product.description || "")
    .split(/\n+/)
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter((l) => l.length > 4 && l.length <= 90)
    .slice(0, 4);
  if (lines.length > 0) return lines;
  return ["Full member access", "New updates included", "Cancel anytime from your portal"];
}

export function MembershipsSection({ products, c, theme, basePath }: MembershipsSectionProps) {
  const tiers = products
    .filter((p) => Boolean(p.billingInterval) && p.priceCents > 0)
    .sort((a, b) => a.priceCents - b.priceCents)
    .slice(0, 3);

  if (tiers.length === 0) return null;

  const featuredIdx = tiers.findIndex((t) => t.isFeatured);
  const highlightIdx = featuredIdx >= 0 ? featuredIdx : tiers.length === 3 ? 1 : -1;

  return (
    <section
      id="memberships"
      className={`mx-auto ${theme.layout.maxWidth} px-6 py-16 relative z-10`}
      style={{ scrollMarginTop: 80 }}
      data-testid="section-memberships"
    >
      <div className="text-center mb-12">
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-3"
          style={{ background: c.badgeBg, border: `1px solid ${c.badgeBorder}`, color: c.accent }}
        >
          <Repeat className="h-3 w-3" />
          Memberships
        </div>
        <h2
          className="text-2xl md:text-3xl font-bold"
          style={{ color: c.text, fontFamily: theme.typography.headingFamily }}
        >
          Choose Your Plan
        </h2>
        <p className="text-sm mt-2 max-w-lg mx-auto" style={{ color: c.textSecondary, fontFamily: theme.typography.bodyFamily }}>
          Get ongoing access, fresh drops, and priority updates. Manage or cancel anytime in your portal.
        </p>
      </div>

      <div
        className={`grid gap-6 ${
          tiers.length === 1
            ? "max-w-md mx-auto"
            : tiers.length === 2
              ? "md:grid-cols-2 max-w-3xl mx-auto"
              : "md:grid-cols-3"
        }`}
      >
        {tiers.map((tier, idx) => {
          const isHighlighted = idx === highlightIdx;
          const highlights = extractHighlights(tier);
          const intervalLabel = formatInterval(tier.billingInterval);

          return (
            <div
              key={tier.id}
              className={`${theme.effects.cardClass} flex flex-col p-7 relative`}
              style={
                isHighlighted
                  ? {
                      borderColor: c.accent,
                      boxShadow: `0 12px 32px ${c.accent}1f`,
                    }
                  : undefined
              }
              data-testid={`card-membership-${tier.id}`}
            >
              {isHighlighted && (
                <div className="mb-3">
                  <span
                    className="inline-block px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full"
                    style={{ background: c.btnGradient, color: c.btnText }}
                  >
                    Most Popular
                  </span>
                </div>
              )}

              <h3
                className="text-lg font-bold mb-1"
                style={{ color: c.text, fontFamily: theme.typography.headingFamily }}
              >
                {tier.title}
              </h3>

              <div className="flex items-baseline gap-1 mt-3 mb-5">
                <span
                  className="text-3xl font-extrabold"
                  style={{ color: c.price, fontFamily: theme.typography.headingFamily }}
                >
                  ${(tier.priceCents / 100).toFixed(tier.priceCents % 100 === 0 ? 0 : 2)}
                </span>
                <span className="text-sm font-medium" style={{ color: c.textSecondary }}>
                  {intervalLabel}
                </span>
              </div>

              <div className="h-px w-full mb-5" style={{ background: c.divider }} />

              <ul className="space-y-2.5 mb-7 flex-1">
                {highlights.map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm" style={{ color: c.textSecondary }}>
                    <Check className="h-4 w-4 shrink-0 mt-0.5" style={{ color: c.accent }} />
                    <span className="leading-snug">{line}</span>
                  </li>
                ))}
              </ul>

              <a
                href={`${basePath}/product/${tier.slug || tier.id}`}
                className={`${theme.effects.buyBtnClass} w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold`}
                style={{ borderRadius: theme.layout.buttonBorderRadius }}
                data-testid={`link-membership-${tier.id}`}
              >
                Join Plan <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
