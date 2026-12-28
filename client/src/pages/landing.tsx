import { useEffect } from "react";
import { analyticsAllowed, onConsentChange } from "@/lib/consent";
import { Navbar } from "@/components/landing/navbar";
import { HeroSection } from "@/components/landing/hero-section";
import { TickerBar } from "@/components/landing/ticker-bar";
import { CrewSection } from "@/components/landing/crew-section";
import { SublevelsShowcase } from "@/components/landing/sublevels-showcase";
import { EconomyBriefingSection } from "@/components/landing/economy-briefing-section";
import { PricingSection } from "@/components/landing/pricing-section";
import { VersusGrid } from "@/components/landing/versus-grid";
import { FinalCTA } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";
import { AskGovernorPill } from "@/components/crew/AskGovernorPill";

export default function LandingPage() {
  useEffect(() => {
    document.documentElement.style.scrollBehavior = "smooth";
    return () => {
      document.documentElement.style.scrollBehavior = "";
    };
  }, []);

  // Consent-gated Analyio marketing-attribution pixel (landing page only)
  useEffect(() => {
    const PIXEL_ID = "analyio-pixel";
    const load = () => {
      if (!analyticsAllowed() || document.getElementById(PIXEL_ID)) return;
      const s = document.createElement("script");
      s.id = PIXEL_ID;
      s.defer = true;
      s.src = "https://app.analyio.com/pixel/XGaVcGsLGz7TqZSL";
      document.head.appendChild(s);
    };
    load();
    return onConsentChange(load);
  }, []);

  return (
    <div
      className="min-h-screen text-[#141416] overflow-x-hidden"
      style={{
        backgroundColor: "#F7F5EE",
        backgroundImage: "radial-gradient(rgba(20, 20, 22, 0.085) 1.15px, transparent 1.4px)",
        backgroundSize: "22px 22px",
        fontFamily: "'Plus Jakarta Sans', 'DM Sans', 'Inter', system-ui, sans-serif",
      }}
      data-testid="landing-page"
    >
      <Navbar />
      <main>
        <HeroSection />
        <TickerBar />
        <CrewSection />
        <SublevelsShowcase />
        <EconomyBriefingSection />

        {/* Obsidian Power Band housing Pricing, Competitive Wedge & Footer */}
        <div className="landing-page" style={{ background: "#0B0B0D", color: "#F7F5EE" }}>
          <div id="pricing">
            <PricingSection />
          </div>
          <div id="features" className="pb-10">
            <VersusGrid />
          </div>
          <FinalCTA />
          <Footer promptForConsent />
        </div>
      </main>
      <AskGovernorPill mode="landing" />
    </div>
  );
}
