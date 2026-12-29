import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useActiveStore } from "@/lib/store-context";
import { useUserProfile } from "@/hooks/use-user-profile";
import { useTheme } from "@/lib/theme";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { prefetchDashboardRoute } from "@/lib/prefetch";
import { useToast } from "@/hooks/use-toast";
import { fireConfetti } from "@/lib/confetti";
import { SellisyWordmark } from "@/components/crew/SellisyWordmark";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field-error";
import { TemplateSelector } from "@/components/dashboard/template-selector";
import { AiLaunchWizard } from "@/components/dashboard/ai-launch-wizard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ShoppingBag,
  LogOut,
  ShoppingCart,
  Package,
  Layers,
  Ticket,
  Loader2,
  Sparkles,
  Crown,
  BookOpen,
  PenTool,
  BarChart3,
  Users,
  FileText,
  ShieldCheck,
  Mail,
  Handshake,
  Wallet,
  GraduationCap,
  BrainCircuit,
  Bot,
  Layers3,
  TrendingUp,
  Inbox,
  Store,
  ChevronDown,
  ChevronRight,
  Moon,
  Sun,
  Wind,
  Zap,
  Globe,
  LayoutGrid,
  Plus,
  Check,
  PanelLeft,
} from "lucide-react";

type NavItem = { title: string; url: string; icon: typeof Package };

const topCrewNav: NavItem[] = [
  { title: "Economy", url: "/dashboard", icon: LayoutGrid },
  { title: "Your crew", url: "/dashboard/agents", icon: Bot },
  { title: "Results", url: "/dashboard/analytics", icon: BarChart3 },
  { title: "Customers", url: "/dashboard/customers", icon: Users },
];

const storeNav: NavItem[] = [
  { title: "Products", url: "/dashboard/products", icon: Package },
  { title: "Sublevels", url: "/dashboard/sublevels", icon: Layers3 },
  { title: "Courses", url: "/dashboard/courses", icon: GraduationCap },
  { title: "Bundles", url: "/dashboard/bundles", icon: Layers },
  { title: "Orders", url: "/dashboard/orders", icon: ShoppingCart },
  { title: "Storefront & plan", url: "/dashboard/settings", icon: Store },
];

const moreNav: NavItem[] = [
  { title: "200+ Vault", url: "/dashboard/library", icon: ShoppingBag },
  { title: "My Products", url: "/dashboard/my-products", icon: Sparkles },
  { title: "Marketing", url: "/dashboard/marketing", icon: BookOpen },
  { title: "Newsletter", url: "/dashboard/newsletter", icon: Mail },
  { title: "Coupons", url: "/dashboard/coupons", icon: Ticket },
  { title: "Affiliates", url: "/dashboard/affiliates", icon: Handshake },
  { title: "Content Creator", url: "/dashboard/content-creator", icon: PenTool },
  { title: "Blog", url: "/dashboard/blog", icon: FileText },
  { title: "Brain", url: "/dashboard/brain", icon: BrainCircuit },
];

