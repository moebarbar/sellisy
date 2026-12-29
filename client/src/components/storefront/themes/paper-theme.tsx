import { BookOpen } from "lucide-react";
import type { StorefrontTheme, ThemeColors, ThemeMode } from "../theme-types";

// "Paper" — Sellisy Brand DNA v2.0 Archival Editorial storefront.
// Warm paper ground, bold ink rules, Bricolage Grotesque display typography,
// subtle dot-grid backdrop, and tactile offset hover shadows.

const INK = "#141413";
const PAPER = "#F7F5EE";
const SIGNAL_YELLOW = "#F5D800";

function paperColors(mode: ThemeMode, customAccent: string | null): ThemeColors {
  const isDark = mode === "dark";
  if (isDark) {
    const accent = customAccent || SIGNAL_YELLOW;
    return {
      bg: "#12110E",
      bgAlt: "#1A1814",
      card: "#1E1C17",
      cardHover: "#24211B",
      cardBorder: "rgba(247,245,238,0.18)",
      cardBorderHover: accent,
      cardShadow: "0 2px 0 rgba(0,0,0,0.45)",
      cardShadowHover: `4px 4px 0 ${accent}66`,
      headerBorder: "rgba(247,245,238,0.12)",
      text: "#F7F5EE",
      textSecondary: "rgba(247,245,238,0.68)",
      textTertiary: "rgba(247,245,238,0.45)",
      accent,
      accentAlt: "#F5D800",
      price: accent,
      divider: "rgba(247,245,238,0.14)",
      badgeBg: `${accent}18`,
      badgeBorder: `${accent}55`,
      btnGradient: accent,
      btnHoverShadow: "0 6px 20px rgba(0,0,0,0.45)",
      btnText: "#141413",
      shadow: "rgba(0,0,0,0.45)",
    };
  }
  const accent = customAccent || INK;
  return {
    bg: PAPER,
    bgAlt: "#EFECE2",
    card: "#FFFFFF",
    cardHover: "#FFFFFF",
    cardBorder: "rgba(20,20,19,0.18)",
    cardBorderHover: accent,
    cardShadow: "0 2px 0 rgba(20,20,19,0.08)",
    cardShadowHover: `4px 4px 0 ${accent}22`,
    headerBorder: "rgba(20,20,19,0.12)",
    text: INK,
    textSecondary: "rgba(20,20,19,0.68)",
    textTertiary: "rgba(20,20,19,0.46)",
    accent,
    accentAlt: SIGNAL_YELLOW,
    price: INK,
    divider: "rgba(20,20,19,0.14)",
    badgeBg: `${SIGNAL_YELLOW}38`,
    badgeBorder: "rgba(20,20,19,0.25)",
    btnGradient: accent,
    btnHoverShadow: `0 6px 18px ${accent}2a`,
    btnText: PAPER,
    shadow: "rgba(20,20,19,0.12)",
  };
}

