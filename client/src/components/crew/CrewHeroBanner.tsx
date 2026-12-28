import { useState } from "react";
import { CREW_BY_ID, type CrewId } from "./crew-data";
import { CrewAvatar } from "./CrewAvatar";
import { cn } from "@/lib/utils";

interface CrewHeroBannerProps {
  eyebrow: string;
  headline: string;
  subtext: string;
  actions?: React.ReactNode;
  featuredCrew?: CrewId[];
  defaultBubble?: { speaker: string; text: string };
  className?: string;
}

const DEFAULT_FEATURED: CrewId[] = ["support", "finder", "offers", "sublevels"];

/**
 * Signature DNA v2.0 Hero Banner — The Governor at his emerald-lamp desk
 * flanked by interactive, poke-able crew portraits with live speech bubbles.
 */
export function CrewHeroBanner({
  eyebrow,
  headline,
  subtext,
  actions,
  featuredCrew = DEFAULT_FEATURED,
  defaultBubble = {
    speaker: "The Governor",
    text: "Your economy grew while you slept.",
  },
  className,
}: CrewHeroBannerProps) {
  const [bubble, setBubble] = useState(defaultBubble);
  const [bubbleKey, setBubbleKey] = useState(0);
  const [hasPoked, setHasPoked] = useState(false);

  const handlePoke = (id: CrewId, line: string) => {
    setHasPoked(true);
    setBubble({ speaker: CREW_BY_ID[id].label, text: line });
    setBubbleKey((k) => k + 1);
  };

  return (
    <section
      className={cn(
        "s-wash-yellow relative overflow-hidden rounded-2xl border border-card-border bg-card px-6 py-6 sm:px-8 sm:py-7",
        className,
      )}
      data-testid="crew-hero-banner"
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
        {/* Left copy & actions */}
        <div className="lg:col-span-6 space-y-3.5 relative z-10">
          <p className="d-eyebrow">{eyebrow}</p>
          <h1 className="s-font-display text-3xl sm:text-4xl font-extrabold leading-[1.02] text-foreground">
            {headline}
          </h1>
          <p className="text-sm sm:text-[15px] text-muted-foreground max-w-lg leading-relaxed">
            {subtext}
          </p>
          {actions && <div className="flex flex-wrap items-center gap-2.5 pt-1">{actions}</div>}
        </div>

        {/* Right interactive Governor Desk + poke-able Crew stage */}
        <div className="lg:col-span-6 relative flex flex-col items-center justify-center">
          {/* Dynamic Speech Bubble */}
          <div className="mb-2 flex w-full items-center justify-between gap-2 px-1">
            <span className="font-mono text-[11px] text-muted-foreground bg-card/85 border border-border rounded-full px-2.5 py-0.5">
              {hasPoked ? "Nice poke — try another" : "Psst, poke them"}
            </span>
            <div
              key={bubbleKey}
              className="s-bubble-in max-w-[280px] rounded-2xl border-[1.5px] border-[#141416] bg-white px-3.5 py-2 text-xs text-[#141416] shadow-[0_3px_0_#141416]"
            >
              <span className="font-bold">{bubble.speaker}: </span>
              <span>{bubble.text}</span>
            </div>
          </div>

          <div className="relative flex w-full max-w-[460px] items-center justify-center">
            {/* Left flank crew avatars */}
            <div className="flex flex-col gap-3 -mr-3 z-20">
              {featuredCrew.slice(0, 2).map((cid) => (
                <div key={cid} className="flex flex-col items-center">
                  <CrewAvatar
                    id={cid}
                    size={54}
                    pokeable
                    showStatusDot
                    onPoke={(line) => handlePoke(cid, line)}
                  />
                </div>
              ))}
            </div>

            {/* Center Governor Desk illustration */}
            <button
              type="button"
              onClick={() => {
                const lines = CREW_BY_ID.governor.pokeLines;
                const next = lines[(bubbleKey + 1) % lines.length];
                handlePoke("governor", next);
              }}
              title="Poke The Governor"
              className="group relative z-10 overflow-hidden rounded-2xl border border-card-border/70 bg-[#FFFDF5] transition-transform duration-200 hover:scale-[1.015] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <img
                src="/crew/governor-desk.jpg"
                alt="The Governor at his desk with emerald banker's lamp and ticking $19 to $367 receipt"
                className="h-44 sm:h-48 w-auto object-contain"
              />
            </button>

            {/* Right flank crew avatars */}
            <div className="flex flex-col gap-3 -ml-3 z-20">
              {featuredCrew.slice(2, 4).map((cid) => (
                <div key={cid} className="flex flex-col items-center">
                  <CrewAvatar
                    id={cid}
                    size={54}
                    pokeable
                    showStatusDot
                    onPoke={(line) => handlePoke(cid, line)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
