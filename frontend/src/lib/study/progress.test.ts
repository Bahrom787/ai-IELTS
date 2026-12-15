import { describe, expect, it } from "vitest";

import { activityLevel, bandGap, fillActivity, pivotTimeline, roundHalf } from "./progress";

describe("pivotTimeline", () => {
  it("pivots and averages per day", () => {
    const rows = pivotTimeline([
      { date: "2026-12-01T10:00:00Z", kind: "reading", band: 6, attempt_id: "x" },
      { date: "2026-12-01T12:00:00Z", kind: "reading", band: 7, attempt_id: "x" },
      { date: "2026-12-01T12:00:00Z", kind: "writing", band: 5.5, attempt_id: "x" },
      { date: "2026-11-28T12:00:00Z", kind: "listening", band: 6.5, attempt_id: "x" },
    ]);
    expect(rows).toEqual([
      { date: "2026-11-28", listening: 6.5 },
      { date: "2026-12-01", reading: 6.5, writing: 5.5 },
    ]);
  });
});

describe("roundHalf", () => {
  it("rounds to 0.5", () => {
    expect(roundHalf(6.25)).toBe(6.5);
    expect(roundHalf(6.2)).toBe(6);
    expect(roundHalf(6.75)).toBe(7);
  });
});

describe("fillActivity", () => {
  it("fills missing days ending today", () => {
    const now = new Date(2026, 11, 14, 9);
    const out = fillActivity([{ date: "2026-12-13", minutes: 20, attempts: 1 }], 3, now);
    expect(out).toEqual([
      { date: "2026-12-12", minutes: 0, attempts: 0 },
      { date: "2026-12-13", minutes: 20, attempts: 1 },
      { date: "2026-12-14", minutes: 0, attempts: 0 },
    ]);
  });
});

describe("activityLevel", () => {
  it("buckets", () => {
    expect(activityLevel(0, 60)).toBe(0);
    expect(activityLevel(10, 60)).toBe(1);
    expect(activityLevel(30, 60)).toBe(2);
    expect(activityLevel(40, 60)).toBe(3);
    expect(activityLevel(60, 60)).toBe(4);
    expect(activityLevel(5, 0)).toBe(0);
  });
});

describe("bandGap", () => {
  it("computes remaining points", () => {
    expect(bandGap(6, 7)).toBe(1);
    expect(bandGap(7.5, 7)).toBe(0);
    expect(bandGap(null, 7)).toBeNull();
  });
});
