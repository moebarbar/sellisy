import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useActiveStore } from "@/lib/store-context";
import { getStorePublicUrl } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { Link } from "wouter";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { TemplateSelector } from "@/components/dashboard/template-selector";
import { AiLaunchWizard } from "@/components/dashboard/ai-launch-wizard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fireConfetti } from "@/lib/confetti";
import { CrewHeroBanner } from "@/components/crew/CrewHeroBanner";
import { CrewAvatar } from "@/components/crew/CrewAvatar";
import { CREW_BY_ID, crewForAgentKind, type CrewId } from "@/components/crew/crew-data";
import {
  Store,
  Package,
  Rocket,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Circle,
  Loader2,
  ExternalLink,
  Check,
  X,
  Plus,
  Layers3,
  TrendingUp,
  CreditCard,
  Palette,
  Play,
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

interface Economy {
  customers: number;
  repeatCustomers: number;
  repeatRate: number;
  revenueCents: number;
  valuePerCustomerCents: number;
  agent: { emailsSent: number; ordersAfter: number; earnedCents: number; aiCostMicros: number };
}

interface AgentAction {
  id: string;
  tool: string;
  preview: string;
  status: string;
  result: string | null;
  createdAt: string;
}

interface AgentRow {
  kind: string;
  title: string;
  description: string;
  enabled: boolean;
  autonomy: "ask" | "auto";
  monthlyBudgetCents: number;
  monthSpendMicros: number;
  monthRuns: number;
}

const fmtUsd = (cents: number) =>
  `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

const fmtMicros = (micros: number) =>
  `$${(micros / 1_000_000).toFixed(micros < 10_000 && micros > 0 ? 4 : 2)}`;

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Late night studio";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function useCountUp(target: number, duration = 900, enabled = true): number {
  const [value, setValue] = useState(0);
  const prevTarget = useRef(0);
  useEffect(() => {
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!enabled || target === 0 || reducedMotion) {
      setValue(target);
      return;
    }
    if (prevTarget.current === target) return;
    prevTarget.current = target;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration, enabled]);
  return value;
}

/**
 * Signature Sellisy Neon Revenue Pulse inside the Obsidian Economy Power Card.
 */
function RevenuePulse({
  entries,
  max,
  animate = true,
}: {
  entries: [string, number][];
  max: number;
  animate?: boolean;
}) {
  const W = 520;
  const H = 112;
  const PAD_X = 6;
  const PAD_TOP = 14;
  const PAD_BOTTOM = 6;
  const series =
    entries.length >= 2
      ? entries.map(([, v]) => v)
      : [0, 0, 0, 0, 0, 0, 0];
  const peak = Math.max(max, 1);
  const n = series.length;
  const pts = series.map((v, i) => {
    const x = n === 1 ? W / 2 : PAD_X + (i / (n - 1)) * (W - 2 * PAD_X);
    const ratio = v / peak;
    const y = H - PAD_BOTTOM - ratio * (H - PAD_TOP - PAD_BOTTOM);
    return [x, y] as const;
  });
  const linePath = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${pts[n - 1][0].toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
  const [ex, ey] = pts[n - 1];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="w-full h-28"
      data-testid="chart-revenue"
      role="img"
      aria-label="Revenue over the last 14 days"
    >
      <defs>
        <linearGradient id="rp-fill-v2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5E642" stopOpacity="0.34" />
          <stop offset="60%" stopColor="#FF3CAC" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#FF3CAC" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="rp-line-v2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F5E642" />
          <stop offset="65%" stopColor="#FF6B35" />
          <stop offset="100%" stopColor="#FF3CAC" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#rp-fill-v2)" />
      <path
        d={linePath}
        fill="none"
        stroke="url(#rp-line-v2)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ filter: "drop-shadow(0 0 6px rgba(255,60,172,0.45))" }}
      />
      <circle cx={ex} cy={ey} r="8" fill="#FF3CAC" opacity="0.28">
        {animate && <animate attributeName="r" values="5;11;5" dur="2.4s" repeatCount="indefinite" />}
        {animate && <animate attributeName="opacity" values="0.3;0.04;0.3" dur="2.4s" repeatCount="indefinite" />}
      </circle>
      <circle
        cx={ex}
        cy={ey}
        r="3.5"
        fill="#FFFFFF"
        stroke="#FF3CAC"
        strokeWidth="2"
      />
    </svg>
  );
}

function MiniSpark({ color }: { color: string }) {
  return (
    <svg width="56" height="22" viewBox="0 0 56 22" fill="none" aria-hidden="true">
      <path
        d="M2 18 L12 14 L22 16 L32 9 L42 11 L54 3"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const CHECKLIST_DISMISSED_KEY = "sellisy_checklist_dismissed";

function InlineStoreCreation() {
  const { toast } = useToast();
  const { setActiveStoreId } = useActiveStore();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [template, setTemplate] = useState("paper");
  const [slugError, setSlugError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/stores", { name, slug, templateKey: template });
      return res.json();
    },
    onSuccess: (store: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
      fireConfetti();
      toast({ title: "Store created", description: `"${name}" is ready. Add a product to open it to buyers.` });
      if (store?.id) setActiveStoreId(store.id);
      setName("");
      setSlug("");
      setTemplate("paper");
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
    <div className="p-6 max-w-4xl mx-auto space-y-6 dv-fade-in">
      <CrewHeroBanner
        eyebrow="WELCOME TO SELLISY"
        headline="Tell us what to look after."
        subtext="Launch your first store and your crew gets to work — turning static products into alive Sublevels and first-time buyers into lifelong customers."
        defaultBubble={{
          speaker: "The Governor",
          text: "Name your store and we'll assemble your crew in a minute.",
        }}
      />

      <Card className="rounded-2xl">
        <CardContent className="pt-6">
          <h2 className="s-font-display text-xl font-extrabold mb-4" data-testid="text-no-stores">
            Create your first store
          </h2>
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
                  <TemplateSelector value={template} onChange={setTemplate} storeName={name} />
                </div>
                <Button
                  type="submit"
                  className="w-full rounded-xl"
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
  );
}

function LaunchChecklist({
  activeStore,
  storeProducts,
}: {
  activeStore: any;
  storeProducts: any[] | undefined;
}) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(CHECKLIST_DISMISSED_KEY) === "true";
    } catch {
      return false;
    }
  });

  const hasProducts = (storeProducts?.length ?? 0) > 0;
  const hasPublished = storeProducts?.some((sp: any) => sp.isPublished) ?? false;
  const hasCustomization = !!(
    activeStore?.logoUrl ||
    activeStore?.accentColor ||
    (activeStore?.templateKey && activeStore.templateKey !== "neon")
  );
  const hasPayments = !!(activeStore?.stripePublishableKey || activeStore?.paypalClientId);

  const items = [
    { id: "products", label: "Add your first product or Sublevel", done: hasProducts, href: "/dashboard/my-products", icon: Layers3 },
    { id: "publish", label: "Publish to your storefront", done: hasPublished, href: "/dashboard/products", icon: Package },
    { id: "payments", label: "Connect Stripe or PayPal (keep 100%)", done: hasPayments, href: "/dashboard/settings", icon: CreditCard },
    { id: "theme", label: "Customize your storefront look", done: hasCustomization, href: "/dashboard/settings", icon: Palette },
  ];

  const completed = items.filter((i) => i.done).length;
  if (dismissed || completed === items.length) return null;

  return (
    <div className="rounded-2xl border border-card-border bg-card p-5 space-y-3" data-testid="card-getting-started">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="d-eyebrow">FIRST STEPS · {completed}/{items.length}</p>
          <h3 className="s-font-display text-lg font-extrabold">Get your economy open for business</h3>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDismissed(true);
            try { localStorage.setItem(CHECKLIST_DISMISSED_KEY, "true"); } catch {}
          }}
        >
          Dismiss
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <Link key={item.id} href={item.href}>
            <div className="flex items-center gap-3 rounded-xl border border-border px-3.5 py-2.5 hover:bg-accent/60 transition-colors cursor-pointer">
              {item.done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
              <span className={`text-xs font-medium flex-1 ${item.done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                {item.label}
              </span>
              {!item.done && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { user } = useAuth();
  const { stores, activeStore, activeStoreId, storesLoading } = useActiveStore();
  const { toast } = useToast();
  const reducedMotion = useReducedMotion();

  const { data: analytics, isLoading: analyticsLoading } = useQuery<Analytics>({
    queryKey: ["/api/analytics", activeStoreId],
    queryFn: async () => {
      const res = await fetch(`/api/analytics?storeId=${activeStoreId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch analytics");
      return res.json();
    },
    enabled: !!activeStoreId,
  });

  const { data: economy } = useQuery<Economy>({
    queryKey: ["/api/stores", activeStoreId, "economy"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${activeStoreId}/economy`)).json(),
    enabled: !!activeStoreId,
  });

  const { data: agentsData } = useQuery<{ model: string; agents: AgentRow[] }>({
    queryKey: ["/api/stores", activeStoreId, "agents"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${activeStoreId}/agents`)).json(),
    enabled: !!activeStoreId,
  });

  const { data: actionsData } = useQuery<AgentAction[]>({
    queryKey: ["/api/stores", activeStoreId, "agent-actions"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${activeStoreId}/agent-actions`)).json(),
    enabled: !!activeStoreId,
    refetchInterval: 20_000,
  });

  const { data: storeProducts } = useQuery<any[]>({
    queryKey: ["/api/store-products", activeStoreId],
    enabled: !!activeStoreId,
  });

  const decideAction = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approve" | "reject" }) =>
      (await apiRequest("POST", `/api/stores/${activeStoreId}/agent-actions/${id}/${decision}`)).json(),
    onSuccess: (out: { status: string; result?: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores", activeStoreId, "agent-actions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stores", activeStoreId, "agent-runs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stores", activeStoreId, "economy"] });
      toast(
        out.status === "executed"
          ? { title: "Approved and sent", description: "Your crew executed the move." }
          : out.status === "rejected"
            ? { title: "Skipped. Nothing was sent." }
            : { title: "The move couldn't finish", description: out.result, variant: "destructive" },
      );
    },
    onError: (e: Error) => toast({ title: "Couldn't process move", description: e.message, variant: "destructive" }),
  });

  const runGrowthNow = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/stores/${activeStoreId}/agents/growth/run`)).json(),
    onSuccess: (out: { planned: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores", activeStoreId, "agent-actions"] });
      toast(
        out.planned > 0
          ? { title: `Working on ${out.planned} customer${out.planned === 1 ? "" : "s"}`, description: "Draft moves will appear right here shortly." }
          : { title: "No customers are due a note right now", description: "Growth checks buyers 14 days post-purchase and buyers quiet for 60 days." },
      );
    },
    onError: (e: Error) => toast({ title: "Couldn't run Growth", description: e.message, variant: "destructive" }),
  });

  if (storesLoading) {
    return (
      <div className="p-6 max-w-6xl mx-auto space-y-5">
        <Skeleton className="h-56 w-full rounded-2xl" />
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-64 lg:col-span-6 rounded-2xl" />
          <Skeleton className="h-64 lg:col-span-6 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (stores.length === 0) {
    return <InlineStoreCreation />;
  }

  const firstName = user?.firstName || "creator";
  const pendingActions = (actionsData ?? []).filter((a) => a.status === "pending");
  const totalRevenueCents = economy?.revenueCents ?? analytics?.totalRevenue ?? 0;
  const animatedRevenueDollars = useCountUp(Math.round(totalRevenueCents / 100), 900, !analyticsLoading);
  const customerCount = economy?.customers ?? 0;
  const ltvCents = economy?.valuePerCustomerCents ?? 0;
  const repeatPct = Math.round((economy?.repeatRate ?? 0) * 100);
  const revenueEntries = Object.entries(analytics?.revenueByDate ?? {}).slice(-14);
  const maxDailyRev = Math.max(...revenueEntries.map(([, v]) => v), 1);

  const liveAgents = agentsData?.agents ?? [];
  const enabledCount = liveAgents.filter((a) => a.enabled).length;
  const growthEnabled = !!liveAgents.find((a) => a.kind === "growth")?.enabled;

  // Featured bottom strip cards (real live crew + Sublevels)
  const crewStrip: {
    crewId: CrewId;
    title: string;
    subtitle: string;
    meta: string;
    href: string;
    sparkColor: string;
  }[] = [
    {
      crewId: "support",
      title: "Support Concierge",
      subtitle: liveAgents.find((a) => a.kind === "support")?.enabled
        ? "On duty 24/7 in your portal"
        : "Ready to turn on",
      meta: (() => {
        const a = liveAgents.find((x) => x.kind === "support");
        return a ? `${a.monthRuns} runs · ${fmtMicros(a.monthSpendMicros)}` : "Included";
      })(),
      href: "/dashboard/agents",
      sparkColor: "#00A67E",
    },
    {
      crewId: "growth",
      title: "Customer Growth",
      subtitle: growthEnabled ? "Bringing quiet buyers back" : "Ready to turn on",
      meta: (() => {
        const a = liveAgents.find((x) => x.kind === "growth");
        return a ? `${a.monthRuns} runs · ${fmtMicros(a.monthSpendMicros)}` : "Max 1 note/mo";
      })(),
      href: "/dashboard/agents",
      sparkColor: "#FF3CAC",
    },
    {
      crewId: "sublevels",
      title: "Sublevels Architect",
      subtitle: "Alive interactive products",
      meta: `${analytics?.totalProducts ?? 0} product${(analytics?.totalProducts ?? 0) === 1 ? "" : "s"} on shelf`,
      href: "/dashboard/sublevels",
      sparkColor: "#0099CC",
    },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 dv-fade-in">
      <MilestoneCelebration
        storeId={activeStoreId ?? ""}
        totalOrders={analytics?.totalOrders ?? 0}
        totalRevenueCents={totalRevenueCents}
        ready={!analyticsLoading}
      />

      {/* 1. Hero Banner — The Governor & Poke-able Economy Crew */}
      <CrewHeroBanner
        eyebrow={`${getTimeGreeting().toUpperCase()}, ${firstName.toUpperCase()}`}
        headline={
          totalRevenueCents > 0
            ? "Your economy is moving."
            : "Ready to grow your economy."
        }
        subtext={
          pendingActions.length > 0
            ? `${pendingActions.length} move${pendingActions.length === 1 ? "" : "s"} need your nod. ${enabledCount > 0 ? `${enabledCount} agent${enabledCount === 1 ? "" : "s"} watching ${activeStore?.name ?? "your store"}.` : "Your crew is standing by."}`
            : enabledCount > 0
              ? `${enabledCount} agent${enabledCount === 1 ? "" : "s"} active on ${activeStore?.name ?? "your store"}. Nothing involving money moves without your approval.`
              : `Stock your shelf, ship an alive Sublevel, and switch on your crew — you keep 100% of every sale.`
        }
        defaultBubble={{
          speaker: "The Governor",
          text:
            pendingActions.length > 0
              ? `${pendingActions.length} move${pendingActions.length === 1 ? "" : "s"} waiting for your stamp below.`
              : totalRevenueCents > 0
                ? `${customerCount} customer${customerCount === 1 ? "" : "s"} in your economy so far.`
                : "Add your first product and let's start compounding.",
        }}
        actions={
          <>
            <Link href="/dashboard/products">
              <Button
                className="rounded-full bg-[#141416] text-[#F7F5EE] hover:bg-[#141416]/90 dark:bg-[#F7F5EE] dark:text-[#141416] gap-1.5 font-semibold"
                data-testid="button-hero-add-product"
              >
                <Plus className="h-4 w-4" />
                Add product
              </Button>
            </Link>
            <Link href="/dashboard/agents">
              <Button
                className="rounded-full bg-[#F5E642] text-[#141416] hover:bg-[#F5E642]/90 border border-[#141416]/15 gap-1.5 font-semibold"
                data-testid="button-hero-review-moves"
              >
                {pendingActions.length > 0
                  ? `Review ${pendingActions.length} move${pendingActions.length === 1 ? "" : "s"}`
                  : "Manage your crew"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            {activeStore && (
              <a
                href={getStorePublicUrl(activeStore)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1"
              >
                View store <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </>
        }
      />

      {/* 2. Middle Row — Obsidian Economy Power Card + Your Crew's Moves */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Obsidian YOUR ECONOMY Power Block */}
        <section
          className="s-obsidian-card lg:col-span-6 rounded-2xl p-6 flex flex-col justify-between gap-4 shadow-lg"
          data-testid="card-economy-hero"
        >
          {/* Signature slow ambient orbs */}
          <div
            aria-hidden="true"
            className="s-ambient-orb"
            style={{
              width: 240,
              height: 240,
              top: -80,
              left: -60,
              background: "radial-gradient(circle, rgba(245,230,66,0.22) 0%, transparent 70%)",
              animation: "s-ambient-drift-1 30s ease-in-out infinite",
            }}
          />
          <div
            aria-hidden="true"
            className="s-ambient-orb"
            style={{
              width: 220,
              height: 220,
              bottom: -70,
              right: -50,
              background: "radial-gradient(circle, rgba(255,60,172,0.20) 0%, transparent 70%)",
              animation: "s-ambient-drift-2 36s ease-in-out infinite",
            }}
          />

          <div className="relative z-10 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#F5E642]">
                YOUR ECONOMY
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] text-[#00F5D4]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00F5D4] animate-pulse" />
                0% FEE · 100% YOURS
              </span>
            </div>

            <div
              className="s-font-display text-5xl sm:text-6xl font-extrabold leading-none text-[#F7F5EE] tabular-nums pt-1"
              data-testid="stat-total-revenue"
            >
              ${animatedRevenueDollars.toLocaleString()}
            </div>

            <p className="font-mono text-xs text-[#D4D0C5] pt-1">
              {customerCount.toLocaleString()} customer{customerCount === 1 ? "" : "s"} ×{" "}
              {fmtUsd(ltvCents)} lifetime value · {repeatPct}% came back
            </p>
          </div>

          <div className="relative z-10 pt-1">
            <RevenuePulse entries={revenueEntries} max={maxDailyRev} animate={!reducedMotion} />
            <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#B8B4A8]">
              <span>14-DAY REVENUE PULSE</span>
              <span className="text-[#F5E642]">
                {analytics?.totalOrders ?? 0} order{(analytics?.totalOrders ?? 0) === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        </section>

        {/* Right: Your Crew's Moves (Live Approval Queue) */}
        <section
          className="s-wash-yellow lg:col-span-6 rounded-2xl border border-card-border bg-card p-6 flex flex-col justify-between gap-4"
          data-testid="card-crew-moves"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="d-eyebrow">NEEDS YOUR NOD</p>
              <h2 className="s-font-display text-2xl font-extrabold">Your crew&apos;s moves</h2>
            </div>
            {pendingActions.length > 0 ? (
              <Badge className="rounded-full bg-[#141416] text-[#F5E642] border-0 font-mono text-[11px]">
                {pendingActions.length} waiting
              </Badge>
            ) : (
              growthEnabled && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-xs"
                  disabled={runGrowthNow.isPending}
                  onClick={() => runGrowthNow.mutate()}
                  data-testid="button-overview-run-growth"
                >
                  <Play className="mr-1.5 h-3 w-3" /> Find buyers to write
                </Button>
              )
            )}
          </div>

          {pendingActions.length > 0 ? (
            <div className="space-y-2.5 flex-1">
              {pendingActions.slice(0, 3).map((act) => {
                const crew = crewForAgentKind(act.tool);
                return (
                  <div
                    key={act.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-card/95 p-3.5"
                    data-testid={`overview-action-${act.id}`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <CrewAvatar id={crew.id} size={38} ringWidth={1.5} />
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                          {crew.label} · {act.tool.replace(/_/g, " ")}
                        </p>
                        <p className="text-xs sm:text-sm font-medium text-foreground line-clamp-2 mt-0.5">
                          {act.preview}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full h-8 px-2.5"
                        disabled={decideAction.isPending}
                        onClick={() => decideAction.mutate({ id: act.id, decision: "reject" })}
                        aria-label="Reject move"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        className="rounded-full h-8 px-3.5 bg-[#141416] text-[#F7F5EE] hover:bg-[#141416]/90 dark:bg-[#F5E642] dark:text-[#141416] font-semibold text-xs"
                        disabled={decideAction.isPending}
                        onClick={() => decideAction.mutate({ id: act.id, decision: "approve" })}
                      >
                        <Check className="mr-1 h-3.5 w-3.5" />
                        Approve
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center rounded-xl border border-dashed border-border bg-card/70 p-5 text-center space-y-2.5">
              <div className="flex justify-center -space-x-2">
                <CrewAvatar id="offers" size={38} ringWidth={1.5} />
                <CrewAvatar id="growth" size={38} ringWidth={1.5} />
                <CrewAvatar id="reputation" size={38} ringWidth={1.5} />
              </div>
              <p className="s-font-display text-base font-bold text-foreground">
                All clear — nothing waiting on you
              </p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                When your crew drafts a customer follow-up, review reply, or offer, it lands right here for one-click approval before anything sends.
              </p>
              <div className="pt-1">
                <Link href="/dashboard/agents">
                  <Button size="sm" variant="outline" className="rounded-full text-xs font-semibold">
                    Configure your 8-person crew <ArrowRight className="ml-1.5 h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {/* Bottom Economy ROI Summary Strip */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70 text-center sm:text-left">
            <div>
              <p className="font-mono text-[10px] uppercase text-muted-foreground">Earned via Crew</p>
              <p className="s-font-display text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {fmtUsd(economy?.agent.earnedCents ?? 0)}
              </p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase text-muted-foreground">Repeat Buyers</p>
              <p className="s-font-display text-lg font-extrabold tabular-nums">
                {economy?.repeatCustomers ?? 0}
              </p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase text-muted-foreground">AI Spend</p>
              <p className="s-font-display text-lg font-extrabold tabular-nums">
                {fmtMicros(economy?.agent.aiCostMicros ?? 0)}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 3. Bottom Pastel-Washed Active Crew Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {crewStrip.map((item) => {
          const member = CREW_BY_ID[item.crewId];
          return (
            <Link key={item.crewId} href={item.href}>
              <div
                className={`${member.washClass} group flex items-center justify-between gap-3 rounded-2xl border border-card-border bg-card p-4 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer`}
                data-testid={`crew-strip-${item.crewId}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CrewAvatar id={item.crewId} size={46} showStatusDot ringWidth={1.5} />
                  <div className="min-w-0">
                    <p className="s-font-display text-base font-extrabold leading-tight truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{item.subtitle}</p>
                    <span className="mt-1.5 inline-block rounded-full border border-border bg-card/85 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {item.meta}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                  <MiniSpark color={item.sparkColor} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 4. Launch Checklist (auto-hides once store is live & configured) */}
      <LaunchChecklist activeStore={activeStore} storeProducts={storeProducts} />

      {/* 5. Top Products snapshot when sales exist */}
      {analytics && analytics.topProducts.length > 0 && (
        <div className="rounded-2xl border border-card-border bg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <h3 className="s-font-display text-lg font-extrabold">Top earners on your shelf</h3>
            </div>
            <Link href="/dashboard/analytics" className="text-xs font-semibold text-muted-foreground hover:text-foreground">
              Full analytics →
            </Link>
          </div>
          <div className="divide-y divide-dashed divide-border">
            {analytics.topProducts.slice(0, 4).map((p) => (
              <div key={p.title} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="font-medium truncate">{p.title}</span>
                <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                  <span className="text-muted-foreground">{p.count} sold</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {fmtUsd(p.revenue)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
