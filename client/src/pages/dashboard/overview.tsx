import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useActiveStore } from "@/lib/store-context";
import { getStorePublicUrl } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { Link } from "wouter";
import { useState, useEffect, useRef, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { TemplateSelector } from "@/components/dashboard/template-selector";
import { AiLaunchWizard } from "@/components/dashboard/ai-launch-wizard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fireConfetti } from "@/lib/confetti";
import {
  Store, Package, ShoppingBag, DollarSign, TrendingUp, BarChart3,
  Users, Rocket, Zap, Star, ArrowRight, Sparkles, Target,
  Coffee, Flame, Moon as MoonIcon, Sun as SunIcon,
  CheckCircle2, Circle, Palette, Share2, Loader2, ExternalLink,
  CreditCard, Instagram, PenLine, Globe, Mail, Gift,
  Megaphone, Heart, Video, Lightbulb, Copy,
} from "lucide-react";
import { MilestoneCelebration } from "@/components/dashboard/milestone-celebration";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

interface Analytics {
  totalRevenue: number;
  totalOrders: number;
  totalProducts: number;
  totalStores: number;
  topProducts: { title: string; revenue: number; count: number }[];
  revenueByDate: Record<string, number>;
}

function getGreeting(): { text: string; icon: typeof Rocket; subtext: string } {
  const hour = new Date().getHours();
  if (hour < 5) return { text: "Burning the midnight oil", icon: MoonIcon, subtext: "Night owls build empires" };
  if (hour < 9) return { text: "Rise and shine", icon: Coffee, subtext: "Early birds catch the sales" };
  if (hour < 12) return { text: "Good morning", icon: SunIcon, subtext: "Let's make today count" };
  if (hour < 17) return { text: "Good afternoon", icon: Flame, subtext: "You're in the zone" };
  if (hour < 21) return { text: "Good evening", icon: Star, subtext: "Still crushing it" };
  return { text: "Night mode activated", icon: MoonIcon, subtext: "The hustle never sleeps" };
}

const motivations = [
  "Every product you add is a revenue stream waiting to flow.",
  "Your storefront is working for you 24/7 — even while you sleep.",
  "The best time to launch was yesterday. The second best time is now.",
  "Small stores become empires. Keep building.",
  "Your next customer could be browsing right now.",
  "Success is not final, failure is not fatal — it's the courage to continue that counts.",
  "Small daily improvements lead to staggering long-term results.",
  "Don't watch the clock; do what it does — keep going.",
  "The secret to getting ahead is getting started.",
  "Revenue is a byproduct of value. Focus on value.",
  "You don't need a million customers. You need customers who feel like a million.",
  "Build something people want, then tell them about it.",
  "Consistency beats talent when talent doesn't show up.",
  "Your store works while you sleep. Make sure it's stocked.",
  "One product away from your first sale. Keep building.",
  "The comeback is always stronger than the setback.",
  "Progress, not perfection. Ship it.",
  "Entrepreneurs are the only people who work 80 hours to avoid working 40.",
  "Your next customer is out there searching for exactly what you sell.",
  "Dream big. Start small. Act now.",
  "The only limit to your impact is your imagination and commitment.",
  "Done is better than perfect. Launch and iterate.",
  "Every expert was once a beginner. Keep going.",
  "Your digital empire starts with one product and one customer.",
];

function useCountUp(target: number, duration = 1200, enabled = true): number {
  const [value, setValue] = useState(0);
  const prevTarget = useRef(0);
  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!enabled || target === 0 || reducedMotion) { setValue(target); return; }
    if (prevTarget.current === target) return;
    prevTarget.current = target;
    const start = performance.now();
    const startVal = 0;
    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration, enabled]);
  return value;
}

