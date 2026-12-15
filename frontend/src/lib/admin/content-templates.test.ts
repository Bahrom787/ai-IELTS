import { describe, expect, it } from "vitest";

import { CONTENT_KINDS, contentTemplate, defaultModule, listeningSections, parseDataJson, slugify, SLUG_RE } from "./content-templates";

type Group = { type: string; questions: { number: number; text: string; answer: string[] }[] };

function groups(data: Record<string, unknown>, key: "sections" | "passages"): Group[] {
  return (data[key] as { question_groups: Group[] }[]).flatMap((b) => b.question_groups);
}

describe("content templates", () => {
  it("exist for every kind and are fresh copies", () => {
    for (const k of CONTENT_KINDS) {
      const a = contentTemplate(k);
      const b = contentTemplate(k);
      expect(a).toEqual(b);
      expect(a).not.toBe(b);
      expect(typeof a.description).toBe("string");
    }
  });
  it("number questions consecutively and use gaps in gap_fill", () => {
    for (const [kind, key] of [
      ["listening", "sections"],
      ["reading", "passages"],
    ] as const) {
      const gs = groups(contentTemplate(kind), key);
      const numbers = gs.flatMap((g) => g.questions.map((q) => q.number));
      expect(numbers).toEqual(numbers.map((_, i) => i + 1));
      for (const g of gs) {
        for (const q of g.questions) {
          expect(q.answer.length).toBeGreaterThan(0);
          if (g.type === "gap_fill") expect(q.text).toContain("____");
        }
      }
    }
  });
  it("mock template references valid slugs and has a concrete module", () => {
    const m = contentTemplate("mock");
    for (const k of ["listening", "reading", "writing_task1", "writing_task2", "speaking"]) expect(m[k]).toMatch(SLUG_RE);
    expect(defaultModule("mock")).not.toBe("both");
  });
});

describe("parseDataJson", () => {
  it("accepts objects only", () => {
    expect(parseDataJson('{"a": 1}')).toEqual({ ok: true, value: { a: 1 } });
    expect(parseDataJson("[1]").ok).toBe(false);
    expect(parseDataJson("").ok).toBe(false);
    const bad = parseDataJson("{a:1}");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toMatch(/Некорректный JSON/);
  });
});

describe("slugify", () => {
  it("makes kebab-case slugs", () => {
    expect(slugify("Academic Reading Test 3!")).toBe("academic-reading-test-3");
    expect(slugify("  Café  Society ")).toBe("cafe-society");
    expect(slugify("Тест")).toBe("");
  });
});

describe("listeningSections", () => {
  it("lists sections", () => {
    expect(listeningSections(contentTemplate("listening"))).toEqual([{ number: 1, title: "Part 1", audio_url: null }]);
    expect(listeningSections({})).toEqual([]);
  });
});
