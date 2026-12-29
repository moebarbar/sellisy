import { GraduationCap } from "lucide-react";
import type { StorefrontTheme, ThemeColors, ThemeMode } from "../theme-types";

// "Academy" — Structured learning storefront tailored for courses, playbooks,
// and interactive Sublevels. Split hero, 16:9 lesson-style thumbnails, calm teal accent.

function academyColors(mode: ThemeMode, customAccent: string | null): ThemeColors {
  const isDark = mode === "dark";
  if (isDark) {
    const accent = customAccent || "#2DD4BF";
    return {
      bg: "#0D1117",
      bgAlt: "#161B22",
      card: "#161B22",
      cardHover: "#1C222B",
      cardBorder: "rgba(240,246,252,0.1)",
      cardBorderHover: `${accent}80`,
      cardShadow: "0 2px 8px rgba(0,0,0,0.35)",
      cardShadowHover: `0 14px 32px rgba(0,0,0,0.45)`,
      headerBorder: "rgba(240,246,252,0.08)",
      text: "#F0F6FC",
      textSecondary: "rgba(240,246,252,0.68)",
      textTertiary: "rgba(240,246,252,0.45)",
      accent,
      accentAlt: "#38BDF8",
      price: accent,
      divider: "rgba(240,246,252,0.1)",
      badgeBg: `${accent}1a`,
      badgeBorder: `${accent}40`,
      btnGradient: accent,
      btnHoverShadow: `0 8px 22px ${accent}40`,
      btnText: "#0D1117",
      shadow: "rgba(0,0,0,0.45)",
    };
  }
  const accent = customAccent || "#0F766E";
  return {
    bg: "#FAF9F5",
    bgAlt: "#F2EFE7",
    card: "#FFFFFF",
    cardHover: "#FFFFFF",
    cardBorder: "rgba(24,24,27,0.1)",
    cardBorderHover: `${accent}66`,
    cardShadow: "0 2px 10px rgba(24,24,27,0.04)",
    cardShadowHover: "0 14px 30px rgba(24,24,27,0.09)",
    headerBorder: "rgba(24,24,27,0.08)",
    text: "#18181B",
    textSecondary: "rgba(24,24,27,0.66)",
    textTertiary: "rgba(24,24,27,0.45)",
    accent,
    accentAlt: "#0284C7",
    price: accent,
    divider: "rgba(24,24,27,0.1)",
    badgeBg: `${accent}12`,
    badgeBorder: `${accent}30`,
    btnGradient: accent,
    btnHoverShadow: `0 8px 22px ${accent}38`,
    btnText: "#FFFFFF",
    shadow: "rgba(24,24,27,0.08)",
  };
}

function academyCss(c: ThemeColors, mode: ThemeMode): string {
  const isDark = mode === "dark";
  return `
    .t-hero-title {
      font-family: 'Bricolage Grotesque', system-ui, sans-serif;
      color: ${c.text};
      letter-spacing: -0.025em;
    }
    .t-hero-subtitle {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: ${c.textSecondary};
    }
    .t-card {
      position: relative;
      background: ${c.card};
      border: 1px solid ${c.cardBorder};
      border-radius: 14px;
      box-shadow: ${c.cardShadow};
      transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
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
      opacity: 0.94;
    }
    .t-mode-btn {
      background: ${c.card};
      border: 1px solid ${c.cardBorder};
      transition: border-color 0.2s ease;
      cursor: pointer;
    }
    .t-mode-btn:hover { border-color: ${c.accent}; }
    .t-separator { height: 1px; background: ${c.divider}; }
    .t-tag-badge {
      background: ${c.badgeBg};
      border: 1px solid ${c.badgeBorder};
      color: ${c.accent};
    }
    .t-discount {
      background: ${isDark ? "rgba(251,191,36,0.18)" : "rgba(217,119,6,0.12)"};
      border: 1px solid ${isDark ? "rgba(251,191,36,0.4)" : "rgba(217,119,6,0.3)"};
      color: ${isDark ? "#FCD34D" : "#B45309"};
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

export const academyTheme: StorefrontTheme = {
  id: "academy",
  name: "Academy",
  defaultMode: "light",
  colors: academyColors,
  typography: {
    headingFamily: "'Bricolage Grotesque', system-ui, sans-serif",
    bodyFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    headingWeight: "700",
    nameTracking: "tight",
    categoryFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  layout: {
    maxWidth: "max-w-6xl",
    cardBorderRadius: "14px",
    buttonBorderRadius: "10px",
    categoryBorderRadius: "10px",
    productLayout: "grid",
    gridColumns: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
    imageAspect: "aspect-video",
    heroStyle: "split",
  },
  effects: {
    cardHoverTransform: "translateY(-4px)",
    cardTransition: "all 0.25s ease",
    heroTitleClass: "t-hero-title",
    heroSubtitleClass: "t-hero-subtitle",
    modeToggleClass: "t-mode-btn",
    cardClass: "t-card",
    buyBtnClass: "t-buy-btn",
  },
  css: academyCss,
  renderHeroBadge: (colors) => (
    <div
      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-5"
      style={{ background: colors.badgeBg, border: `1px solid ${colors.badgeBorder}` }}
    >
      <GraduationCap className="h-3.5 w-3.5" style={{ color: colors.accent }} />
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: colors.accent }}>
        Courses &amp; Sublevels
      </span>
    </div>
  ),
  renderHeaderLogo: (store, colors) =>
    store.logoUrl ? (
      <img src={store.logoUrl} alt={store.name} className="h-9 w-9 rounded-lg object-cover" loading="lazy" data-testid="img-store-logo" />
    ) : (
      <div className="flex items-center gap-2.5" data-testid="text-store-name">
        <div
          className="h-8 w-8 rounded-lg flex items-center justify-center"
          style={{ background: colors.badgeBg, border: `1px solid ${colors.badgeBorder}` }}
        >
          <GraduationCap className="h-4 w-4" style={{ color: colors.accent }} />
        </div>
        <span className="text-lg font-bold tracking-tight" style={{ color: colors.text, fontFamily: "'Bricolage Grotesque', system-ui, sans-serif" }}>
          {store.name}
        </span>
      </div>
    ),
  heroSubtitleFallback: "Hands-on courses, interactive Sublevels, and practical frameworks you can finish this week.",
  heroBadgeText: "Courses & Sublevels",
  announcementStoragePrefix: "academy-announcement",
  modeStorageKey: "academy-mode",
};
