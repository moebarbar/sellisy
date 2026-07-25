import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

// Neon "signal tile" — the shared Command Center DNA stat card used across the
// dashboard (Orders, Customers, …). Neon top edge + corner glow + halftone dot
// texture, Bebas number, Space Mono uppercase label. Pass a triad accent.

export const SIGNAL_ACCENTS = {
  yellow: "245,230,66",
  pink: "255,60,172",
  teal: "0,245,212",
  orange: "255,107,53",
} as const;

export function SignalStat({
  title,
  value,
  subtitle,
  icon: Icon,
  testId,
  accent = SIGNAL_ACCENTS.yellow,
  loading = false,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  testId?: string;
  /** rgb triple for the neon-triad accent. */
  accent?: string;
  loading?: boolean;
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
        {loading ? (
          <Skeleton className="h-9 w-20" />
        ) : (
          <div data-testid={testId} className="tabular-nums" style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 38, lineHeight: 0.95, letterSpacing: "0.5px", color: "hsl(var(--foreground))" }}>
            {value}
          </div>
        )}
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
