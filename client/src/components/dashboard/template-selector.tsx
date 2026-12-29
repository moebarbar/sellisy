import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Zap, Gem, Eye, ShoppingBag, Star, X, Sunrise, Flame, Snowflake, Moon, Rocket, Sparkles, BookOpen, LayoutGrid, GraduationCap, Newspaper, ChevronLeft, ChevronRight, Monitor, Smartphone, Maximize2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { LiveStorePreview } from "@/components/dashboard/live-store-preview";

type TemplatePreviewColors = {
  bg: string;
  accent: string;
  accentLight: string;
  cardBg: string;
  cardBorder: string;
  textColor: string;
  textMuted: string;
  heroBg: string;
  headerBg: string;
  headerBorder: string;
  buttonBg: string;
  buttonText: string;
  tagBg: string;
  tagText: string;
};

type TemplateOption = {
  key: string;
  name: string;
  subtitle: string;
  icon: typeof Zap;
  preview: TemplatePreviewColors;
};

const TEMPLATES: TemplateOption[] = [
  {
    key: "neon",
    name: "Neon",
    subtitle: "Bold & Modern",
    icon: Zap,
    preview: {
      bg: "#0a0a1a",
      accent: "#60a5fa",
      accentLight: "#93c5fd",
      cardBg: "rgba(255,255,255,0.04)",
      cardBorder: "rgba(96,165,250,0.2)",
      textColor: "#ffffff",
      textMuted: "rgba(255,255,255,0.5)",
      heroBg: "linear-gradient(135deg, #0a0a2e 0%, #1a1a3e 50%, #0a1628 100%)",
      headerBg: "rgba(10,10,26,0.95)",
      headerBorder: "rgba(96,165,250,0.15)",
      buttonBg: "linear-gradient(135deg, #3b82f6, #7c3aed, #06b6d4)",
      buttonText: "#ffffff",
      tagBg: "rgba(96,165,250,0.15)",
      tagText: "#93c5fd",
    },
  },
  {
    key: "silk",
    name: "Silk",
    subtitle: "Elegant & Minimal",
    icon: Gem,
    preview: {
      bg: "#faf9f6",
      accent: "#b8860b",
      accentLight: "#d4a853",
      cardBg: "#ffffff",
      cardBorder: "rgba(184,134,11,0.15)",
      textColor: "#1a1a1a",
      textMuted: "rgba(26,26,26,0.5)",
      heroBg: "linear-gradient(135deg, #f5f0e8 0%, #ede4d3 50%, #f8f4ed 100%)",
      headerBg: "rgba(250,249,246,0.95)",
      headerBorder: "rgba(184,134,11,0.12)",
      buttonBg: "linear-gradient(135deg, #b8860b, #d4a853)",
      buttonText: "#ffffff",
      tagBg: "rgba(184,134,11,0.1)",
      tagText: "#b8860b",
    },
  },
  {
    key: "aurora",
    name: "Aurora",
    subtitle: "Vibrant & Glassy",
    icon: Sunrise,
    preview: {
      bg: "#0a0f1a",
      accent: "#2dd4bf",
      accentLight: "#5eead4",
      cardBg: "rgba(255,255,255,0.04)",
      cardBorder: "rgba(45,212,191,0.2)",
      textColor: "#ffffff",
      textMuted: "rgba(255,255,255,0.5)",
      heroBg: "linear-gradient(135deg, #0a1628 0%, #0f1d30 50%, #0a0f1a 100%)",
      headerBg: "rgba(10,15,26,0.95)",
      headerBorder: "rgba(45,212,191,0.15)",
      buttonBg: "linear-gradient(135deg, #2dd4bf, #8b5cf6, #22d3ee)",
      buttonText: "#ffffff",
      tagBg: "rgba(45,212,191,0.15)",
      tagText: "#5eead4",
    },
  },
  {
    key: "ember",
    name: "Ember",
    subtitle: "Warm & Bold",
    icon: Flame,
    preview: {
      bg: "#fdf6f0",
      accent: "#e67e22",
      accentLight: "#f0a050",
      cardBg: "#ffffff",
      cardBorder: "rgba(230,126,34,0.15)",
      textColor: "#3d2b1f",
      textMuted: "rgba(61,43,31,0.5)",
      heroBg: "linear-gradient(135deg, #fdf6f0 0%, #fce8d5 50%, #fdf6f0 100%)",
      headerBg: "rgba(253,246,240,0.95)",
      headerBorder: "rgba(230,126,34,0.12)",
      buttonBg: "linear-gradient(135deg, #e67e22, #d35400)",
      buttonText: "#ffffff",
      tagBg: "rgba(230,126,34,0.1)",
      tagText: "#e67e22",
    },
  },
  {
    key: "frost",
    name: "Frost",
    subtitle: "Clean & Crisp",
    icon: Snowflake,
    preview: {
      bg: "#f0f7ff",
      accent: "#3b82f6",
      accentLight: "#93c5fd",
      cardBg: "rgba(255,255,255,0.9)",
      cardBorder: "rgba(59,130,246,0.15)",
      textColor: "#0f172a",
      textMuted: "rgba(15,23,42,0.5)",
      heroBg: "linear-gradient(135deg, #e8f2ff 0%, #dbeafe 50%, #f0f7ff 100%)",
      headerBg: "rgba(240,247,255,0.95)",
      headerBorder: "rgba(59,130,246,0.12)",
      buttonBg: "linear-gradient(135deg, #3b82f6, #2563eb)",
      buttonText: "#ffffff",
      tagBg: "rgba(59,130,246,0.1)",
      tagText: "#3b82f6",
    },
  },
  {
    key: "midnight",
    name: "Midnight",
    subtitle: "Sleek & Dark",
    icon: Moon,
    preview: {
      bg: "#0b0d1a",
      accent: "#818cf8",
      accentLight: "#a5b4fc",
      cardBg: "rgba(255,255,255,0.03)",
      cardBorder: "rgba(129,140,248,0.2)",
      textColor: "#e2e8f0",
      textMuted: "rgba(226,232,240,0.5)",
      heroBg: "linear-gradient(135deg, #0b0d1a 0%, #151830 50%, #0b0d1a 100%)",
      headerBg: "rgba(11,13,26,0.95)",
      headerBorder: "rgba(129,140,248,0.15)",
      buttonBg: "linear-gradient(135deg, #818cf8, #6366f1, #a78bfa)",
      buttonText: "#ffffff",
      tagBg: "rgba(129,140,248,0.15)",
      tagText: "#a5b4fc",
    },
  },
  {
    key: "launch",
    name: "Launch",
    subtitle: "Dark & High-Converting",
    icon: Rocket,
    preview: {
      bg: "#09090b",
      accent: "#3b82f6",
      accentLight: "#60a5fa",
      cardBg: "linear-gradient(135deg, rgba(39,39,42,0.8), rgba(24,24,27,0.9))",
      cardBorder: "rgba(63,63,70,0.8)",
      textColor: "#fafafa",
      textMuted: "rgba(250,250,250,0.45)",
      heroBg: "#09090b",
      headerBg: "rgba(9,9,11,0.95)",
      headerBorder: "rgba(63,63,70,0.6)",
      buttonBg: "linear-gradient(135deg, #3b82f6, #2563eb)",
      buttonText: "#ffffff",
      tagBg: "rgba(59,130,246,0.12)",
      tagText: "#60a5fa",
    },
  },
  {
    key: "sublevel",
    name: "Sublevel",
    subtitle: "Neon-Noir · Sellisy DNA",
    icon: Zap,
    preview: {
      bg: "#050505",
      accent: "#F5E642",
      accentLight: "#FF3CAC",
      cardBg: "rgba(255,255,255,0.03)",
      cardBorder: "rgba(245,230,66,0.22)",
      textColor: "#FAFAF5",
      textMuted: "rgba(250,250,245,0.5)",
      heroBg: "radial-gradient(ellipse at 50% 0%, rgba(245,230,66,0.1), transparent 60%), #050505",
      headerBg: "rgba(5,5,5,0.95)",
      headerBorder: "rgba(245,230,66,0.15)",
      buttonBg: "linear-gradient(135deg, #F5E642, #FF3CAC)",
      buttonText: "#050505",
      tagBg: "rgba(255,60,172,0.12)",
      tagText: "#FF3CAC",
    },
  },
  {
    key: "bio",
    name: "Bio",
    subtitle: "Link-in-bio · Mobile-first",
    icon: Sparkles,
    preview: {
      bg: "#faf7ff",
      accent: "#6366f1",
      accentLight: "#ec4899",
      cardBg: "#ffffff",
      cardBorder: "rgba(99,102,241,0.18)",
      textColor: "#1e1b2e",
      textMuted: "rgba(30,27,46,0.55)",
      heroBg: "radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.12), transparent 60%), #faf7ff",
      headerBg: "rgba(250,247,255,0.95)",
      headerBorder: "rgba(99,102,241,0.12)",
      buttonBg: "linear-gradient(135deg, #6366f1, #ec4899)",
      buttonText: "#ffffff",
      tagBg: "rgba(236,72,153,0.1)",
      tagText: "#db2777",
    },
  },
  {
    key: "catalog",
    name: "Catalog",
    subtitle: "Dense · Many products",
    icon: ShoppingBag,
    preview: {
      bg: "#f8fafc",
      accent: "#2563eb",
      accentLight: "#3b82f6",
      cardBg: "#ffffff",
      cardBorder: "rgba(15,23,42,0.1)",
      textColor: "#0f172a",
      textMuted: "rgba(15,23,42,0.55)",
      heroBg: "#f8fafc",
      headerBg: "rgba(248,250,252,0.95)",
      headerBorder: "rgba(15,23,42,0.08)",
      buttonBg: "#2563eb",
      buttonText: "#ffffff",
      tagBg: "rgba(37,99,235,0.1)",
      tagText: "#2563eb",
    },
  },
  {
    key: "launchpad",
    name: "Launchpad",
    subtitle: "Single-product sales page",
    icon: Rocket,
    preview: {
      bg: "#08090b",
      accent: "#10b981",
      accentLight: "#34d399",
      cardBg: "#101214",
      cardBorder: "rgba(255,255,255,0.09)",
      textColor: "#f9fafb",
      textMuted: "rgba(249,250,251,0.55)",
      heroBg: "radial-gradient(ellipse at 50% 0%, rgba(16,185,129,0.14), transparent 65%), #08090b",
      headerBg: "rgba(8,9,11,0.95)",
      headerBorder: "rgba(255,255,255,0.08)",
      buttonBg: "linear-gradient(135deg, #10b981, #059669)",
      buttonText: "#04140d",
      tagBg: "rgba(16,185,129,0.12)",
      tagText: "#10b981",
    },
  },
  {
    key: "paper",
    name: "Paper",
    subtitle: "Editorial · Sellisy DNA",
    icon: BookOpen,
    preview: {
      bg: "#F7F5EE",
      accent: "#141413",
      accentLight: "#F5D800",
      cardBg: "#FFFFFF",
      cardBorder: "rgba(20,20,19,0.2)",
      textColor: "#141413",
      textMuted: "rgba(20,20,19,0.58)",
      heroBg: "radial-gradient(circle, rgba(20,20,19,0.08) 1px, transparent 1px) 0 0 / 16px 16px, #F7F5EE",
      headerBg: "rgba(247,245,238,0.95)",
      headerBorder: "rgba(20,20,19,0.12)",
      buttonBg: "#141413",
      buttonText: "#F7F5EE",
      tagBg: "rgba(245,216,0,0.35)",
      tagText: "#141413",
    },
  },
  {
    key: "bento",
    name: "Bento",
    subtitle: "Modular · Creator OS",
    icon: LayoutGrid,
    preview: {
      bg: "#F4F5F7",
      accent: "#4F46E5",
      accentLight: "#818CF8",
      cardBg: "#FFFFFF",
      cardBorder: "rgba(15,17,23,0.09)",
      textColor: "#0F1117",
      textMuted: "rgba(15,17,23,0.55)",
      heroBg: "linear-gradient(135deg, #EEF2FF 0%, #F4F5F7 100%)",
      headerBg: "rgba(244,245,247,0.95)",
      headerBorder: "rgba(15,17,23,0.08)",
      buttonBg: "#4F46E5",
      buttonText: "#FFFFFF",
      tagBg: "rgba(79,70,229,0.1)",
      tagText: "#4F46E5",
    },
  },
  {
    key: "academy",
    name: "Academy",
    subtitle: "Courses & Sublevels",
    icon: GraduationCap,
    preview: {
      bg: "#FAF9F5",
      accent: "#0F766E",
      accentLight: "#2DD4BF",
      cardBg: "#FFFFFF",
      cardBorder: "rgba(24,24,27,0.1)",
      textColor: "#18181B",
      textMuted: "rgba(24,24,27,0.56)",
      heroBg: "linear-gradient(135deg, #F0FDFA 0%, #FAF9F5 100%)",
      headerBg: "rgba(250,249,245,0.95)",
      headerBorder: "rgba(24,24,27,0.08)",
      buttonBg: "#0F766E",
      buttonText: "#FFFFFF",
      tagBg: "rgba(15,118,110,0.1)",
      tagText: "#0F766E",
    },
  },
  {
    key: "atelier",
    name: "Atelier",
    subtitle: "Luxury · 3:4 Lookbook",
    icon: Gem,
    preview: {
      bg: "#FCFBF9",
      accent: "#8C6D46",
      accentLight: "#D4AF7A",
      cardBg: "#FFFFFF",
      cardBorder: "rgba(23,22,20,0.12)",
      textColor: "#171614",
      textMuted: "rgba(23,22,20,0.55)",
      heroBg: "linear-gradient(180deg, #F4F1EC 0%, #FCFBF9 100%)",
      headerBg: "rgba(252,251,249,0.95)",
      headerBorder: "rgba(23,22,20,0.1)",
      buttonBg: "#8C6D46",
      buttonText: "#FCFBF9",
      tagBg: "rgba(140,109,70,0.1)",
      tagText: "#8C6D46",
    },
  },
  {
    key: "zine",
    name: "Zine",
    subtitle: "Neo-Brutalist · Indie",
    icon: Newspaper,
    preview: {
      bg: "#FFFDF5",
      accent: "#FF4D4D",
      accentLight: "#FFE600",
      cardBg: "#FFFFFF",
      cardBorder: "#111111",
      textColor: "#111111",
      textMuted: "rgba(17,17,17,0.65)",
      heroBg: "#FFFDF5",
      headerBg: "#FFFDF5",
      headerBorder: "#111111",
      buttonBg: "#FF4D4D",
      buttonText: "#FFFFFF",
      tagBg: "#FFE600",
      tagText: "#111111",
    },
  },
];

