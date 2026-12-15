import { describe, expect, it } from "vitest";

import { countParagraphs, lengthLevel, parseDraft, pickDraft } from "./text-stats";

describe("writing text stats", () => {
  it("counts non-empty paragraphs", () => {
    expect(countParagraphs("")).toBe(0);
    expect(countParagraphs("One paragraph only.")).toBe(1);
    expect(countParagraphs("First.\n\nSecond one.\n   \n\nThird.\n")).toBe(3);
    expect(countParagraphs("Dear Sam,\nI am writing...")).toBe(2);
  });

  it("classifies length against the minimum", () => {
    expect(lengthLevel(0, 250)).toBe("empty");
    expect(lengthLevel(150, 250)).toBe("short");
    expect(lengthLevel(210, 250)).toBe("close");
    expect(lengthLevel(250, 250)).toBe("ok");
  });

  it("restores a local draft only when it adds something", () => {
    expect(pickDraft("server", null)).toEqual({ text: "server", restored: false });
    expect(pickDraft("server", { text: "server", savedAt: 1 })).toEqual({ text: "server", restored: false });
    expect(pickDraft("server", { text: "  ", savedAt: 1 })).toEqual({ text: "server", restored: false });
    expect(pickDraft("server", { text: "local longer", savedAt: 1 })).toEqual({ text: "local longer", restored: true });
  });

  it("parses stored drafts defensively", () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("not json")).toBeNull();
    expect(parseDraft('{"text":"hi"}')).toEqual({ text: "hi", savedAt: 0 });
    expect(parseDraft('{"text":5}')).toBeNull();
  });
});
