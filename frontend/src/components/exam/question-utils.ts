import type { ListeningTest, Question, QuestionGroup, QuestionType, ReadingTest } from "@/lib/types";

const GAP = /_{2,}/;

export type GapParts = { before: string; after: string; hasGap: boolean };

/** Splits a gap_fill question text at its first "____" gap. Further gaps stay in `after`. */
export function splitGap(text: string): GapParts {
  const m = GAP.exec(text);
  if (!m) return { before: text, after: "", hasGap: false };
  return { before: text.slice(0, m.index), after: text.slice(m.index + m[0].length), hasGap: true };
}

export type AnswerMap = Record<string, string>;

export function isAnswered(answers: AnswerMap, n: number): boolean {
  const v = answers[String(n)];
  return typeof v === "string" && v.trim().length > 0;
}

export function groupNumbers(groups: QuestionGroup[]): number[] {
  return groups.flatMap((g) => g.questions.map((q) => q.number));
}

export type QuestionInfo = { question: Question; group: QuestionGroup; type: QuestionType; part: number };

/** Index of every question of a listening/reading test by its number. */
export function indexQuestions(test: ListeningTest | ReadingTest): Map<number, QuestionInfo> {
  const map = new Map<number, QuestionInfo>();
  const parts = test.kind === "listening" ? test.sections : test.passages;
  for (const p of parts) {
    for (const g of p.question_groups) {
      for (const q of g.questions) map.set(q.number, { question: q, group: g, type: g.type, part: p.number });
    }
  }
  return map;
}

/** Turns stored answers (unknown JSON) into a string map, dropping non-string values. */
export function toAnswerMap(raw: Record<string, unknown> | null | undefined): AnswerMap {
  const out: AnswerMap = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") out[k] = v;
    else if (typeof v === "number") out[k] = String(v);
  }
  return out;
}

/** Human answer text: "B — a pair of gloves" for option keys, raw text otherwise. */
export function describeAnswer(value: string, info: QuestionInfo | undefined): string {
  if (!value) return "";
  const opts = info?.question.options ?? info?.group.options ?? null;
  const opt = opts?.find((o) => o.key === value);
  return opt ? `${opt.key} — ${opt.text}` : value;
}
