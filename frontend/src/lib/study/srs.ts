// Spaced-repetition helpers for the vocabulary list and the flashcard session.
import type { VocabItem } from "@/lib/types";

import { calendarDaysBetween, DAY_FORMS, pluralRu } from "./dates";

export type Grade = "again" | "hard" | "good" | "easy";
export type SrsStatus = "new" | "learning" | "mastered";

export const GRADES: { grade: Grade; label: string; key: string; hint: string }[] = [
  { grade: "again", label: "Снова", key: "1", hint: "Не вспомнил" },
  { grade: "hard", label: "Трудно", key: "2", hint: "С трудом" },
  { grade: "good", label: "Хорошо", key: "3", hint: "Вспомнил" },
  { grade: "easy", label: "Легко", key: "4", hint: "Сразу" },
];

/** Keyboard key ("1".."4") -> grade, or null. */
export function gradeForKey(key: string): Grade | null {
  return GRADES.find((g) => g.key === key)?.grade ?? null;
}

export function srsStatus(item: Pick<VocabItem, "repetitions" | "mastered">): SrsStatus {
  if (item.mastered) return "mastered";
  if (item.repetitions <= 0) return "new";
  return "learning";
}

export const SRS_LABELS: Record<SrsStatus, string> = {
  new: "Новое",
  learning: "Изучается",
  mastered: "Выучено",
};

export function isDue(item: Pick<VocabItem, "due_at">, now: Date = new Date()): boolean {
  const d = new Date(item.due_at);
  return Number.isNaN(d.getTime()) || d.getTime() <= now.getTime();
}

/** "Повторить сейчас", "завтра", "через 5 дней". */
export function dueLabel(item: Pick<VocabItem, "due_at">, now: Date = new Date()): string {
  if (isDue(item, now)) return "Повторить сейчас";
  const days = calendarDaysBetween(now, new Date(item.due_at));
  if (days <= 0) return "Сегодня";
  if (days === 1) return "Завтра";
  return `Через ${days} ${pluralRu(days, DAY_FORMS)}`;
}

export interface SessionStats {
  reviewed: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  /** share of cards remembered (hard/good/easy), 0..100 */
  recall: number;
}

export function sessionStats(grades: Grade[]): SessionStats {
  const counts = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const g of grades) counts[g] += 1;
  const reviewed = grades.length;
  const recalled = counts.hard + counts.good + counts.easy;
  return { reviewed, ...counts, recall: reviewed ? Math.round((recalled / reviewed) * 100) : 0 };
}

/** Parses a comma-separated tag input into a clean, de-duplicated list. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(",")) {
    const t = raw.trim().toLowerCase();
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}
