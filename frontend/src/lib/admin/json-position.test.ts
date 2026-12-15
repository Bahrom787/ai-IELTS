import { describe, expect, it } from "vitest";

import { jsonErrorPosition, lineColumnAt } from "./json-position";

const text = '{\n  "a": 1,\n}';

describe("jsonErrorPosition", () => {
  it("reads V8 messages", () => {
    expect(jsonErrorPosition("Expected double-quoted property name in JSON at position 12 (line 3 column 1)", text)).toEqual({ line: 3, column: 1, offset: 12 });
  });
  it("reads Firefox messages", () => {
    expect(jsonErrorPosition("JSON.parse: expected double-quoted property name at line 3 column 1 of the JSON data", text)).toEqual({
      line: 3,
      column: 1,
      offset: 12,
    });
  });
  it("falls back to a bare position", () => {
    expect(jsonErrorPosition("Unexpected token } in JSON at position 12", text)).toEqual({ line: 3, column: 1, offset: 12 });
  });
  it("returns null without a position", () => {
    expect(jsonErrorPosition("JSON Parse error: Expected '}'", text)).toBeNull();
  });
});

describe("lineColumnAt", () => {
  it("is 1-based", () => {
    expect(lineColumnAt("ab\ncd", 0)).toEqual({ line: 1, column: 1 });
    expect(lineColumnAt("ab\ncd", 4)).toEqual({ line: 2, column: 2 });
  });
});
