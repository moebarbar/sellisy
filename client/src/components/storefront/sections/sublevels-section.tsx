import { ArrowRight, FlaskConical, Layers, Play, Sparkles, Users } from "lucide-react";
import type { StorefrontSublevel, StorefrontTheme, ThemeColors } from "../theme-types";

interface SublevelsSectionProps {
  sublevels: StorefrontSublevel[];
  c: ThemeColors;
  theme: StorefrontTheme;
}

export function SublevelsSection({ sublevels, c, theme }: SublevelsSectionProps) {
  if (!sublevels || sublevels.length === 0) return null;

  return (
    <section
      id="sublevels"
      className={`mx-auto ${theme.layout.maxWidth} px-6 py-16 relative z-10`}
      style={{ scrollMarginTop: 80 }}
      data-testid="section-sublevels"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div>
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-3"
            style={{ background: c.badgeBg, border: `1px solid ${c.badgeBorder}`, color: c.accent }}
          >
            <Layers className="h-3 w-3" />
            Interactive Experiences
          </div>
          <h2
            className="text-2xl md:text-3xl font-bold"
            style={{ color: c.text, fontFamily: theme.typography.headingFamily }}
          >
            Interactive Sublevels
          </h2>
          <p className="text-sm mt-1.5 max-w-xl" style={{ color: c.textSecondary, fontFamily: theme.typography.bodyFamily }}>
            Learn by doing with guided levels, instant quizzes, and live feedback before you buy.
          </p>
        </div>
        <span
          className="text-xs font-medium px-3 py-1 rounded-full self-start sm:self-auto"
          style={{ color: c.textSecondary, background: c.bgAlt, border: `1px solid ${c.cardBorder}` }}
        >
          {sublevels.length} live {sublevels.length === 1 ? "experience" : "experiences"}
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {sublevels.map((sub) => (
          <div
            key={sub.id}
            className={`${theme.effects.cardClass} flex flex-col p-6`}
            data-testid={`card-sublevel-${sub.id}`}
          >
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold rounded-full"
                style={{ background: c.badgeBg, border: `1px solid ${c.badgeBorder}`, color: c.accent }}
              >
                <Layers className="h-3 w-3" />
                {sub.levelCount} {sub.levelCount === 1 ? "Level" : "Levels"}
              </span>
              {sub.hasLab && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-full"
                  style={{ background: c.bgAlt, border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}
                >
                  <FlaskConical className="h-3 w-3" />
                  AI-Reviewed Lab
                </span>
              )}
              {sub.hasPlayground && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-full"
                  style={{ background: c.bgAlt, border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}
                >
                  <Sparkles className="h-3 w-3" />
                  Playground
                </span>
              )}
            </div>

            <h3
              className="text-lg font-bold mb-2"
              style={{ color: c.text, fontFamily: theme.typography.headingFamily }}
            >
              {sub.title}
            </h3>

            {sub.description && (
              <p
                className="text-sm leading-relaxed line-clamp-3 mb-5"
                style={{ color: c.textSecondary, fontFamily: theme.typography.bodyFamily }}
              >
                {sub.description}
              </p>
            )}

            <div
              className="mt-auto pt-4 flex items-center justify-between gap-3"
              style={{ borderTop: `1px solid ${c.divider}` }}
            >
              {sub.playerCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: c.textTertiary }}>
                  <Users className="h-3.5 w-3.5" />
                  {sub.playerCount.toLocaleString()} {sub.playerCount === 1 ? "learner" : "learners"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: c.textTertiary }}>
                  <Play className="h-3 w-3" />
                  Free preview
                </span>
              )}
              <a
                href={`/play/${sub.id}`}
                className={`${theme.effects.buyBtnClass} inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold`}
                style={{ borderRadius: theme.layout.buttonBorderRadius }}
                data-testid={`link-sublevel-play-${sub.id}`}
              >
                Try Preview <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
