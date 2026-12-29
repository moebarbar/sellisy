import { LayoutGrid } from "lucide-react";
import type { StorefrontTheme, ThemeColors, ThemeMode } from "../theme-types";

// "Bento" — Modern Creator OS storefront with structured bento hero tiles,
// crisp geometric surfaces, and soft indigo accenting.

function bentoColors(mode: ThemeMode, customAccent: string | null): ThemeColors {
  const isDark = mode === "dark";
  if (isDark) {
    const accent = customAccent || "#818CF8";
    return {
      bg: "#0A0B0F",
      bgAlt: "#11131A",
      card: "#14161F",
      cardHover: "#1A1D29",
      cardBorder: "rgba(255,255,255,0.09)",
      cardBorderHover: `${accent}88`,
      cardShadow: "0 1px 2px rgba(0,0,0,0.4)",
      cardShadowHover: `0 16px 36px rgba(0,0,0,0.5), 0 0 0 1px ${accent}33`,
      headerBorder: "rgba(255,255,255,0.08)",
      text: "#F8FAFC",
      textSecondary: "rgba(248,250,252,0.65)",
      textTertiary: "rgba(248,250,252,0.42)",
      accent,
      accentAlt: "#38BDF8",
      price: "#F8FAFC",
      divider: "rgba(255,255,255,0.08)",
      badgeBg: `${accent}1f`,
      badgeBorder: `${accent}45`,
      btnGradient: accent,
      btnHoverShadow: `0 8px 24px ${accent}44`,
      btnText: "#0A0B0F",
      shadow: "rgba(0,0,0,0.45)",
    };
  }
  const accent = customAccent || "#4F46E5";
  return {
    bg: "#F4F5F7",
    bgAlt: "#ECEDF1",
    card: "#FFFFFF",
    cardHover: "#FFFFFF",
    cardBorder: "rgba(15,17,23,0.08)",
    cardBorderHover: `${accent}66`,
    cardShadow: "0 2px 10px rgba(15,17,23,0.04)",
    cardShadowHover: "0 16px 34px rgba(15,17,23,0.09)",
    headerBorder: "rgba(15,17,23,0.07)",
    text: "#0F1117",
    textSecondary: "rgba(15,17,23,0.64)",
    textTertiary: "rgba(15,17,23,0.44)",
    accent,
    accentAlt: "#0EA5E9",
    price: "#0F1117",
    divider: "rgba(15,17,23,0.08)",
    badgeBg: `${accent}12`,
    badgeBorder: `${accent}2e`,
    btnGradient: accent,
    btnHoverShadow: `0 8px 22px ${accent}38`,
    btnText: "#FFFFFF",
    shadow: "rgba(15,17,23,0.08)",
  };
}

function bentoCss(c: ThemeColors, mode: ThemeMode): string {
  const isDark = mode === "dark";
  return `
    .t-hero-title {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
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
      border: 1px solid ${c.cardBorder};
      border-radius: 20px;
      box-shadow: ${c.cardShadow};
      transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.25s ease, border-color 0.25s ease;
      overflow: hidden;
    }
    .t-card:hover {
      border-color: ${c.cardBorderHover};
      box-shadow: ${c.cardShadowHover};
      transform: translateY(-4px);
    }
    .t-card-line-scan, .t-holo-stripe { display: none; }
    .t-buy-btn {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      font-weight: 700;
      background: ${c.btnGradient};
      color: ${c.btnText};
      transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
      cursor: pointer;
    }
    .t-buy-btn:hover {
      box-shadow: ${c.btnHoverShadow};
      transform: translateY(-1px);
      opacity: 0.95;
    }
    .t-mode-btn {
      background: ${c.card};
      border: 1px solid ${c.cardBorder};
      border-radius: 12px;
      transition: border-color 0.2s ease;
      cursor: pointer;
    }
    .t-mode-btn:hover { border-color: ${c.accent}66; }
    .t-separator { height: 1px; background: ${c.divider}; }
    .t-tag-badge {
      background: ${c.bgAlt};
      border: 1px solid ${c.cardBorder};
      color: ${c.textSecondary};
    }
    .t-discount {
      background: ${isDark ? "rgba(16,185,129,0.2)" : "rgba(16,185,129,0.12)"};
      border: 1px solid rgba(16,185,129,0.35);
      color: ${isDark ? "#6EE7B7" : "#047857"};
    }
    .t-verified-badge, .t-guarantee-badge {
      background: ${c.badgeBg};
      border: 1px solid ${c.badgeBorder};
      color: ${c.accent};
    }
    .sf-reveal-item { opacity: 0; transform: translateY(18px); transition: opacity 0.45s ease, transform 0.45s ease; }
    .sf-reveal-item.sf-revealed { opacity: 1; transform: translateY(0); }
  `;
}

export const bentoTheme: StorefrontTheme = {
  id: "bento",
  name: "Bento",
  defaultMode: "light",
  colors: bentoColors,
  typography: {
    headingFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    bodyFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    headingWeight: "800",
    nameTracking: "tight",
    categoryFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  layout: {
    maxWidth: "max-w-6xl",
    cardBorderRadius: "20px",
    buttonBorderRadius: "12px",
    categoryBorderRadius: "12px",
    productLayout: "grid",
    gridColumns: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    heroStyle: "bento",
  },
  effects: {
    cardHoverTransform: "translateY(-4px)",
    cardTransition: "all 0.25s cubic-bezier(0.2, 0.8, 0.2, 1)",
    heroTitleClass: "t-hero-title",
    heroSubtitleClass: "t-hero-subtitle",
    modeToggleClass: "t-mode-btn",
    cardClass: "t-card",
    buyBtnClass: "t-buy-btn",
  },
  css: bentoCss,
  renderHeroBadge: (colors) => (
    <div
      className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-5"
      style={{ background: colors.badgeBg, border: `1px solid ${colors.badgeBorder}` }}
    >
      <LayoutGrid className="h-3 w-3" style={{ color: colors.accent }} />
      <span className="text-[11px] font-semibold tracking-wide" style={{ color: colors.accent }}>
        Creator Toolkit
      </span>
    </div>
  ),
  renderHeaderLogo: (store, colors) =>
    store.logoUrl ? (
      <img src={store.logoUrl} alt={store.name} className="h-9 w-9 rounded-xl object-cover" loading="lazy" data-testid="img-store-logo" />
    ) : (
      <div className="flex items-center gap-2.5" data-testid="text-store-name">
        <div
          className="h-8 w-8 rounded-xl flex items-center justify-center"
          style={{ background: colors.badgeBg, border: `1px solid ${colors.badgeBorder}` }}
        >
          <LayoutGrid className="h-4 w-4" style={{ color: colors.accent }} />
        </div>
        <span className="text-lg font-bold tracking-tight" style={{ color: colors.text }}>
          {store.name}
        </span>
      </div>
    ),
  heroSubtitleFallback: "Modular digital kits, templates, and systems arranged for fast execution.",
  heroBadgeText: "Creator Toolkit",
  announcementStoragePrefix: "bento-announcement",
  modeStorageKey: "bento-mode",
};
