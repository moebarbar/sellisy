import { Newspaper } from "lucide-react";
import type { StorefrontTheme, ThemeColors, ThemeMode } from "../theme-types";

// "Zine" — Neo-brutalist indie zine storefront with crisp 2px ink borders,
// hard offset drop shadows, monospace tags, and bold coral/yellow energy.

const ZINE_INK = "#111111";
const ZINE_CREAM = "#FFFDF5";
const ZINE_CORAL = "#FF4D4D";
const ZINE_YELLOW = "#FFE600";

function zineColors(mode: ThemeMode, customAccent: string | null): ThemeColors {
  const isDark = mode === "dark";
  if (isDark) {
    const accent = customAccent || ZINE_YELLOW;
    return {
      bg: "#121212",
      bgAlt: "#1A1A1A",
      card: "#1B1B1B",
      cardHover: "#222222",
      cardBorder: "#FFFDF5",
      cardBorderHover: accent,
      cardShadow: `4px 4px 0 ${accent}`,
      cardShadowHover: `6px 6px 0 ${accent}`,
      headerBorder: "#FFFDF5",
      text: ZINE_CREAM,
      textSecondary: "rgba(255,253,245,0.75)",
      textTertiary: "rgba(255,253,245,0.52)",
      accent,
      accentAlt: ZINE_CORAL,
      price: accent,
      divider: "rgba(255,253,245,0.22)",
      badgeBg: accent,
      badgeBorder: ZINE_CREAM,
      btnGradient: accent,
      btnHoverShadow: `3px 3px 0 ${ZINE_CREAM}`,
      btnText: ZINE_INK,
      shadow: "rgba(0,0,0,0.6)",
    };
  }
  const accent = customAccent || ZINE_CORAL;
  return {
    bg: ZINE_CREAM,
    bgAlt: "#F7F2E2",
    card: "#FFFFFF",
    cardHover: "#FFFFFF",
    cardBorder: ZINE_INK,
    cardBorderHover: ZINE_INK,
    cardShadow: `4px 4px 0 ${ZINE_INK}`,
    cardShadowHover: `6px 6px 0 ${ZINE_INK}`,
    headerBorder: ZINE_INK,
    text: ZINE_INK,
    textSecondary: "rgba(17,17,17,0.72)",
    textTertiary: "rgba(17,17,17,0.5)",
    accent,
    accentAlt: ZINE_YELLOW,
    price: ZINE_INK,
    divider: ZINE_INK,
    badgeBg: ZINE_YELLOW,
    badgeBorder: ZINE_INK,
    btnGradient: accent,
    btnHoverShadow: `3px 3px 0 ${ZINE_INK}`,
    btnText: "#FFFFFF",
    shadow: ZINE_INK,
  };
}

function zineCss(c: ThemeColors, mode: ThemeMode): string {
  const isDark = mode === "dark";
  const borderCol = isDark ? ZINE_CREAM : ZINE_INK;
  return `
    .t-hero-title {
      font-family: 'Bricolage Grotesque', system-ui, sans-serif;
      color: ${c.text};
      font-weight: 800;
      letter-spacing: -0.03em;
    }
    .t-hero-subtitle {
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: ${c.textSecondary};
    }
    .t-card {
      position: relative;
      background: ${c.card};
      border: 2px solid ${c.cardBorder};
      border-radius: 6px;
      box-shadow: ${c.cardShadow};
      transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
      overflow: hidden;
    }
    .t-card:hover {
      border-color: ${c.cardBorderHover};
      box-shadow: ${c.cardShadowHover};
      transform: translate(-2px, -2px);
    }
    .t-card-line-scan, .t-holo-stripe { display: none; }
    .t-buy-btn {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      background: ${c.btnGradient};
      color: ${c.btnText};
      border: 2px solid ${borderCol};
      box-shadow: 2px 2px 0 ${borderCol};
      transition: transform 0.15s ease, box-shadow 0.15s ease;
      cursor: pointer;
    }
    .t-buy-btn:hover {
      transform: translate(-1px, -1px);
      box-shadow: ${c.btnHoverShadow};
    }
    .t-mode-btn {
      background: ${c.card};
      border: 2px solid ${borderCol};
      border-radius: 6px;
      box-shadow: 2px 2px 0 ${borderCol};
      transition: transform 0.15s ease;
      cursor: pointer;
    }
    .t-mode-btn:hover { transform: translate(-1px, -1px); }
    .t-separator { height: 2px; background: ${c.divider}; }
    .t-tag-badge {
      font-family: 'JetBrains Mono', monospace;
      background: ${c.bgAlt};
      border: 1.5px solid ${borderCol};
      color: ${c.text};
      font-weight: 600;
    }
    .t-discount {
      background: ${ZINE_YELLOW};
      border: 2px solid ${ZINE_INK};
      color: ${ZINE_INK};
      box-shadow: 2px 2px 0 ${ZINE_INK};
    }
    .t-verified-badge, .t-guarantee-badge {
      background: ${c.badgeBg};
      border: 1.5px solid ${c.badgeBorder};
      color: ${ZINE_INK};
    }
    .sf-reveal-item { opacity: 0; transform: translateY(14px); transition: opacity 0.35s ease, transform 0.35s ease; }
    .sf-reveal-item.sf-revealed { opacity: 1; transform: translateY(0); }
  `;
}

