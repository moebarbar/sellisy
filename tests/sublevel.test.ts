import { describe, it, expect } from "vitest";
import {
  findBlock, isLevelComplete, isLevelUnlocked, isSublevelComplete, progressPercent, sublevelSpec, toPublicSpec,
} from "../shared/sublevel";

const spec = sublevelSpec.parse({
  levels: [
    { id: "l1", title: "Basics", blocks: [
      { type: "lesson", id: "a", title: "Intro", body: "Read this." },
      { type: "quiz", id: "q1", question: "2+2?", options: ["3", "4"], answerIndex: 1, explanation: "Math." },
    ]},
    { id: "l2", title: "Practice", blocks: [
      { type: "lab", id: "lab1", task: "Write a prompt.", rubric: ["Names the audience", "States the format"], hint: "Be specific." },
      { type: "playground", id: "p1", instructions: "Try it.", goal: "A clear prompt" },
    ]},
  ],
});

describe("sublevel spec", () => {
  it("rejects a quiz whose answer is out of range", () => {
    expect(sublevelSpec.safeParse({ levels: [{ id: "l", title: "t", blocks: [{ type: "quiz", id: "q", question: "?", options: ["a", "b"], answerIndex: 2 }] }] }).success).toBe(false);
  });
  it("rejects duplicate block ids", () => {
    const b = { type: "lesson", id: "same", title: "t", body: "b" };
    expect(sublevelSpec.safeParse({ levels: [{ id: "l", title: "t", blocks: [b, b] }] }).success).toBe(false);
  });
});

describe("toPublicSpec", () => {
  const json = JSON.stringify(toPublicSpec(spec));
  it("never ships quiz answers or explanations to the player", () => {
    expect(json).not.toContain("answerIndex");
    expect(json).not.toContain("Math.");
  });
  it("never ships the lab rubric", () => {
    expect(json).not.toContain("rubric");
    expect(json).not.toContain("Names the audience");
  });
  it("keeps what the player needs", () => {
    expect(json).toContain("Write a prompt.");
    expect(json).toContain("Be specific.");
  });
});

describe("progress rules", () => {
  const none = new Set<string>();
  it("level 1 is always open; level 2 is locked until level 1's quiz is done", () => {
    expect(isLevelUnlocked(spec, 0, none)).toBe(true);
    expect(isLevelUnlocked(spec, 1, none)).toBe(false);
    expect(isLevelUnlocked(spec, 1, new Set(["q1"]))).toBe(true);
  });
  it("lessons and playgrounds never block progress", () => {
    expect(isLevelComplete(spec, 0, new Set(["q1"]))).toBe(true);
    expect(isLevelComplete(spec, 1, new Set(["lab1"]))).toBe(true);
  });
  it("tracks completion and percent over quizzes and labs only", () => {
    expect(progressPercent(spec, none)).toBe(0);
    expect(progressPercent(spec, new Set(["q1"]))).toBe(50);
    expect(isSublevelComplete(spec, new Set(["q1"]))).toBe(false);
    expect(isSublevelComplete(spec, new Set(["q1", "lab1"]))).toBe(true);
  });
  it("finds a block and its level", () => {
    expect(findBlock(spec, "lab1")?.levelIndex).toBe(1);
    expect(findBlock(spec, "nope")).toBeNull();
  });
});

import { normalizeGenerated } from "../server/sublevels/ai";

describe("normalizeGenerated (AI draft → valid spec)", () => {
  const blank = { title: "", text: "", options: [] as string[], answerIndex: 0, explanation: "", rubric: [] as string[], hint: "", goal: "" };
  const draft = {
    title: "T", description: "D",
    levels: [
      { title: "One", summary: "", blocks: [
        { ...blank, type: "lesson" as const, title: "Intro", text: "Read." },
        { ...blank, type: "quiz" as const, text: "Pick", options: ["a", "b"], answerIndex: 1 },
        { ...blank, type: "quiz" as const, text: "Broken", options: ["a", "b"], answerIndex: 5 },   // dropped
        { ...blank, type: "lab" as const, text: "Do it", rubric: [] },                              // dropped: no rubric
        { ...blank, type: "lab" as const, text: "Do it right", rubric: ["Is specific"] },
        { ...blank, type: "lesson" as const, title: "Empty", text: "  " },                          // dropped: empty
      ]},
      { title: "Empty level", summary: "", blocks: [{ ...blank, type: "lesson" as const, text: "" }] }, // dropped
    ],
  };
  const out = normalizeGenerated(draft);

  it("drops unusable blocks and empty levels instead of failing", () => {
    expect(out.levels).toHaveLength(1);
    expect(out.levels[0].blocks.map((b) => b.type)).toEqual(["lesson", "quiz", "lab"]);
  });
  it("assigns unique ids to every block", () => {
    const ids = out.levels.flatMap((l) => l.blocks.map((b) => b.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