function paperCss(c: ThemeColors, mode: ThemeMode): string {
  const isDark = mode === "dark";
  const dot = isDark ? "rgba(247,245,238,0.07)" : "rgba(20,20,19,0.08)";
  return `
    .t-hero-title {
      font-family: 'Bricolage Grotesque', system-ui, sans-serif;
      color: ${c.text};
      letter-spacing: -0.03em;
    }
    .t-hero-subtitle {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: ${c.textSecondary};
    }
    .t-card {
      position: relative;
      background: ${c.card};
      border: 1.5px solid ${c.cardBorder};
      border-radius: 16px;
      box-shadow: ${c.cardShadow};
      transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
      overflow: hidden;
    }
    .t-card:hover {
      border-color: ${c.cardBorderHover};
      box-shadow: ${c.cardShadowHover};
      transform: translate(-2px, -3px);
    }
    .t-card-line-scan, .t-holo-stripe { display: none; }
    .t-buy-btn {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      font-weight: 700;
      background: ${c.btnGradient};
      color: ${c.btnText};
      border: 1.5px solid ${isDark ? c.accent : c.accent};
      transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
      cursor: pointer;
    }
    .t-buy-btn:hover {
      transform: translateY(-1px);
      box-shadow: ${c.btnHoverShadow};
      opacity: 0.94;
    }
    .t-mode-btn {
      background: ${c.card};
      border: 1.5px solid ${c.cardBorder};
      transition: border-color 0.2s ease, transform 0.2s ease;
      cursor: pointer;
    }
    .t-mode-btn:hover { border-color: ${c.accent}; }
    .t-separator { height: 1px; background: ${c.divider}; }
    .t-tag-badge {
      font-family: 'JetBrains Mono', monospace;
      background: ${c.bgAlt};
      border: 1px solid ${c.cardBorder};
      color: ${c.textSecondary};
    }
    .t-discount {
      background: ${SIGNAL_YELLOW};
      border: 1px solid ${INK};
      color: ${INK};
    }
    .t-verified-badge, .t-guarantee-badge {
      background: ${c.badgeBg};
      border: 1px solid ${c.badgeBorder};
      color: ${c.text};
    }
    .paper-dot-grid {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background-image: radial-gradient(${dot} 1px, transparent 1px);
      background-size: 24px 24px;
      opacity: 0.9;
    }
    .sf-reveal-item { opacity: 0; transform: translateY(18px); transition: opacity 0.45s ease, transform 0.45s ease; }
    .sf-reveal-item.sf-revealed { opacity: 1; transform: translateY(0); }
  `;
}

export const paperTheme: StorefrontTheme = {
  id: "paper",
  name: "Paper",
  defaultMode: "light",
  colors: paperColors,
  typography: {
    headingFamily: "'Bricolage Grotesque', system-ui, sans-serif",
    bodyFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    headingWeight: "800",
    nameTracking: "tight",
    categoryFont: "'JetBrains Mono', monospace",
  },
  layout: {
    maxWidth: "max-w-6xl",
    cardBorderRadius: "16px",
    buttonBorderRadius: "9999px",
    categoryBorderRadius: "9999px",
    productLayout: "grid",
    gridColumns: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    heroStyle: "editorial",
  },
  effects: {
    cardHoverTransform: "translate(-2px, -3px)",
    cardTransition: "all 0.25s ease",
    heroTitleClass: "t-hero-title",
    heroSubtitleClass: "t-hero-subtitle",
    modeToggleClass: "t-mode-btn",
    cardClass: "t-card",
    buyBtnClass: "t-buy-btn",
  },
  css: paperCss,
  renderBackground: () => <div className="paper-dot-grid" />,
  renderHeroBadge: (colors) => (
    <div
      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-6"
      style={{ background: colors.badgeBg, border: `1.5px solid ${colors.badgeBorder}` }}
    >
      <BookOpen className="h-3.5 w-3.5" style={{ color: colors.text }} />
      <span className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: colors.text, fontFamily: "'JetBrains Mono', monospace" }}>
        Editorial Edition
      </span>
    </div>
  ),
  renderHeaderLogo: (store, colors) =>
    store.logoUrl ? (
      <img src={store.logoUrl} alt={store.name} className="h-9 w-9 rounded-full object-cover" loading="lazy" style={{ border: `1.5px solid ${colors.accent}` }} data-testid="img-store-logo" />
    ) : (
      <div
        className="flex items-center gap-2.5"
        data-testid="text-store-name"
      >
        <div
          className="h-8 w-8 rounded-full flex items-center justify-center font-extrabold text-xs"
          style={{ background: colors.accent, color: colors.btnText, fontFamily: "'Bricolage Grotesque', system-ui, sans-serif" }}
        >
          {store.name.charAt(0).toUpperCase()}
        </div>
        <span className="text-lg font-extrabold tracking-tight" style={{ color: colors.text, fontFamily: "'Bricolage Grotesque', system-ui, sans-serif" }}>
          {store.name}
        </span>
      </div>
    ),
  renderAnnouncementStyle: (colors, mode) => ({
    background: mode === "dark" ? colors.accent : INK,
    color: mode === "dark" ? INK : PAPER,
  }),
  heroSubtitleFallback: "Thoughtfully crafted digital editions, guides, and tools built for lasting work.",
  heroBadgeText: "Editorial Edition",
  announcementStoragePrefix: "paper-announcement",
  modeStorageKey: "paper-mode",
};
