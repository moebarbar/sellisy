import { useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { CrewAvatar } from "@/components/crew/CrewAvatar";

export function EconomyBriefingSection() {
  const [approved, setApproved] = useState(false);

  return (
    <section
      id="report"
      className="py-20 sm:py-24 border-y border-[#141416]/15"
      style={{
        backgroundColor: "#F5E642",
        backgroundImage: "radial-gradient(rgba(20,20,22,0.12) 1.2px, transparent 1.6px)",
        backgroundSize: "18px 18px",
      }}
      data-testid="section-economy-briefing"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 space-y-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left Governor Story */}
          <div className="lg:col-span-5 space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#141416]/75">
              EVERY MONDAY MORNING
            </p>
            <h2 className="s-font-display text-4xl sm:text-5xl font-extrabold leading-[0.98] text-[#141416]">
              The State of Your Economy.
            </h2>
            <p className="text-base sm:text-lg text-[#141416]/80 leading-relaxed">
              One clear page from The Governor: who bought, who came back, how much your crew earned, and the moves waiting for your nod.
            </p>

            <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#141416] bg-[#FFFDF5] shadow-[5px_5px_0_#141416] max-w-sm">
              <img
                src="/crew/governor-desk.jpg"
                alt="The Governor at his desk reviewing your weekly economy report"
                loading="lazy"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>

          {/* Right Interactive Monday Report & Approval Card */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-3xl border-[1.5px] border-[#141416] bg-white p-6 sm:p-8 shadow-[8px_8px_0_#141416] space-y-6 text-[#141416]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#55524A]">
                <span>EXAMPLE REPORT · WEEK 51</span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-800 font-bold">
                  AI COST: $1.42
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-[#141416]/15 p-4">
                  <p className="text-xs text-[#55524A]">New buyers</p>
                  <p className="s-font-display text-3xl sm:text-4xl font-extrabold mt-1">38</p>
                </div>
                <div className="rounded-2xl border border-[#141416]/15 p-4">
                  <p className="text-xs text-[#55524A]">Came back</p>
                  <p className="s-font-display text-3xl sm:text-4xl font-extrabold mt-1">61%</p>
                </div>
                <div className="rounded-2xl border border-[#141416]/15 bg-[#D9F5E5] p-4">
                  <p className="text-xs text-emerald-900 font-semibold">Lifetime value</p>
                  <p className="s-font-display text-3xl sm:text-4xl font-extrabold mt-1">$142</p>
                </div>
              </div>

              {/* Interactive Demo Approval Row */}
              <div className="rounded-2xl border-[1.5px] border-[#141416] bg-[#FAF8F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CrewAvatar id="offers" size={44} pokeable ringWidth={1.5} />
                  <div className="text-sm">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#55524A]">
                      THE GOVERNOR&apos;S MOVE THIS WEEK
                    </p>
                    <p className="font-semibold text-[#141416] mt-0.5">
                      Offer the Budget Masterclass bundle to 112 planner buyers
                    </p>
                    <p className="font-mono text-xs text-emerald-700 font-semibold mt-0.5">
                      Estimated upside: +$1,100
                    </p>
                  </div>
                </div>
                {approved ? (
                  <span className="s-stamp-in inline-flex items-center gap-1.5 rounded-full bg-emerald-600 text-white px-4 py-2 font-mono text-xs font-bold shrink-0">
                    <Check className="h-3.5 w-3.5" /> APPROVED
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setApproved(true)}
                    className="rounded-full bg-[#141416] text-[#F5E642] px-5 py-2.5 text-xs font-bold hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
                  >
                    Try approving →
                  </button>
                )}
              </div>

              {/* 4 Non-Negotiable Trust Rails */}
              <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-dashed border-[#141416]/20 text-xs text-[#3D3A34]">
                {[
                  "You stay in control — money & outbound wait for your nod.",
                  "Hard monthly AI spend cap — agents stop automatically.",
                  "Max 1 growth email per buyer per month. Instant unsubscribe.",
                  "0% Sellisy transaction fees — Stripe & PayPal straight to you.",
                ].map((rule) => (
                  <div key={rule} className="flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
