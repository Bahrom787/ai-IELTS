import type { AttemptStatus, AttemptSummary, MockExam, Skill } from "@/lib/types";

export type MockPartKey = "listening" | "reading" | "writing_task1" | "writing_task2" | "speaking";
export type MockPartState = "not_started" | AttemptStatus;

export type MockPart = {
  key: MockPartKey;
  skill: Skill;
  label: string;
  minutes: string;
  contentId: string;
  title: string;
  child: AttemptSummary | null;
  state: MockPartState;
  /** Where the part's button leads: start, resume or the part's result. */
  href: string;
};

export const MOCK_PART_META: Record<MockPartKey, { skill: Skill; label: string; minutes: string }> = {
  listening: { skill: "listening", label: "Listening", minutes: "30 мин" },
  reading: { skill: "reading", label: "Reading", minutes: "60 мин" },
  writing_task1: { skill: "writing", label: "Writing Task 1", minutes: "20 мин" },
  writing_task2: { skill: "writing", label: "Writing Task 2", minutes: "40 мин" },
  speaking: { skill: "speaking", label: "Speaking", minutes: "11–14 мин" },
};

export const MOCK_PART_ORDER: MockPartKey[] = ["listening", "reading", "writing_task1", "writing_task2", "speaking"];

const PRIORITY: Record<AttemptStatus, number> = { completed: 0, evaluating: 1, failed: 2, in_progress: 3 };

/** The child attempt that represents a part: finished ones win over unfinished, newest first. */
export function pickChild(children: AttemptSummary[], skill: Skill, contentId: string): AttemptSummary | null {
  const list = children.filter((c) => c.kind === skill && c.content_id === contentId);
  list.sort((a, b) => PRIORITY[a.status] - PRIORITY[b.status] || b.started_at.localeCompare(a.started_at));
  return list[0] ?? null;
}

export function partHref(skill: Skill, contentId: string, mockAttemptId: string, child: AttemptSummary | null): string {
  if (!child) return `/${skill}/${contentId}?${new URLSearchParams({ mock: mockAttemptId, mode: "exam" }).toString()}`;
  if (child.status === "in_progress") return `/${skill}/${contentId}?${new URLSearchParams({ attempt: child.id, mock: mockAttemptId }).toString()}`;
  return `/results/${child.id}`;
}

/** The five parts of a mock exam with their child attempts (Writing tasks told apart by content id). */
export function mockParts(mock: MockExam, children: AttemptSummary[], mockAttemptId: string): MockPart[] {
  return MOCK_PART_ORDER.map((key) => {
    const meta = MOCK_PART_META[key];
    const ref = mock.parts[key];
    const child = pickChild(children, meta.skill, ref.id);
    return {
      key,
      ...meta,
      contentId: ref.id,
      title: ref.title,
      child,
      state: child ? child.status : "not_started",
      href: partHref(meta.skill, ref.id, mockAttemptId, child),
    };
  });
}

/** First part that still needs the candidate (not started or in progress). */
export function nextPart(parts: MockPart[]): MockPart | null {
  return parts.find((p) => p.state === "not_started" || p.state === "in_progress") ?? null;
}

/** Links from the four skill bands of a MockResult to detailed results. Writing prefers Task 2. */
export function resultLinks(parts: MockPart[]) {
  const done = (k: MockPartKey) => {
    const p = parts.find((x) => x.key === k);
    return p?.child && p.child.status !== "in_progress" ? `/results/${p.child.id}` : undefined;
  };
  return {
    listening: done("listening"),
    reading: done("reading"),
    writing: done("writing_task2") ?? done("writing_task1"),
    speaking: done("speaking"),
  };
}
