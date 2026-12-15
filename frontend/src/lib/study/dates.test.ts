import { describe, expect, it } from "vitest";

import { countLabel, daysUntil, describeCountdown, formatMinutes, formatRelative, greeting, parseISODate, pluralRu, toISODate, DAY_FORMS } from "./dates";

describe("parseISODate / toISODate", () => {
  it("parses a local calendar date", () => {
    const d = parseISODate("2026-12-20")!;
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(20);
    expect(toISODate(d)).toBe("2026-12-20");
  });
  it("rejects empty and invalid values", () => {
    expect(parseISODate(null)).toBeNull();
    expect(parseISODate("")).toBeNull();
    expect(parseISODate("20.12.2026")).toBeNull();
  });
});

describe("daysUntil", () => {
  const now = new Date(2026, 11, 14, 23, 30); // late evening must not shift the day count
  it("counts calendar days", () => {
    expect(daysUntil("2026-12-14", now)).toBe(0);
    expect(daysUntil("2026-12-15", now)).toBe(1);
    expect(daysUntil("2027-01-14", now)).toBe(31);
    expect(daysUntil("2026-12-01", now)).toBe(-13);
  });
  it("returns null without a date", () => {
    expect(daysUntil(null, now)).toBeNull();
  });
});

describe("pluralRu", () => {
  it.each([
    [1, "день"],
    [2, "дня"],
    [4, "дня"],
    [5, "дней"],
    [11, "дней"],
    [12, "дней"],
    [14, "дней"],
    [21, "день"],
    [22, "дня"],
    [25, "дней"],
    [101, "день"],
    [111, "дней"],
    [0, "дней"],
  ])("%i -> %s", (n, form) => {
    expect(pluralRu(n, DAY_FORMS)).toBe(form);
  });
  it("countLabel", () => {
    expect(countLabel(3, DAY_FORMS)).toBe("3 дня");
  });
});

describe("describeCountdown", () => {
  it("describes the countdown", () => {
    expect(describeCountdown(null)).toMatch(/не указана/);
    expect(describeCountdown(-1)).toMatch(/прошла/);
    expect(describeCountdown(0)).toBe("Экзамен сегодня");
    expect(describeCountdown(1)).toBe("Экзамен завтра");
    expect(describeCountdown(21)).toBe("До экзамена 21 день");
  });
});

describe("greeting", () => {
  it("depends on the hour", () => {
    expect(greeting(7)).toBe("Доброе утро");
    expect(greeting(13)).toBe("Добрый день");
    expect(greeting(19)).toBe("Добрый вечер");
    expect(greeting(2)).toBe("Доброй ночи");
    expect(greeting(23)).toBe("Доброй ночи");
  });
});

describe("formatRelative", () => {
  const now = new Date(2026, 11, 14, 12, 0);
  it("formats recent moments", () => {
    expect(formatRelative(new Date(2026, 11, 14, 11, 59, 40).toISOString(), now)).toBe("только что");
    expect(formatRelative(new Date(2026, 11, 14, 11, 55).toISOString(), now)).toBe("5 мин назад");
    expect(formatRelative(new Date(2026, 11, 14, 9, 0).toISOString(), now)).toBe("3 ч назад");
    expect(formatRelative(new Date(2026, 11, 13, 20, 0).toISOString(), now)).toBe("вчера");
    expect(formatRelative(new Date(2026, 11, 10, 20, 0).toISOString(), now)).toBe("4 дня назад");
  });
  it("handles missing values", () => {
    expect(formatRelative(null, now)).toBe("—");
    expect(formatRelative("nope", now)).toBe("—");
  });
});

describe("formatMinutes", () => {
  it("formats minutes", () => {
    expect(formatMinutes(45)).toBe("45 мин");
    expect(formatMinutes(120)).toBe("2 ч");
    expect(formatMinutes(135)).toBe("2 ч 15 мин");
    expect(formatMinutes(-5)).toBe("0 мин");
  });
});
