import { describe, expect, it } from "vitest";

import type { AttemptSummary, MockExam } from "@/lib/types";

import { mockParts, nextPart, partHref, pickChild, resultLinks } from "./mock-parts";

const mock: MockExam = {
  id: "m1",
  kind: "mock",
  slug: "m",
  title: "Mock",
  module: "academic",
  description: "",
  parts: {
    listening: { id: "L", title: "L test" },
    reading: { id: "R", title: "R test" },
    writing_task1: { id: "W1", title: "Chart" },
    writing_task2: { id: "W2", title: "Essay" },
    speaking: { id: "S", title: "Topic" },
  },
};

function child(p: Partial<AttemptSummary> & Pick<AttemptSummary, "id" | "kind" | "content_id" | "status">): AttemptSummary {
  return {
    content_title: "",
    module: "academic",
    mode: "exam",
    score: null,
    max_score: null,
    band: null,
    parent_id: "PA",
    started_at: "2026-01-01T10:00:00Z",
    submitted_at: null,
    time_spent_seconds: 0,
    ...p,
  };
}

describe("mock parts", () => {
  const children = [
    child({ id: "c1", kind: "listening", content_id: "L", status: "completed", band: 7 }),
    child({ id: "c2", kind: "writing", content_id: "W2", status: "evaluating" }),
    child({ id: "c3", kind: "writing", content_id: "W1", status: "in_progress" }),
  ];

  it("tells writing tasks apart by content id and builds hrefs", () => {
    const parts = mockParts(mock, children, "PA");
    expect(parts.map((p) => [p.key, p.state])).toEqual([
      ["listening", "completed"],
      ["reading", "not_started"],
      ["writing_task1", "in_progress"],
      ["writing_task2", "evaluating"],
      ["speaking", "not_started"],
    ]);
    expect(parts[0].href).toBe("/results/c1");
    expect(parts[1].href).toBe("/reading/R?mock=PA&mode=exam");
    expect(parts[2].href).toBe("/writing/W1?attempt=c3&mock=PA");
    expect(nextPart(parts)?.key).toBe("reading");
    expect(resultLinks(parts)).toEqual({ listening: "/results/c1", reading: undefined, writing: "/results/c2", speaking: undefined });
  });

  it("prefers finished attempts, then the newest", () => {
    const list = [
      child({ id: "old", kind: "reading", content_id: "R", status: "in_progress", started_at: "2026-01-01T09:00:00Z" }),
      child({ id: "new", kind: "reading", content_id: "R", status: "in_progress", started_at: "2026-01-01T11:00:00Z" }),
      child({ id: "done", kind: "reading", content_id: "R", status: "completed", started_at: "2026-01-01T08:00:00Z" }),
    ];
    expect(pickChild(list, "reading", "R")?.id).toBe("done");
    expect(pickChild(list.slice(0, 2), "reading", "R")?.id).toBe("new");
    expect(pickChild(list, "listening", "R")).toBeNull();
    expect(partHref("speaking", "S", "PA", null)).toBe("/speaking/S?mock=PA&mode=exam");
  });
});