function AnimatedStatCard({
  title,
  value,
  prefix = "",
  suffix = "",
  icon: Icon,
  delay = 0,
  testId,
  accent = "245,230,66",
}: {
  title: string;
  value: number;
  prefix?: string;
  suffix?: string;
  icon: typeof DollarSign;
  delay?: number;
  testId: string;
  /** rgb triple for the neon-triad accent (yellow / pink / teal / orange). */
  accent?: string;
}) {
  const [visible, setVisible] = useState(false);
  const animValue = useCountUp(value, 1200, visible);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div
      className={`relative overflow-hidden rounded-lg border bg-card transition-all duration-500 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
      style={{ borderColor: `rgba(${accent},0.22)` }}
    >
      {/* neon top-edge + halftone glow corner — the DNA signature */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, rgb(${accent}), transparent)` }} />
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full" style={{ background: `radial-gradient(circle, rgba(${accent},0.18), transparent 70%)` }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.04]" style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1.4px)", backgroundSize: "5px 5px", color: `rgb(${accent})` }} />

      <div className="relative p-5">
        <div className="flex items-center justify-between mb-2.5">
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.16em", color: "hsl(var(--muted-foreground))" }}>
            {title}
          </span>
          <div className="flex items-center justify-center h-8 w-8 rounded-md" style={{ background: `rgba(${accent},0.12)`, color: `rgb(${accent})` }}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <div
          data-testid={testId}
          className="tabular-nums"
          style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 46, lineHeight: 0.95, letterSpacing: "0.5px", color: "hsl(var(--foreground))" }}
        >
          {prefix}{animValue.toLocaleString()}{suffix}
        </div>
      </div>
    </div>
  );
}

// GDP milestone ladder — mirrors milestone-celebration.tsx thresholds so the
// "Leveling up" bar and the celebration agree. Cents.
const GDP_LADDER = [
  { label: "First sale", cents: 1 },
  { label: "$100", cents: 10_000 },
  { label: "$1K", cents: 100_000 },
  { label: "$5K", cents: 500_000 },
  { label: "$10K", cents: 1_000_000 },
  { label: "$50K", cents: 5_000_000 },
  { label: "$100K", cents: 10_000_000 },
];

/**
 * Revenue Pulse — the Command Center's signature neon area chart. Renders real
 * daily revenue as a glowing yellow→pink line over a gradient fill, with a
 * pulsing "now" endpoint. No fabricated data: driven entirely by revenueEntries.
 */
function RevenuePulse({ entries, max, animate = true }: { entries: [string, number][]; max: number; animate?: boolean }) {
  const W = 600, H = 150, PAD_X = 6, PAD_TOP = 14, PAD_BOTTOM = 6;
  const n = entries.length;
  const pts = entries.map(([, v], i) => {
    const x = n === 1 ? W / 2 : PAD_X + (i / (n - 1)) * (W - 2 * PAD_X);
    const ratio = max > 0 ? v / max : 0;
    const y = H - PAD_BOTTOM - ratio * (H - PAD_TOP - PAD_BOTTOM);
    return [x, y] as const;
  });
  const linePath = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${pts[n - 1][0].toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
  const [ex, ey] = pts[n - 1];
  const gridYs = [0.25, 0.5, 0.75].map((f) => PAD_TOP + f * (H - PAD_TOP - PAD_BOTTOM));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-40" data-testid="chart-revenue" role="img" aria-label="Revenue over the last 14 days">
      <defs>
        <linearGradient id="rp-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5E642" stopOpacity="0.32" />
          <stop offset="55%" stopColor="#FF3CAC" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FF3CAC" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rp-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F5E642" />
          <stop offset="100%" stopColor="#FF3CAC" />
        </linearGradient>
      </defs>
      {gridYs.map((y) => (
        <line key={y} x1="0" y1={y} x2={W} y2={y} stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" className="text-foreground" />
      ))}
      <path d={areaPath} fill="url(#rp-fill)" className="dv-fade-in" />
      <path d={linePath} fill="none" stroke="url(#rp-line)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 6px rgba(255,60,172,0.45))" }} />
      {/* pulsing "now" endpoint (halted under prefers-reduced-motion) */}
      <circle cx={ex} cy={ey} r="8" fill="#FF3CAC" opacity="0.25">
        {animate && <animate attributeName="r" values="6;12;6" dur="2.4s" repeatCount="indefinite" />}
        {animate && <animate attributeName="opacity" values="0.28;0.05;0.28" dur="2.4s" repeatCount="indefinite" />}
      </circle>
      <circle cx={ex} cy={ey} r="3.5" fill="hsl(var(--background))" stroke="#FF3CAC" strokeWidth="2" style={{ filter: "drop-shadow(0 0 5px rgba(255,60,172,0.8))" }} />
    </svg>
  );
}

