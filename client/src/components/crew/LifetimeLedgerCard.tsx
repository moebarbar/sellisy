import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { CrewAvatar } from "./CrewAvatar";
import { type CrewId } from "./crew-data";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

export interface LedgerEntry {
  crewId: CrewId;
  agentLabel: string;
  action: string;
  amountCents?: number;
  badgeText?: string;
}

interface LifetimeLedgerCardProps {
  customerName: string;
  subtitle: string;
  referenceCode?: string;
  entries: LedgerEntry[];
  firstSaleCents?: number;
  totalCents: number;
  animateOnMount?: boolean;
  showReplay?: boolean;
  className?: string;
}

export const DEMO_LIFETIME_LEDGER: LedgerEntry[] = [
  { crewId: "finder", agentLabel: "Finder", action: "spotted her searching for budget systems", badgeText: "FOUND" },
  { crewId: "sublevels", agentLabel: "Sublevels", action: "delivered Planner Sublevel (1st sale)", amountCents: 1900 },
  { crewId: "support", agentLabel: "Support", action: "welcomed her inside your branded portal", badgeText: "ONBOARDED" },
  { crewId: "offers", agentLabel: "Offers", action: "pitched Cashflow Masterclass bundle", amountCents: 4900 },
  { crewId: "offers", agentLabel: "Offers", action: "upgraded to Pro Club (6 months)", amountCents: 17400 },
  { crewId: "growth", agentLabel: "Growth", action: "won her back after 40 quiet days", amountCents: 2900 },
  { crewId: "reputation", agentLabel: "Reputation", action: "turned her 5★ review into 2 referrals", amountCents: 9600 },
];

const fmtUsd = (cents: number) =>
  `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: cents % 100 === 0 ? 0 : 2 })}`;

export function LifetimeLedgerCard({
  customerName,
  subtitle,
  referenceCode = "CUSTOMER #0412",
  entries,
  firstSaleCents,
  totalCents,
  animateOnMount = false,
  showReplay = false,
  className,
}: LifetimeLedgerCardProps) {
  const reducedMotion = useReducedMotion();
  const [visibleCount, setVisibleCount] = useState(
    animateOnMount && !reducedMotion ? 0 : entries.length,
  );
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    if (!animateOnMount || reducedMotion) {
      setVisibleCount(entries.length);
      return;
    }
    setVisibleCount(0);
    const timers: number[] = [];
    entries.forEach((_, i) => {
      const id = window.setTimeout(() => setVisibleCount(i + 1), (i + 1) * 290);
      timers.push(id);
    });
    return () => timers.forEach(window.clearTimeout);
  }, [animateOnMount, reducedMotion, entries.length, runId]);

  const runningCents =
    visibleCount >= entries.length
      ? totalCents
      : entries
          .slice(0, visibleCount)
          .reduce((acc, e) => acc + (e.amountCents ?? 0), 0);

  const multiplier =
    firstSaleCents && firstSaleCents > 0
      ? (totalCents / firstSaleCents).toFixed(1)
      : null;

  return (
    <div
      className={cn(
        "rounded-2xl border-[1.5px] border-[#141416] bg-card text-card-foreground p-5 sm:p-6 shadow-[6px_6px_0_#141416] dark:border-white/20 dark:shadow-[6px_6px_0_rgba(245,230,66,0.35)]",
        className,
      )}
      data-testid="lifetime-ledger-card"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-border font-mono text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          LIFETIME LEDGER · {referenceCode}
        </span>
        {showReplay && (
          <button
            type="button"
            onClick={() => setRunId((r) => r + 1)}
            className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-[#F5E642] hover:text-[#141416] transition-colors"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Replay
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 py-3">
        <div>
          <p className="s-font-display text-2xl font-extrabold leading-tight">
            {customerName}
          </p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        {multiplier && Number(multiplier) >= 1.5 && (
          <span className="rounded-full border border-emerald-700/25 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            {multiplier}× LTV
          </span>
        )}
      </div>

      <div className="divide-y divide-dashed divide-border border-t border-dashed border-border min-h-[210px]">
        {entries.slice(0, visibleCount).map((row, idx) => (
          <div
            key={`${runId}-${idx}`}
            className="s-bubble-in flex items-center gap-2.5 py-2.5"
          >
            <CrewAvatar id={row.crewId} size={30} ringWidth={1.5} />
            <p className="min-w-0 flex-1 text-xs sm:text-[13px] leading-snug">
              <strong className="font-semibold text-foreground">{row.agentLabel}</strong>{" "}
              <span className="text-muted-foreground">{row.action}</span>
            </p>
            <span
              className={cn(
                "shrink-0 font-mono text-xs font-semibold tabular-nums",
                row.amountCents
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-muted-foreground text-[10px]",
              )}
            >
              {row.amountCents ? `+${fmtUsd(row.amountCents)}` : row.badgeText ?? "—"}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-2 pt-3.5 border-t border-border flex items-end justify-between gap-3">
        {firstSaleCents !== undefined ? (
          <div>
            <p className="text-[11px] text-muted-foreground">If she'd bought once</p>
            <p className="font-mono text-base line-through text-muted-foreground/70 tabular-nums">
              {fmtUsd(firstSaleCents)}
            </p>
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">Customer Memory active</div>
        )}
        <div className="text-right">
          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            Lifetime value
          </p>
          <p className="s-font-display text-4xl font-extrabold leading-none tabular-nums">
            {fmtUsd(runningCents)}
          </p>
        </div>
      </div>
    </div>
  );
}
