import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { LifetimeLedgerCard, DEMO_LIFETIME_LEDGER } from "@/components/crew/LifetimeLedgerCard";
import { CrewAvatar } from "@/components/crew/CrewAvatar";

export function HeroSection() {
  const [niche, setNiche] = useState("");
  const trimmed = niche.trim();

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmed) {
      try {
        sessionStorage.setItem("sellisy_onboarding_niche", trimmed);
      } catch {}
    }
    window.location.href = "/auth?mode=signup";
  };

  return (
    <section
      className="relative overflow-hidden pt-28 pb-16 sm:pt-32 sm:pb-24"
      data-testid="section-hero"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 relative z-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          {/* Left Copy Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#141416]/20 bg-white px-3.5 py-1.5 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#141416]">
                AI agents for creator economies · 0% platform fee
              </span>
            </div>

            <h1
              className="s-font-display text-5xl sm:text-7xl font-extrabold leading-[0.94] tracking-[-0.035em] text-[#141416]"
              data-testid="hero-heading"
            >
              Grow your own{" "}
              <span className="inline-block rounded-2xl bg-[#F5E642] px-3 py-0.5 text-[#141416] border-[1.5px] border-[#141416] shadow-[4px_4px_0_#141416] -rotate-1">
                economy.
              </span>
            </h1>

            <p className="text-base sm:text-xl text-[#3D3A34] max-w-xl leading-relaxed">
              Other platforms stop at the checkout. <strong className="text-[#141416]">Sellisy starts there.</strong>{" "}
              Sell alive interactive products while The Governor&apos;s crew looks after every buyer and turns one sale into a lifetime of income.
            </p>

            {/* Interactive Niche Crew Assembler */}
            <form onSubmit={handleStart} className="space-y-3 max-w-xl">
              <label
                htmlFor="hero-niche-input"
                className="block text-sm font-semibold text-[#141416]"
              >
                What do you sell?
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="hero-niche-input"
                  type="text"
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  placeholder="Templates, courses, Sublevels, coaching, presets…"
                  className="flex-1 h-14 px-4 rounded-2xl border-[1.5px] border-[#141416] bg-white text-[#141416] placeholder:text-[#7A756B] text-base focus:outline-none focus:ring-2 focus:ring-[#F5E642]"
                />
                <button
                  type="submit"
                  className="h-14 px-6 rounded-2xl border-[1.5px] border-[#141416] bg-[#F5E642] text-[#141416] font-bold text-base shadow-[0_4px_0_#141416] hover:-translate-y-0.5 active:translate-y-0.5 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  data-testid="button-hero-cta"
                >
                  Meet my crew
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Dynamic Governor preview strip */}
              <div className="flex items-center gap-3 rounded-2xl border border-[#141416]/12 bg-white/90 px-4 py-3 text-xs sm:text-[13px] text-[#3D3A34]">
                <CrewAvatar id="governor" size={34} pokeable ringWidth={1.5} />
                <p className="leading-snug">
                  <strong className="text-[#141416]">The Governor: </strong>
                  {trimmed ? (
                    <>
                      We&apos;ll package <em>&ldquo;{trimmed}&rdquo;</em> into an alive Sublevel, welcome every buyer 24/7, and bring them back automatically.
                    </>
                  ) : (
                    <>
                      Nothing to sell yet? Start with{" "}
                      <a href="/products" className="font-semibold text-[#141416] underline underline-offset-2" data-testid="button-hero-demo">
                        200+ done-for-you products
                      </a>{" "}
                      in the Vault.
                    </>
                  )}
                </p>
              </div>
            </form>

            {/* Proof Pills */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs sm:text-sm text-[#55524A]">
              <span className="inline-flex items-center gap-1.5" data-testid="hero-stat-trial">
                <Check className="h-4 w-4 text-emerald-700" /> 14-day free trial (no card)
              </span>
              <span className="inline-flex items-center gap-1.5" data-testid="hero-stat-platform-fees">
                <Check className="h-4 w-4 text-emerald-700" /> Keep 100% via Stripe or PayPal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-700" /> You approve every move
              </span>
            </div>
          </div>

          {/* Right Signature Asset — Live-Ticking Lifetime Ledger */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-[440px] s-float-card" style={{ ["--card-rotate" as string]: "1deg" }}>
              <LifetimeLedgerCard
                customerName="Dana R."
                subtitle="Customer since March · illustrative journey"
                referenceCode="CUSTOMER #0412"
                entries={DEMO_LIFETIME_LEDGER}
                firstSaleCents={1900}
                totalCents={36700}
                animateOnMount
                showReplay
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
