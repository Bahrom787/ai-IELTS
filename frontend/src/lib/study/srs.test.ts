import { describe, expect, it } from "vitest";

import { dueLabel, gradeForKey, isDue, parseTags, sessionStats, srsStatus } from "./srs";

describe("srsStatus", () => {
  it("classifies items", () => {
    expect(srsStatus({ repetitions: 0, mastered: false })).toBe("new");
    expect(srsStatus({ repetitions: 2, mastered: false })).toBe("learning");
    expect(srsStatus({ repetitions: 6, mastered: true })).toBe("mastered");
  });
});

describe("due", () => {
  const now = new Date(2026, 11, 14, 12, 0);
  it("detects due items", () => {
    expect(isDue({ due_at: new Date(2026, 11, 14, 11, 0).toISOString() }, now)).toBe(true);
    expect(isDue({ due_at: new Date(2026, 11, 15, 11, 0).toISOString() }, now)).toBe(false);
  });
  it("labels due dates", () => {
    expect(dueLabel({ due_at: new Date(2026, 11, 1).toISOString() }, now)).toBe("Повторить сейчас");
    expect(dueLabel({ due_at: new Date(2026, 11, 14, 18, 0).toISOString() }, now)).toBe("Сегодня");
    expect(dueLabel({ due_at: new Date(2026, 11, 15, 9, 0).toISOString() }, now)).toBe("Завтра");
    expect(dueLabel({ due_at: new Date(2026, 11, 19, 9, 0).toISOString() }, now)).toBe("Через 5 дней");
  });
});

describe("gradeForKey", () => {
  it("maps 1-4", () => {
    expect(gradeForKey("1")).toBe("again");
    expect(gradeForKey("4")).toBe("easy");
    expect(gradeForKey("5")).toBeNull();
  });
});

describe("sessionStats", () => {
  it("counts grades", () => {
    expect(sessionStats(["again", "good", "good", "easy"])).toEqual({ reviewed: 4, again: 1, hard: 0, good: 2, easy: 1, recall: 75 });
    expect(sessionStats([]).recall).toBe(0);
  });
});

describe("parseTags", () => {
  it("splits, trims, lowercases and de-duplicates", () => {
    expect(parseTags(" Environment, travel ,environment,, IELTS ")).toEqual(["environment", "travel", "ielts"]);
  });
});
