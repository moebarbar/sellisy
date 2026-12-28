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
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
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
  Settings,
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
} from "lucide-react";

type NavItem = { title: string; url: string; icon: typeof Package; badge?: number };

const primaryNav: NavItem[] = [
  { title: "Economy", url: "/dashboard", icon: TrendingUp },
  { title: "Your crew", url: "/dashboard/agents", icon: Bot },
  { title: "Products", url: "/dashboard/products", icon: Package },
  { title: "Sublevels", url: "/dashboard/sublevels", icon: Layers3 },
  { title: "Customers", url: "/dashboard/customers", icon: Users },
  { title: "Storefront", url: "/dashboard/settings", icon: Store },
];

const catalogNav: NavItem[] = [
  { title: "My Products", url: "/dashboard/my-products", icon: Sparkles },
  { title: "200+ Vault", url: "/dashboard/library", icon: ShoppingBag },
  { title: "Courses", url: "/dashboard/courses", icon: GraduationCap },
  { title: "Bundles", url: "/dashboard/bundles", icon: Layers },
  { title: "Orders", url: "/dashboard/orders", icon: ShoppingCart },
];

const growNav: NavItem[] = [
  { title: "Analytics", url: "/dashboard/analytics", icon: BarChart3 },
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
  pro: "bg-primary/25 text-foreground dark:bg-primary/15 dark:text-primary",
  max: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
};

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { tier, isAdmin, isOnTrial } = useUserProfile();
  const { setOpenMobile } = useSidebar();
  const { activeStore, activeStoreId } = useActiveStore();
  const { theme, toggleTheme, calm, toggleCalm } = useTheme();
  const [moreOpen, setMoreOpen] = useState(() =>
    [...catalogNav, ...growNav].some((item) => location.startsWith(item.url)),
  );

  const { data: myAffiliations } = useQuery<any[]>({
    queryKey: ["/api/affiliate/me"],
  });
  const hasAffiliations = (myAffiliations?.length ?? 0) > 0;

  const { data: agentData } = useQuery<{
    agents: { monthlyBudgetCents: number; monthSpendMicros: number }[];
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
  const totalBudgetCents = (agentData?.agents ?? []).reduce(
    (s, a) => s + (a.monthlyBudgetCents || 0),
    0,
  );
  const totalSpendMicros = (agentData?.agents ?? []).reduce(
    (s, a) => s + (a.monthSpendMicros || 0),
    0,
  );
  const spendDollars = totalSpendMicros / 1_000_000;
  const budgetDollars = totalBudgetCents / 100;
  const spendPct = budgetDollars > 0 ? Math.min(100, (spendDollars / budgetDollars) * 100) : 0;

  const displayName = user?.firstName
    ? `${user.firstName}${user.lastName ? ` ${user.lastName}` : ""}`
    : user?.email || "User";

  const initials = user?.firstName
    ? `${user.firstName[0]}${user.lastName?.[0] || ""}`.toUpperCase()
    : "U";

  const isNavActive = (url: string) =>
    url === "/dashboard"
      ? location === "/dashboard"
      : url === "/dashboard/content-creator"
        ? location.startsWith("/dashboard/content-creator") || location.startsWith("/dashboard/kb/")
        : location.startsWith(url);

  return (
    <Sidebar>
      <SidebarHeader className="px-4 pt-4 pb-3">
        <Link href="/">
          <span className="cursor-pointer inline-flex items-center" data-testid="link-sidebar-home">
            <SellisyWordmark size="md" />
          </span>
        </Link>
        {activeStore && (
          <span
            className="mt-1 text-xs text-muted-foreground truncate block"
            data-testid="text-sidebar-active-store"
          >
            {activeStore.name}
          </span>
        )}
      </SidebarHeader>

      <SidebarContent className="px-2">
        {/* Core 6-Hub Creator OS Navigation */}
        <SidebarGroup className="py-1">
          <SidebarGroupContent>
            <SidebarMenu>
              {primaryNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isNavActive(item.url)} className="rounded-xl">
                    <Link
                      href={item.url}
                      onClick={() => setOpenMobile(false)}
                      onMouseEnter={() => prefetchDashboardRoute(queryClient, item.url, activeStoreId)}
                      onFocus={() => prefetchDashboardRoute(queryClient, item.url, activeStoreId)}
                    >
                      <item.icon className="h-4 w-4" />
                      <span data-testid={`link-nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
                        {item.title}
                      </span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}

              {/* Needs you — live shortcut to Approval Queue */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={false} className="rounded-xl">
                  <Link
                    href="/dashboard/agents"
                    onClick={() => setOpenMobile(false)}
                  >
                    <Inbox className="h-4 w-4" />
                    <span className="flex-1" data-testid="link-nav-needs-you">Needs you</span>
                    {pendingCount > 0 && (
                      <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#141416] text-[#F5E642] dark:bg-[#F5E642] dark:text-[#141416] px-1.5 font-mono text-[10px] font-bold">
                        {pendingCount}
                      </span>
                    )}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Collapsible Shelf & Growth Tools (keeps all legacy tools 1-click away without clutter) */}
        <SidebarGroup className="py-1">
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            className="flex w-full items-center justify-between px-2 py-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-toggle-more-tools"
          >
            <span>Shelf &amp; Growth Tools</span>
            {moreOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>

          {moreOpen && (
            <SidebarGroupContent className="mt-1">
              <SidebarMenu>
                {[...catalogNav, ...growNav].map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isNavActive(item.url)} className="rounded-xl">
                      <Link
                        href={item.url}
                        onClick={() => setOpenMobile(false)}
                        onMouseEnter={() => prefetchDashboardRoute(queryClient, item.url, activeStoreId)}
                        onFocus={() => prefetchDashboardRoute(queryClient, item.url, activeStoreId)}
                      >
                        <item.icon className="h-4 w-4" />
                        <span data-testid={`link-nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
                          {item.title}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                {hasAffiliations && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={location.startsWith("/dashboard/earnings")} className="rounded-xl">
                      <Link href="/dashboard/earnings" onClick={() => setOpenMobile(false)}>
                        <Wallet className="h-4 w-4" />
                        <span data-testid="link-nav-earnings">My Earnings</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {isAdmin && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={location.startsWith("/dashboard/data-health")} className="rounded-xl">
                      <Link href="/dashboard/data-health" onClick={() => setOpenMobile(false)}>
                        <ShieldCheck className="h-4 w-4" />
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

      <SidebarFooter className="p-3 space-y-2.5 border-t border-sidebar-border">
        {/* Live AI Budget Cap Safety Meter */}
        {activeStoreId && (
          <Link href="/dashboard/agents" onClick={() => setOpenMobile(false)}>
            <div
              className="rounded-xl border border-border bg-muted/50 px-3 py-2.5 space-y-1.5 cursor-pointer hover:bg-muted/80 transition-colors"
              data-testid="sidebar-budget-meter"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground font-medium">AI Budget Cap</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  ${spendDollars.toFixed(2)} / ${budgetDollars > 0 ? budgetDollars.toFixed(0) : "15"}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-background border border-border/70">
                <div
                  className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.max(spendDollars > 0 ? 4 : 0, spendPct)}%` }}
                />
              </div>
            </div>
          </Link>
        )}

        {/* Dark / Calm Mode Toggles */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1 border border-border/70">
          <button
            type="button"
            onClick={toggleTheme}
            data-testid="button-toggle-dark"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all ${
              theme === "dark"
                ? "bg-card text-foreground shadow-sm border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === "dark" ? "Paper" : "Dark"}</span>
          </button>
          <button
            type="button"
            onClick={toggleCalm}
            data-testid="button-toggle-calm"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all ${
              calm
                ? "bg-card text-foreground shadow-sm border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            <span>Calm</span>
          </button>
        </div>

        {/* User Profile Row */}
        <div className="flex items-center gap-2 pt-0.5">
          <Avatar className="h-8 w-8 border border-border">
            {user?.profileImageUrl && <AvatarImage src={user.profileImageUrl} alt={displayName} />}
            <AvatarFallback className="text-xs font-bold">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-semibold truncate block" data-testid="text-username">
              {displayName}
            </span>
            <Badge className={`text-[10px] border-0 gap-0.5 ${TIER_BADGE_STYLES[tier]}`} data-testid="badge-plan-tier">
              {tier === "max" ? <Crown className="h-2.5 w-2.5" /> : tier === "pro" ? <Sparkles className="h-2.5 w-2.5" /> : null}
              {isOnTrial ? "TRIAL" : `${tier.toUpperCase()} plan`}
            </Badge>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => logout()}
            data-testid="button-logout"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

export function CreateStoreDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [template, setTemplate] = useState("neon");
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
      toast({ title: "Your store is live!", description: `"${name}" is ready to conquer the world.` });
      if (store?.id) {
        setActiveStoreId(store.id);
      }
      setName("");
      setSlug("");
      setTemplate("neon");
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
      <DialogContent className="max-w-3xl">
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
                <TemplateSelector value={template} onChange={setTemplate} />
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
