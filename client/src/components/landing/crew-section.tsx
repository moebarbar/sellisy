import { useState } from "react";
import { CREW_MEMBERS, type CrewId } from "@/components/crew/crew-data";
import { CrewAvatar } from "@/components/crew/CrewAvatar";
import { CrewOrgMap } from "@/components/crew/CrewOrgMap";
import { Badge } from "@/components/ui/badge";

const LOOP_STEPS = [
  { n: "01", crew: "Finder · Campaigns", verb: "Find", text: "Bring high-intent buyers from search, Pinterest, affiliates, and launches.", highlight: false },
  { n: "02", crew: "Sublevels · Offers", verb: "Sell", text: "Deliver alive interactive products buyers finish — not static files anyone can prompt.", highlight: false },
  { n: "03", crew: "Support · Reputation", verb: "Look after", text: "Answer every question 24/7 inside your portal and reply to reviews in your voice.", highlight: false },
  { n: "04", crew: "Growth · Offers", verb: "Bring back", text: "Write personal notes at the right moment with the exact next product that fits.", highlight: true },
  { n: "05", crew: "The Governor", verb: "Prove it", text: "Track value per customer, repeat rate, and exact agent-earned ROI on one scoreboard.", highlight: false },
];

export function CrewSection() {
  const [selected, setSelected] = useState<CrewId | null>(null);

  return (
    <section id="crew" className="py-20 sm:py-24 border-b border-[#141416]/10" data-testid="section-crew">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 space-y-14">
        {/* Heading */}
        <div className="max-w-2xl space-y-3">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#55524A]">
            THE GOVERNOR &amp; YOUR ECONOMY CREW
          </p>
          <h2 className="s-font-display text-4xl sm:text-5xl font-extrabold leading-[1] text-[#141416]">
            Eight specialists. One job: grow your economy.
          </h2>
          <p className="text-base sm:text-lg text-[#3D3A34] leading-relaxed">
            The Governor leads the crew. Every specialist owns one stage of a customer&apos;s lifetime — and every single one reads from shared Customer Memory.
          </p>
        </div>

        {/* Interactive Org Map */}
        <CrewOrgMap selectedId={selected} onSelectMember={(m) => setSelected(m.id)} />

        {/* 8 Pastel-Washed Specialist Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CREW_MEMBERS.map((m) => {
            const isLive = m.status === "LIVE" || m.status === "SUBLEVELS LIVE";
            return (
              <article
                key={m.id}
                className={`${m.washClass} rounded-2xl border border-[#141416]/12 bg-white p-5 flex flex-col gap-3 transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${
                  selected === m.id ? "ring-2 ring-[#141416]" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <CrewAvatar id={m.id} size={56} pokeable showStatusDot ringWidth={2} />
                  <Badge
                    variant="secondary"
                    className={`font-mono text-[10px] border-0 ${
                      isLive
                        ? "bg-emerald-500/15 text-emerald-800"
                        : m.status === "NEXT"
                          ? "bg-violet-500/15 text-violet-800"
                          : "bg-black/5 text-[#55524A]"
                    }`}
                  >
                    {m.status}
                  </Badge>
                </div>
                <div>
                  <h3 className="s-font-display text-xl font-extrabold text-[#141416] leading-tight">
                    {m.label}
                  </h3>
                  <p className="text-xs font-semibold text-[#55524A]">{m.role}</p>
                </div>
                <p className="text-xs sm:text-[13px] text-[#3D3A34] leading-relaxed flex-1">
                  {m.description}
                </p>
                <p className="pt-2.5 border-t border-dashed border-[#141416]/15 font-mono text-[11px] text-[#55524A]">
                  {m.cadence}
                </p>
              </article>
            );
          })}
        </div>

        {/* The 5-Step Lifelong Customer Flywheel */}
        <div id="loop" className="space-y-6 pt-4">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#55524A]">
              ONE CUSTOMER · A LIFETIME OF INCOME
            </p>
            <h3 className="s-font-display text-3xl sm:text-4xl font-extrabold text-[#141416]">
              Most platforms stop at step 2. Your crew runs all five.
            </h3>
          </div>

          <ol className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {LOOP_STEPS.map((s) => (
              <li
                key={s.n}
                className={`rounded-2xl border p-5 flex flex-col gap-2 ${
                  s.highlight
                    ? "bg-[#F5E642] border-[#141416] shadow-[4px_4px_0_#141416]"
                    : "bg-white border-[#141416]/12"
                }`}
              >
                <span className="font-mono text-[11px] text-[#55524A]">
                  {s.n} · {s.crew}
                </span>
                <span className="s-font-display text-3xl font-extrabold leading-none text-[#141416]">
                  {s.verb}
                </span>
                <span className="text-xs sm:text-[13px] text-[#3D3A34] leading-relaxed">
                  {s.text}
                </span>
              </li>
            ))}
          </ol>

          <div className="rounded-2xl bg-[#141416] px-6 py-4 text-[#F7F5EE] font-mono text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
            <span>Your economy = customers × lifetime value.</span>
            <span className="text-[#F5E642]">The crew compounds both sides.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
