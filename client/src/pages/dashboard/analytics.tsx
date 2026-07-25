import { useState, useId } from "react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useQuery } from "@tanstack/react-query";
import { useActiveStore } from "@/lib/store-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  DollarSign, TrendingUp, TrendingDown, ShoppingBag, Package,
  Users, Ticket, Eye, ArrowUpRight, ArrowDownRight,
  BarChart3, Globe, MousePointerClick, ShoppingCart,
} from "lucide-react";

type RevenueData = {
  totalRevenue: number;
  totalOrders: number;
  avgOrderValue: number;
  revenueGrowth: number;
  orderGrowth: number;
  prevRevenue: number;
  prevOrders: number;
  dailyRevenue: { date: string; revenue: number; orders: number }[];
};

type ProductData = {
  products: {
    productId: string;
    title: string;
    revenue: number;
    unitsSold: number;
    views: number;
    conversionRate: number;
  }[];
  totalActiveProducts: number;
  bestSeller: { title: string; revenue: number; unitsSold: number } | null;
  worstSeller: { title: string; revenue: number; unitsSold: number } | null;
};

type CustomerData = {
  totalCustomers: number;
  newCustomers: number;
  returningCustomers: number;
  returnRate: number;
  avgLifetimeValue: number;
  topCustomers: {
    email: string;
    totalSpent: number;
    orderCount: number;
    firstOrder: string;
    lastOrder: string;
  }[];
  acquisitionByDay: { date: string; count: number }[];
};

type CouponData = {
  coupons: {
    id: string;
    code: string;
    discountType: string;
    discountValue: number;
    maxUses: number | null;
    currentUses: number;
    isActive: boolean;
    ordersInPeriod: number;
    revenueInPeriod: number;
  }[];
  totalCouponOrders: number;
  totalCouponRevenue: number;
  activeCoupons: number;
};

type TrafficData = {
  pageViews: number;
  productViews: number;
  bundleViews: number;
  checkoutStarts: number;
  addToCart: number;
  uniqueVisitorsTotal: number;
  conversionRate: number;
  dailyTraffic: {
    date: string;
    pageViews: number;
    productViews: number;
    uniqueVisitors: number;
    checkoutStarts: number;
    addToCart: number;
  }[];
  funnel: {
    pageViews: number;
    productViews: number;
    addToCart: number;
    checkoutStarts: number;
    completedOrders: number;
  };
  topReferrers: { referrer: string; count: number }[];
};

type AllAnalytics = {
  revenue: RevenueData;
  products: ProductData;
  customers: CustomerData;
  coupons: CouponData;
  traffic: TrafficData;
};

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function GrowthBadge({ value }: { value: number }) {
  if (value === 0) return <Badge variant="secondary" className="text-xs">0%</Badge>;
  const positive = value > 0;
  return (
    <Badge variant="secondary" className={`text-xs gap-0.5 ${positive ? "text-emerald-600 dark:text-emerald-400" : "text-red-500 dark:text-red-400"}`}>
      {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {Math.abs(value)}%
    </Badge>
  );
}

// Neon triad — the Command Center DNA palette (rgb triples).
const ACCENTS = {
  yellow: "245,230,66",
  pink: "255,60,172",
  teal: "0,245,212",
  orange: "255,107,53",
} as const;

function StatCard({ title, value, subtitle, icon: Icon, testId, accent = ACCENTS.yellow }: {
  title: string; value: string; subtitle?: string; icon: typeof DollarSign; testId: string;
  /** rgb triple for the neon-triad accent. */
  accent?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-lg border bg-card" style={{ borderColor: `rgba(${accent},0.22)` }}>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, rgb(${accent}), transparent)` }} />
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full" style={{ background: `radial-gradient(circle, rgba(${accent},0.16), transparent 70%)` }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.04]" style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1.4px)", backgroundSize: "5px 5px", color: `rgb(${accent})` }} />
      <div className="relative p-5">
        <div className="flex items-center justify-between mb-2">
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.14em", color: "hsl(var(--muted-foreground))" }}>
            {title}
          </span>
          <div className="flex items-center justify-center h-8 w-8 rounded-md" style={{ background: `rgba(${accent},0.12)`, color: `rgb(${accent})` }}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <div data-testid={testId} className="tabular-nums" style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 38, lineHeight: 0.95, letterSpacing: "0.5px", color: "hsl(var(--foreground))" }}>
          {value}
        </div>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}

