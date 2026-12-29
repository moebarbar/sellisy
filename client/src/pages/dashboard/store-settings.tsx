import { useState, useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useActiveStore } from "@/lib/store-context";
import { useUpload } from "@/hooks/use-upload";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { TemplateSelector } from "@/components/dashboard/template-selector";
import { LiveStorePreview } from "@/components/dashboard/live-store-preview";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DomainSettings } from "@/components/dashboard/domain-settings";
import { Store, Loader2, AlertTriangle, Trash2, Upload, X, ImageIcon, CreditCard, CheckCircle2, XCircle, FileText, Megaphone, Globe, ExternalLink, Mail, Monitor, Smartphone } from "lucide-react";
import { ImageUploadField } from "@/components/image-upload-field";
import { AboutSettingsCard } from "@/components/dashboard/about-settings";
import { NewsletterSettingsCard } from "@/components/dashboard/newsletter-settings";
import { TestimonialsSettingsCard } from "@/components/dashboard/testimonials-settings";
import { FaqSettingsCard } from "@/components/dashboard/faq-settings";
import { ReviewsSettingsCard } from "@/components/dashboard/reviews-settings";
import { PlanBillingCard } from "@/components/dashboard/plan-billing-card";
import { SectionOrderSettingsCard } from "@/components/dashboard/section-order-settings";
import { ConversionSettingsCard } from "@/components/dashboard/conversion-settings";



const ACCENT_SWATCHES = [
  "#141413",
  "#4F46E5",
  "#0F766E",
  "#8C6D46",
  "#FF4D4D",
  "#EC4899",
  "#F59E0B",
  "#2563EB",
];

