import { describe, expect, it } from "vitest";

import { describeAnswer, isAnswered, splitGap, toAnswerMap } from "./question-utils";

describe("splitGap", () => {
  it("splits at the first gap", () => {
    expect(splitGap("Surname: ____")).toEqual({ before: "Surname: ", after: "", hasGap: true });
    expect(splitGap("Length of course: ____ weeks")).toEqual({ before: "Length of course: ", after: " weeks", hasGap: true });
  });
  it("handles a gap glued to a symbol and longer underscores", () => {
    expect(splitGap("Fee to pay: £____")).toEqual({ before: "Fee to pay: £", after: "", hasGap: true });
    expect(splitGap("A ______ B ____ C")).toEqual({ before: "A ", after: " B ____ C", hasGap: true });
  });
  it("reports texts without a gap", () => {
    expect(splitGap("No gap here")).toEqual({ before: "No gap here", after: "", hasGap: false });
    expect(splitGap("single _ underscore").hasGap).toBe(false);
  });
});

describe("answers", () => {
  it("detects answered questions ignoring whitespace", () => {
    expect(isAnswered({ "1": " B " }, 1)).toBe(true);
    expect(isAnswered({ "1": "   " }, 1)).toBe(false);
    expect(isAnswered({}, 2)).toBe(false);
  });
  it("normalises stored answers", () => {
    expect(toAnswerMap({ "1": "A", "2": 5, "3": null, "4": ["x"] })).toEqual({ "1": "A", "2": "5" });
    expect(toAnswerMap(null)).toEqual({});
  });
  it("describes option answers", () => {
    const info = {
      question: { number: 1, text: "Q", options: [{ key: "B", text: "gloves" }] },
      group: { type: "multiple_choice" as const, instructions: "", questions: [] },
      type: "multiple_choice" as const,
      part: 1,
    };
    expect(describeAnswer("B", info)).toBe("B — gloves");
    expect(describeAnswer("free text", info)).toBe("free text");
    expect(describeAnswer("", info)).toBe("");
  });
});