/**
 * GDP "Leveling up" bar — economic-GDP framing: shows how close the seller's
 * take-home is to the next earnings milestone. Real totalRevenue only.
 */
function GdpLevelBar({ totalCents }: { totalCents: number }) {
  const nextIdx = GDP_LADDER.findIndex((m) => totalCents < m.cents);
  const next = nextIdx === -1 ? null : GDP_LADDER[nextIdx];
  const prevCents = nextIdx <= 0 ? 0 : GDP_LADDER[nextIdx - 1].cents;
  const pct = next
    ? Math.min(100, Math.max(2, ((totalCents - prevCents) / (next.cents - prevCents)) * 100))
    : 100;
  const remaining = next ? Math.ceil((next.cents - totalCents) / 100) : 0;

  return (
    <div className="relative overflow-hidden rounded-lg border bg-card p-5" style={{ borderColor: "rgba(245,230,66,0.22)" }} data-testid="gdp-level-bar">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px" style={{ background: "linear-gradient(90deg, transparent, #F5E642, #FF3CAC, transparent)" }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.04]" style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1.4px)", backgroundSize: "5px 5px", color: "#F5E642" }} />
      <div className="relative flex items-center justify-between gap-3 mb-3">
        <div>
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.16em", color: "hsl(var(--muted-foreground))" }}>
            Your GDP · Leveling up
          </span>
          <p className="text-sm mt-1" style={{ color: "hsl(var(--foreground))" }}>
            {next ? (
              <>You're <span className="font-bold">${remaining.toLocaleString()}</span> from <span style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 18, letterSpacing: "0.5px" }}>{next.label}</span></>
            ) : (
              <>Max level reached — <span style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 18, letterSpacing: "0.5px" }}>$100K+ economy</span></>
            )}
          </p>
        </div>
        <Target className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
      </div>
      <div className="relative h-2.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
        <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-1000" style={{ width: `${pct}%`, background: "linear-gradient(90deg, #F5E642, #FF3CAC)", boxShadow: "0 0 12px rgba(255,60,172,0.5)" }} />
      </div>
    </div>
  );
}

const CHECKLIST_DISMISSED_KEY = "sellisy_checklist_dismissed";

