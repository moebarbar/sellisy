import { useUser } from "@clerk/react";
import { AgeRequiredGate } from "./age-required-gate";
import { usePageMeta } from "@/hooks/use-page-meta";
import { StoreProvider, useActiveStore } from "@/lib/store-context";
import { getStorePublicUrl } from "@/lib/utils";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar, CreateStoreDialog } from "@/components/dashboard/sidebar";
import { AskGovernorPill } from "@/components/crew/AskGovernorPill";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Store, ChevronsUpDown, Check, Plus, ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { TrialBanner } from "@/components/dashboard/trial-banner";

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useUser();

  usePageMeta({ noindex: true });

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="space-y-3 text-center">
          <Skeleton className="h-6 w-32 mx-auto" />
          <Skeleton className="h-4 w-24 mx-auto" />
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    window.location.href = "/auth";
    return null;
  }

  const style = {
    "--sidebar-width": "15rem",
    "--sidebar-width-icon": "3.25rem",
  };

  return (
    <AgeRequiredGate>
      <StoreProvider>
        <SidebarProvider style={style as React.CSSProperties}>
          <div className="dashboard-shell flex h-screen w-full">
            <AppSidebar />
            <div className="flex flex-col flex-1 min-w-0">
              <DashboardHeader />
              <TrialBanner />
              <main className="flex-1 overflow-auto pb-20">
                {children}
              </main>
            </div>
            <DashboardGovernorConcierge />
          </div>
        </SidebarProvider>
      </StoreProvider>
    </AgeRequiredGate>
  );
}

function DashboardGovernorConcierge() {
  const { activeStoreId } = useActiveStore();
  const { data: actions } = useQuery<{ id: string; status: string }[]>({
    queryKey: ["/api/stores", activeStoreId, "agent-actions"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${activeStoreId}/agent-actions`)).json(),
    enabled: !!activeStoreId,
    staleTime: 20_000,
  });
  const { data: economy } = useQuery<{ revenueCents: number }>({
    queryKey: ["/api/stores", activeStoreId, "economy"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${activeStoreId}/economy`)).json(),
    enabled: !!activeStoreId,
    staleTime: 30_000,
  });

  const pendingMovesCount = (actions ?? []).filter((a) => a.status === "pending").length;
  const economyValueText =
    economy && economy.revenueCents > 0
      ? `$${(economy.revenueCents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
      : undefined;

  return (
    <AskGovernorPill
      mode="dashboard"
      pendingMovesCount={pendingMovesCount}
      economyValueText={economyValueText}
    />
  );
}

function DashboardHeader() {
  const { stores, activeStore, activeStoreId, setActiveStoreId } = useActiveStore();
  const [createOpen, setCreateOpen] = useState(false);
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: storeProducts, isLoading: productsLoading } = useQuery<any[]>({
    queryKey: ["/api/store-products", activeStoreId],
    enabled: !!activeStoreId,
  });

  const productsReady = !productsLoading && storeProducts !== undefined;
  const hasPublishedProducts = storeProducts?.some((sp: any) => sp.isPublished) ?? false;
  const hasAnyProducts = (storeProducts?.length ?? 0) > 0;

  const handleStorefrontClick = (e: React.MouseEvent) => {
    if (!productsReady) return;
    if (!hasAnyProducts) {
      e.preventDefault();
      toast({
        title: "No products imported yet",
        description: "Import products from the Vault or create a Sublevel first, then publish them to go live.",
        action: (
          <Button variant="outline" size="sm" onClick={() => navigate("/dashboard/library")} data-testid="button-toast-go-library">
            Open 200+ Vault
          </Button>
        ),
      });
    } else if (!hasPublishedProducts) {
      e.preventDefault();
      toast({
        title: "No products published yet",
        description: "Toggle the publish switch next to your products to make them appear on the storefront.",
        action: (
          <Button variant="outline" size="sm" onClick={() => navigate("/dashboard/products")} data-testid="button-toast-go-products">
            Go to Products
          </Button>
        ),
      });
    }
  };

  return (
    <>
      <header className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border bg-card/85 backdrop-blur-md sticky top-0 z-40">
        <div className="flex items-center gap-2 min-w-0">
          <SidebarTrigger data-testid="button-sidebar-toggle" />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="gap-2 font-semibold text-sm sm:text-base min-w-0 rounded-xl"
                data-testid="button-store-switcher"
              >
                <Store className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate max-w-[180px] sm:max-w-[220px]">
                  {activeStore ? activeStore.name : "Select a store"}
                </span>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              {stores.length > 0 && (
                <>
                  <DropdownMenuLabel>Your Stores</DropdownMenuLabel>
                  {stores.map((store) => (
                    <DropdownMenuItem
                      key={store.id}
                      onClick={() => setActiveStoreId(store.id)}
                      data-testid={`menu-store-${store.id}`}
                    >
                      <div className="flex items-center gap-2 w-full">
                        <Store className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="flex-1 min-w-0 truncate">{store.name}</span>
                        {store.id === activeStoreId && (
                          <Check className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </div>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem
                onClick={() => setCreateOpen(true)}
                data-testid="menu-create-store"
              >
                <Plus className="h-3.5 w-3.5 mr-2" />
                Create New Store
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {activeStore && (
            <span
              className="hidden sm:inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] bg-muted text-muted-foreground border border-border"
              data-testid="badge-store-url"
            >
              {activeStore.customDomain && activeStore.domainStatus === "active"
                ? activeStore.customDomain
                : `/s/${activeStore.slug}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {activeStore && (
            <a
              href={getStorePublicUrl(activeStore)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleStorefrontClick}
            >
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 rounded-full text-xs font-semibold"
                data-testid="button-header-storefront"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">View store</span>
              </Button>
            </a>
          )}
        </div>
      </header>

      <CreateStoreDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}
