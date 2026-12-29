import type { Store, Product, StoreTestimonial, StoreFaq, StoreReview } from "@shared/schema";
import type { StorefrontSublevel } from "@/components/storefront/theme-types";

export interface DemoStorefrontData {
  store: Store;
  products: Array<Product & { isFeatured?: boolean; isLeadMagnet?: boolean }>;
  bundles: Array<{
    id: string;
    name: string;
    description: string | null;
    priceCents: number;
    thumbnailUrl: string | null;
    products: Product[];
  }>;
  testimonials: StoreTestimonial[];
  faqs: StoreFaq[];
  reviews: StoreReview[];
  subscriberCount: number;
  sublevels: StorefrontSublevel[];
}

function makeProduct(overrides: Partial<Product> & { id: string; title: string; isFeatured?: boolean; isLeadMagnet?: boolean }) {
  const now = new Date();
  return {
    id: overrides.id,
    ownerId: "demo-owner",
    source: "USER" as const,
    title: overrides.title,
    slug: overrides.slug ?? overrides.id,
    description: overrides.description ?? "A battle-tested digital resource ready to use immediately.",
    tagline: overrides.tagline ?? null,
    category: overrides.category ?? "Templates",
    priceCents: overrides.priceCents ?? 2900,
    originalPriceCents: overrides.originalPriceCents ?? null,
    thumbnailUrl: overrides.thumbnailUrl ?? null,
    fileUrl: null,
    status: "ACTIVE" as const,
    requiredTier: "basic" as const,
    productType: overrides.productType ?? "digital",
    deliveryInstructions: null,
    accessUrl: null,
    tags: overrides.tags ?? ["Instant Access"],
    billingInterval: overrides.billingInterval ?? null,
    promoteInMarketplace: false,
    marketplaceEligible: false,
    licenseType: null,
    fileSizeBytes: null,
    downloadCount: 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    isFeatured: overrides.isFeatured ?? false,
    isLeadMagnet: overrides.isLeadMagnet ?? false,
  } as unknown as Product & { isFeatured?: boolean; isLeadMagnet?: boolean };
}

