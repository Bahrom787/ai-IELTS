import { describe, expect, it } from "vitest";

import { locateErrors, splitBySpans } from "./error-spans";

describe("locateErrors", () => {
  const text = "People is happy. The people is also busy. Peoples is wrong.";

  it("finds errors and gives distinct occurrences to repeated originals", () => {
    const spans = locateErrors(text, ["is happy", "is", "is"]);
    expect(spans.map((s) => text.slice(s.start, s.end))).toEqual(["is happy", "is", "is"]);
    // no overlaps
    for (let i = 1; i < spans.length; i++) expect(spans[i].start).toBeGreaterThanOrEqual(spans[i - 1].end);
  });

  it("falls back to case-insensitive search and skips missing text", () => {
    const spans = locateErrors(text, ["THE PEOPLE", "nonexistent", ""]);
    expect(spans).toHaveLength(1);
    expect(spans[0].index).toBe(0);
    expect(text.slice(spans[0].start, spans[0].end)).toBe("The people");
  });

  it("splits text into segments that rebuild the original", () => {
    const spans = locateErrors(text, ["Peoples", "People is"]);
    const segs = splitBySpans(text, spans);
    expect(segs.map((s) => s.text).join("")).toBe(text);
    expect(segs.filter((s) => s.index !== null).map((s) => s.index)).toEqual([1, 0]);
  });

  it("returns a single plain segment without errors", () => {
    expect(splitBySpans("abc", [])).toEqual([{ text: "abc", start: 0, end: 3, index: null }]);
  });
});
