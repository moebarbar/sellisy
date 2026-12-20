import { z } from "zod";

// ─────────────────────────────── Sublevels ───────────────────────────────
// An interactive product: a ladder of levels. Each level is a list of blocks.
//
//   lesson      text to read
//   quiz        one multiple-choice question, graded by code (no AI cost)
//   lab         an open task the learner writes an answer to; the AI reviews
//               it against the creator's rubric
//   playground  the learner writes a prompt, sees an AI response to it, and
//               gets coaching toward the creator's goal ("AI inside the AI")
//
// Quizzes and labs GATE progress: a level unlocks only when every quiz and lab
// in the levels before it is done. Lessons and playgrounds never block.
//
// The full spec (answers, rubrics) stays on the server. The player receives
// toPublicSpec(), and all grading happens server-side. Note: an AI review
// tells the learner which rubric criteria they met, so the criteria become
// visible after a first attempt. Quiz answers are never sent.

const id = z.string().min(1).max(40);
const short = z.string().trim().min(1).max(300);
const long = z.string().trim().min(1).max(6000);

export const lessonBlock = z.object({ type: z.literal("lesson"), id, title: short, body: long });
export const quizBlock = z.object({
  type: z.literal("quiz"), id, question: short.max(600),
  options: z.array(short).min(2).max(6),
  answerIndex: z.number().int().min(0),
  explanation: z.string().trim().max(1000).default(""),
}).refine((q) => q.answerIndex < q.options.length, { message: "answerIndex is out of range" });
export const labBlock = z.object({
  type: z.literal("lab"), id, task: long.max(2000),
  rubric: z.array(short).min(1).max(8),
  hint: z.string().trim().max(1000).default(""),
});
export const playgroundBlock = z.object({
  type: z.literal("playground"), id, instructions: long.max(2000), goal: short.max(600),
});

export const sublevelBlock = z.union([lessonBlock, quizBlock, labBlock, playgroundBlock]);
export const sublevelLevel = z.object({
  id, title: short, summary: z.string().trim().max(600).default(""),
  blocks: z.array(sublevelBlock).min(1).max(10),
});
export const sublevelSpec = z.object({ levels: z.array(sublevelLevel).min(1).max(20) }).superRefine((spec, ctx) => {
  const seen = new Set<string>();
  for (const level of spec.levels) for (const b of level.blocks) {
    if (seen.has(b.id)) ctx.addIssue({ code: "custom", message: `Duplicate block id: ${b.id}` });
    seen.add(b.id);
  }
});

export type SublevelBlock = z.infer<typeof sublevelBlock>;
export type SublevelSpec = z.infer<typeof sublevelSpec>;

/** Score (0-100) a lab review must reach to pass. */
export const LAB_PASS_SCORE = 70;

export const isGating = (b: { type: string }) => b.type === "quiz" || b.type === "lab";

// ── What the player receives: no answers, no rubrics ─────────────────────

export type PublicBlock =
  | { type: "lesson"; id: string; title: string; body: string }
  | { type: "quiz"; id: string; question: string; options: string[] }
  | { type: "lab"; id: string; task: string; hint: string }
  | { type: "playground"; id: string; instructions: string; goal: string };

export interface PublicSpec { levels: { id: string; title: string; summary: string; blocks: PublicBlock[] }[] }

export function toPublicSpec(spec: SublevelSpec): PublicSpec {
  return {
    levels: spec.levels.map((l) => ({
      id: l.id, title: l.title, summary: l.summary,
      blocks: l.blocks.map((b): PublicBlock => {
        switch (b.type) {
          case "lesson": return { type: "lesson", id: b.id, title: b.title, body: b.body };
          case "quiz": return { type: "quiz", id: b.id, question: b.question, options: b.options };
          case "lab": return { type: "lab", id: b.id, task: b.task, hint: b.hint };
          case "playground": return { type: "playground", id: b.id, instructions: b.instructions, goal: b.goal };
        }
      }),
    })),
  };
}

// ── Progress rules (pure, shared by server and player) ───────────────────

export function findBlock(spec: SublevelSpec, blockId: string): { levelIndex: number; block: SublevelBlock } | null {
  for (let i = 0; i < spec.levels.length; i++) {
    const block = spec.levels[i].blocks.find((b) => b.id === blockId);
    if (block) return { levelIndex: i, block };
  }
  return null;
}

type Shape = { levels: { blocks: { id: string; type: string }[] }[] };

export function isLevelComplete(spec: Shape, levelIndex: number, completed: ReadonlySet<string>): boolean {
  return spec.levels[levelIndex].blocks.filter(isGating).every((b) => completed.has(b.id));
}

/** A level is open when every level before it is complete. Level 0 is always open. */
export function isLevelUnlocked(spec: Shape, levelIndex: number, completed: ReadonlySet<string>): boolean {
  for (let i = 0; i < levelIndex; i++) if (!isLevelComplete(spec, i, completed)) return false;
  return true;
}

export function isSublevelComplete(spec: Shape, completed: ReadonlySet<string>): boolean {
  return spec.levels.every((_, i) => isLevelComplete(spec, i, completed));
}

/** Percent of gating blocks done, 0-100. */
export function progressPercent(spec: Shape, completed: ReadonlySet<string>): number {
  const gating = spec.levels.flatMap((l) => l.blocks.filter(isGating));
  if (gating.length === 0) return 100;
  return Math.round((gating.filter((b) => completed.has(b.id)).length / gating.length) * 100);
}
