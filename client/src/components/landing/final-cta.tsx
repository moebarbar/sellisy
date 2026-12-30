import { ArrowRight } from "lucide-react";
import { CrewAvatar } from "@/components/crew/CrewAvatar";

export function FinalCTA() {
  return (
    <section
      className="s-obsidian-card py-24 px-5 sm:px-6 text-center"
      data-testid="section-final-cta"
    >
      <div
        aria-hidden="true"
        className="s-ambient-orb"
        style={{
          width: 420,
          height: 420,
          top: -120,
          left: "15%",
          background: "radial-gradient(circle, rgba(245,230,66,0.16) 0%, transparent 70%)",
          animation: "s-ambient-drift-1 50s ease-in-out infinite",
        }}
      />
      <div
        aria-hidden="true"
        className="s-ambient-orb"
        style={{
          width: 360,
          height: 360,
          bottom: -100,
          right: "15%",
          background: "radial-gradient(circle, rgba(255,60,172,0.14) 0%, transparent 70%)",
          animation: "s-ambient-drift-2 60s ease-in-out infinite",
        }}
      />

      <div className="relative z-10 max-w-2xl mx-auto space-y-6">
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2">
            <CrewAvatar id="governor" size={34} ringWidth={1.5} />
            <span className="text-xs sm:text-sm text-[#D4D0C5]">
              “You build the product. We grow the economy. And we report every move to you.”
            </span>
          </div>
        </div>

        <h2 className="s-font-display text-5xl sm:text-7xl font-extrabold leading-[0.95] text-[#F7F5EE]">
          Grow your own <span className="text-[#F5E642]">economy.</span>
        </h2>

        <p className="text-base sm:text-lg text-[#D4D0C5] max-w-lg mx-auto">
          Start your 14-day free trial with no credit card. Connect Stripe or PayPal, keep 100% of every sale, and put your crew to work this week.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <a
            href="/auth?mode=signup"
            className="inline-flex items-center gap-2 rounded-full bg-[#F5E642] text-[#141416] px-8 py-4 text-sm sm:text-base font-bold shadow-lg hover:brightness-105 transition-all"
            data-testid="button-final-cta"
          >
            Meet my crew free
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="/discover"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 text-[#F7F5EE] px-7 py-4 text-sm sm:text-base font-semibold hover:bg-white/10 transition-colors"
          >
            Explore live stores
          </a>
        </div>

        <p className="font-mono text-xs text-[#9E9A8E]">
          14-day free trial · 0% platform fees · Cancel any time
        </p>
      </div>
    </section>
  );
}