export const zineTheme: StorefrontTheme = {
  id: "zine",
  name: "Zine",
  defaultMode: "light",
  colors: zineColors,
  typography: {
    headingFamily: "'Bricolage Grotesque', system-ui, sans-serif",
    bodyFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    headingWeight: "800",
    nameTracking: "tight",
    categoryFont: "'JetBrains Mono', monospace",
  },
  layout: {
    maxWidth: "max-w-6xl",
    cardBorderRadius: "6px",
    buttonBorderRadius: "6px",
    categoryBorderRadius: "6px",
    productLayout: "grid",
    gridColumns: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    heroStyle: "editorial",
  },
  effects: {
    cardHoverTransform: "translate(-2px, -2px)",
    cardTransition: "all 0.16s ease",
    heroTitleClass: "t-hero-title",
    heroSubtitleClass: "t-hero-subtitle",
    modeToggleClass: "t-mode-btn",
    cardClass: "t-card",
    buyBtnClass: "t-buy-btn",
  },
  css: zineCss,
  renderHeroBadge: () => (
    <div
      className="inline-flex items-center gap-2 px-3 py-1 mb-6"
      style={{
        background: ZINE_YELLOW,
        border: `2px solid ${ZINE_INK}`,
        boxShadow: `3px 3px 0 ${ZINE_INK}`,
        borderRadius: "4px",
        color: ZINE_INK,
      }}
    >
      <Newspaper className="h-3.5 w-3.5" style={{ color: ZINE_INK }} />
      <span className="text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: ZINE_INK, fontFamily: "'JetBrains Mono', monospace" }}>
        Indie Issue
      </span>
    </div>
  ),
  renderHeaderLogo: (store, colors) =>
    store.logoUrl ? (
      <img src={store.logoUrl} alt={store.name} className="h-9 w-9 object-cover" loading="lazy" style={{ border: `2px solid ${colors.cardBorder}`, borderRadius: "6px" }} data-testid="img-store-logo" />
    ) : (
      <span
        className="inline-block px-2.5 py-1 text-base font-extrabold"
        style={{
          background: ZINE_YELLOW,
          color: ZINE_INK,
          border: `2px solid ${ZINE_INK}`,
          boxShadow: `2px 2px 0 ${colors.cardBorder}`,
          borderRadius: "4px",
          fontFamily: "'Bricolage Grotesque', system-ui, sans-serif",
        }}
        data-testid="text-store-name"
      >
        {store.name}
      </span>
    ),
  renderAnnouncementStyle: () => ({
    background: ZINE_YELLOW,
    color: ZINE_INK,
    borderBottom: `2px solid ${ZINE_INK}`,
  }),
  heroSubtitleFallback: "Independent digital drops, zines, assets, and weird useful tools.",
  heroBadgeText: "Indie Issue",
  announcementStoragePrefix: "zine-announcement",
  modeStorageKey: "zine-mode",
};