function InlineStoreCreation() {
  const { toast } = useToast();
  const { setActiveStoreId } = useActiveStore();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [template, setTemplate] = useState("neon");
  const [slugError, setSlugError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/stores", { name, slug, templateKey: template });
      return res.json();
    },
    onSuccess: (store: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
      fireConfetti();
      toast({ title: "Your store is live!", description: `"${name}" is ready to conquer the world.` });
      if (store?.id) {
        setActiveStoreId(store.id);
      }
      setName("");
      setSlug("");
      setTemplate("neon");
      setSlugError(null);
    },
    onError: (err: any) => {
      if (/slug|taken|409/i.test(err.message)) {
        setSlugError("That URL slug is already taken — try another.");
      } else {
        toast({ title: "Failed to create store", description: err.message, variant: "destructive" });
      }
    },
  });

  const handleNameChange = (value: string) => {
    setName(value);
    setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, ""));
    setSlugError(null);
  };

  return (
    <div className="p-6 dv-fade-in">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <div className="relative inline-block mb-2">
            <div className="flex items-center justify-center h-20 w-20 rounded-2xl bg-primary/10 mx-auto">
              <Rocket className="h-9 w-9 text-primary dv-float" />
            </div>
            <div className="absolute -top-1 -right-1 flex items-center justify-center h-6 w-6 rounded-full bg-primary">
              <Sparkles className="h-3 w-3 text-primary-foreground" />
            </div>
          </div>
          <h2 className="text-2xl font-bold tracking-tight d-page-title" data-testid="text-no-stores">
            Create your first store
          </h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            Describe what you sell and AI builds your store — named, themed, stocked, and written. Or set it up yourself.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <Tabs defaultValue="ai">
              <TabsList className="grid w-full grid-cols-2 mb-5">
                <TabsTrigger value="ai" data-testid="tab-launch-ai">
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Launch with AI
                </TabsTrigger>
                <TabsTrigger value="manual" data-testid="tab-launch-manual">Start from scratch</TabsTrigger>
              </TabsList>
              <TabsContent value="ai">
                <AiLaunchWizard />
              </TabsContent>
              <TabsContent value="manual">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate();
              }}
              className="space-y-5"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="onboard-store-name">Store Name</Label>
                  <Input
                    id="onboard-store-name"
                    data-testid="input-store-name"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="My Digital Store"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="onboard-store-slug">URL Slug</Label>
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-muted-foreground whitespace-nowrap">/s/</span>
                    <Input
                      id="onboard-store-slug"
                      data-testid="input-store-slug"
                      value={slug}
                      onChange={(e) => {
                        setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                        setSlugError(null);
                      }}
                      placeholder="my-store"
                      aria-invalid={!!slugError}
                      aria-describedby={slugError ? "onboard-store-slug-error" : undefined}
                      required
                    />
                  </div>
                  <FieldError id="onboard-store-slug-error" error={slugError} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Choose a Template</Label>
                <TemplateSelector value={template} onChange={setTemplate} />
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={mutation.isPending || !name || !slug}
                data-testid="button-submit-store"
              >
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Rocket className="mr-2 h-4 w-4" />
                Launch Store
              </Button>
            </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  done: boolean;
  icon: typeof Store;
  href: string;
  actionLabel: string;
}

