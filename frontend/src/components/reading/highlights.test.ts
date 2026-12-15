import { describe, expect, it } from "vitest";

import { addRange, removeRangeAt, segmentText, sentenceAround, subtractRange, trimRange, wordCount } from "./highlights";

describe("highlight ranges", () => {
  it("merges overlapping and touching ranges", () => {
    let r = addRange([], { start: 10, end: 20 });
    r = addRange(r, { start: 15, end: 25 });
    expect(r).toEqual([{ start: 10, end: 25 }]);
    r = addRange(r, { start: 25, end: 30 });
    expect(r).toEqual([{ start: 10, end: 30 }]);
    r = addRange(r, { start: 0, end: 5 });
    expect(r).toEqual([
      { start: 0, end: 5 },
      { start: 10, end: 30 },
    ]);
  });

  it("accepts reversed ranges and ignores empty ones", () => {
    expect(addRange([], { start: 8, end: 3 })).toEqual([{ start: 3, end: 8 }]);
    expect(addRange([{ start: 1, end: 2 }], { start: 4, end: 4 })).toEqual([{ start: 1, end: 2 }]);
  });

  it("removes the range under a position", () => {
    const r = [
      { start: 0, end: 5 },
      { start: 10, end: 20 },
    ];
    expect(removeRangeAt(r, 12)).toEqual([{ start: 0, end: 5 }]);
    expect(removeRangeAt(r, 5)).toEqual(r);
  });

  it("subtracts a span, splitting ranges", () => {
    expect(subtractRange([{ start: 0, end: 10 }], { start: 3, end: 6 })).toEqual([
      { start: 0, end: 3 },
      { start: 6, end: 10 },
    ]);
  });

  it("segments text so that the pieces rebuild it", () => {
    const text = "The quick brown fox jumps.";
    const segs = segmentText(text, [
      { start: 4, end: 9 },
      { start: 16, end: 19 },
    ]);
    expect(segs.map((s) => s.text).join("")).toBe(text);
    expect(segs.filter((s) => s.marked).map((s) => s.text)).toEqual(["quick", "fox"]);
    expect(segmentText("", [])).toEqual([{ text: "", start: 0, end: 0, marked: false }]);
    expect(segmentText("abc", [{ start: 1, end: 99 }]).map((s) => s.text)).toEqual(["a", "bc"]);
  });

  it("trims whitespace and finds the sentence", () => {
    const text = "First one. The ice house was cold. Last!";
    expect(trimRange(text, 10, 15)).toEqual({ start: 11, end: 14 });
    expect(text.slice(11, 14)).toBe("The");
    const at = text.indexOf("ice");
    expect(sentenceAround(text, at, at + 3)).toBe("The ice house was cold.");
    expect(wordCount("  ice   house ")).toBe(2);
  });
});
