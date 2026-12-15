import { describe, expect, it } from "vitest";

import { errorDetails, formatLoc } from "./errors";

describe("formatLoc", () => {
  it("builds a readable path", () => {
    expect(formatLoc(["body", "data", "sections", 0, "question_groups", 1, "questions"])).toBe("data.sections[0].question_groups[1].questions");
    expect(formatLoc(["body"])).toBe("");
    expect(formatLoc(null)).toBe("");
  });
});

describe("errorDetails", () => {
  it("lists every pydantic error", () => {
    const body = {
      detail: [
        { loc: ["body", "slug"], msg: "String should match pattern" },
        { loc: ["body"], msg: "Value error, Q3: gap_fill text must contain '____'" },
      ],
    };
    expect(errorDetails(422, body)).toEqual(["slug: String should match pattern", "Q3: gap_fill text must contain '____'"]);
  });
  it("handles string details and fallbacks", () => {
    expect(errorDetails(409, { detail: "Slug already exists" })).toEqual(["Slug already exists"]);
    expect(errorDetails(409, null)).toEqual(["Материал с таким slug уже существует"]);
    expect(errorDetails(502, "<html>bad gateway</html>")).toEqual(["Ошибка сервера, попробуйте ещё раз"]);
    expect(errorDetails(400, "Plain text problem")).toEqual(["Plain text problem"]);
    expect(errorDetails(500, "")).toEqual(["Ошибка сервера, попробуйте ещё раз"]);
  });
});
