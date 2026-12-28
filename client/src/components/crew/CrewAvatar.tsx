import { useState } from "react";
import { cn } from "@/lib/utils";
import { CREW_BY_ID, type CrewId } from "./crew-data";

interface CrewAvatarProps {
  id: CrewId;
  size?: number;
  pokeable?: boolean;
  showStatusDot?: boolean;
  statusColor?: string;
  onPoke?: (line: string) => void;
  className?: string;
  ringWidth?: number;
}

export function CrewAvatar({
  id,
  size = 44,
  pokeable = false,
  showStatusDot = false,
  statusColor,
  onPoke,
  className,
  ringWidth = 2,
}: CrewAvatarProps) {
  const member = CREW_BY_ID[id];
  const [bouncing, setBouncing] = useState(false);
  const [pokeIndex, setPokeIndex] = useState(0);

  const triggerPoke = () => {
    if (!pokeable && !onPoke) return;
    setBouncing(false);
    requestAnimationFrame(() => setBouncing(true));
    const line = member.pokeLines[pokeIndex % member.pokeLines.length];
    setPokeIndex((i) => i + 1);
    onPoke?.(line);
    window.setTimeout(() => setBouncing(false), 450);
  };

  const dotColor =
    statusColor ??
    (member.status === "LIVE" || member.status === "SUBLEVELS LIVE"
      ? "#128048"
      : member.status === "NEXT"
        ? "#7B5CFF"
        : "#9CA3AF");

  const inner = (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full select-none transition-transform duration-200",
        (pokeable || onPoke) && "cursor-pointer hover:scale-105 active:scale-95",
        bouncing && "s-poke-active",
        className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: member.ringBg,
        boxShadow: `0 0 0 ${ringWidth}px #141416`,
      }}
    >
      <img
        src={member.avatar}
        alt={`${member.label} — ${member.title}`}
        width={size}
        height={size}
        loading="lazy"
        className="h-full w-full rounded-full object-cover"
      />
      {showStatusDot && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 block rounded-full border-2 border-card"
          style={{
            width: Math.max(10, Math.round(size * 0.24)),
            height: Math.max(10, Math.round(size * 0.24)),
            backgroundColor: dotColor,
          }}
        />
      )}
    </span>
  );

  if (pokeable || onPoke) {
    return (
      <button
        type="button"
        onClick={triggerPoke}
        title={`Poke ${member.label}`}
        aria-label={`Poke ${member.label} (${member.title})`}
        className="inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {inner}
      </button>
    );
  }

  return inner;
}