const TIER_BADGE_STYLES: Record<string, string> = {
  basic: "bg-muted text-muted-foreground",
  pro: "bg-[#F5E642]/40 text-[#141416] dark:bg-primary/20 dark:text-primary",
  max: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
};

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { tier, isAdmin, isOnTrial } = useUserProfile();
  const { setOpenMobile, toggleSidebar } = useSidebar();
  const { stores, activeStore, activeStoreId, setActiveStoreId } = useActiveStore();
  const { theme, toggleTheme, calm, toggleCalm } = useTheme();
  const [storeOpen, setStoreOpen] = useState(true);
  const [moreOpen, setMoreOpen] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: myAffiliations } = useQuery<any[]>({
    queryKey: ["/api/affiliate/me"],
  });
  const hasAffiliations = (myAffiliations?.length ?? 0) > 0;

  const { data: agentData } = useQuery<{
    agents: { enabled: boolean; monthlyBudgetCents: number; monthSpendMicros: number }[];
  }>({
    queryKey: ["/api/stores", activeStoreId, "agents"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${activeStoreId}/agents`)).json(),
    enabled: !!activeStoreId,
    staleTime: 30_000,
  });

  const { data: actionsData } = useQuery<{ id: string; status: string }[]>({
    queryKey: ["/api/stores", activeStoreId, "agent-actions"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${activeStoreId}/agent-actions`)).json(),
    enabled: !!activeStoreId,
    staleTime: 20_000,
  });

  const pendingCount = (actionsData ?? []).filter((a) => a.status === "pending").length;
  const activeAgentsCount = (agentData?.agents ?? []).filter((a) => a.enabled).length;
  const totalBudgetCents = (agentData?.agents ?? []).reduce(
    (s, a) => s + (a.monthlyBudgetCents || 0),
    0,
  );
  const totalSpendMicros = (agentData?.agents ?? []).reduce(
    (s, a) => s + (a.monthSpendMicros || 0),
    0,
  );
  const spendDollars = totalSpendMicros / 1_000_000;
  const budgetDollars = totalBudgetCents > 0 ? totalBudgetCents / 100 : 15;
  const remainingDollars = Math.max(0, budgetDollars - spendDollars);
  const spendPct = budgetDollars > 0 ? Math.min(100, (spendDollars / budgetDollars) * 100) : 0;

  const displayName = user?.firstName
    ? `${user.firstName}${user.lastName ? ` ${user.lastName}` : ""}`
    : user?.email?.split("@")[0] || "Creator";

  const displayEmail = user?.email || "";

  const initials = user?.firstName
    ? `${user.firstName[0]}${user.lastName?.[0] || ""}`.toUpperCase()
    : (displayName[0] || "U").toUpperCase();

  const isNavActive = (url: string) =>
    url === "/dashboard"
      ? location === "/dashboard"
      : url === "/dashboard/content-creator"
        ? location.startsWith("/dashboard/content-creator") || location.startsWith("/dashboard/kb/")
        : location.startsWith(url);

  const renderLinkItem = (item: NavItem) => {
    const active = isNavActive(item.url);
    return (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton
          asChild
          isActive={active}
          className="h-9 rounded-xl px-2.5 text-[13.5px] font-medium transition-colors"
        >
          <Link
            href={item.url}
            onClick={() => setOpenMobile(false)}
            onMouseEnter={() => prefetchDashboardRoute(queryClient, item.url, activeStoreId)}
            onFocus={() => prefetchDashboardRoute(queryClient, item.url, activeStoreId)}
          >
            <item.icon className={`h-4 w-4 shrink-0 ${active ? "text-foreground" : "text-muted-foreground"}`} />
            <span className="truncate" data-testid={`link-nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
              {item.title}
            </span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <>
      <Sidebar className="border-r border-sidebar-border bg-sidebar">
        {/* Top Brand + Compact Store Switcher Card */}
        <SidebarHeader className="px-3 pt-3.5 pb-2 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <Link href="/">
              <span className="cursor-pointer inline-flex items-center" data-testid="link-sidebar-home">
                <SellisyWordmark size="md" />
              </span>
            </Link>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-background/60 px-2.5 py-2 text-left hover:bg-muted/70 transition-colors"
                data-testid="sidebar-store-picker"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-card border border-border text-foreground shadow-2xs">
                  <Store className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <span
                    className="block truncate text-xs font-semibold text-foreground"
                    data-testid="text-sidebar-active-store"
                  >
                    {activeStore ? activeStore.name : "Create a store"}
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {activeAgentsCount > 0 ? `${activeAgentsCount} active · 8 crew` : "8 crew ready"}
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              {stores.length > 0 && (
                <>
                  <DropdownMenuLabel>Your Stores</DropdownMenuLabel>
                  {stores.map((store) => (
                    <DropdownMenuItem
                      key={store.id}
                      onClick={() => setActiveStoreId(store.id)}
                    >
                      <Store className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                      <span className="flex-1 truncate">{store.name}</span>
                      {store.id === activeStoreId && <Check className="h-3.5 w-3.5 ml-1" />}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-2" />
                Create New Store
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarHeader>

        {/* Scrollable Navigation Sections */}
        <SidebarContent className="px-2.5 py-1 space-y-2">
          {/* Top Core Economy & Crew Links */}
          <SidebarGroup className="p-0">
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {topCrewNav.slice(0, 2).map(renderLinkItem)}

                {/* Needs you — Approval Queue right under Your crew */}
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={false}
                    className="h-9 rounded-xl px-2.5 text-[13.5px] font-medium"
                  >
                    <Link href="/dashboard/agents" onClick={() => setOpenMobile(false)}>
                      <Inbox className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="flex-1 truncate" data-testid="link-nav-needs-you">Needs you</span>
                      {pendingCount > 0 && (
                        <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#141416] text-[#F5E642] dark:bg-[#F5E642] dark:text-[#141416] px-1.5 font-mono text-[10px] font-bold">
                          {pendingCount}
                        </span>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                {topCrewNav.slice(2).map(renderLinkItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Signature Bold Obsidian Action Pill (Visual Anchor) */}
          <div className="px-0.5 pt-0.5 pb-1">
            <Link href="/dashboard/sublevels" onClick={() => setOpenMobile(false)}>
              <div
                className="group flex items-center gap-2.5 rounded-xl bg-[#141416] text-[#F7F5EE] dark:bg-[#F5E642] dark:text-[#141416] px-2.5 py-2 shadow-sm hover:opacity-95 transition-all cursor-pointer"
                data-testid="button-sidebar-launch-cta"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F5E642] text-[#141416] dark:bg-[#141416] dark:text-[#F5E642]">
                  <Zap className="h-3.5 w-3.5 fill-current" />
                </span>
                <span className="text-[13.5px] font-bold tracking-tight">Build a Sublevel</span>
              </div>
            </Link>
          </div>

          {/* Section 1: YOUR STORE (Expanded by default) */}
          <SidebarGroup className="p-0">
            <button
              type="button"
              onClick={() => setStoreOpen((o) => !o)}
              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-foreground/75 hover:text-foreground transition-colors"
              data-testid="button-toggle-your-store"
            >
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="flex-1 text-left">Your Store</span>
              {storeOpen ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
            </button>

            {storeOpen && (
              <SidebarGroupContent className="mt-0.5">
                <SidebarMenu className="gap-0.5">
                  {storeNav.map(renderLinkItem)}
                </SidebarMenu>
              </SidebarGroupContent>
            )}
          </SidebarGroup>

          {/* Section 2: MORE (Expanded by default — zero dead white void!) */}
          <SidebarGroup className="p-0">
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-foreground/75 hover:text-foreground transition-colors"
              data-testid="button-toggle-more-tools"
            >
              <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="flex-1 text-left">More</span>
              {moreOpen ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
            </button>

            {moreOpen && (
              <SidebarGroupContent className="mt-0.5">
                <SidebarMenu className="gap-0.5">
                  {moreNav.map(renderLinkItem)}
                  {hasAffiliations && (
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={location.startsWith("/dashboard/earnings")} className="h-9 rounded-xl px-2.5 text-[13.5px] font-medium">
                        <Link href="/dashboard/earnings" onClick={() => setOpenMobile(false)}>
                          <Wallet className="h-4 w-4 text-muted-foreground" />
                          <span data-testid="link-nav-earnings">My Earnings</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                  {isAdmin && (
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={location.startsWith("/dashboard/data-health")} className="h-9 rounded-xl px-2.5 text-[13.5px] font-medium">
                        <Link href="/dashboard/data-health" onClick={() => setOpenMobile(false)}>
                          <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                          <span data-testid="link-nav-data-health">Data Health</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            )}
          </SidebarGroup>
        </SidebarContent>

        {/* Compact, Clean Footer (Zero bottom clipping) */}
        <SidebarFooter className="px-3 pt-2 pb-3 space-y-2 border-t border-sidebar-border">
          {/* Warm Archival AI Budget Card */}
          {activeStoreId && (
            <Link href="/dashboard/agents" onClick={() => setOpenMobile(false)}>
              <div
                className="rounded-xl border border-amber-500/20 bg-[#FAF6EC] dark:bg-muted/60 px-3 py-2 space-y-1.5 cursor-pointer hover:border-amber-500/40 transition-colors"
                data-testid="sidebar-budget-meter"
              >
                <div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
                  <span className="font-medium">This month</span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    ${remainingDollars.toFixed(2)} left
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <Zap className="h-3 w-3" />
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-[11px] font-semibold text-foreground leading-none">
                      AI cap: ${spendDollars.toFixed(2)} / ${budgetDollars.toFixed(0)}
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
                        style={{ width: `${Math.max(spendDollars > 0 ? 5 : 0, spendPct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* User Profile Row */}
          <div className="flex items-center gap-2 px-0.5">
            <Avatar className="h-7 w-7 border border-border shrink-0">
              {user?.profileImageUrl && <AvatarImage src={user.profileImageUrl} alt={displayName} />}
              <AvatarFallback className="text-[11px] font-bold bg-[#F5E642]/35 text-[#141416]">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold truncate" data-testid="text-username">
                  {displayName}
                </span>
                <Badge className={`text-[9px] px-1.5 py-0 border-0 gap-0.5 shrink-0 ${TIER_BADGE_STYLES[tier]}`} data-testid="badge-plan-tier">
                  {tier === "max" ? <Crown className="h-2 w-2" /> : null}
                  {isOnTrial ? "TRIAL" : tier.toUpperCase()}
                </Badge>
              </div>
              {displayEmail && (
                <span className="text-[10.5px] text-muted-foreground truncate block">
                  {displayEmail}
                </span>
              )}
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 shrink-0"
              onClick={() => logout()}
              data-testid="button-logout"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Slim Dark / Calm Toggle Pills */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              data-testid="button-toggle-dark"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1 text-[11px] font-semibold transition-all ${
                theme === "dark"
                  ? "border-foreground/30 bg-card text-foreground shadow-2xs"
                  : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {theme === "dark" ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
              <span>{theme === "dark" ? "Paper" : "Dark"}</span>
            </button>
            <button
              type="button"
              onClick={toggleCalm}
              data-testid="button-toggle-calm"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1 text-[11px] font-semibold transition-all ${
                calm
                  ? "border-foreground/30 bg-card text-foreground shadow-2xs"
                  : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              <Wind className="h-3 w-3" />
              <span>Calm</span>
            </button>
          </div>
        </SidebarFooter>
      </Sidebar>

      <CreateStoreDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}

export function CreateStoreDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [template, setTemplate] = useState("paper");
  const [slugError, setSlugError] = useState<string | null>(null);
  const { toast } = useToast();
  const { setActiveStoreId } = useActiveStore();

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/stores", { name, slug, templateKey: template });
      return res.json();
    },
    onSuccess: (store: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
      fireConfetti();
      toast({ title: "Your store is live!", description: `"${name}" is ready to grow its economy.` });
      if (store?.id) {
        setActiveStoreId(store.id);
      }
      setName("");
      setSlug("");
      setTemplate("paper");
      setSlugError(null);
      onClose();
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
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Store</DialogTitle>
          <DialogDescription>Describe it and let AI build it, or set it up yourself.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="ai">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="ai" data-testid="tab-dialog-ai">
              <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Launch with AI
            </TabsTrigger>
            <TabsTrigger value="manual" data-testid="tab-dialog-manual">Start from scratch</TabsTrigger>
          </TabsList>
          <TabsContent value="ai">
            <AiLaunchWizard key={String(open)} onNavigate={onClose} />
          </TabsContent>
          <TabsContent value="manual">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="store-name">Store Name</Label>
                <Input
                  id="store-name"
                  data-testid="input-store-name"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="My Digital Store"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="store-slug">URL Slug</Label>
                <div className="flex items-center gap-1">
                  <span className="text-sm text-muted-foreground whitespace-nowrap">/s/</span>
                  <Input
                    id="store-slug"
                    data-testid="input-store-slug"
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                      setSlugError(null);
                    }}
                    placeholder="my-store"
                    aria-invalid={!!slugError}
                    aria-describedby={slugError ? "store-slug-error" : undefined}
                    required
                  />
                </div>
                <FieldError id="store-slug-error" error={slugError} />
              </div>
              <div className="space-y-2">
                <Label>Template</Label>
                <TemplateSelector value={template} onChange={setTemplate} storeName={name} />
              </div>
              <Button
                type="submit"
                className="w-full cta-mono"
                disabled={mutation.isPending || !name || !slug}
                data-testid="button-submit-store"
              >
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Store
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
