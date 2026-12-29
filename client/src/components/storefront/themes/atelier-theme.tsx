import { Gem } from "lucide-react";
import type { StorefrontTheme, ThemeColors, ThemeMode } from "../theme-types";

// "Atelier" — High-fashion, luxury lookbook gallery with refined serif display
// typography, 3:4 portrait product frames, and hairline architectural borders.

function atelierColors(mode: ThemeMode, customAccent: string | null): ThemeColors {
  const isDark = mode === "dark";
  if (isDark) {
    const accent = customAccent || "#D4AF7A";
    return {
      bg: "#0B0A09",
      bgAlt: "#141210",
      card: "#151311",
      cardHover: "#1B1815",
      cardBorder: "rgba(245,242,236,0.12)",
      cardBorderHover: `${accent}88`,
      cardShadow: "none",
      cardShadowHover: "0 18px 40px rgba(0,0,0,0.45)",
      headerBorder: "rgba(245,242,236,0.1)",
      text: "#F5F2EC",
      textSecondary: "rgba(245,242,236,0.62)",
      textTertiary: "rgba(245,242,236,0.4)",
      accent,
      accentAlt: "#C7B8A1",
      price: "#F5F2EC",
      divider: "rgba(245,242,236,0.12)",
      badgeBg: `${accent}14`,
      badgeBorder: `${accent}40`,
      btnGradient: accent,
      btnHoverShadow: `0 8px 24px ${accent}33`,
      btnText: "#0B0A09",
      shadow: "rgba(0,0,0,0.5)",
    };
  }
  const accent = customAccent || "#8C6D46";
  return {
    bg: "#FCFBF9",
    bgAlt: "#F4F1EC",
    card: "#FFFFFF",
    cardHover: "#FFFFFF",
    cardBorder: "rgba(23,22,20,0.11)",
    cardBorderHover: `${accent}88`,
    cardShadow: "none",
    cardShadowHover: "0 16px 36px rgba(23,22,20,0.08)",
    headerBorder: "rgba(23,22,20,0.09)",
    text: "#171614",
    textSecondary: "rgba(23,22,20,0.6)",
    textTertiary: "rgba(23,22,20,0.42)",
    accent,
    accentAlt: "#B49B7A",
    price: "#171614",
    divider: "rgba(23,22,20,0.1)",
    badgeBg: `${accent}10`,
    badgeBorder: `${accent}35`,
    btnGradient: accent,
    btnHoverShadow: `0 8px 22px ${accent}2e`,
    btnText: "#FCFBF9",
    shadow: "rgba(23,22,20,0.08)",
  };
}

function atelierCss(c: ThemeColors, mode: ThemeMode): string {
  const isDark = mode === "dark";
  return `
    .t-hero-title {
      font-family: Georgia, 'Times New Roman', serif;
      color: ${c.text};
      font-weight: 500;
      letter-spacing: -0.02em;
    }
    .t-hero-subtitle {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: ${c.textSecondary};
    }
    .t-card {
      position: relative;
      background: ${c.card};
      border: 1px solid ${c.cardBorder};
      border-radius: 4px;
      transition: border-color 0.35s ease, box-shadow 0.35s ease, transform 0.35s ease;
      overflow: hidden;
    }
    .t-card:hover {
      border-color: ${c.cardBorderHover};
      box-shadow: ${c.cardShadowHover};
      transform: translateY(-3px);
    }
    .t-card-line-scan, .t-holo-stripe { display: none; }
    .t-buy-btn {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-size: 11px;
      background: ${c.btnGradient};
      color: ${c.btnText};
      transition: opacity 0.25s ease, box-shadow 0.25s ease;
      cursor: pointer;
    }
    .t-buy-btn:hover {
      box-shadow: ${c.btnHoverShadow};
      opacity: 0.9;
    }
    .t-mode-btn {
      background: transparent;
      border: 1px solid ${c.cardBorder};
      border-radius: 2px;
      transition: border-color 0.25s ease;
      cursor: pointer;
    }
    .t-mode-btn:hover { border-color: ${c.accent}; }
    .t-separator { height: 1px; background: ${c.divider}; }
    .t-tag-badge {
      background: ${c.bgAlt};
      border: 1px solid ${c.cardBorder};
      color: ${c.textSecondary};
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .t-discount {
      background: ${isDark ? "rgba(212,175,122,0.2)" : "rgba(140,109,70,0.12)"};
      border: 1px solid ${c.accent}55;
      color: ${c.accent};
    }
    .t-verified-badge, .t-guarantee-badge {
      background: ${c.badgeBg};
      border: 1px solid ${c.badgeBorder};
      color: ${c.accent};
    }
    .sf-reveal-item { opacity: 0; transform: translateY(20px); transition: opacity 0.55s ease, transform 0.55s ease; }
    .sf-reveal-item.sf-revealed { opacity: 1; transform: translateY(0); }
  `;
}

export const atelierTheme: StorefrontTheme = {
  id: "atelier",
  name: "Atelier",
  defaultMode: "light",
  colors: atelierColors,
  typography: {
    headingFamily: "Georgia, 'Times New Roman', serif",
    bodyFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    headingWeight: "500",
    nameTracking: "tight",
    categoryFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  layout: {
    maxWidth: "max-w-6xl",
    cardBorderRadius: "4px",
    buttonBorderRadius: "2px",
    categoryBorderRadius: "2px",
    productLayout: "grid",
    gridColumns: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    imageAspect: "aspect-[3/4]",
    heroStyle: "editorial",
  },
  effects: {
    cardHoverTransform: "translateY(-3px)",
    cardTransition: "all 0.35s ease",
    heroTitleClass: "t-hero-title",
    heroSubtitleClass: "t-hero-subtitle",
    modeToggleClass: "t-mode-btn",
    cardClass: "t-card",
    buyBtnClass: "t-buy-btn",
  },
  css: atelierCss,
  renderHeroBadge: (colors) => (
    <div
      className="inline-flex items-center gap-2 px-3 py-1 mb-6"
      style={{ borderBottom: `1px solid ${colors.accent}` }}
    >
      <Gem className="h-3 w-3" style={{ color: colors.accent }} />
      <span className="text-[11px] font-medium uppercase tracking-[0.24em]" style={{ color: colors.accent }}>
        Curated Atelier
      </span>
    </div>
  ),
  renderHeaderLogo: (store, colors) =>
    store.logoUrl ? (
      <img src={store.logoUrl} alt={store.name} className="h-9 w-9 object-cover" loading="lazy" style={{ border: `1px solid ${colors.cardBorder}` }} data-testid="img-store-logo" />
    ) : (
      <span
        className="text-xl tracking-[0.06em] uppercase"
        style={{ color: colors.text, fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 500 }}
        data-testid="text-store-name"
      >
        {store.name}
      </span>
    ),
  heroSubtitleFallback: "A refined collection of digital works, templates, and visual editions.",
  heroBadgeText: "Curated Atelier",
  announcementStoragePrefix: "atelier-announcement",
  modeStorageKey: "atelier-mode",
};
