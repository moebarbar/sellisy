import type { ReactNode } from "react";
import { CrewAvatar } from "@/components/crew/CrewAvatar";
import { CREW_BY_ID, type CrewId } from "@/components/crew/crew-data";

/**
 * DNA v2.0 Empty State — greeted by a poke-able member of The Governor's Crew
 * on a soft pastel-washed Archival Paper card.
 */
export function CrewEmptyState({
  eyebrow,
  title,
  description,
  action,
  crewId = "governor",
  accent: _accent,
  expression: _expression,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  crewId?: CrewId;
  /** Kept for backwards compatibility with existing callers */
  accent?: string;
  expression?: "happy" | "wink" | "dead" | "flat";
}) {
  const member = CREW_BY_ID[crewId] ?? CREW_BY_ID.governor;

  return (
    <div
      className={`${member.washClass} relative overflow-hidden rounded-2xl border border-card-border bg-card px-6 py-12 text-center`}
      data-testid="crew-empty-state"
    >
      <div className="relative z-10 flex flex-col items-center">
        <CrewAvatar id={member.id} size={78} pokeable showStatusDot className="mb-4" />
        {eyebrow && <span className="d-eyebrow mb-1.5 block">{eyebrow}</span>}
        <h3 className="s-font-display text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
          {title}
        </h3>
        {description && (
          <p className="mt-2 max-w-md text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}
        {action && <div className="mt-6">{action}</div>}
      </div>
    </div>
  );
}
