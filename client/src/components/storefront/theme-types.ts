import type { ReactNode } from "react";

export type ThemeMode = "dark" | "light";

export interface ThemeColors {
  bg: string;
  bgAlt: string;
  card: string;
  cardHover?: string;
  cardBorder: string;
  cardBorderHover: string;
  cardShadow: string;
  cardShadowHover: string;
  headerBorder: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentAlt: string;
  price: string;
  divider: string;
  badgeBg: string;
  badgeBorder: string;
  btnGradient: string;
  btnHoverShadow: string;
  btnText: string;
  shadow: string;
}

export interface ThemeTypography {
  headingFamily: string;
  bodyFamily: string;
  headingWeight: string;
  nameTracking: string;
  categoryFont: string;
}

export interface ThemeLayout {
  maxWidth: string;
  cardBorderRadius: string;
  buttonBorderRadius: string;
  categoryBorderRadius: string;
  productLayout: "grid" | "list";
  gridColumns: string;
  // Structural differentiation (optional; defaults preserve current look):
  /** Tailwind aspect class for product-card images, e.g. "aspect-square"
   *  (default), "aspect-[3/4]" (portrait/editorial), "aspect-video" (cinematic). */
  imageAspect?: string;
  /** Hero composition. "centered" (default) | "editorial" (left-aligned, larger)
   *  | "minimal" (compact, understated) | "bento" (12-col tile hero) | "split" (2-col showcase). */
  heroStyle?: "centered" | "editorial" | "minimal" | "bento" | "split";
}

export interface StorefrontSublevel {
  id: string;
  title: string;
  description: string;
  levelCount: number;
  hasLab: boolean;
  hasPlayground: boolean;
  playerCount: number;
}

export interface ThemeEffects {
  cardHoverTransform: string;
  cardTransition: string;
  heroTitleClass: string;
  heroSubtitleClass: string;
  modeToggleClass: string;
  cardClass: string;
  buyBtnClass: string;
}

export interface StorefrontTheme {
  id: string;
  name: string;
  defaultMode: ThemeMode;
  colors: (mode: ThemeMode, customAccent: string | null) => ThemeColors;
  typography: ThemeTypography;
  layout: ThemeLayout;
  effects: ThemeEffects;
  css: (colors: ThemeColors, mode: ThemeMode) => string;
  renderBackground?: (colors: ThemeColors, mode: ThemeMode) => ReactNode;
  renderHeroBadge?: (colors: ThemeColors) => ReactNode;
  renderDivider?: (isDark: boolean) => ReactNode;
  renderHeaderLogo?: (store: { name: string; logoUrl: string | null }, colors: ThemeColors) => ReactNode;
  renderCardOverlay?: (colors: ThemeColors) => ReactNode;
  renderAnnouncementStyle?: (colors: ThemeColors, mode: ThemeMode) => React.CSSProperties;
  renderFooterDecoration?: (colors: ThemeColors, isDark: boolean) => ReactNode;
  heroSubtitleFallback: string;
  heroBadgeText: string;
  announcementStoragePrefix: string;
  modeStorageKey: string;
}
