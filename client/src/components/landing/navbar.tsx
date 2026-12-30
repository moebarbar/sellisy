import { useState, useEffect } from "react";
import { useUser } from "@clerk/react";
import { SellisyWordmark } from "@/components/crew/SellisyWordmark";

const navLinks: Array<{ label: string; href: string; external?: boolean }> = [
  { label: "The Crew", href: "#crew" },
  { label: "Sublevels", href: "#sublevels" },
  { label: "Discover", href: "/discover", external: true },
  { label: "Blog", href: "/blog", external: true },
  { label: "Pricing", href: "#pricing" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const { isSignedIn } = useUser();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTo = (href: string) => {
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-[100] transition-all duration-300"
      style={{
        background: scrolled ? "rgba(247, 245, 238, 0.92)" : "rgba(247, 245, 238, 0.65)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        borderBottom: scrolled ? "1px solid rgba(20,20,22,0.10)" : "1px solid transparent",
      }}
      data-testid="landing-nav"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
        <a href="/" className="inline-flex items-center" data-testid="link-logo">
          <SellisyWordmark size="md" className="text-[#141416]" />
        </a>

        <div className="hidden md:flex items-center gap-7">
          {navLinks.map((link) =>
            link.external ? (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-[#3D3A34] hover:text-[#141416] transition-colors"
                data-testid={`link-nav-${link.label.toLowerCase().replace(/\s/g, "-")}`}
              >
                {link.label}
              </a>
            ) : (
              <button
                key={link.href}
                type="button"
                onClick={() => scrollTo(link.href)}
                className="text-sm font-medium text-[#3D3A34] hover:text-[#141416] transition-colors"
                data-testid={`link-nav-${link.label.toLowerCase().replace(/\s/g, "-")}`}
              >
                {link.label}
              </button>
            ),
          )}
        </div>

        {isSignedIn ? (
          <a
            href="/dashboard"
            className="inline-flex items-center rounded-full bg-[#141416] text-[#F5E642] px-5 py-2 text-xs font-bold tracking-wide hover:opacity-90 transition-opacity"
            data-testid="button-nav-cta"
          >
            Open Economy →
          </a>
        ) : (
          <div className="flex items-center gap-2.5">
            <a
              href="/auth"
              className="text-sm font-semibold text-[#141416] px-3 py-2 rounded-full hover:bg-black/5 transition-colors"
              data-testid="button-nav-login"
            >
              Sign in
            </a>
            <a
              href="/auth?mode=signup"
              className="inline-flex items-center rounded-full bg-[#141416] text-[#F7F5EE] px-5 py-2.5 text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity shadow-sm"
              data-testid="button-nav-cta"
            >
              Meet my crew →
            </a>
          </div>
        )}
      </div>
    </nav>
  );
}