export function buildDemoStorefront(storeName?: string, templateKey?: string): DemoStorefrontData {
  const now = new Date();
  const displayName = storeName?.trim() || "Studio Atlas";

  const store = {
    id: "demo-store",
    ownerId: "demo-owner",
    name: displayName,
    slug: "demo-store",
    templateKey: templateKey || "paper",
    tagline: "Practical digital kits, courses, and interactive playbooks built for independent creators.",
    logoUrl: null,
    accentColor: null,
    heroBannerUrl: null,
    paymentProvider: "stripe",
    paypalClientId: null,
    paypalClientSecret: null,
    stripePublishableKey: null,
    stripeSecretKey: null,
    allowImageDownload: true,
    blogEnabled: false,
    announcementText: "Spring Drop — Save 35% on the Complete Creator Bundle",
    announcementLink: null,
    footerText: "Independent digital resources crafted for builders, designers, and solo founders.",
    socialTwitter: null,
    socialInstagram: null,
    socialYoutube: null,
    socialTiktok: null,
    socialWebsite: null,
    faviconUrl: null,
    seoTitle: null,
    seoDescription: null,
    customDomain: null,
    domainStatus: null,
    domainSource: null,
    domainVerifiedAt: null,
    cloudflareHostnameId: null,
    workerRouteId: null,
    aboutEnabled: true,
    aboutHeadline: "Crafted for builders who ship",
    aboutText:
      "Every template, playbook, and interactive Sublevel here is battle-tested from real launches—instant download, clear documentation, and lifetime updates.",
    aboutImageUrl: null,
    aboutCtaText: "Browse the catalog",
    aboutCtaUrl: "#products",
    testimonialsEnabled: true,
    faqEnabled: true,
    newsletterEnabled: true,
    newsletterHeadline: "Get new drops first",
    newsletterSubtext: "One practical note a month. Unsubscribe anytime.",
    sectionOrder: null,
    reviewsEnabled: true,
    showRatingsOnCards: true,
    showDiscountBadges: true,
    showSubscriberCount: true,
    affiliateProgramEnabled: false,
    affiliateDefaultRateBps: 2000,
    affiliateCookieDays: 30,
    affiliateMinPayoutCents: 2500,
    affiliateTermsHtml: null,
    stripeTaxEnabled: false,
    pdfWatermarkEnabled: false,
    cartRecoveryEnabled: true,
    postPurchaseEmailEnabled: true,
    newsletterWelcomeEnabled: true,
    marketplaceEnabled: true,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  } as Store;

  const p1 = makeProduct({
    id: "demo-creator-os",
    title: "Creator Launch OS",
    tagline: "Your complete Notion command center for planning and shipping launches",
    description: "Plan products, map campaigns, track revenue milestones, and keep every asset organized in one calm workspace.",
    category: "Templates",
    priceCents: 4900,
    originalPriceCents: 6900,
    tags: ["Notion", "Bestseller"],
    isFeatured: true,
  });

  const p2 = makeProduct({
    id: "demo-pricing-playbook",
    title: "Digital Pricing Playbook",
    description: "Step-by-step frameworks for pricing templates, courses, bundles, and recurring memberships with confidence.",
    category: "Courses",
    priceCents: 3900,
    tags: ["Course", "PDF"],
  });

  const p3 = makeProduct({
    id: "demo-ui-kit",
    title: "Landing Page UI Kit",
    description: "Clean, high-converting sections, typography pairings, and mockup layouts designed for fast digital product launches.",
    category: "Toolkits",
    priceCents: 4900,
    tags: ["Design", "Kit"],
  });

  const p4 = makeProduct({
    id: "demo-launch-checklist",
    title: "7-Day Launch Checklist",
    description: "Free step-by-step checklist covering positioning, pricing, checkout setup, and launch-week emails.",
    category: "Templates",
    priceCents: 0,
    tags: ["Freebie"],
    isLeadMagnet: true,
  });

  const p5 = makeProduct({
    id: "demo-member-pass",
    title: "All-Access Studio Pass",
    tagline: "Every template, course, and future drop included",
    description: "Monthly library access\nFresh templates every month\nPriority creator Q&A\nCommercial license included",
    category: "Memberships",
    priceCents: 2900,
    billingInterval: "month",
    tags: ["Membership"],
    isFeatured: true,
  });

  const products = [p1, p2, p3, p4, p5];

  const bundles = [
    {
      id: "demo-bundle-complete",
      name: "Complete Creator Bundle",
      description: "Get Creator Launch OS, the Digital Pricing Playbook, and the Landing Page UI Kit together.",
      priceCents: 8900,
      thumbnailUrl: null,
      products: [p1, p2, p3],
    },
  ];

  const sublevels: StorefrontSublevel[] = [
    {
      id: "demo-sublevel-1",
      title: "First $1K Launch Lab",
      description: "Practice positioning, pricing, and landing-page copy across five hands-on levels with instant feedback.",
      levelCount: 5,
      hasLab: true,
      hasPlayground: true,
      playerCount: 142,
    },
    {
      id: "demo-sublevel-2",
      title: "Offer Design Sprint",
      description: "Turn a raw idea into a crisp, buyable digital product in under an hour with interactive prompts.",
      levelCount: 4,
      hasLab: true,
      hasPlayground: false,
      playerCount: 86,
    },
  ];

  const testimonials: StoreTestimonial[] = [
    {
      id: "demo-t1",
      storeId: "demo-store",
      name: "Maya Chen",
      role: "Product Designer",
      avatarUrl: null,
      quote: "The Launch OS paid for itself on day one. Everything felt clear, calm, and ready to ship.",
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-t2",
      storeId: "demo-store",
      name: "Jordan Patel",
      role: "Solo Founder",
      avatarUrl: null,
      quote: "Best breakdown of digital product pricing I've read—no fluff, just real numbers and templates.",
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const reviews: Array<StoreReview & { customerName: string }> = [
    {
      id: "demo-r1",
      storeId: "demo-store",
      customerId: "demo-c1",
      productId: p1.id,
      orderId: "demo-o1",
      rating: 5,
      title: "Clean and ready to launch",
      content: "Super clean structure and easy to customize for my store.",
      ownerReply: null,
      ownerReplyAt: null,
      createdAt: now,
      customerName: "Alex R.",
    },
    {
      id: "demo-r2",
      storeId: "demo-store",
      customerId: "demo-c2",
      productId: p2.id,
      orderId: "demo-o2",
      rating: 5,
      title: "Instant AOV lift",
      content: "Helped me bundle my templates properly and boost average order value.",
      ownerReply: null,
      ownerReplyAt: null,
      createdAt: now,
      customerName: "Samira K.",
    },
  ];

  const faqs: StoreFaq[] = [
    {
      id: "demo-f1",
      storeId: "demo-store",
      question: "How do I receive my files after checkout?",
      answer: "Instantly. You get a direct download link by email and lifetime access in your buyer portal.",
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-f2",
      storeId: "demo-store",
      question: "Can I use these templates for client work?",
      answer: "Yes, every paid toolkit includes a commercial license for client projects.",
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    store,
    products,
    bundles,
    testimonials,
    faqs,
    reviews,
    subscriberCount: 1240,
    sublevels,
  };
}