export default function StoreSettingsPage() {
  const { activeStore, activeStoreId, storesLoading, setActiveStoreId } = useActiveStore();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [hoveredTemplate, setHoveredTemplate] = useState<string | null>(null);
  const [studioFullscreenOpen, setStudioFullscreenOpen] = useState(false);
  const [studioDevice, setStudioDevice] = useState<"desktop" | "mobile">("desktop");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [templateKey, setTemplateKey] = useState("neon");
  const [tagline, setTagline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [heroBannerUrl, setHeroBannerUrl] = useState("");
  const [announcementText, setAnnouncementText] = useState("");
  const [announcementLink, setAnnouncementLink] = useState("");
  const [footerText, setFooterText] = useState("");
  const [socialTwitter, setSocialTwitter] = useState("");
  const [socialInstagram, setSocialInstagram] = useState("");
  const [socialYoutube, setSocialYoutube] = useState("");
  const [socialTiktok, setSocialTiktok] = useState("");
  const [socialWebsite, setSocialWebsite] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");

  useEffect(() => {
    if (activeStore) {
      setName(activeStore.name);
      setSlug(activeStore.slug);
      setTemplateKey(activeStore.templateKey);
      setTagline(activeStore.tagline || "");
      setLogoUrl(activeStore.logoUrl || "");
      setAccentColor(activeStore.accentColor || "");
      setHeroBannerUrl(activeStore.heroBannerUrl || "");
      setAnnouncementText(activeStore.announcementText || "");
      setAnnouncementLink(activeStore.announcementLink || "");
      setFooterText(activeStore.footerText || "");
      setSocialTwitter(activeStore.socialTwitter || "");
      setSocialInstagram(activeStore.socialInstagram || "");
      setSocialYoutube(activeStore.socialYoutube || "");
      setSocialTiktok(activeStore.socialTiktok || "");
      setSocialWebsite(activeStore.socialWebsite || "");
      setFaviconUrl(activeStore.faviconUrl || "");
      setSeoTitle(activeStore.seoTitle || "");
      setSeoDescription(activeStore.seoDescription || "");
    }
  }, [activeStore]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!activeStore) return;
      const updates: Record<string, string | null> = {};
      if (name !== activeStore.name) updates.name = name;
      if (slug !== activeStore.slug) updates.slug = slug;
      if (templateKey !== activeStore.templateKey) updates.templateKey = templateKey;
      if (tagline !== (activeStore.tagline || "")) updates.tagline = tagline || null;
      if (logoUrl !== (activeStore.logoUrl || "")) updates.logoUrl = logoUrl || null;
      if (accentColor !== (activeStore.accentColor || "")) updates.accentColor = accentColor || null;
      if (heroBannerUrl !== (activeStore.heroBannerUrl || "")) updates.heroBannerUrl = heroBannerUrl || null;
      if (announcementText !== (activeStore.announcementText || "")) updates.announcementText = announcementText || null;
      if (announcementLink !== (activeStore.announcementLink || "")) updates.announcementLink = announcementLink || null;
      if (footerText !== (activeStore.footerText || "")) updates.footerText = footerText || null;
      if (socialTwitter !== (activeStore.socialTwitter || "")) updates.socialTwitter = socialTwitter || null;
      if (socialInstagram !== (activeStore.socialInstagram || "")) updates.socialInstagram = socialInstagram || null;
      if (socialYoutube !== (activeStore.socialYoutube || "")) updates.socialYoutube = socialYoutube || null;
      if (socialTiktok !== (activeStore.socialTiktok || "")) updates.socialTiktok = socialTiktok || null;
      if (socialWebsite !== (activeStore.socialWebsite || "")) updates.socialWebsite = socialWebsite || null;
      if (faviconUrl !== (activeStore.faviconUrl || "")) updates.faviconUrl = faviconUrl || null;
      if (seoTitle !== (activeStore.seoTitle || "")) updates.seoTitle = seoTitle || null;
      if (seoDescription !== (activeStore.seoDescription || "")) updates.seoDescription = seoDescription || null;
      if (Object.keys(updates).length === 0) return;
      await apiRequest("PATCH", `/api/stores/${activeStore.id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
      queryClient.invalidateQueries({ queryKey: ["/api/analytics"] });
      if (activeStore?.slug) {
        queryClient.invalidateQueries({ queryKey: ["/api/storefront", activeStore.slug] });
      }
      if (slug && slug !== activeStore?.slug) {
        queryClient.invalidateQueries({ queryKey: ["/api/storefront", slug] });
      }
      toast({ title: "Store updated" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to update store", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/stores/${activeStoreId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
      queryClient.invalidateQueries({ queryKey: ["/api/analytics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/store-products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bundles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/coupons"] });
      setActiveStoreId("");
      toast({ title: "Store deleted" });
      setDeleteConfirmOpen(false);
      setLocation("/dashboard");
    },
    onError: (err: any) => {
      toast({ title: "Failed to delete store", description: err.message, variant: "destructive" });
    },
  });

  if (!storesLoading && !activeStoreId) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex items-center justify-center h-14 w-14 rounded-full bg-muted mb-4">
              <Store className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No store selected</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              Use the store switcher at the top to select or create a store.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const hasChanges = activeStore && (
    name !== activeStore.name || slug !== activeStore.slug || templateKey !== activeStore.templateKey
    || tagline !== (activeStore.tagline || "") || logoUrl !== (activeStore.logoUrl || "")
    || accentColor !== (activeStore.accentColor || "") || heroBannerUrl !== (activeStore.heroBannerUrl || "")
    || announcementText !== (activeStore.announcementText || "") || announcementLink !== (activeStore.announcementLink || "")
    || footerText !== (activeStore.footerText || "") || socialTwitter !== (activeStore.socialTwitter || "")
    || socialInstagram !== (activeStore.socialInstagram || "") || socialYoutube !== (activeStore.socialYoutube || "")
    || socialTiktok !== (activeStore.socialTiktok || "") || socialWebsite !== (activeStore.socialWebsite || "")
    || faviconUrl !== (activeStore.faviconUrl || "") || seoTitle !== (activeStore.seoTitle || "")
    || seoDescription !== (activeStore.seoDescription || "")
  );

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight d-page-title" data-testid="text-settings-title">Store Settings</h1>
        <p className="text-muted-foreground mt-1">Customize your store appearance and settings.</p>
      </div>

      <PaymentsCard />

      <EmailAutomationsCard />

      <MarketplaceCard />

      <DomainSettings />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_480px] items-start">
        <div className="space-y-6 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Storefront Studio — Identity &amp; Theme</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="settings-name">Store Name</Label>
                  <Input
                    id="settings-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    data-testid="input-settings-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="settings-slug">URL Slug</Label>
                  <Input
                    id="settings-slug"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                    data-testid="input-settings-slug"
                  />
                  <p className="text-xs text-muted-foreground">/s/{slug}</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="settings-tagline">Tagline</Label>
                <Input
                  id="settings-tagline"
                  placeholder="e.g. Premium digital assets for creators"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  data-testid="input-settings-tagline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="settings-accent">Accent Color</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setAccentColor(swatch)}
                      aria-label={`Use accent ${swatch}`}
                      className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${accentColor.toLowerCase() === swatch.toLowerCase() ? "border-foreground scale-110" : "border-transparent"}`}
                      style={{ background: swatch }}
                    />
                  ))}
                  <div className="flex gap-2 ml-auto">
                    <Input
                      id="settings-accent"
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : "#3b82f6"}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-11 p-1"
                      data-testid="input-settings-accent-color"
                    />
                    <Input
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      placeholder="#3b82f6"
                      className="w-28 font-mono text-xs"
                      data-testid="input-settings-accent-hex"
                    />
                    {accentColor && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-9 px-2.5 text-xs text-muted-foreground"
                        onClick={() => setAccentColor("")}
                        data-testid="button-reset-accent"
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <Label>Template (16 Themes)</Label>
                  <span className="text-[11px] text-muted-foreground">Hover any card to test-drive live</span>
                </div>
                <TemplateSelector
                  value={templateKey}
                  onChange={setTemplateKey}
                  storeName={name}
                  storeSlug={activeStore?.slug}
                  hideBuiltInPreview
                  onHoverTheme={setHoveredTemplate}
                />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Store Logo</CardTitle>
              </CardHeader>
              <CardContent>
                <ImageUploadField
                  label="Logo"
                  value={logoUrl}
                  onChange={(v) => setLogoUrl(v ?? "")}
                  aspectHint="Square image, 512×512px recommended."
                  previewClass="w-24 h-24"
                  testIdPrefix="logo"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Favicon</CardTitle>
              </CardHeader>
              <CardContent>
                <ImageUploadField
                  label="Favicon"
                  value={faviconUrl}
                  onChange={(v) => setFaviconUrl(v ?? "")}
                  aspectHint="Square icon, 32×32px or 64×64px."
                  previewClass="w-16 h-16"
                  testIdPrefix="favicon"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Hero Banner</CardTitle>
              </CardHeader>
              <CardContent>
                <ImageUploadField
                  label="Hero Banner"
                  value={heroBannerUrl}
                  onChange={(v) => setHeroBannerUrl(v ?? "")}
                  aspectHint="Wide landscape image (e.g. 1600x600px)."
                  previewClass="w-full aspect-[16/6]"
                  testIdPrefix="hero-banner"
                />
              </CardContent>
            </Card>
          </div>
        </div>

        {activeStore && (
          <div className="xl:sticky xl:top-6 space-y-3" data-testid="studio-live-preview-pane">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold flex items-center gap-2 truncate">
                  Live Studio Preview
                  {hasChanges && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      Unsaved
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  Theme: <span className="font-medium text-foreground capitalize">{hoveredTemplate || templateKey}</span>
                  {hoveredTemplate && hoveredTemplate !== templateKey && <span className="text-primary"> · hovering</span>}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {hasChanges && (
                  <Button
                    size="sm"
                    className="h-7 text-xs px-3"
                    disabled={!name.trim() || !slug.trim() || updateMutation.isPending}
                    onClick={() => updateMutation.mutate()}
                  >
                    {updateMutation.isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                    Save
                  </Button>
                )}
                <Button asChild variant="outline" size="sm" className="h-7 text-xs px-2.5 gap-1">
                  <a href={`/s/${activeStore.slug}`} target="_blank" rel="noopener noreferrer">
                    Live <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              </div>
            </div>
            <LiveStorePreview
              slug={activeStore.slug}
              themeKey={hoveredTemplate || templateKey}
              height={640}
              device={studioDevice}
              onDeviceChange={setStudioDevice}
              onExpand={() => setStudioFullscreenOpen(true)}
              overrides={{
                name: name || activeStore.name,
                tagline: tagline || null,
                accentColor: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : activeStore.accentColor,
                logoUrl: logoUrl || null,
                heroBannerUrl: heroBannerUrl || null,
                announcementText: announcementText || null,
                announcementLink: announcementLink || null,
                footerText: footerText || null,
              }}
            />

            <Dialog open={studioFullscreenOpen} onOpenChange={setStudioFullscreenOpen}>
              <DialogContent className="max-w-[95vw] w-[95vw] h-[90vh] flex flex-col p-0 gap-0 overflow-hidden [&>button:last-child]:hidden">
                <DialogHeader className="sr-only">
                  <DialogTitle>{name || activeStore.name} Full-Size Studio Preview</DialogTitle>
                  <DialogDescription>Full-size preview of your storefront with live unsaved changes</DialogDescription>
                </DialogHeader>
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-b bg-card shrink-0 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight flex items-center gap-2 truncate">
                      {name || activeStore.name}
                      {hasChanges && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                          Unsaved
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-muted-foreground capitalize truncate">
                      Theme: {hoveredTemplate || templateKey}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-0.5 rounded-md border border-border p-0.5 bg-muted/40">
                      <button
                        type="button"
                        onClick={() => setStudioDevice("desktop")}
                        className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${studioDevice === "desktop" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                        data-testid="studio-fullscreen-desktop"
                      >
                        <Monitor className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Desktop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioDevice("mobile")}
                        className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${studioDevice === "mobile" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                        data-testid="studio-fullscreen-mobile"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Mobile</span>
                      </button>
                    </div>
                    {hasChanges && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={!name.trim() || !slug.trim() || updateMutation.isPending}
                        onClick={() => updateMutation.mutate()}
                      >
                        {updateMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                        Save Changes
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setStudioFullscreenOpen(false)}
                      aria-label="Close full-size preview"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <LiveStorePreview
                    slug={activeStore.slug}
                    themeKey={hoveredTemplate || templateKey}
                    fullSize={true}
                    device={studioDevice}
                    onDeviceChange={setStudioDevice}
                    overrides={{
                      name: name || activeStore.name,
                      tagline: tagline || null,
                      accentColor: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : activeStore.accentColor,
                      logoUrl: logoUrl || null,
                      heroBannerUrl: heroBannerUrl || null,
                      announcementText: announcementText || null,
                      announcementLink: announcementLink || null,
                      footerText: footerText || null,
                    }}
                  />
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="h-4 w-4" /> SEO
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">Control how your store appears in search engines and social media. These override defaults when set.</p>
          <div className="space-y-2">
            <Label htmlFor="settings-seo-title">Page Title</Label>
            <Input
              id="settings-seo-title"
              placeholder={activeStore?.name || "Your Store Name"}
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              data-testid="input-settings-seo-title"
            />
            <p className="text-xs text-muted-foreground">Shown in the browser tab and search results. Defaults to your store name.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-seo-description">Meta Description</Label>
            <Textarea
              id="settings-seo-description"
              placeholder="e.g. Premium digital products for creators and entrepreneurs"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              rows={3}
              data-testid="input-settings-seo-description"
            />
            <p className="text-xs text-muted-foreground">Shown in search results and social media previews. Falls back to your tagline.</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4" /> Blog
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Enable Blog</p>
              <p className="text-xs text-muted-foreground mt-0.5">Show a blog section on your storefront and allow visitors to read your articles.</p>
            </div>
            <Switch
              checked={activeStore?.blogEnabled ?? false}
              onCheckedChange={async (checked) => {
                if (!activeStore) return;
                try {
                  await apiRequest("PATCH", `/api/stores/${activeStore.id}`, { blogEnabled: checked });
                  queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
                  queryClient.invalidateQueries({ queryKey: ["/api/storefront"] });
                  toast({ title: checked ? "Blog enabled" : "Blog disabled" });
                } catch {
                  toast({ title: "Failed to update blog setting", variant: "destructive" });
                }
              }}
              data-testid="switch-blog-enabled"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ImageIcon className="h-4 w-4" /> Image Protection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Allow Image Download</p>
              <p className="text-xs text-muted-foreground mt-0.5">When disabled, product images on your storefront are protected from right-click saving.</p>
            </div>
            <Switch
              checked={activeStore?.allowImageDownload ?? false}
              onCheckedChange={async (checked) => {
                if (!activeStore) return;
                try {
                  await apiRequest("PATCH", `/api/stores/${activeStore.id}`, { allowImageDownload: checked });
                  queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
                  queryClient.invalidateQueries({ queryKey: ["/api/storefront"] });
                  toast({ title: checked ? "Image download enabled" : "Image download disabled" });
                } catch {
                  toast({ title: "Failed to update setting", variant: "destructive" });
                }
              }}
              data-testid="switch-allow-image-download"
            />
          </div>
        </CardContent>
      </Card>

      <AboutSettingsCard />
      <TestimonialsSettingsCard />
      <ReviewsSettingsCard />
      <PlanBillingCard />
      <FaqSettingsCard />
      <NewsletterSettingsCard />
      <ConversionSettingsCard />
      <SectionOrderSettingsCard />

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Megaphone className="h-4 w-4" /> Announcement Bar
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">Show a dismissible banner at the top of your storefront for sales, launches, or important news.</p>
          <div className="space-y-2">
            <Label htmlFor="settings-announcement">Announcement Text</Label>
            <Input
              id="settings-announcement"
              placeholder="e.g. 🔥 Summer Sale — 30% off everything!"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              data-testid="input-settings-announcement"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-announcement-link">Link URL (optional)</Label>
            <Input
              id="settings-announcement-link"
              placeholder="https://..."
              value={announcementLink}
              onChange={(e) => setAnnouncementLink(e.target.value)}
              data-testid="input-settings-announcement-link"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="h-4 w-4" /> Footer & Social Links
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">Customize the footer shown at the bottom of your storefront.</p>
          <div className="space-y-2">
            <Label htmlFor="settings-footer">Footer Text</Label>
            <Textarea
              id="settings-footer"
              placeholder="About your store, contact info, or a short bio..."
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
              rows={3}
              data-testid="input-settings-footer"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="settings-twitter">Twitter / X</Label>
              <Input id="settings-twitter" placeholder="https://x.com/yourhandle" value={socialTwitter} onChange={(e) => setSocialTwitter(e.target.value)} data-testid="input-settings-twitter" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-instagram">Instagram</Label>
              <Input id="settings-instagram" placeholder="https://instagram.com/yourhandle" value={socialInstagram} onChange={(e) => setSocialInstagram(e.target.value)} data-testid="input-settings-instagram" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-youtube">YouTube</Label>
              <Input id="settings-youtube" placeholder="https://youtube.com/@yourchannel" value={socialYoutube} onChange={(e) => setSocialYoutube(e.target.value)} data-testid="input-settings-youtube" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-tiktok">TikTok</Label>
              <Input id="settings-tiktok" placeholder="https://tiktok.com/@yourhandle" value={socialTiktok} onChange={(e) => setSocialTiktok(e.target.value)} data-testid="input-settings-tiktok" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-website">Website</Label>
            <Input id="settings-website" placeholder="https://yourwebsite.com" value={socialWebsite} onChange={(e) => setSocialWebsite(e.target.value)} data-testid="input-settings-website" />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Button
          disabled={!hasChanges || !name.trim() || !slug.trim() || updateMutation.isPending}
          onClick={() => updateMutation.mutate()}
          data-testid="button-save-settings"
        >
          {updateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Changes
        </Button>
        <Button
          variant="outline"
          className="text-destructive"
          onClick={() => setDeleteConfirmOpen(true)}
          data-testid="button-request-delete-store"
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete Store
        </Button>
      </div>

      <DeleteStoreDialog
        storeName={activeStore?.name || ""}
        storeSlug={activeStore?.slug || ""}
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}

function EmailAutomationsCard() {
  const { activeStore, activeStoreId } = useActiveStore();
  const { toast } = useToast();

  // Instant-save switches — each toggle PATCHes immediately, no Save button.
  const toggleMutation = useMutation({
    mutationFn: async (body: Record<string, boolean>) => {
      await apiRequest("PATCH", `/api/stores/${activeStoreId}`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
    },
    onError: (err: any) => {
      toast({ title: "Failed to update automation", description: err.message, variant: "destructive" });
    },
  });

  if (!activeStore) return null;
  const s = activeStore as any;

  const automations = [
    {
      key: "cartRecoveryEnabled",
      label: "Abandoned checkout recovery",
      description: "Email buyers who started checkout but didn't finish, with a one-click link to complete their order.",
      checked: s.cartRecoveryEnabled !== false,
    },
    {
      key: "postPurchaseEmailEnabled",
      label: "Post-purchase recommendation",
      description: "One day after a purchase, send a single recommendation based on your upsells and what buyers purchase together.",
      checked: s.postPurchaseEmailEnabled !== false,
    },
    {
      key: "newsletterWelcomeEnabled",
      label: "Newsletter welcome email",
      description: "Greet new subscribers instantly with a store-branded welcome.",
      checked: s.newsletterWelcomeEnabled !== false,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Mail className="h-4 w-4" />
          Email Automations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {automations.map((a) => (
          <div key={a.key} className="flex items-center gap-3">
            <div className="flex-1">
              <Label className="text-sm font-medium">{a.label}</Label>
              <p className="text-xs text-muted-foreground">{a.description}</p>
            </div>
            <Switch
              checked={a.checked}
              onCheckedChange={(checked) => toggleMutation.mutate({ [a.key]: checked })}
              disabled={toggleMutation.isPending}
              data-testid={`switch-${a.key}`}
            />
          </div>
        ))}
        <p className="text-xs text-muted-foreground pt-1 border-t">
          Every automated email honors unsubscribes and bounces automatically. Buyers who opt out never receive another send.
        </p>
      </CardContent>
    </Card>
  );
}

function MarketplaceCard() {
  const { activeStore, activeStoreId } = useActiveStore();
  const { toast } = useToast();

  const toggleMutation = useMutation({
    mutationFn: async (body: Record<string, boolean>) => {
      await apiRequest("PATCH", `/api/stores/${activeStoreId}`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
    },
    onError: (err: any) => {
      toast({ title: "Failed to update", description: err.message, variant: "destructive" });
    },
  });

  if (!activeStore) return null;
  const enabled = (activeStore as any).marketplaceEnabled !== false;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Globe className="h-4 w-4" />
          Marketplace
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <Label className="text-sm font-medium">Show my store in the Sellisy marketplace</Label>
            <p className="text-xs text-muted-foreground">
              Your created products appear on the public Discover page (free traffic — buyers land on your
              storefront). Turn off to keep this store off the marketplace entirely. Library products never
              appear in the marketplace either way.
            </p>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={(checked) => toggleMutation.mutate({ marketplaceEnabled: checked })}
            disabled={toggleMutation.isPending}
            data-testid="switch-marketplace-enabled"
          />
        </div>
      </CardContent>
    </Card>
  );
}

function PaymentsCard() {
  const { activeStore, activeStoreId } = useActiveStore();
  const { toast } = useToast();

  const [stripePublishableKey, setStripePublishableKey] = useState("");
  const [stripeSecretKey, setStripeSecretKey] = useState("");
  const [paypalClientId, setPaypalClientId] = useState("");
  const [paypalClientSecret, setPaypalClientSecret] = useState("");
  const [stripeTaxEnabled, setStripeTaxEnabled] = useState(false);
  const [pdfWatermarkEnabled, setPdfWatermarkEnabled] = useState(false);

  useEffect(() => {
    if (activeStore) {
      setStripePublishableKey((activeStore as any).stripePublishableKey || "");
      setStripeSecretKey((activeStore as any).stripeSecretKey || "");
      setPaypalClientId((activeStore as any).paypalClientId || "");
      setPaypalClientSecret((activeStore as any).paypalClientSecret || "");
      setStripeTaxEnabled(!!(activeStore as any).stripeTaxEnabled);
      setPdfWatermarkEnabled(!!(activeStore as any).pdfWatermarkEnabled);
    }
  }, [activeStore]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activeStoreId) return;
      const body: Record<string, string | boolean | null | undefined> = {};
      body.stripePublishableKey = stripePublishableKey || null;
      body.stripeSecretKey = stripeSecretKey && stripeSecretKey !== "***configured***" ? stripeSecretKey : undefined;
      body.paypalClientId = paypalClientId || null;
      body.paypalClientSecret = paypalClientSecret && paypalClientSecret !== "***configured***" ? paypalClientSecret : undefined;
      body.stripeTaxEnabled = stripeTaxEnabled;
      body.pdfWatermarkEnabled = pdfWatermarkEnabled;
      Object.keys(body).forEach((k) => { if (body[k] === undefined) delete body[k]; });
      await apiRequest("PATCH", `/api/stores/${activeStoreId}`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
      toast({ title: "Payment settings saved" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to save payment settings", description: err.message, variant: "destructive" });
    },
  });

  const stripeConfigured = !!(activeStore && (activeStore as any).stripePublishableKey && (activeStore as any).stripeSecretKey === "***configured***");
  const stripeIsTestMode = (activeStore as any)?.stripePublishableKey?.startsWith("pk_test_");
  const paypalConfigured = !!(activeStore && (activeStore as any).paypalClientId && (activeStore as any).paypalClientSecret === "***configured***");
  const hasChanges = activeStore && (
    stripePublishableKey !== ((activeStore as any).stripePublishableKey || "") ||
    stripeSecretKey !== ((activeStore as any).stripeSecretKey || "") ||
    paypalClientId !== ((activeStore as any).paypalClientId || "") ||
    paypalClientSecret !== ((activeStore as any).paypalClientSecret || "") ||
    stripeTaxEnabled !== !!((activeStore as any).stripeTaxEnabled) ||
    pdfWatermarkEnabled !== !!((activeStore as any).pdfWatermarkEnabled)
  );

  const stripeSecretDisplay = stripeSecretKey === "***configured***" ? "" : stripeSecretKey;
  const paypalSecretDisplay = paypalClientSecret === "***configured***" ? "" : paypalClientSecret;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <CreditCard className="h-4 w-4" />
          Payment Provider
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Configure one or both payment processors. If both are set up, your customers can choose how to pay at checkout.
        </p>

        <div className="rounded-md border border-border p-4 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            {stripeConfigured ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                <p className="text-sm font-medium" data-testid="text-stripe-status">Stripe Configured</p>
                <Badge variant="secondary" className="ml-auto" data-testid="badge-stripe-mode">
                  {stripeIsTestMode ? "Test Mode" : "Live"}
                </Badge>
              </>
            ) : (
              <>
                <XCircle className="h-5 w-5 text-muted-foreground" />
                <p className="text-sm text-muted-foreground" data-testid="text-stripe-status">
                  Enter your Stripe API keys to accept card payments
                </p>
              </>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="stripe-publishable-key">Stripe Publishable Key</Label>
            <Input
              id="stripe-publishable-key"
              value={stripePublishableKey}
              onChange={(e) => setStripePublishableKey(e.target.value)}
              placeholder="Your Stripe Publishable Key"
              autoComplete="off"
              data-testid="input-stripe-publishable-key"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stripe-secret-key">Stripe Secret Key</Label>
            <Input
              id="stripe-secret-key"
              type="password"
              value={stripeSecretDisplay}
              onChange={(e) => setStripeSecretKey(e.target.value)}
              placeholder={stripeConfigured ? "Secret key is set — enter a new one to replace" : "Your Stripe Secret Key"}
              autoComplete="new-password"
              data-testid="input-stripe-secret-key"
            />
          </div>
          <p className="text-xs text-muted-foreground" data-testid="text-stripe-help">
            Get these from your Stripe Dashboard at dashboard.stripe.com/apikeys. Payments go directly to your Stripe account.
          </p>
        </div>

        <div className="rounded-md border border-border p-4 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            {paypalConfigured ? (
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            ) : (
              <XCircle className="h-5 w-5 text-muted-foreground" />
            )}
            <p className="text-sm font-medium" data-testid="text-paypal-status">
              {paypalConfigured ? "PayPal Configured" : "PayPal Not Configured"}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="paypal-client-id">PayPal Client ID</Label>
            <Input
              id="paypal-client-id"
              value={paypalClientId}
              onChange={(e) => setPaypalClientId(e.target.value)}
              placeholder="Your PayPal app Client ID"
              autoComplete="off"
              data-testid="input-paypal-client-id"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="paypal-client-secret">PayPal Client Secret</Label>
            <Input
              id="paypal-client-secret"
              type="password"
              value={paypalSecretDisplay}
              onChange={(e) => setPaypalClientSecret(e.target.value)}
              placeholder={paypalConfigured ? "Secret is set — enter a new one to replace" : "Your PayPal app Client Secret"}
              autoComplete="new-password"
              data-testid="input-paypal-client-secret"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Get these from your PayPal Developer Dashboard at developer.paypal.com. Payments go directly to your PayPal account.
          </p>
        </div>

        <div className="rounded-md border border-border p-4 space-y-3">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <Label htmlFor="stripe-tax-toggle" className="text-base">
                Automatic tax (Stripe Tax)
              </Label>
              <p className="text-xs text-muted-foreground mt-1">
                Let Stripe compute VAT / sales tax for you at checkout. Buyers see the
                correct tax for their location and Stripe handles the calculation.
              </p>
            </div>
            <Switch
              id="stripe-tax-toggle"
              checked={stripeTaxEnabled}
              onCheckedChange={setStripeTaxEnabled}
              disabled={!stripeConfigured}
              data-testid="switch-stripe-tax"
            />
          </div>
          {!stripeConfigured && (
            <p className="text-xs text-amber-500" data-testid="text-tax-needs-stripe">
              Connect your Stripe keys above first — Stripe Tax runs through your Stripe account.
            </p>
          )}
          {stripeTaxEnabled && stripeConfigured && (
            <div className="rounded-md bg-muted p-3 text-xs space-y-1">
              <p className="font-semibold">
                ⚠️ Before this works in production:
              </p>
              <p className="text-muted-foreground">
                You must activate Stripe Tax in your Stripe Dashboard
                (<a
                  href="https://dashboard.stripe.com/settings/tax"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >dashboard.stripe.com/settings/tax</a>)
                and register in any jurisdictions where you owe tax. Sellisy passes the right
                flags to Stripe; Stripe does the rest.
              </p>
            </div>
          )}
        </div>

        <div className="rounded-md border border-border p-4 space-y-3">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <Label htmlFor="pdf-watermark-toggle" className="text-base">
                PDF watermarking
              </Label>
              <p className="text-xs text-muted-foreground mt-1">
                Stamp every PDF download with the buyer's email and order ID. Discourages
                resharing and helps trace leaks back to a specific buyer if a file appears
                where it shouldn't.
              </p>
            </div>
            <Switch
              id="pdf-watermark-toggle"
              checked={pdfWatermarkEnabled}
              onCheckedChange={setPdfWatermarkEnabled}
              data-testid="switch-pdf-watermark"
            />
          </div>
          {pdfWatermarkEnabled && (
            <div className="rounded-md bg-muted p-3 text-xs space-y-1">
              <p className="text-muted-foreground">
                Applied to single-file PDF downloads only. PDFs over 30 MB are passed through
                unstamped (the server avoids loading huge files into memory). Encrypted PDFs
                are also passed through.
              </p>
            </div>
          )}
        </div>

        <Button
          disabled={!hasChanges || saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
          data-testid="button-save-payment-settings"
        >
          {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Payment Settings
        </Button>
      </CardContent>
    </Card>
  );
}

function DeleteStoreDialog({
  storeName,
  storeSlug,
  open,
  onClose,
  onConfirm,
  isPending,
}: {
  storeName: string;
  storeSlug: string;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isPending: boolean;
}) {
  const [confirmText, setConfirmText] = useState("");

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Delete Store
          </DialogTitle>
          <DialogDescription>
            This will permanently delete "{storeName}" and all its imported products and bundles. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Type <span className="font-mono font-bold">{storeSlug}</span> to confirm</Label>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={storeSlug}
              data-testid="input-confirm-delete"
            />
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose} data-testid="button-cancel-delete">
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              disabled={confirmText !== storeSlug || isPending}
              onClick={onConfirm}
              data-testid="button-confirm-delete-store"
            >
              {isPending ? "Deleting..." : "Delete Forever"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