function GettingStartedChecklist({ activeStore, storeProducts }: {
  activeStore: any;
  storeProducts: any[] | undefined;
}) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      const val = localStorage.getItem(CHECKLIST_DISMISSED_KEY);
      return val === "true";
    } catch {
      return false;
    }
  });

  const hasProducts = (storeProducts?.length ?? 0) > 0;
  const hasPublished = storeProducts?.some((sp: any) => sp.isPublished) ?? false;
  const hasCustomization = !!(activeStore?.logoUrl || activeStore?.accentColor || (activeStore?.templateKey && activeStore.templateKey !== "neon"));
  const hasPayments = !!(activeStore?.stripePublishableKey || activeStore?.paypalClientId);

  const items: ChecklistItem[] = [
    {
      id: "store",
      label: "Create a store",
      description: "You're here — nice work!",
      done: true,
      icon: Store,
      href: "/dashboard",
      actionLabel: "Done",
    },
    {
      id: "products",
      label: "Add products",
      description: "Import from the library or create your own",
      done: hasProducts,
      icon: Package,
      href: "/dashboard/library",
      actionLabel: "Browse Library",
    },
    {
      id: "publish",
      label: "Publish a product",
      description: "Make at least one product visible on your storefront",
      done: hasPublished,
      icon: Zap,
      href: "/dashboard/products",
      actionLabel: "Manage Products",
    },
    {
      id: "customize",
      label: "Customize your store",
      description: "Add a logo, pick an accent color, or change your template",
      done: hasCustomization,
      icon: Palette,
      href: "/dashboard/settings",
      actionLabel: "Store Settings",
    },
    {
      id: "payments",
      label: "Connect payments",
      description: "Set up Stripe or PayPal so you can start accepting money",
      done: hasPayments,
      icon: CreditCard,
      href: "/dashboard/settings",
      actionLabel: "Payment Settings",
    },
    {
      id: "share",
      label: "Share your store link",
      description: "Visit your live storefront and share it with the world",
      done: hasPublished,
      icon: Share2,
      href: activeStore?.customDomain && activeStore?.domainStatus === "active" ? `https://${activeStore.customDomain}` : `/s/${activeStore?.slug}`,
      actionLabel: "View Storefront",
    },
  ];

  const completedCount = items.filter((i) => i.done).length;
  const allDone = completedCount === items.length;
  const progress = Math.round((completedCount / items.length) * 100);

  if (dismissed) return null;

  return (
    <Card data-testid="getting-started-checklist">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center h-9 w-9 rounded-lg bg-primary/10">
              <Target className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base">Getting Started</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {allDone ? "All done — you're ready to sell!" : `${completedCount} of ${items.length} complete`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="tabular-nums">{progress}%</Badge>
            {/* Always dismissible — a seller who skips payments or
                customization shouldn't carry permanent dashboard clutter. */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDismissed(true);
                try { localStorage.setItem(CHECKLIST_DISMISSED_KEY, "true"); } catch {}
              }}
              data-testid="button-dismiss-checklist"
            >
              {allDone ? "Dismiss" : "Hide"}
            </Button>
          </div>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-1">
          {items.map((item) => (
            <Link key={item.id} href={item.href}>
              <div
                className={`flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors cursor-pointer group ${
                  item.done
                    ? "text-muted-foreground"
                    : "hover:bg-muted/50"
                }`}
                data-testid={`checklist-item-${item.id}`}
              >
                {item.done ? (
                  <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground/40 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${item.done ? "line-through" : ""}`}>
                    {item.label}
                  </p>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
                {!item.done && (
                  <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0" tabIndex={-1} data-testid={`button-checklist-${item.id}`}>
                    {item.actionLabel}
                    <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                )}
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

interface ActionPrompt {
  id: string;
  title: string;
  description: string;
  icon: typeof Rocket;
  href: string;
  gradient: string;
  iconColor: string;
}

const actionPrompts: ActionPrompt[] = [
  { id: "instagram", title: "Post on Instagram today?", description: "Show off your product with a story or reel. Your followers are waiting!", icon: Instagram, href: "/dashboard/marketing/instagram-strategy", gradient: "from-pink-500/10 to-purple-500/10", iconColor: "text-pink-500" },
  { id: "share", title: "Share your store link!", description: "Drop your link in your bio, DMs, or group chats. Get eyes on it!", icon: Globe, href: "", gradient: "from-blue-500/10 to-cyan-500/10", iconColor: "text-blue-500" },
  { id: "blog", title: "Write a blog post", description: "Teach something useful, then link to your product. Content sells!", icon: PenLine, href: "/dashboard/knowledge-base", gradient: "from-emerald-500/10 to-teal-500/10", iconColor: "text-emerald-500" },
  { id: "pinterest", title: "Create a Pinterest pin", description: "Design a pin for your product. Pinterest drives passive traffic for months!", icon: Heart, href: "/dashboard/marketing/pinterest-strategy", gradient: "from-red-500/10 to-orange-500/10", iconColor: "text-red-500" },
  { id: "tiktok", title: "Film a quick TikTok", description: "30 seconds is all it takes. Show your product in action and watch it blow up!", icon: Video, href: "/dashboard/marketing/tiktok-strategy", gradient: "from-cyan-500/10 to-sky-500/10", iconColor: "text-cyan-500" },
  { id: "email", title: "Send an email to your list", description: "Your subscribers already trust you. Tell them about your latest product!", icon: Mail, href: "/dashboard/marketing/email-list-building", gradient: "from-violet-500/10 to-indigo-500/10", iconColor: "text-violet-500" },
  { id: "twitter", title: "Tweet about your product", description: "Share a tip, a win, or a sneak peek. Twitter loves authenticity!", icon: Megaphone, href: "/dashboard/marketing/twitter-x-strategy", gradient: "from-sky-500/10 to-blue-500/10", iconColor: "text-sky-500" },
  { id: "linkedin", title: "Post on LinkedIn", description: "Share your journey or a case study. B2B buyers hang out there!", icon: Globe, href: "/dashboard/marketing/linkedin-strategy", gradient: "from-blue-600/10 to-indigo-500/10", iconColor: "text-blue-600" },
  { id: "youtube", title: "Record a YouTube video", description: "Tutorials and walkthroughs rank forever. One video = years of traffic!", icon: Video, href: "/dashboard/marketing/youtube-strategy", gradient: "from-red-500/10 to-rose-500/10", iconColor: "text-red-500" },
  { id: "reddit", title: "Join a Reddit conversation", description: "Find your niche subreddit, help people out, and drop your link naturally!", icon: Megaphone, href: "/dashboard/marketing/reddit-strategy", gradient: "from-orange-500/10 to-amber-500/10", iconColor: "text-orange-500" },
  { id: "leadmagnet", title: "Create a free giveaway", description: "Offer a freebie to capture emails. Your list is your goldmine!", icon: Gift, href: "/dashboard/marketing/lead-magnet-strategy", gradient: "from-fuchsia-500/10 to-pink-500/10", iconColor: "text-fuchsia-500" },
  { id: "social-proof", title: "Share a customer win", description: "Got a testimonial or screenshot? Post it! Social proof sells like crazy.", icon: Star, href: "/dashboard/marketing/social-proof", gradient: "from-yellow-500/10 to-orange-500/10", iconColor: "text-yellow-500" },
  { id: "cross-promote", title: "Repurpose your content", description: "Turn one blog post into 5 social posts. Work smarter, not harder!", icon: Lightbulb, href: "/dashboard/marketing/cross-platform-strategy", gradient: "from-rose-500/10 to-red-500/10", iconColor: "text-rose-500" },
  { id: "collab", title: "Reach out for a collab", description: "DM a creator in your niche. Partnerships = instant new audience!", icon: Heart, href: "/dashboard/marketing/partnership-marketing", gradient: "from-purple-500/10 to-fuchsia-500/10", iconColor: "text-purple-500" },
  { id: "reel", title: "Make a quick Reel today", description: "Behind-the-scenes, a product demo, or a tip. Reels get insane reach!", icon: Video, href: "/dashboard/marketing/instagram-strategy", gradient: "from-pink-500/10 to-rose-500/10", iconColor: "text-pink-500" },
];

function WhatsNextSection({ store }: { store?: any }) {
  const { toast } = useToast();
  const prompts = useMemo(() => {
    const shuffled = [...actionPrompts].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }, []);

  const handleCopyLink = async () => {
    if (!store) return;
    const url = getStorePublicUrl(store);
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied!", description: "Share it with the world." });
    } catch {
      toast({ title: "Couldn't copy", description: url, variant: "destructive" });
    }
  };

  return (
    <div data-testid="whats-next-section">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Rocket className="h-[18px] w-[18px] text-primary" />
          <h2 className="text-base font-semibold">What's Next?</h2>
        </div>
        <Link href="/dashboard/marketing">
          <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" data-testid="link-all-strategies">
            See all strategies <ArrowRight className="ml-1 h-3 w-3" />
          </Button>
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {prompts.map((prompt, i) => {
          const Icon = prompt.icon;
          const isShareCard = prompt.id === "share";
          return (
            <Card
              key={prompt.id}
              className={`group overflow-hidden border transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 dv-fade-in`}
              style={{ animationDelay: `${i * 100}ms` }}
            >
              <div className={`bg-gradient-to-br ${prompt.gradient} p-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div className={`flex items-center justify-center h-10 w-10 rounded-xl bg-background/80 backdrop-blur-sm ${prompt.iconColor} shrink-0`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="text-sm font-semibold mt-3">{prompt.title}</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{prompt.description}</p>
                <div className="mt-3">
                  {isShareCard ? (
                    <Button variant="secondary" size="sm" className="h-7 text-xs" onClick={handleCopyLink} data-testid={`button-action-${prompt.id}`}>
                      <Copy className="h-3 w-3 mr-1" />
                      Copy Link
                    </Button>
                  ) : (
                    <Link href={prompt.href}>
                      <Button variant="secondary" size="sm" className="h-7 text-xs" data-testid={`button-action-${prompt.id}`}>
                        Let's Go <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { activeStore, activeStoreId, storesLoading } = useActiveStore();
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();

  const analyticsUrl = activeStoreId ? `/api/analytics?storeId=${activeStoreId}` : "/api/analytics";
  const { data: analytics, isLoading } = useQuery<Analytics>({
    queryKey: ["/api/analytics", activeStoreId || "all"],
    queryFn: () => fetch(analyticsUrl, { credentials: "include" }).then(r => { if (!r.ok) throw new Error("Failed"); return r.json(); }),
    enabled: !!activeStoreId,
  });

  const { data: storeProducts } = useQuery<any[]>({
    queryKey: ["/api/store-products", activeStoreId],
    enabled: !!activeStoreId,
  });
  const hasPublishedProducts = storeProducts?.some((sp: any) => sp.isPublished) ?? false;
  const hasAnyProducts = (storeProducts?.length ?? 0) > 0;

  const revenueEntries = analytics ? Object.entries(analytics.revenueByDate).sort(([a], [b]) => a.localeCompare(b)).slice(-14) : [];
  const maxRevenue = revenueEntries.length > 0 ? Math.max(...revenueEntries.map(([, v]) => v)) : 0;

  const greeting = useMemo(() => getGreeting(), []);
  const motivation = useMemo(() => motivations[Math.floor(Math.random() * motivations.length)], []);
  const firstName = user?.firstName?.trim() || "there";

  const revenueDollars = ((analytics?.totalRevenue || 0) / 100);
  const revenueWhole = Math.floor(revenueDollars);
  const revenueCents = Math.round((revenueDollars - revenueWhole) * 100);
  // Compute from integer cents so the whole/cents split can never render a
  // "$5.100" glitch (rounding the fractional part up to 100).
  const avgOrderCents = analytics && analytics.totalOrders > 0 ? Math.round(analytics.totalRevenue / analytics.totalOrders) : 0;
  const avgWhole = Math.floor(avgOrderCents / 100);
  const avgCents = avgOrderCents % 100;

  if (!storesLoading && !activeStoreId) {
    return <InlineStoreCreation />;
  }

  return (
    <div className="p-6 space-y-6 dv-fade-in">
      {activeStoreId && (
        <MilestoneCelebration
          storeId={activeStoreId}
          totalOrders={analytics?.totalOrders ?? 0}
          totalRevenueCents={analytics?.totalRevenue ?? 0}
          ready={!isLoading && !!analytics}
        />
      )}
      <div className="relative overflow-hidden rounded-lg border bg-card p-6" data-testid="welcome-banner">
        <div className="absolute top-0 right-0 w-72 h-72 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" style={{ background: "hsl(var(--primary) / 0.08)" }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "radial-gradient(hsl(var(--primary)) 1px, transparent 1.4px)", backgroundSize: "6px 6px" }} />
        <div className="relative z-10 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <greeting.icon className="h-3.5 w-3.5 text-primary" />
              <span className="d-eyebrow">Command Center</span>
            </div>
            <h1
              data-testid="text-overview-title"
              style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: "clamp(34px, 5vw, 52px)", lineHeight: 0.95, letterSpacing: "1px", color: "hsl(var(--foreground))" }}
            >
              {greeting.text}, {firstName}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {greeting.subtext} — <span style={{ color: "hsl(var(--primary) / 0.9)" }}>{activeStore?.name}</span>
            </p>
            <p className="text-xs text-muted-foreground/60 italic mt-2 max-w-md">
              "{motivation}"
            </p>
          </div>
          <a href={getStorePublicUrl(activeStore)} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm" className="border-primary/30 text-primary hover:bg-primary/10 hover:text-primary" data-testid="button-view-storefront">
              <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
              View store
            </Button>
          </a>
        </div>
      </div>

      <GettingStartedChecklist activeStore={activeStore} storeProducts={storeProducts} />

      <WhatsNextSection store={activeStore} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-8 rounded-md" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-20" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            <AnimatedStatCard
              title="Total Revenue"
              value={revenueWhole}
              prefix="$"
              suffix={`.${String(revenueCents).padStart(2, "0")}`}
              icon={DollarSign}
              delay={0}
              testId="text-total-revenue"
            />
            <AnimatedStatCard
              title="Total Orders"
              value={analytics?.totalOrders ?? 0}
              icon={ShoppingBag}
              delay={100}
              accent="255,60,172"
              testId="text-order-count"
            />
            <AnimatedStatCard
              title="Active Products"
              value={analytics?.totalProducts ?? 0}
              icon={Package}
              delay={200}
              accent="0,245,212"
              testId="text-product-count"
            />
            <AnimatedStatCard
              title="Avg. Order"
              value={avgWhole}
              prefix="$"
              suffix={`.${String(avgCents).padStart(2, "0")}`}
              icon={Users}
              delay={300}
              accent="255,107,53"
              testId="text-avg-order"
            />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0">
            <div>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.16em", color: "hsl(var(--muted-foreground))" }}>
                Revenue Pulse
              </span>
              <CardTitle className="text-base font-semibold mt-0.5">Last 14 days</CardTitle>
            </div>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : revenueEntries.length > 0 && maxRevenue > 0 ? (
              <div>
                <RevenuePulse entries={revenueEntries} max={maxRevenue} animate={!reducedMotion} />
                <div className="flex justify-between mt-2 px-1">
                  <span className="text-[9px] text-muted-foreground/70" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {revenueEntries[0][0].slice(5)}
                  </span>
                  <span className="text-[9px] text-muted-foreground/70" style={{ fontFamily: "'Space Mono', monospace" }}>
                    {revenueEntries[revenueEntries.length - 1][0].slice(5)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-40 text-center">
                <BarChart3 className="h-8 w-8 text-muted-foreground/30 mb-3 dv-float" />
                <p className="text-sm text-muted-foreground">No revenue yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Your first sale will light up this chart</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0">
            <CardTitle className="text-base font-semibold">Top Products</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-4 w-4 rounded-full" />
                    <Skeleton className="h-4 w-32 flex-1" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : analytics?.topProducts && analytics.topProducts.length > 0 ? (
              <div className="space-y-3" data-testid="list-top-products">
                {analytics.topProducts.map((product, i) => (
                  <div key={product.title} className="flex items-center gap-3 dv-fade-in" style={{ animationDelay: `${i * 80}ms` }}>
                    <div className="flex items-center justify-center h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                      {i + 1}
                    </div>
                    <span className="flex-1 text-sm font-medium truncate">{product.title}</span>
                    <Badge variant="secondary">{product.count} sold</Badge>
                    <span className="text-sm font-bold tabular-nums">${(product.revenue / 100).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-32 text-center">
                <TrendingUp className="h-8 w-8 text-muted-foreground/30 mb-3 dv-float" />
                <p className="text-sm text-muted-foreground">No sales data yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Your bestsellers will appear here</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {analytics && analytics.totalOrders > 0 && (
        <GdpLevelBar totalCents={analytics.totalRevenue} />
      )}

      {analytics && analytics.totalOrders === 0 && analytics.totalProducts > 0 && (
        <Card className="border-dashed dv-fade-in">
          <CardContent className="flex items-center gap-4 py-5 flex-wrap">
            <div className="flex items-center justify-center h-10 w-10 rounded-md bg-primary/10 shrink-0">
              <Zap className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Your products are ready — now share the link</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Send your storefront URL to potential customers and watch orders roll in.
              </p>
            </div>
            <a href={getStorePublicUrl(activeStore)} target="_blank" rel="noopener noreferrer">
              <Button size="sm" data-testid="button-share-tip">
                <ArrowRight className="h-3.5 w-3.5 mr-1.5" />
                Visit Store
              </Button>
            </a>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
