import type { AttemptKind, AttemptMode, AttemptStatus, ContentModule, ContentSummary, QuestionType } from "@/lib/types";

export const DIFFICULTY_LABELS: Record<ContentSummary["difficulty"], string> = {
  easy: "Лёгкий",
  medium: "Средний",
  hard: "Сложный",
};

export const MODULE_LABELS: Record<ContentModule, string> = {
  academic: "Academic",
  general: "General Training",
  both: "Academic и GT",
};

export const MODE_LABELS: Record<AttemptMode, string> = {
  practice: "Практика",
  exam: "Экзамен",
};

export const STATUS_LABELS: Record<AttemptStatus, string> = {
  in_progress: "В процессе",
  evaluating: "Проверяется",
  completed: "Завершено",
  failed: "Ошибка",
};

export const KIND_LABELS: Record<AttemptKind, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  mock: "Пробный экзамен",
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: "Выбор ответа",
  true_false_not_given: "True / False / Not Given",
  yes_no_not_given: "Yes / No / Not Given",
  matching: "Сопоставление",
  gap_fill: "Заполнение пропусков",
  short_answer: "Краткий ответ",
};

export const DIFFICULTY_VARIANT: Record<ContentSummary["difficulty"], "success" | "warning" | "destructive"> = {
  easy: "success",
  medium: "warning",
  hard: "destructive",
};

/** Russian plural: plural(5, ["вопрос", "вопроса", "вопросов"]) -> "вопросов" */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

/** Path of the runner for an attempt kind (mock attempts use the hub). */
export function runnerHref(kind: AttemptKind, contentId: string, attemptId: string, parentId?: string | null): string {
  if (kind === "mock") return `/mock-exams/attempt/${attemptId}`;
  const q = new URLSearchParams({ attempt: attemptId });
  if (parentId) q.set("mock", parentId);
  return `/${kind}/${contentId}?${q.toString()}`;
}
