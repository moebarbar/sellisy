import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle, Download, AlertCircle, ArrowLeft, Package, Clock, FileDown, Sparkles, ShoppingBag, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { usePageMeta } from "@/hooks/use-page-meta";
import { getStoreBasePath } from "@/lib/utils";
import { fireConfetti } from "@/lib/confetti";
import { useAgeGate } from "@/components/age-gate";
import { useTheme } from "@/lib/theme";

// Seller accents are arbitrary hex; a pale one (yellow/teal) would make
// white-on-accent button text or accent-on-card copy unreadable. These
// helpers keep contrast safe in either theme.
function parseHex(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.2126 * b;
}
/** Text color to place ON an accent-filled background. */
function onAccentText(hex: string): string {
  return luminance(hex) > 0.55 ? "#111111" : "#ffffff";
}
/** An accent-colored text color that stays readable ON the page card. */
function readableAccent(hex: string, isDark: boolean): string {
  const l = luminance(hex);
  if (isDark && l < 0.22) {
    // too dark on a near-black card → lighten toward white
    const [r, g, b] = parseHex(hex).map((v) => Math.round(v + (255 - v) * 0.5));
    return `rgb(${r},${g},${b})`;
  }
  if (!isDark && l > 0.6) {
    // too light on a white card → darken
    const [r, g, b] = parseHex(hex).map((v) => Math.round(v * 0.5));
    return `rgb(${r},${g},${b})`;
  }
  return hex;
}

type UpsellProduct = { id: string; title: string; description: string | null; priceCents: number; thumbnailUrl: string | null };
type UpsellBundle = { id: string; name: string; description: string | null; priceCents: number; thumbnailUrl: string | null; productCount: number };

type SuccessData = {
  order: {
    id: string;
    buyerEmail: string;
    totalCents: number;
    status: string;
  };
  downloadToken: string | null;
  licenseKeys?: { title: string; key: string }[];
  store?: { name: string; slug: string; accentColor?: string | null; logoUrl?: string | null } | null;
  items?: { title: string; priceCents: number }[];
  fileCount?: number;
  upsellProduct?: UpsellProduct | null;
  upsellBundle?: UpsellBundle | null;
};

type DownloadData = {
  files?: { name: string; url: string }[];
  message?: string;
};

