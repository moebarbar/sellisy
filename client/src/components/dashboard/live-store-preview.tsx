import { useState, useRef, useLayoutEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Monitor, Smartphone, Loader2, Maximize2 } from "lucide-react";
import { BaseTemplate } from "@/components/storefront/base-template";
import { getTheme } from "@/components/storefront/themes";
import { buildDemoStorefront } from "@/components/dashboard/demo-storefront";

// Live "test-drive" preview: renders the seller's REAL store + products in the
// chosen theme (or realistic demo data before a store exists), morphing
// instantly as they switch themes. In inline mode, clicks are disabled so
// hovering/scrolling never triggers accidental navigation.

type StorefrontData = {
  store: any;
  products: any[];
  bundles?: any[];
  testimonials?: any[];
  faqs?: any[];
  reviews?: any[];
  subscriberCount?: number;
  sublevels?: any[];
};

const FRAME_WIDTH = { desktop: 1280, mobile: 390 } as const;

export function LiveStorePreview({
  slug,
  storeName,
  themeKey,
  overrides,
  height = 480,
  fullSize = false,
  device: controlledDevice,
  onDeviceChange,
  onExpand,
}: {
  slug?: string;
  storeName?: string;
  themeKey: string;
  overrides?: Record<string, any>;
  height?: number;
  /** Render at native 1:1 scale (100% desktop width or crisp 390px mobile frame). */
  fullSize?: boolean;
  device?: "desktop" | "mobile";
  onDeviceChange?: (d: "desktop" | "mobile") => void;
  /** Optional callback to open a full-size preview dialog. */
  onExpand?: () => void;
}) {
  const [internalDevice, setInternalDevice] = useState<"desktop" | "mobile">("desktop");
  const device = controlledDevice ?? internalDevice;
  const setDevice = (d: "desktop" | "mobile") => {
    setInternalDevice(d);
    onDeviceChange?.(d);
  };

  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.45);

  const { data, isLoading } = useQuery<StorefrontData>({
    queryKey: ["/api/storefront", slug],
    enabled: !!slug,
  });

  const demoData = useMemo(
    () => buildDemoStorefront(storeName, themeKey),
    [storeName, themeKey],
  );

  const isUsingDemo = !slug || (!isLoading && !data?.store);
  const sourceData = isUsingDemo ? demoData : data!;
  const theme = getTheme(themeKey) || getTheme("paper") || getTheme("neon")!;
  const frameWidth = FRAME_WIDTH[device];
  const effectiveStore = sourceData?.store
    ? { ...sourceData.store, templateKey: themeKey, ...overrides }
    : null;

  // Fit the framed store to the available width when NOT in fullSize mode.
  useLayoutEffect(() => {
    if (fullSize) {
      setScale(1);
      return;
    }
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const avail = el.clientWidth;
      setScale(Math.min(1, Math.max(0.2, avail / frameWidth)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [frameWidth, device, fullSize]);

  const urlDisplay = slug ? `${slug}.sellisy.com` : `${(storeName || "your-store").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "your-store"}.sellisy.com`;

  return (
    <div
      className={`rounded-xl border border-border overflow-hidden bg-muted/20 flex flex-col ${fullSize ? "h-full rounded-none border-0" : ""}`}
      data-testid="live-store-preview"
    >
      {/* Browser chrome */}
      {!fullSize && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-muted/40 shrink-0">
          <div className="flex gap-1.5 shrink-0">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-green-400/70" />
          </div>
          <div className="flex-1 min-w-0 text-center">
            <span className="inline-block max-w-full truncate rounded-md bg-background/60 px-3 py-0.5 text-[11px] font-mono text-muted-foreground">
              {urlDisplay}
              {isUsingDemo && <span className="ml-1.5 opacity-60">· sample preview</span>}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <div className="flex items-center gap-0.5 rounded-md border border-border p-0.5">
              <button
                type="button"
                onClick={() => setDevice("desktop")}
                className={`rounded p-1 transition-colors ${device === "desktop" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"}`}
                aria-label="Desktop preview"
                data-testid="preview-device-desktop"
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDevice("mobile")}
                className={`rounded p-1 transition-colors ${device === "mobile" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"}`}
                aria-label="Mobile preview"
                data-testid="preview-device-mobile"
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>
            {onExpand && (
              <button
                type="button"
                onClick={onExpand}
                className="rounded-md border border-border p-1.5 text-muted-foreground hover:text-foreground hover:bg-background/80 transition-colors"
                aria-label="Open full-size preview"
                title="Open full-size preview"
                data-testid="button-expand-preview"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live store */}
      <div
        ref={viewportRef}
        className={`relative overflow-y-auto overflow-x-hidden ${fullSize ? "flex-1 min-h-0 bg-muted/40" : "bg-background"}`}
        style={fullSize ? undefined : { height }}
      >
        {slug && isLoading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !effectiveStore ? null : fullSize && device === "mobile" ? (
          <div className="py-8 px-4 flex justify-center min-h-full">
            <div
              className="w-[390px] max-w-full rounded-[2rem] border-[6px] border-zinc-800 shadow-2xl overflow-hidden bg-background"
              style={{ pointerEvents: "none" }}
            >
              <div key={themeKey} className="lsp-morph">
                <BaseTemplate
                  store={effectiveStore}
                  products={sourceData?.products || []}
                  bundles={sourceData?.bundles || []}
                  theme={theme}
                  testimonials={sourceData?.testimonials || []}
                  faqs={sourceData?.faqs || []}
                  reviews={sourceData?.reviews || []}
                  subscriberCount={sourceData?.subscriberCount ?? 0}
                  sublevels={sourceData?.sublevels || []}
                  isPreview={true}
                />
              </div>
            </div>
          </div>
        ) : fullSize ? (
          <div className="w-full" style={{ pointerEvents: "none" }}>
            <div key={themeKey} className="lsp-morph">
              <BaseTemplate
                store={effectiveStore}
                products={sourceData?.products || []}
                bundles={sourceData?.bundles || []}
                theme={theme}
                testimonials={sourceData?.testimonials || []}
                faqs={sourceData?.faqs || []}
                reviews={sourceData?.reviews || []}
                subscriberCount={sourceData?.subscriberCount ?? 0}
                sublevels={sourceData?.sublevels || []}
                isPreview={true}
              />
            </div>
          </div>
        ) : (
          <div
            // `zoom` (not transform) so the scaled store's layout box shrinks
            // too — the scroll area then matches the visual height exactly.
            style={{
              width: frameWidth,
              margin: device === "mobile" ? "0 auto" : undefined,
              pointerEvents: "none",
              ...({ zoom: scale } as React.CSSProperties),
            }}
          >
            <div key={themeKey} className="lsp-morph">
              <BaseTemplate
                store={effectiveStore}
                products={sourceData?.products || []}
                bundles={sourceData?.bundles || []}
                theme={theme}
                testimonials={sourceData?.testimonials || []}
                faqs={sourceData?.faqs || []}
                reviews={sourceData?.reviews || []}
                subscriberCount={sourceData?.subscriberCount ?? 0}
                sublevels={sourceData?.sublevels || []}
                isPreview={true}
              />
            </div>
          </div>
        )}

        {!isUsingDemo && (data?.products || []).length === 0 && !isLoading && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background to-transparent px-4 py-3 text-center">
            <span className="text-xs text-muted-foreground">Add products to fill your storefront.</span>
          </div>
        )}
      </div>
    </div>
  );
}
