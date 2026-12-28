const ITEMS = [
  "0% PLATFORM FEES — KEEP 100%",
  "SUBLEVELS: ALIVE INTERACTIVE PRODUCTS",
  "SHARED CUSTOMER MEMORY",
  "HARD MONTHLY AI BUDGET CAPS",
  "200+ DONE-FOR-YOU VAULT",
  "UNLIMITED MULTI-STOREFRONT",
  "APPROVAL RAILS ON EVERY MOVE",
];

export function TickerBar() {
  return (
    <div
      className="s-obsidian-card border-y border-white/10 py-3.5 overflow-hidden"
      data-testid="section-ticker"
    >
      <div className="s-ticker-track flex w-max items-center gap-8 font-mono text-xs uppercase tracking-[0.16em] text-[#F7F5EE]">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex items-center gap-8 px-4" aria-hidden={dup === 1}>
            {ITEMS.map((item, idx) => (
              <span key={`${dup}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
                <span>{item}</span>
                <span className="text-[#F5E642]">★</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
