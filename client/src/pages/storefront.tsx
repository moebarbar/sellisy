import { useEffect } from "react";
import { ReportCopyrightLink } from "@/components/report-copyright-link";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { NeonTemplate } from "@/components/storefront/neon-template";
import { SilkTemplate } from "@/components/storefront/silk-template";
import { BaseTemplate } from "@/components/storefront/base-template";
import { getTheme } from "@/components/storefront/themes";
import { ContactStore } from "@/components/storefront/contact-store";
import { usePageMeta } from "@/hooks/use-page-meta";
import { trackEvent } from "@/lib/tracking";
import type { Store, Product, Bundle, StoreTestimonial, StoreFaq, StoreReview } from "@shared/schema";

const preloadProductDetail = () => import("./product-detail");
const preloadBundleDetail = () => import("./bundle-detail");

type BundleWithProducts = Bundle & { products: Product[] };

type StorefrontData = {
  store: Store;
  products: Product[];
  bundles?: BundleWithProducts[];
  testimonials?: StoreTestimonial[];
  faqs?: StoreFaq[];
  reviews?: StoreReview[];
  subscriberCount?: number;
};

const legacyTemplates = ["neon", "silk"];

export default function StorefrontPage({ params: propParams }: { params?: { slug: string } } = {}) {
  const routeParams = useParams<{ slug: string }>();
  const slug = propParams?.slug || routeParams.slug;

  const { data, isLoading, error } = useQuery<StorefrontData>({
    queryKey: ["/api/storefront", slug],
  });

  usePageMeta({
    title: data?.store ? (data.store.seoTitle || data.store.name) : undefined,
    description: data?.store ? ((data.store.seoDescription || data.store.tagline || `Shop digital products from ${data.store.name}`).slice(0, 160)) : undefined,
    ogImage: data?.store?.heroBannerUrl || data?.store?.logoUrl || undefined,
    ogType: "website",
    ogSiteName: data?.store?.name || undefined,
    ogUrl: typeof window !== "undefined" ? window.location.href.split("?")[0] : undefined,
    canonicalUrl: typeof window !== "undefined" ? window.location.href.split("?")[0] : undefined,
    twitterCard: "summary_large_image",
    favicon: data?.store?.faviconUrl || data?.store?.logoUrl || undefined,
    jsonLd: data?.store ? {
      "@context": "https://schema.org",
      "@type": "Store",
      name: data.store.name,
      description: data.store.tagline || `Digital products from ${data.store.name}`,
      image: data.store.heroBannerUrl || data.store.logoUrl || undefined,
      url: typeof window !== "undefined" ? window.location.href.split("?")[0] : undefined,
    } : undefined,
  });

  useEffect(() => {
    if (data?.store?.id) {
      trackEvent(data.store.id, "page_view");
    }
  }, [data?.store?.id]);

  useEffect(() => {
    preloadProductDetail();
    preloadBundleDetail();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="space-y-4 w-full max-w-md px-6">
          <Skeleton className="h-8 w-48 mx-auto" />
          <Skeleton className="h-4 w-32 mx-auto" />
          <div className="grid gap-4 mt-8">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center px-6">
          <h1 className="text-4xl font-bold mb-2">Store Not Found</h1>
          <p className="text-muted-foreground">This store doesn't exist or has been removed.</p>
        </div>
      </div>
    );
  }

  const templateKey = data.store.templateKey;
  const theme = getTheme(templateKey);

  let template: JSX.Element;
  if (legacyTemplates.includes(templateKey)) {
    template = templateKey === "silk"
      ? <SilkTemplate store={data.store} products={data.products} bundles={data.bundles || []} />
      : <NeonTemplate store={data.store} products={data.products} bundles={data.bundles || []} />;
  } else if (theme) {
    template = <BaseTemplate store={data.store} products={data.products} bundles={data.bundles || []} theme={theme} testimonials={data.testimonials} faqs={data.faqs} reviews={data.reviews} subscriberCount={data.subscriberCount ?? 0} />;
  } else {
    template = <NeonTemplate store={data.store} products={data.products} bundles={data.bundles || []} />;
  }

  return (
    <>
      {template}
      <ReportCopyrightLink />
      <ContactStore slug={data.store.slug} storeName={data.store.name} accent={data.store.accentColor} />
    </>
  );
}
