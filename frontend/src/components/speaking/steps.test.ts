import { describe, expect, it } from "vitest";

import type { SpeakingTopic } from "@/lib/types";

import { buildSteps, firstPending, responsesByKey, stepKey } from "./steps";

const topic: SpeakingTopic = {
  id: "t",
  kind: "speaking",
  slug: "t",
  title: "T",
  module: "both",
  description: "",
  difficulty: "easy",
  part1: { topic: "Cooking", questions: ["Do you cook?", "Who cooks?"] },
  part2: { topic: "A special meal", cue_card: "Describe a meal.", bullets: ["where"], preparation_seconds: 60, speaking_seconds: 120 },
  part3: { topic: "Food culture", questions: ["Why share meals?"] },
};

describe("speaking steps", () => {
  it("orders parts and sets limits", () => {
    const s = buildSteps(topic);
    expect(s.map((x) => stepKey(x.part, x.index))).toEqual(["1-0", "1-1", "2-0", "3-0"]);
    expect(s.map((x) => x.maxSeconds)).toEqual([45, 45, 120, 60]);
    expect(s[2].prepSeconds).toBe(60);
    expect(s.filter((x) => x.firstOfPart).length).toBe(3);
    expect(s[0].spoken).toContain("cooking");
    expect(s[1].spoken).toBe("Who cooks?");
  });

  it("finds the first unanswered question from stored responses", () => {
    const steps = buildSteps(topic);
    const done = responsesByKey({ responses: [{ part: 1, question_index: 0 }, { part: 1, question_index: 1 }] });
    expect(Object.keys(done)).toEqual(["1-0", "1-1"]);
    expect(firstPending(steps, done)).toBe(2);
    expect(firstPending(steps, {})).toBe(0);
    expect(responsesByKey(null)).toEqual({});
    expect(responsesByKey({ responses: "x" })).toEqual({});
  });
});
