import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Sparkles, X, ShieldCheck, Layers3, Bot, Users } from "lucide-react";
import { CrewAvatar } from "./CrewAvatar";
import { CREW_BY_ID } from "./crew-data";

interface AskGovernorPillProps {
  /** Context: "dashboard" links to Creator OS pages; "landing" links to #crew / /auth */
  mode?: "dashboard" | "landing";
  pendingMovesCount?: number;
  economyValueText?: string;
}

/**
 * Floating bottom-right dark concierge pill ("Ask the Governor · Runs your economy")
 * opening a clean quick-briefing & navigation drawer.
 */
export function AskGovernorPill({
  mode = "dashboard",
  pendingMovesCount = 0,
  economyValueText,
}: AskGovernorPillProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && (
        <div
          className="fixed bottom-20 right-4 sm:right-6 z-50 w-[330px] sm:w-[360px] rounded-2xl border-[1.5px] border-[#141416] bg-card text-card-foreground shadow-2xl overflow-hidden s-bubble-in"
          role="dialog"
          aria-label="The Governor's briefing"
          data-testid="governor-drawer"
        >
          <div className="s-wash-yellow flex items-center justify-between gap-3 px-4 py-3.5 border-b border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <CrewAvatar id="governor" size={38} ringWidth={1.5} />
              <div className="min-w-0">
                <p className="s-font-display text-sm font-extrabold leading-tight">
                  The Governor
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  Chief Economist · Runs your crew
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Governor briefing"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-4 space-y-3.5 text-sm">
            {mode === "dashboard" ? (
              <>
                <div className="rounded-xl bg-muted/60 border border-border p-3 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Live Briefing
                  </p>
                  <p className="text-xs leading-relaxed text-foreground">
                    {pendingMovesCount > 0 ? (
                      <>
                        You have <strong>{pendingMovesCount}</strong> agent{" "}
                        {pendingMovesCount === 1 ? "move" : "moves"} waiting for your
                        approval. Nothing involving money or outbound messages fires
                        without your nod.
                      </>
                    ) : (
                      <>
                        Your crew is quiet and within budget.{" "}
                        {economyValueText
                          ? `Current store economy: ${economyValueText}.`
                          : "Add an alive Sublevel or turn on your growth agent to keep buyers coming back."}
                      </>
                    )}
                  </p>
                </div>

                <div className="grid gap-1.5">
                  <Link
                    href="/dashboard/agents"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 text-xs font-semibold hover:bg-accent transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Bot className="h-3.5 w-3.5 text-foreground" />
                      Inspect your 8-person crew &amp; approvals
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </Link>
                  <Link
                    href="/dashboard/sublevels"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 text-xs font-semibold hover:bg-accent transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Layers3 className="h-3.5 w-3.5 text-foreground" />
                      Build an alive Sublevel product
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </Link>
                  <Link
                    href="/dashboard/customers"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 text-xs font-semibold hover:bg-accent transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-foreground" />
                      Open Customer Memory &amp; Ledgers
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl bg-muted/60 border border-border p-3 space-y-1.5">
                  <p className="text-xs leading-relaxed text-foreground">
                    “{CREW_BY_ID.governor.pokeLines[1]} Start your 14-day free trial — no
                    credit card required — and meet the crew that turns a $19 buyer into a
                    customer for life.”
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <a
                    href="/auth?mode=signup"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141416] text-[#F5E642] px-4 py-2.5 text-xs font-bold hover:opacity-95 transition-opacity"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Meet my crew free (14 days)
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href="#crew"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2 text-xs font-semibold hover:bg-muted transition-colors"
                  >
                    Inspect all 8 agents
                  </a>
                </div>
              </>
            )}

            <div className="flex items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Hard AI budget caps · You approve every outbound move.</span>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-6 z-50 inline-flex items-center gap-2.5 rounded-full bg-[#141416] text-[#F7F5EE] pl-1.5 pr-4 py-1.5 shadow-xl border border-white/15 transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
        data-testid="button-ask-governor"
        aria-expanded={open}
      >
        <CrewAvatar id="governor" size={34} ringWidth={1.5} />
        <span className="text-left leading-tight">
          <span className="block text-xs font-bold text-[#F7F5EE]">
            Ask the Governor
          </span>
          <span className="block text-[10px] text-[#D4D0C5]">
            {pendingMovesCount > 0
              ? `${pendingMovesCount} move${pendingMovesCount === 1 ? "" : "s"} waiting`
              : "Runs your economy"}
          </span>
        </span>
        {pendingMovesCount > 0 && (
          <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F5E642] px-1.5 font-mono text-[10px] font-bold text-[#141416]">
            {pendingMovesCount}
          </span>
        )}
      </button>
    </>
  );
}