function MiniStorefront({ t, storeName }: { t: TemplateOption; storeName?: string }) {
  const p = t.preview;
  const name = storeName || "Your Store";
  const isBento = t.key === "bento";
  const isSplit = t.key === "academy";
  const isBio = t.key === "bio";
  const isZine = t.key === "zine";
  const isAtelier = t.key === "atelier";
  const isPaper = t.key === "paper";
  const cardBorder = isZine ? "1.5px solid #111111" : `1px solid ${p.cardBorder}`;
  const cardShadow = isZine ? "2px 2px 0 #111111" : "none";

  return (
    <div
      className="w-full overflow-hidden select-none pointer-events-none"
      style={{
        background: p.bg,
        aspectRatio: "16/10",
        backgroundImage: isPaper
          ? "radial-gradient(rgba(20,20,19,0.08) 0.75px, transparent 0.75px)"
          : undefined,
        backgroundSize: isPaper ? "8px 8px" : undefined,
      }}
    >
      <div
        className="flex items-center justify-between px-2.5 py-1.5"
        style={{ background: p.headerBg, borderBottom: `1px solid ${p.headerBorder}` }}
      >
        <span
          className="text-[8px] font-bold truncate"
          style={{
            color: p.textColor,
            fontFamily: isAtelier ? "Georgia, serif" : undefined,
            letterSpacing: isAtelier ? "0.08em" : undefined,
          }}
        >
          {name}
        </span>
        <div className="flex gap-1">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: p.accent }} />
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: p.textMuted }} />
        </div>
      </div>

      <div className="px-2.5 py-2 space-y-1.5">
        {isBento ? (
          <div className="grid grid-cols-3 gap-1">
            <div
              className="col-span-2 rounded-sm p-1.5 flex flex-col justify-between"
              style={{ background: p.cardBg, border: cardBorder, height: "28px" }}
            >
              <div className="h-[3px] rounded-full w-3/4" style={{ background: p.textColor }} />
              <div className="h-[3px] rounded-full w-1/2" style={{ background: p.accent }} />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex-1 rounded-sm" style={{ background: `${p.accent}22`, border: cardBorder }} />
              <div className="flex-1 rounded-sm" style={{ background: p.cardBg, border: cardBorder }} />
            </div>
          </div>
        ) : isSplit ? (
          <div className="grid grid-cols-5 gap-1 items-center">
            <div className="col-span-3 space-y-1">
              <div className="h-[4px] rounded-full w-4/5" style={{ background: p.textColor }} />
              <div className="h-[2.5px] rounded-full w-3/5" style={{ background: p.textMuted }} />
              <div className="h-[5px] rounded-sm w-8" style={{ background: p.accent }} />
            </div>
            <div
              className="col-span-2 rounded-sm"
              style={{ background: `linear-gradient(135deg, ${p.accent}35, ${p.accent}10)`, border: cardBorder, height: "26px" }}
            />
          </div>
        ) : (
          <div
            className="w-full rounded-sm flex items-center justify-center px-2"
            style={{
              background: isZine ? p.accentLight : `linear-gradient(135deg, ${p.accent}28, ${p.accent}0c)`,
              border: isZine ? "1px solid #111111" : "none",
              height: "26px",
            }}
          >
            <span
              className="text-[7px] font-semibold truncate"
              style={{ color: isZine ? "#111111" : p.accent }}
            >
              {isPaper ? "Editorial Edition" : isAtelier ? "LOOKBOOK COLLECTION" : isZine ? "INDIE ISSUE #01" : "Premium Digital Products"}
            </span>
          </div>
        )}

        {isBio ? (
          <div className="space-y-1">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="rounded-full px-2 py-1 flex items-center justify-between"
                style={{ background: p.cardBg, border: cardBorder }}
              >
                <div className="h-[3px] rounded-full w-1/2" style={{ background: p.textMuted }} />
                <div className="h-[5px] rounded-full w-4" style={{ background: p.accent }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="overflow-hidden"
                style={{
                  background: p.cardBg,
                  border: cardBorder,
                  boxShadow: cardShadow,
                  borderRadius: isAtelier ? "1px" : isZine ? "3px" : "4px",
                }}
              >
                <div
                  className="w-full"
                  style={{
                    height: isAtelier ? "22px" : "18px",
                    background: `linear-gradient(${135 + i * 20}deg, ${p.accent}${i === 1 ? "28" : "16"}, ${p.accent}08)`,
                  }}
                />
                <div className="px-1 py-1">
                  <div
                    className="h-[3px] rounded-full mb-0.5"
                    style={{ background: p.textMuted, width: `${60 + i * 10}%` }}
                  />
                  <div
                    className="h-[3px] rounded-full"
                    style={{ background: p.accent, width: "40%" }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Recommend a template from what the store actually sells — courses/Sublevels
// → academy; single flagship product → launchpad; large catalog → catalog;
// otherwise our flagship editorial Paper theme.
function recommendTemplate(products?: any[], sublevels?: any[]): { key: string; reason: string } | null {
  if (!products) return null;
  const count = products.length;
  const hasCourse = products.some((p) => (p?.productType || "").toLowerCase().includes("course"));
  if ((sublevels?.length || 0) > 0 || hasCourse) return { key: "academy", reason: "structured for courses and interactive Sublevels" };
  if (count <= 1) return { key: "launchpad", reason: "you're featuring a single product" };
  if (count >= 8) return { key: "catalog", reason: "you have a lot of products to browse" };
  return { key: "paper", reason: "our signature editorial storefront" };
}

export function TemplateSelector({
  value,
  onChange,
  storeName,
  storeSlug,
  hideBuiltInPreview = false,
  onHoverTheme,
}: {
  value: string;
  onChange: (value: string) => void;
  storeName?: string;
  /** When provided, shows a LIVE preview of this store morphing between themes. */
  storeSlug?: string;
  /** Suppress the inline preview when a parent renders a sticky split-screen preview. */
  hideBuiltInPreview?: boolean;
  /** Notify parent on hover/focus so an external studio preview can test-drive themes. */
  onHoverTheme?: (key: string | null) => void;
}) {
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const previewIndex = TEMPLATES.findIndex((t) => t.key === previewKey);
  const previewTemplate = previewIndex >= 0 ? TEMPLATES[previewIndex] : undefined;
  // Hovering a theme "test-drives" it in the live preview without committing.
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const handleHover = (key: string | null) => {
    setHoveredKey(key);
    onHoverTheme?.(key);
  };
  const stepPreview = (delta: number) => {
    if (previewIndex < 0) return;
    const next = (previewIndex + delta + TEMPLATES.length) % TEMPLATES.length;
    setPreviewKey(TEMPLATES[next].key);
  };

  // Smart recommendation from the store's product mix (shares the storefront
  // query cache with the live preview).
  const { data: sfData } = useQuery<{ products?: any[]; sublevels?: any[] }>({
    queryKey: ["/api/storefront", storeSlug],
    enabled: !!storeSlug,
  });
  const recommendation = useMemo(() => recommendTemplate(sfData?.products, sfData?.sublevels), [sfData]);

  return (
    <>
      {!hideBuiltInPreview && (
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs font-medium text-muted-foreground">
              Live storefront — <span className="text-foreground font-semibold">{TEMPLATES.find((t) => t.key === (hoveredKey || value))?.name}</span>
              {hoveredKey && hoveredKey !== value && <span className="text-primary"> · hovering</span>}
            </p>
            <div className="flex items-center gap-3">
              <p className="hidden sm:block text-[11px] text-muted-foreground/70">Hover any template to test-drive it</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 text-xs px-2.5"
                onClick={() => setPreviewKey(hoveredKey || value)}
                data-testid="button-open-full-preview"
              >
                <Maximize2 className="h-3 w-3" />
                Full Size Preview
              </Button>
            </div>
          </div>
          <LiveStorePreview
            slug={storeSlug}
            storeName={storeName}
            themeKey={hoveredKey || value}
            height={360}
            onExpand={() => setPreviewKey(hoveredKey || value)}
          />
        </div>
      )}
      {recommendation && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-primary/25 bg-primary/[0.06] px-3 py-2" data-testid="template-recommendation">
          <Star className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs">
            <span className="font-semibold text-foreground">Recommended: {TEMPLATES.find((t) => t.key === recommendation.key)?.name}</span>
            <span className="text-muted-foreground"> — {recommendation.reason}.</span>
          </span>
          {value !== recommendation.key && (
            <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-primary" onClick={() => onChange(recommendation.key)} data-testid="button-use-recommended">
              Use it
            </Button>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3" data-testid="template-selector">
        {TEMPLATES.map((t) => {
          const selected = value === t.key;
          const isRecommended = recommendation?.key === t.key;
          const Icon = t.icon;
          return (
            <div
              key={t.key}
              className="relative flex flex-col rounded-lg overflow-hidden bg-card transition-all duration-200"
              style={{
                border: selected
                  ? "2px solid hsl(var(--primary))"
                  : "1.5px solid hsl(var(--border))",
              }}
            >
              {isRecommended && !selected && (
                <div className="absolute top-2 left-2 z-10 flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold shadow-sm" style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }} data-testid={`badge-recommended-${t.key}`}>
                  <Star className="h-2.5 w-2.5" /> Pick
                </div>
              )}
              {selected && (
                <div
                  className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full flex items-center justify-center shadow-sm"
                  style={{ background: "hsl(var(--primary))" }}
                >
                  <Check className="h-3 w-3 text-primary-foreground" />
                </div>
              )}
              <button
                type="button"
                onClick={() => onChange(t.key)}
                onMouseEnter={() => handleHover(t.key)}
                onMouseLeave={() => handleHover(null)}
                onFocus={() => handleHover(t.key)}
                onBlur={() => handleHover(null)}
                className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring flex-1"
                data-testid={`button-template-${t.key}`}
              >
                <MiniStorefront t={t} storeName={storeName} />

                <div
                  className="px-2.5 py-2 flex items-center gap-2"
                  style={{ borderTop: `1px solid ${selected ? "hsl(var(--primary) / 0.25)" : "hsl(var(--border))"}` }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: t.preview.accent }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-tight truncate">{t.name}</p>
                    <p className="text-[10px] text-muted-foreground leading-tight truncate">{t.subtitle}</p>
                  </div>
                </div>
              </button>
              <button
                type="button"
                className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                style={{ borderTop: "1px solid hsl(var(--border))" }}
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewKey(t.key);
                }}
                data-testid={`button-preview-${t.key}`}
              >
                <Eye className="h-3 w-3" />
                Full preview
              </button>
            </div>
          );
        })}
      </div>

      <Dialog open={!!previewTemplate} onOpenChange={(open) => !open && setPreviewKey(null)}>
        <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] flex flex-col p-0 gap-0 overflow-hidden [&>button:last-child]:hidden">
          <VisuallyHidden>
            <DialogTitle>{previewTemplate?.name || "Template"} Full-Size Preview</DialogTitle>
            <DialogDescription>Interactive full-size preview of the {previewTemplate?.name || ""} storefront template</DialogDescription>
          </VisuallyHidden>
          {previewTemplate && (
            <>
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b bg-card shrink-0 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-1 mr-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => stepPreview(-1)}
                      aria-label="Previous template"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => stepPreview(1)}
                      aria-label="Next template"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                  <previewTemplate.icon className="h-4 w-4 shrink-0" style={{ color: previewTemplate.preview.accent }} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight truncate">
                      {previewTemplate.name} <span className="text-muted-foreground font-normal">— {previewTemplate.subtitle}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-tight">
                      Template {previewIndex + 1} of {TEMPLATES.length}
                      {!storeSlug && " · shown with sample products"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-0.5 rounded-md border border-border p-0.5 bg-muted/40">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice("desktop")}
                      className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${previewDevice === "desktop" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                      data-testid="full-preview-desktop"
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Desktop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice("mobile")}
                      className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${previewDevice === "mobile" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                      data-testid="full-preview-mobile"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Mobile</span>
                    </button>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      onChange(previewTemplate.key);
                      setPreviewKey(null);
                    }}
                    data-testid={`button-select-preview-${previewTemplate.key}`}
                  >
                    {value === previewTemplate.key ? "Selected" : "Use This Template"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setPreviewKey(null)}
                    aria-label="Close preview"
                    data-testid="button-close-preview"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-hidden">
                <LiveStorePreview
                  slug={storeSlug}
                  storeName={storeName}
                  themeKey={previewTemplate.key}
                  fullSize={true}
                  device={previewDevice}
                  onDeviceChange={setPreviewDevice}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
