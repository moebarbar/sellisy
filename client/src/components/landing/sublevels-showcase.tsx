import { useState } from "react";
import { ArrowRight, CheckCircle2, Layers3, Sparkles } from "lucide-react";
import { CrewAvatar } from "@/components/crew/CrewAvatar";

const QUIZ_OPTIONS = [
  "A static 40-page PDF buyers skim once and forget",
  "An interactive Sublevel with quizzes, AI-reviewed labs & playgrounds",
  "A generic download link with zero follow-up",
];

export function SublevelsShowcase() {
  const [picked, setPicked] = useState<number | null>(1);

  return (
    <section id="sublevels" className="py-20 sm:py-24 px-5 sm:px-6" data-testid="section-sublevels">
      <div className="max-w-[1200px] mx-auto s-obsidian-card rounded-3xl p-7 sm:p-12 shadow-2xl">
        {/* Signature drifting ambient orbs */}
        <div
          aria-hidden="true"
          className="s-ambient-orb"
          style={{
            width: 340,
            height: 340,
            top: -110,
            left: -80,
            background: "radial-gradient(circle, rgba(0,194,255,0.22) 0%, transparent 70%)",
            animation: "s-ambient-drift-1 45s ease-in-out infinite",
          }}
        />
        <div
          aria-hidden="true"
          className="s-ambient-orb"
          style={{
            width: 300,
            height: 300,
            bottom: -90,
            right: -60,
            background: "radial-gradient(circle, rgba(245,230,66,0.18) 0%, transparent 70%)",
            animation: "s-ambient-drift-2 52s ease-in-out infinite",
          }}
        />

        <div className="relative z-10 grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left Pitch */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00C2FF]/40 bg-[#00C2FF]/10 px-3.5 py-1">
              <Layers3 className="h-3.5 w-3.5 text-[#00C2FF]" />
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#00C2FF]">
                ALIVE PRODUCTS · SUBLEVELS
              </span>
            </div>

            <h2 className="s-font-display text-4xl sm:text-5xl font-extrabold leading-[0.98] text-[#F7F5EE]">
              Sell products AI can&apos;t replace in five seconds.
            </h2>

            <p className="text-sm sm:text-base text-[#D4D0C5] leading-relaxed">
              Plain PDFs are easy to copy. <strong className="text-white">Sublevels</strong> are interactive digital products with lessons, quizzes, hands-on tasks reviewed by AI against your rubric, and built-in playgrounds. A product that actually checks your buyer&apos;s work.
            </p>

            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <CrewAvatar id="sublevels" size={48} pokeable ringWidth={2} />
              <div className="text-xs sm:text-sm text-[#D4D0C5]">
                <p className="font-bold text-white">Sublevels Architect</p>
                <p>Sell Sublevels, courses, downloads, memberships, or jump-start with 200+ done-for-you products from our Vault.</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="/auth?mode=signup"
                className="inline-flex items-center gap-2 rounded-full bg-[#F5E642] text-[#141416] px-6 py-3 text-sm font-bold hover:brightness-105 transition-all"
              >
                Build your first Sublevel
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="/products"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 text-[#F7F5EE] px-5 py-3 text-sm font-semibold hover:bg-white/10 transition-colors"
              >
                Browse 200+ Vault →
              </a>
            </div>
          </div>

          {/* Right Live Mini-Sublevel Interactive Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-white/15 bg-[#18181D] p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#00C2FF]">
                  LEVEL 02 · INTERACTIVE CHECK
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  <Sparkles className="h-3 w-3" /> AI LAB GRADER LIVE
                </span>
              </div>

              <p className="s-font-display text-lg font-bold text-white">
                Which product makes buyers come back and tell their friends?
              </p>

              <div className="space-y-2">
                {QUIZ_OPTIONS.map((opt, i) => {
                  const isSelected = picked === i;
                  const isCorrect = i === 1;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPicked(i)}
                      className={`w-full text-left rounded-xl border px-4 py-3 text-xs sm:text-sm transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        isSelected && isCorrect
                          ? "border-emerald-400 bg-emerald-500/15 text-white"
                          : isSelected
                            ? "border-[#FF6B35] bg-[#FF6B35]/10 text-white"
                            : "border-white/10 bg-white/[0.03] text-[#D4D0C5] hover:border-white/25"
                      }`}
                    >
                      <span>{opt}</span>
                      {isSelected && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 text-xs text-[#D4D0C5] leading-relaxed">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#F5E642] block mb-1">
                  AI RUBRIC FEEDBACK
                </span>
                {picked === 1
                  ? "Spot on. Buyers who complete interactive tasks retain 4× more value and convert into repeat members — all logged into your store's Customer Memory."
                  : "Static files get forgotten in Downloads folders. Try clicking option 2 to see how Sublevels keep buyers engaged."}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
