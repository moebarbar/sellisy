import { useState } from "react";
import { CREW_MEMBERS, type CrewId, type CrewMember } from "./crew-data";
import { CrewAvatar } from "./CrewAvatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface CrewOrgMapProps {
  onSelectMember?: (member: CrewMember) => void;
  selectedId?: CrewId | null;
  className?: string;
}

/**
 * Visual Crew Org Chart — The Governor at the top with clean dotted lines
 * connecting down to all 7 specialists. Clicking or poking any member selects
 * them and shows a live witty quote.
 */
export function CrewOrgMap({ onSelectMember, selectedId, className }: CrewOrgMapProps) {
  const governor = CREW_MEMBERS[0];
  const specialists = CREW_MEMBERS.slice(1);
  const [activeNote, setActiveNote] = useState<string>(governor.pokeLines[0]);
  const [activeSpeaker, setActiveSpeaker] = useState<string>(governor.label);

  const handleSelect = (m: CrewMember, line?: string) => {
    setActiveSpeaker(m.label);
    setActiveNote(line ?? m.pokeLines[0]);
    onSelectMember?.(m);
  };

  return (
    <div
      className={cn(
        "s-wash-yellow rounded-2xl border border-card-border bg-card p-6 sm:p-7",
        className,
      )}
      data-testid="crew-org-map"
    >
      {/* Top Lead Node */}
      <div className="flex flex-col items-center text-center">
        <CrewAvatar
          id="governor"
          size={76}
          pokeable
          showStatusDot
          onPoke={(line) => handleSelect(governor, line)}
        />
        <h2 className="s-font-display mt-3 text-2xl font-extrabold">
          The Governor &amp; Your Economy Crew
        </h2>
        <p className="mt-1 max-w-lg text-xs sm:text-sm text-muted-foreground">
          The Governor leads your 7 specialists. Click or poke anyone below to see what they handle inside your store.
        </p>
        <div
          key={`${activeSpeaker}-${activeNote}`}
          className="s-bubble-in mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs"
        >
          <span className="font-bold text-foreground">{activeSpeaker}:</span>
          <span className="text-muted-foreground">“{activeNote}”</span>
        </div>
      </div>

      {/* Dotted connector bar */}
      <div className="my-5 flex items-center justify-center" aria-hidden="true">
        <div className="h-5 w-px border-l-2 border-dashed border-foreground/25" />
      </div>
      <div className="mx-auto mb-5 hidden max-w-4xl border-t-2 border-dashed border-foreground/20 sm:block" aria-hidden="true" />

      {/* 7 Specialists Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {specialists.map((m) => {
          const isSelected = selectedId === m.id;
          const isLive = m.status === "LIVE" || m.status === "SUBLEVELS LIVE";
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelect(m)}
              className={cn(
                "group flex flex-col items-center rounded-xl border p-3 text-center transition-all duration-200 hover:-translate-y-0.5",
                isSelected
                  ? "border-foreground bg-accent/80 shadow-sm"
                  : "border-border/80 bg-card/90 hover:border-foreground/40",
              )}
              data-testid={`org-node-${m.id}`}
            >
              <CrewAvatar
                id={m.id}
                size={52}
                showStatusDot
                className="group-hover:scale-105 transition-transform"
              />
              <span className="s-font-display mt-2 text-sm font-bold leading-tight text-foreground">
                {m.label}
              </span>
              <span className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
                {m.role}
              </span>
              <Badge
                variant="secondary"
                className={cn(
                  "mt-2 font-mono text-[9px] px-1.5 py-0 border-0",
                  isLive
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : m.status === "NEXT"
                      ? "bg-violet-500/15 text-violet-700 dark:text-violet-300"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {m.status}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
}