// Neon area chart in the Command Center DNA — accepts any point count
// (7d…1y) and any series key. Gradient fill + glowing endpoint. Real data only.
function AreaPulse({ data, valueKey, from, to, label, animate = true, height = 150 }: {
  data: { date: string; [k: string]: any }[];
  valueKey: string;
  /** gradient endpoints (hex). */
  from: string; to: string;
  /** human-readable series name for the aria-label. */
  label: string;
  animate?: boolean;
  height?: number;
}) {
  const uid = useId().replace(/:/g, "");
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center text-muted-foreground text-sm" style={{ height }}>
        No data yet
      </div>
    );
  }
  const vals = data.map((d) => Number(d[valueKey]) || 0);
  const max = Math.max(...vals, 1);
  const W = 600, H = 150, PAD_X = 6, PAD_TOP = 14, PAD_BOTTOM = 6;
  const n = data.length;
  const pts = vals.map((v, i) => {
    const x = n === 1 ? W / 2 : PAD_X + (i / (n - 1)) * (W - 2 * PAD_X);
    const y = H - PAD_BOTTOM - (v / max) * (H - PAD_TOP - PAD_BOTTOM);
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L ${pts[n - 1][0].toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
  const [ex, ey] = pts[n - 1];
  const gridYs = [0.25, 0.5, 0.75].map((f) => PAD_TOP + f * (H - PAD_TOP - PAD_BOTTOM));

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={`${label} over time`}>
        <defs>
          <linearGradient id={`ap-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={from} stopOpacity="0.3" />
            <stop offset="55%" stopColor={to} stopOpacity="0.1" />
            <stop offset="100%" stopColor={to} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`ap-line-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        {gridYs.map((y) => (
          <line key={y} x1="0" y1={y} x2={W} y2={y} stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" className="text-foreground" />
        ))}
        <path d={area} fill={`url(#ap-fill-${uid})`} className="dv-fade-in" />
        <path d={line} fill="none" stroke={`url(#ap-line-${uid})`} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 5px ${to}66)` }} />
        <circle cx={ex} cy={ey} r="7" fill={to} opacity="0.22">
          {animate && <animate attributeName="r" values="5;11;5" dur="2.4s" repeatCount="indefinite" />}
          {animate && <animate attributeName="opacity" values="0.24;0.04;0.24" dur="2.4s" repeatCount="indefinite" />}
        </circle>
        <circle cx={ex} cy={ey} r="3.5" fill="hsl(var(--background))" stroke={to} strokeWidth="2" style={{ filter: `drop-shadow(0 0 4px ${to}cc)` }} />
      </svg>
      <div className="flex justify-between mt-2 px-1">
        <span className="text-[9px] text-muted-foreground/70" style={{ fontFamily: "'Space Mono', monospace" }}>{data[0].date.slice(5)}</span>
        <span className="text-[9px] text-muted-foreground/70" style={{ fontFamily: "'Space Mono', monospace" }}>{data[n - 1].date.slice(5)}</span>
      </div>
    </div>
  );
}

function FunnelStep({ label, value, prevValue, icon: Icon }: {
  label: string; value: number; prevValue?: number; icon: typeof Eye;
}) {
  const dropoff = prevValue && prevValue > 0 ? Math.round(((prevValue - value) / prevValue) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-primary/10 shrink-0">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{label}</span>
          <span className="text-sm font-bold tabular-nums">{value.toLocaleString()}</span>
        </div>
        {prevValue !== undefined && prevValue > 0 && (
          <div className="flex items-center gap-2 mt-1">
            <Progress value={value > 0 ? (value / prevValue) * 100 : 0} className="h-1.5 flex-1" />
            <span className="text-[10px] text-muted-foreground whitespace-nowrap">
              {dropoff > 0 ? `-${dropoff}% drop` : ""}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2"><Skeleton className="h-4 w-24" /></CardHeader>
            <CardContent><Skeleton className="h-8 w-20" /></CardContent>
          </Card>
        ))}
      </div>
      <Card><CardContent className="p-6"><Skeleton className="h-40 w-full" /></CardContent></Card>
    </div>
  );
}

function RevenueTab({ data }: { data: RevenueData }) {
  const animate = !useReducedMotion();
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold tabular-nums" data-testid="text-analytics-revenue">{fmt(data.totalRevenue)}</span>
              <GrowthBadge value={data.revenueGrowth} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">vs. previous period: {fmt(data.prevRevenue)}</p>
          </CardContent>
        </Card>
        <StatCard title="Total Orders" value={data.totalOrders.toLocaleString()} subtitle={`Growth: ${data.orderGrowth > 0 ? "+" : ""}${data.orderGrowth}%`} icon={ShoppingBag} testId="text-analytics-orders" accent={ACCENTS.pink} />
        <StatCard title="Avg. Order Value" value={fmt(data.avgOrderValue)} icon={TrendingUp} testId="text-analytics-aov" accent={ACCENTS.teal} />
        <StatCard title="Prev. Period Orders" value={data.prevOrders.toLocaleString()} icon={BarChart3} testId="text-analytics-prev-orders" accent={ACCENTS.orange} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.14em", color: "hsl(var(--muted-foreground))" }}>Revenue Pulse</span>
            <CardTitle className="text-base mt-0.5">Daily Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <AreaPulse data={data.dailyRevenue} valueKey="revenue" from="#F5E642" to="#FF3CAC" label="Daily revenue" animate={animate} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.14em", color: "hsl(var(--muted-foreground))" }}>Order Flow</span>
            <CardTitle className="text-base mt-0.5">Daily Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <AreaPulse data={data.dailyRevenue} valueKey="orders" from="#FF3CAC" to="#00F5D4" label="Daily orders" animate={animate} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ProductsTab({ data }: { data: ProductData }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard title="Active Products" value={data.totalActiveProducts.toLocaleString()} icon={Package} testId="text-analytics-active-products" accent={ACCENTS.teal} />
        {data.bestSeller && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-500" /> Best Seller
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-bold truncate" data-testid="text-analytics-best-seller">{data.bestSeller.title}</p>
              <p className="text-xs text-muted-foreground">{fmt(data.bestSeller.revenue)} &middot; {data.bestSeller.unitsSold} sold</p>
            </CardContent>
          </Card>
        )}
        {data.worstSeller && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <TrendingDown className="h-3.5 w-3.5 text-orange-500" /> Needs Attention
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-bold truncate">{data.worstSeller.title}</p>
              <p className="text-xs text-muted-foreground">{fmt(data.worstSeller.revenue)} &middot; {data.worstSeller.unitsSold} sold</p>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Product Performance</CardTitle>
        </CardHeader>
        <CardContent>
          {data.products.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-center">
              <Package className="h-8 w-8 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">No sales data yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground border-b pb-2">
                <div className="col-span-4">Product</div>
                <div className="col-span-2 text-right">Revenue</div>
                <div className="col-span-2 text-right">Units</div>
                <div className="col-span-2 text-right">Views</div>
                <div className="col-span-2 text-right">Conv.</div>
              </div>
              {data.products.map((p, i) => (
                <div key={p.productId} className="grid grid-cols-12 gap-2 items-center text-sm" data-testid={`row-product-${i}`}>
                  <div className="col-span-4 font-medium truncate">{p.title}</div>
                  <div className="col-span-2 text-right tabular-nums">{fmt(p.revenue)}</div>
                  <div className="col-span-2 text-right tabular-nums">{p.unitsSold}</div>
                  <div className="col-span-2 text-right tabular-nums">{p.views}</div>
                  <div className="col-span-2 text-right">
                    <Badge variant="secondary" className="text-xs">{p.conversionRate}%</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CustomersTab({ data }: { data: CustomerData }) {
  const animate = !useReducedMotion();
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Customers" value={data.totalCustomers.toLocaleString()} icon={Users} testId="text-analytics-total-customers" accent={ACCENTS.teal} />
        <StatCard title="New Customers" value={data.newCustomers.toLocaleString()} icon={ArrowUpRight} testId="text-analytics-new-customers" accent={ACCENTS.yellow} />
        <StatCard title="Returning" value={data.returningCustomers.toLocaleString()} subtitle={`Return rate: ${data.returnRate}%`} icon={TrendingUp} testId="text-analytics-returning" accent={ACCENTS.pink} />
        <StatCard title="Avg. Lifetime Value" value={fmt(data.avgLifetimeValue)} icon={DollarSign} testId="text-analytics-ltv" accent={ACCENTS.orange} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.14em", color: "hsl(var(--muted-foreground))" }}>New Signups</span>
            <CardTitle className="text-base mt-0.5">Customer Acquisition</CardTitle>
          </CardHeader>
          <CardContent>
            <AreaPulse data={data.acquisitionByDay} valueKey="count" from="#00F5D4" to="#F5E642" label="New signups" animate={animate} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Customers</CardTitle>
          </CardHeader>
          <CardContent>
            {data.topCustomers.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-32 text-center">
                <Users className="h-8 w-8 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No customers yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {data.topCustomers.slice(0, 5).map((c, i) => (
                  <div key={c.email} className="flex items-center gap-3" data-testid={`row-customer-${i}`}>
                    <div className="flex items-center justify-center h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium truncate block">{c.email}</span>
                      <span className="text-xs text-muted-foreground">{c.orderCount} orders</span>
                    </div>
                    <span className="text-sm font-bold tabular-nums">{fmt(c.totalSpent)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function CouponsTab({ data }: { data: CouponData }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard title="Active Coupons" value={data.activeCoupons.toLocaleString()} icon={Ticket} testId="text-analytics-active-coupons" accent={ACCENTS.pink} />
        <StatCard title="Coupon Orders" value={data.totalCouponOrders.toLocaleString()} subtitle="Orders using a coupon" icon={ShoppingBag} testId="text-analytics-coupon-orders" accent={ACCENTS.yellow} />
        <StatCard title="Coupon Revenue" value={fmt(data.totalCouponRevenue)} subtitle="Revenue from coupon orders" icon={DollarSign} testId="text-analytics-coupon-revenue" accent={ACCENTS.teal} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Coupon Performance</CardTitle>
        </CardHeader>
        <CardContent>
          {data.coupons.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-center">
              <Ticket className="h-8 w-8 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">No coupons created yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground border-b pb-2">
                <div className="col-span-3">Code</div>
                <div className="col-span-2">Discount</div>
                <div className="col-span-2 text-right">Uses</div>
                <div className="col-span-2 text-right">Orders</div>
                <div className="col-span-3 text-right">Revenue</div>
              </div>
              {data.coupons.map((c) => (
                <div key={c.id} className="grid grid-cols-12 gap-2 items-center text-sm" data-testid={`row-coupon-${c.code}`}>
                  <div className="col-span-3">
                    <Badge variant={c.isActive ? "default" : "secondary"} className="font-mono text-xs">{c.code}</Badge>
                  </div>
                  <div className="col-span-2 text-sm text-muted-foreground">
                    {c.discountType === "PERCENT" ? `${c.discountValue}%` : fmt(c.discountValue)}
                  </div>
                  <div className="col-span-2 text-right tabular-nums">
                    {c.currentUses}{c.maxUses ? `/${c.maxUses}` : ""}
                  </div>
                  <div className="col-span-2 text-right tabular-nums">{c.ordersInPeriod}</div>
                  <div className="col-span-3 text-right tabular-nums font-medium">{fmt(c.revenueInPeriod)}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TrafficTab({ data }: { data: TrafficData }) {
  const { funnel } = data;
  const animate = !useReducedMotion();

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Page Views" value={data.pageViews.toLocaleString()} icon={Eye} testId="text-analytics-page-views" accent={ACCENTS.orange} />
        <StatCard title="Unique Visitors" value={data.uniqueVisitorsTotal.toLocaleString()} icon={Globe} testId="text-analytics-unique-visitors" accent={ACCENTS.teal} />
        <StatCard title="Product Views" value={data.productViews.toLocaleString()} icon={MousePointerClick} testId="text-analytics-product-views" accent={ACCENTS.yellow} />
        <StatCard title="Conversion Rate" value={`${data.conversionRate}%`} subtitle="Visitors to buyers" icon={TrendingUp} testId="text-analytics-conversion" accent={ACCENTS.pink} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.14em", color: "hsl(var(--muted-foreground))" }}>Traffic Pulse</span>
            <CardTitle className="text-base mt-0.5">Daily Page Views</CardTitle>
          </CardHeader>
          <CardContent>
            <AreaPulse data={data.dailyTraffic} valueKey="pageViews" from="#FF6B35" to="#FF3CAC" label="Daily page views" animate={animate} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Conversion Funnel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FunnelStep label="Page Views" value={funnel.pageViews} icon={Eye} />
            <FunnelStep label="Product Views" value={funnel.productViews} prevValue={funnel.pageViews} icon={MousePointerClick} />
            <FunnelStep label="Checkout Started" value={funnel.checkoutStarts} prevValue={funnel.productViews} icon={ShoppingBag} />
            <FunnelStep label="Completed Orders" value={funnel.completedOrders} prevValue={funnel.checkoutStarts || funnel.productViews} icon={Package} />
          </CardContent>
        </Card>
      </div>

      {data.topReferrers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Referrers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.topReferrers.map((r, i) => {
                const maxRef = data.topReferrers[0]?.count || 1;
                return (
                  <div key={r.referrer} className="flex items-center gap-3" data-testid={`row-referrer-${i}`}>
                    <span className="text-sm font-medium truncate flex-1 min-w-0">{r.referrer}</span>
                    <div className="w-32">
                      <Progress value={(r.count / maxRef) * 100} className="h-2" />
                    </div>
                    <span className="text-sm tabular-nums text-muted-foreground w-12 text-right">{r.count}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const { activeStoreId, storesLoading } = useActiveStore();
  const [range, setRange] = useState("30d");
  const [tab, setTab] = useState("revenue");

  const { data, isLoading } = useQuery<AllAnalytics>({
    queryKey: ["/api/store-analytics", activeStoreId, range],
    queryFn: () =>
      fetch(`/api/store-analytics?storeId=${activeStoreId}&range=${range}`, { credentials: "include" })
        .then((r) => {
          if (!r.ok) throw new Error("Failed");
          return r.json();
        }),
    enabled: !!activeStoreId,
  });

  if (!storesLoading && !activeStoreId) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <BarChart3 className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <h3 className="text-xl font-bold mb-2" data-testid="text-no-store-analytics">Select a store to view analytics</h3>
            <p className="text-sm text-muted-foreground">Use the store switcher at the top to pick a store.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight d-page-title" data-testid="text-analytics-title">Analytics</h1>
          <p className="text-sm text-muted-foreground">Deep insights into your store performance</p>
        </div>
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className="w-[140px]" data-testid="select-analytics-range">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="1y">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-5" data-testid="tabs-analytics">
          <TabsTrigger value="revenue" data-testid="tab-revenue">Revenue</TabsTrigger>
          <TabsTrigger value="products" data-testid="tab-products">Products</TabsTrigger>
          <TabsTrigger value="customers" data-testid="tab-customers">Customers</TabsTrigger>
          <TabsTrigger value="coupons" data-testid="tab-coupons">Coupons</TabsTrigger>
          <TabsTrigger value="traffic" data-testid="tab-traffic">Traffic</TabsTrigger>
        </TabsList>

        {isLoading ? (
          <div className="mt-6"><LoadingSkeleton /></div>
        ) : data ? (
          <>
            <TabsContent value="revenue"><RevenueTab data={data.revenue} /></TabsContent>
            <TabsContent value="products"><ProductsTab data={data.products} /></TabsContent>
            <TabsContent value="customers"><CustomersTab data={data.customers} /></TabsContent>
            <TabsContent value="coupons"><CouponsTab data={data.coupons} /></TabsContent>
            <TabsContent value="traffic"><TrafficTab data={data.traffic} /></TabsContent>
          </>
        ) : (
          <div className="mt-6">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-20 text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground/30 mb-4" />
                <p className="text-sm text-muted-foreground">Unable to load analytics</p>
              </CardContent>
            </Card>
          </div>
        )}
      </Tabs>
    </div>
  );
}
