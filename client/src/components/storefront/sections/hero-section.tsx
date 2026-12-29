import type { Store } from "@shared/schema";
import { ArrowRight, Layers, Package, ShieldCheck, Zap } from "lucide-react";
import type { ThemeColors, StorefrontTheme } from "../theme-types";

interface HeroSectionProps {
  store: Store;
  c: ThemeColors;
  theme: StorefrontTheme;
  isDark: boolean;
  productCount?: number;
  sublevelCount?: number;
}

export function HeroSection({ store, c, theme, isDark, productCount = 0, sublevelCount = 0 }: HeroSectionProps) {
  const heroStyle = theme.layout.heroStyle || "centered";

  if (heroStyle === "bento") {
    return (
      <section className={`relative z-10 mx-auto ${theme.layout.maxWidth} px-6 pt-10 pb-12`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div
            className="lg:col-span-8 relative overflow-hidden p-8 md:p-10 flex flex-col justify-between"
            style={{
              background: c.card,
              border: `1px solid ${c.cardBorder}`,
              borderRadius: theme.layout.cardBorderRadius,
              boxShadow: c.cardShadow,
            }}
          >
            {store.heroBannerUrl && (
              <div className="absolute inset-0 z-0 overflow-hidden">
                <img src={store.heroBannerUrl} alt="" className="w-full h-full object-cover" loading="lazy" style={{ opacity: isDark ? 0.2 : 0.12 }} data-testid="img-hero-banner" />
                <div className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${c.card} 30%, ${c.card}cc 100%)` }} />
              </div>
            )}
            <div className="relative z-10">
              {theme.renderHeroBadge?.(c)}
              <h1
                className={`${theme.effects.heroTitleClass} text-4xl md:text-5xl lg:text-6xl tracking-tight mb-4 leading-[1.05]`}
                style={{ fontFamily: theme.typography.headingFamily, fontWeight: theme.typography.headingWeight }}
              >
                {store.name}
              </h1>
              <p
                className={`${theme.effects.heroSubtitleClass} text-base md:text-lg max-w-xl leading-relaxed`}
                style={{ fontFamily: theme.typography.bodyFamily }}
                data-testid="text-tagline"
              >
                {store.tagline || theme.heroSubtitleFallback}
              </p>
            </div>
            <div className="relative z-10 mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#products"
                className={`${theme.effects.buyBtnClass} inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold`}
                style={{ borderRadius: theme.layout.buttonBorderRadius }}
              >
                Browse Catalog <ArrowRight className="h-4 w-4" />
              </a>
              {sublevelCount > 0 && (
                <a
                  href="#sublevels"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-80"
                  style={{
                    borderRadius: theme.layout.buttonBorderRadius,
                    border: `1px solid ${c.cardBorder}`,
                    color: c.text,
                    background: c.bgAlt,
                  }}
                >
                  <Layers className="h-4 w-4" style={{ color: c.accent }} />
                  Try Sublevels
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-4">
            <div
              className="p-6 flex flex-col justify-between"
              style={{
                background: c.bgAlt,
                border: `1px solid ${c.cardBorder}`,
                borderRadius: theme.layout.cardBorderRadius,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: c.textTertiary }}>
                  Catalog
                </span>
                <Package className="h-4 w-4" style={{ color: c.accent }} />
              </div>
              <div className="mt-4">
                <p className="text-3xl font-bold" style={{ color: c.text, fontFamily: theme.typography.headingFamily }}>
                  {productCount > 0 ? productCount : "New"}
                </p>
                <p className="text-xs mt-1" style={{ color: c.textSecondary }}>
                  {sublevelCount > 0
                    ? `Products + ${sublevelCount} interactive Sublevel${sublevelCount === 1 ? "" : "s"}`
                    : "Digital products ready to download"}
                </p>
              </div>
            </div>

            <div
              className="p-6 flex flex-col justify-between"
              style={{
                background: `linear-gradient(135deg, ${c.accent}14, ${c.card})`,
                border: `1px solid ${c.cardBorder}`,
                borderRadius: theme.layout.cardBorderRadius,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: c.textTertiary }}>
                  Delivery
                </span>
                <Zap className="h-4 w-4" style={{ color: c.accent }} />
              </div>
              <div className="mt-4">
                <p className="text-lg font-bold" style={{ color: c.text, fontFamily: theme.typography.headingFamily }}>
                  Instant Access
                </p>
                <p className="text-xs mt-1 flex items-center gap-1.5" style={{ color: c.textSecondary }}>
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: c.accent }} />
                  Secure checkout &amp; portal delivery
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (heroStyle === "split") {
    return (
      <section className={`relative z-10 mx-auto ${theme.layout.maxWidth} px-6 pt-12 pb-16`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 text-left">
            {theme.renderHeroBadge?.(c)}
            <h1
              className={`${theme.effects.heroTitleClass} text-4xl md:text-5xl lg:text-6xl tracking-tight mb-5 leading-[1.06]`}
              style={{ fontFamily: theme.typography.headingFamily, fontWeight: theme.typography.headingWeight }}
            >
              {store.name}
            </h1>
            <p
              className={`${theme.effects.heroSubtitleClass} text-base md:text-lg max-w-xl leading-relaxed`}
              style={{ fontFamily: theme.typography.bodyFamily }}
              data-testid="text-tagline"
            >
              {store.tagline || theme.heroSubtitleFallback}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#products"
                className={`${theme.effects.buyBtnClass} inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold`}
                style={{ borderRadius: theme.layout.buttonBorderRadius }}
              >
                Explore Catalog <ArrowRight className="h-4 w-4" />
              </a>
              {sublevelCount > 0 && (
                <a
                  href="#sublevels"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium transition-opacity hover:opacity-80"
                  style={{
                    borderRadius: theme.layout.buttonBorderRadius,
                    border: `1px solid ${c.cardBorder}`,
                    color: c.text,
                    background: c.card,
                  }}
                >
                  Interactive Sublevels
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div
              className="overflow-hidden relative"
              style={{
                background: c.card,
                border: `1px solid ${c.cardBorder}`,
                borderRadius: theme.layout.cardBorderRadius,
                boxShadow: c.cardShadow,
              }}
            >
              {store.heroBannerUrl ? (
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img src={store.heroBannerUrl} alt={store.name} className="w-full h-full object-cover" loading="lazy" data-testid="img-hero-banner" />
                </div>
              ) : (
                <div className="p-8 space-y-5">
                  <div className="flex items-center gap-3">
                    {store.logoUrl ? (
                      <img src={store.logoUrl} alt={store.name} className="h-12 w-12 rounded-xl object-cover" loading="lazy" />
                    ) : (
                      <div
                        className="h-12 w-12 rounded-xl flex items-center justify-center font-bold text-lg"
                        style={{ background: c.badgeBg, border: `1px solid ${c.badgeBorder}`, color: c.accent }}
                      >
                        {store.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold" style={{ color: c.text, fontFamily: theme.typography.headingFamily }}>
                        What&apos;s inside
                      </p>
                      <p className="text-xs" style={{ color: c.textSecondary }}>
                        Built for practical results
                      </p>
                    </div>
                  </div>
                  <div className="h-px w-full" style={{ background: c.divider }} />
                  <div className="space-y-3">
                    {[
                      productCount > 0 ? `${productCount} curated digital product${productCount === 1 ? "" : "s"}` : "Curated digital resources",
                      sublevelCount > 0 ? `${sublevelCount} interactive Sublevel${sublevelCount === 1 ? "" : "s"}` : "Step-by-step frameworks & guides",
                      "Instant download & lifetime portal access",
                    ].map((item) => (
                      <div key={item} className="flex items-center gap-2.5 text-sm" style={{ color: c.textSecondary }}>
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ background: c.accent }} />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const editorial = heroStyle === "editorial";
  const minimal = heroStyle === "minimal";

  // Alignment + scale differ per hero style so themes don't all share one hero.
  const align = editorial ? "text-left" : "text-center";
  const sectionPad = minimal ? "pt-12 pb-14" : "pt-16 pb-20";
  const titleSize = editorial
    ? "text-5xl md:text-6xl lg:text-7xl"
    : minimal
      ? "text-3xl md:text-4xl lg:text-5xl"
      : "text-4xl md:text-5xl lg:text-6xl";
  const subWidth = editorial ? "max-w-xl" : minimal ? "max-w-sm mx-auto" : "max-w-md mx-auto";
  const rowJustify = editorial ? "justify-start" : "justify-center";

  return (
    <section className={`relative z-10 mx-auto ${theme.layout.maxWidth} px-6 ${sectionPad} ${align}`}>
      {store.heroBannerUrl && (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-b-2xl" style={{ margin: "0 24px" }}>
          <img src={store.heroBannerUrl} alt="" className="w-full h-full object-cover" loading="lazy" style={{ opacity: isDark ? 0.25 : 0.18 }} data-testid="img-hero-banner" />
          <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${c.bg}99 0%, ${c.bg}bb 50%, ${c.bg} 100%)` }} />
        </div>
      )}
      <div className="relative z-10">
        {theme.renderHeroBadge?.(c)}

        <h1
          className={`${theme.effects.heroTitleClass} ${titleSize} tracking-tight mb-5 leading-tight`}
          style={{ fontFamily: theme.typography.headingFamily, fontWeight: theme.typography.headingWeight }}
        >
          {store.name}
        </h1>

        <p
          className={`${theme.effects.heroSubtitleClass} text-base md:text-lg ${subWidth} font-light leading-relaxed`}
          style={{ fontFamily: theme.typography.bodyFamily }}
          data-testid="text-tagline"
        >
          {store.tagline || theme.heroSubtitleFallback}
        </p>

        {theme.renderDivider ? (
          <div className="mt-8">
            {theme.renderDivider(isDark)}
          </div>
        ) : !minimal ? (
          <div className={`mt-8 flex items-center ${rowJustify} gap-6 flex-wrap`}>
            {["Instant Delivery", "Secure Checkout", "Premium Quality"].map((label, i) => (
              <div key={label} className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide" style={{ color: c.textTertiary }}>
                <div className="w-1 h-1 rounded-full" style={{ background: [c.price, c.accentAlt, c.accent][i] }} />
                {label}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