export default function CheckoutSuccessPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const sessionId = params.get("session_id");
  const orderId = params.get("order_id");

  const identifier = sessionId || orderId;

  usePageMeta({
    title: "Order Confirmation",
    description: "Your purchase is complete. Download your products here.",
    noindex: true,
  });

  const { data, isLoading, error } = useQuery<SuccessData>({
    queryKey: ["/api/checkout/success", identifier],
    enabled: !!identifier,
    refetchInterval: (query) => {
      const d = query.state.data as SuccessData | undefined;
      if (d && d.order.status === "PENDING") return 3000;
      return false;
    },
  });

  const storeBasePath = useMemo(() => data?.store ? getStoreBasePath(data.store.slug) : "", [data?.store?.slug]);

  // Honor the seller's brand: the celebratory moment glows in their store
  // accent (falls back to a confident violet), so it reads as a premium
  // continuation of their storefront — not a generic receipt.
  const accent = data?.store?.accentColor || "#7c5cff";
  const { theme } = useTheme();
  const accentText = readableAccent(accent, theme === "dark");

  // Fire confetti once when the purchase confirms — the buyer's peak moment.
  const celebrated = useRef(false);
  useEffect(() => {
    if (data?.order.status === "COMPLETED" && !celebrated.current) {
      celebrated.current = true;
      const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!reduced) setTimeout(() => fireConfetti(60), 250);
    }
  }, [data?.order.status]);

  // One-click upsell: start a fresh checkout for the recommended item with
  // the buyer's email prefilled, instead of bouncing through the product
  // page. Falls back to a toastless inline reset on failure.
  const [upsellBuying, setUpsellBuying] = useState<string | null>(null);
  const { ensureAge } = useAgeGate();
  const buyUpsell = async (kind: "product" | "bundle", id: string) => {
    if (!data?.store) return;
    const ageAttestation = await ensureAge();
    if (!ageAttestation) return; // under age / dismissed — send nothing
    setUpsellBuying(id);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: data.store.slug,
          buyerEmail: data.order.buyerEmail,
          ageAttestation,
          ...(kind === "product" ? { productId: id } : { bundleId: id }),
        }),
      });
      const result = await res.json();
      if (res.ok && result.url) {
        window.location.href = result.url;
        return;
      }
      // A subscription upsell needs the renewal terms accepted on its own page;
      // any other failure also lands there instead of doing nothing.
      if (kind === "product") {
        window.location.href = `${storeBasePath}/product/${id}`;
        return;
      }
      setUpsellBuying(null);
    } catch {
      setUpsellBuying(null);
    }
  };

  if (!identifier) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mb-4" />
            <h1 className="text-xl font-bold mb-2">Invalid Link</h1>
            <p className="text-muted-foreground mb-4">This link doesn't seem right.</p>
            <Link href="/">
              <Button variant="outline" data-testid="button-go-home">Go Home</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full">
          <CardContent className="flex flex-col items-center py-12">
            <Skeleton className="h-12 w-12 rounded-full mb-4" />
            <Skeleton className="h-6 w-40 mb-2" />
            <Skeleton className="h-4 w-56" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="max-w-md w-full">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mb-4" />
            <h1 className="text-xl font-bold mb-2">Order Not Found</h1>
            <p className="text-muted-foreground mb-4">
              We couldn't find your order. It may still be processing.
            </p>
            <Link href="/">
              <Button variant="outline" data-testid="button-go-home-error">Go Home</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isPending = data.order.status === "PENDING";

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 sf-page-enter">
      <Card className="max-w-lg w-full">
        <CardContent className="flex flex-col items-center py-12 text-center">
          {isPending ? (
            <>
              <div className="flex items-center justify-center h-16 w-16 rounded-full bg-amber-500/10 mb-5">
                <Clock className="h-8 w-8 text-amber-500 animate-pulse" />
              </div>
              <h1 className="text-2xl font-bold mb-2" data-testid="text-pending-title">Processing Payment</h1>
              <p className="text-muted-foreground mb-1">
                Your payment is being confirmed. This usually takes a few seconds.
              </p>
              <p className="text-sm text-muted-foreground">
                This page will update automatically.
              </p>
            </>
          ) : (
            <>
              {/* Glowing accent success ring — the buyer's peak moment */}
              <div className="relative flex items-center justify-center mb-6" style={{ height: 92, width: 92 }}>
                <span aria-hidden="true" className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, ${accent}33, transparent 70%)` }} />
                <span aria-hidden="true" className="absolute rounded-full cs-ring" style={{ inset: 8, border: `1.5px solid ${accent}55` }} />
                <div className="relative flex items-center justify-center rounded-full" style={{ height: 60, width: 60, background: `${accent}1f`, border: `2px solid ${accent}` }}>
                  <CheckCircle className="h-8 w-8" style={{ color: accent }} strokeWidth={2.4} />
                </div>
              </div>

              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.22em", color: accentText }}>
                Purchase confirmed
              </span>
              <h1 className="mt-2 mb-1" data-testid="text-success-title" style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 48, lineHeight: 0.95, letterSpacing: "1px", color: "hsl(var(--foreground))" }}>
                You&rsquo;re all set
              </h1>
              <p className="text-muted-foreground mb-5">
                {data.store ? <>Thanks for supporting <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{data.store.name}</span> — your files are ready below.</> : "Thank you for your purchase — your files are ready below."}
              </p>
              <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 mb-6" style={{ background: `${accent}12`, border: `1px solid ${accent}33` }}>
                <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.14em", color: "hsl(var(--muted-foreground))" }}>Total</span>
                <span className="tabular-nums font-bold" style={{ color: accentText }}>${(data.order.totalCents / 100).toFixed(2)}</span>
              </div>

              {data.items && data.items.length > 0 && (
                <div className="w-full mb-6 text-left">
                  <div className="flex items-center gap-2 mb-3">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Items purchased</span>
                  </div>
                  <div className="space-y-2">
                    {data.items.map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-sm px-3 py-2 rounded-md bg-muted/50" data-testid={`text-item-${i}`}>
                        <span>{item.title}</span>
                        <span className="text-muted-foreground">${(item.priceCents / 100).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.licenseKeys && data.licenseKeys.length > 0 && (
                <div className="w-full mb-6 text-left" data-testid="section-license-keys">
                  <span className="text-sm font-medium">{data.licenseKeys.length === 1 ? "Your licence key" : "Your licence keys"}</span>
                  <div className="space-y-2 mt-3">
                    {data.licenseKeys.map((k, i) => (
                      <div key={i} className="px-3 py-2 rounded-md bg-muted/50">
                        {data.licenseKeys!.length > 1 && <p className="text-xs text-muted-foreground mb-1">{k.title}</p>}
                        <code className="text-sm font-mono break-all select-all" data-testid={`text-license-key-${i}`}>{k.key}</code>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">Keep this private. You can find it again under your purchases.</p>
                </div>
              )}

              {data.downloadToken && (
                <DownloadSection token={data.downloadToken} fileCount={data.fileCount || 0} accent={accent} />
              )}

              {data.store && (
                <Link href={`${storeBasePath}/portal`}>
                  <Button variant="outline" className="mt-4" data-testid="button-view-purchases">
                    <Package className="mr-2 h-4 w-4" />
                    View Your Purchases
                  </Button>
                </Link>
              )}

              {data.store && (
                <Link href={storeBasePath || "/"}>
                  <Button variant="ghost" className="mt-3" data-testid="button-back-store">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to {data.store.name}
                  </Button>
                </Link>
              )}

              <Link href="/">
                <Button variant="ghost" className="mt-1" data-testid="button-back-home">
                  Back to Home
                </Button>
              </Link>

              {(data.upsellProduct || data.upsellBundle) && (
                <div className="w-full mt-8 pt-6 border-t space-y-4 text-left">
                  <div className="flex items-center gap-2 justify-center">
                    <Sparkles className="h-4 w-4" style={{ color: accentText }} />
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground" style={{ fontFamily: "'Space Mono', monospace", letterSpacing: "0.14em" }}>You might also like</h3>
                  </div>
                  {data.upsellProduct && (
                    <Card className="hover-elevate">
                      <CardContent className="p-5">
                        <div className="flex items-start gap-4">
                          {data.upsellProduct.thumbnailUrl ? (
                            <img src={data.upsellProduct.thumbnailUrl} alt={data.upsellProduct.title} className="h-20 w-20 rounded-lg object-cover shrink-0" />
                          ) : (
                            <div className="h-20 w-20 rounded-lg bg-muted flex items-center justify-center shrink-0">
                              <Package className="h-8 w-8 text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0 space-y-2">
                            <p className="font-semibold" data-testid="text-upsell-product-title">{data.upsellProduct.title}</p>
                            {data.upsellProduct.description && <p className="text-sm text-muted-foreground line-clamp-2">{data.upsellProduct.description}</p>}
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <span className="text-lg font-bold">${(data.upsellProduct.priceCents / 100).toFixed(2)}</span>
                              <Button
                                size="sm"
                                onClick={() => buyUpsell("product", data.upsellProduct!.id)}
                                disabled={upsellBuying !== null}
                                data-testid="button-upsell-product-buy"
                              >
                                <ShoppingBag className="mr-2 h-4 w-4" />
                                {upsellBuying === data.upsellProduct.id ? "Loading..." : "Buy Now"}
                                <ArrowRight className="ml-2 h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  {data.upsellBundle && (
                    <Card className="hover-elevate">
                      <CardContent className="p-5">
                        <div className="flex items-start gap-4">
                          {data.upsellBundle.thumbnailUrl ? (
                            <img src={data.upsellBundle.thumbnailUrl} alt={data.upsellBundle.name} className="h-20 w-20 rounded-lg object-cover shrink-0" />
                          ) : (
                            <div className="h-20 w-20 rounded-lg bg-muted flex items-center justify-center shrink-0">
                              <Package className="h-8 w-8 text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0 space-y-2">
                            <p className="font-semibold" data-testid="text-upsell-bundle-title">{data.upsellBundle.name}</p>
                            {data.upsellBundle.description && <p className="text-sm text-muted-foreground line-clamp-2">{data.upsellBundle.description}</p>}
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <div className="flex items-baseline gap-2">
                                <span className="text-lg font-bold">${(data.upsellBundle.priceCents / 100).toFixed(2)}</span>
                                <span className="text-xs text-muted-foreground">{data.upsellBundle.productCount} products</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Link href={`${storeBasePath}/bundle/${data.upsellBundle.id}`} className="text-xs text-muted-foreground underline-offset-2 hover:underline" data-testid="link-upsell-bundle-details">
                                  Details
                                </Link>
                                <Button
                                  size="sm"
                                  onClick={() => buyUpsell("bundle", data.upsellBundle!.id)}
                                  disabled={upsellBuying !== null}
                                  data-testid="button-upsell-bundle-buy"
                                >
                                  <Package className="mr-2 h-4 w-4" />
                                  {upsellBuying === data.upsellBundle.id ? "Loading..." : "Buy Bundle"}
                                  <ArrowRight className="ml-2 h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DownloadSection({ token, fileCount, accent }: { token: string; fileCount: number; accent: string }) {
  const [files, setFiles] = useState<{ name: string; url: string }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [noFiles, setNoFiles] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/download/${token}`, { redirect: "manual" });
      if (res.type === "opaqueredirect" || res.status === 301 || res.status === 302) {
        window.location.href = `/api/download/${token}`;
        return;
      }
      const data = await res.json();
      if (data.files && data.files.length > 0) {
        setFiles(data.files);
      } else {
        setNoFiles(true);
      }
    } catch {
      window.location.href = `/api/download/${token}`;
    } finally {
      setLoading(false);
    }
  };

  if (noFiles) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="text-no-files">
        No downloadable files available for this order.
      </p>
    );
  }

  if (files) {
    return (
      <div className="w-full space-y-2" data-testid="download-files-list">
        <p className="text-sm font-medium flex items-center gap-2">
          <FileDown className="h-4 w-4 text-muted-foreground" />
          Your files ({files.length})
        </p>
        {files.map((file, i) => (
          <a
            key={i}
            href={file.url}
            download={file.name}
            className="flex items-center justify-between px-3 py-2 rounded-md bg-muted/50 text-sm hover-elevate"
            data-testid={`link-download-file-${i}`}
          >
            <span className="truncate mr-2">{file.name}</span>
            <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
          </a>
        ))}
      </div>
    );
  }

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      data-testid="button-download"
      className="inline-flex items-center justify-center rounded-lg px-6 py-3 font-bold transition-transform hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
      style={{ background: accent, color: onAccentText(accent), boxShadow: `0 0 26px ${accent}45` }}
    >
      {loading ? (
        <Clock className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <Download className="mr-2 h-4 w-4" />
      )}
      {fileCount > 1 ? `Download Files (${fileCount})` : "Download File"}
    </button>
  );
}
