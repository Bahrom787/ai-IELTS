// Pure date helpers used by the dashboard, plan, vocabulary and tutor screens.
// All "calendar day" maths is done in the browser's local time zone.

const DAY_MS = 24 * 60 * 60 * 1000;

/** "2026-12-20" -> Date at local midnight. Returns null for empty/invalid input. */
export function parseISODate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Local midnight of the given moment. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Local calendar date as YYYY-MM-DD (not UTC). */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Whole calendar days between two moments (b - a), ignoring the time of day and DST shifts. */
export function calendarDaysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

/** Days from today until an exam date (YYYY-MM-DD). 0 = today, negative = in the past, null = no date. */
export function daysUntil(date: string | null | undefined, now: Date = new Date()): number | null {
  const d = parseISODate(date);
  return d ? calendarDaysBetween(now, d) : null;
}

/** Russian plural form: pluralRu(5, ["день", "дня", "дней"]) -> "дней". */
export function pluralRu(n: number, forms: readonly [string, string, string]): string {
  const abs = Math.abs(Math.trunc(n));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

export const DAY_FORMS = ["день", "дня", "дней"] as const;
export const WEEK_FORMS = ["неделя", "недели", "недель"] as const;
export const WORD_FORMS = ["слово", "слова", "слов"] as const;
export const CARD_FORMS = ["карточка", "карточки", "карточек"] as const;
export const MINUTE_FORMS = ["минута", "минуты", "минут"] as const;
export const ATTEMPT_FORMS = ["попытка", "попытки", "попыток"] as const;

/** "5 дней", "1 день", "22 дня". */
export function countLabel(n: number, forms: readonly [string, string, string]): string {
  return `${n} ${pluralRu(n, forms)}`;
}

/** Human countdown to the exam. */
export function describeCountdown(days: number | null): string {
  if (days == null) return "Дата экзамена не указана";
  if (days < 0) return "Дата экзамена прошла";
  if (days === 0) return "Экзамен сегодня";
  if (days === 1) return "Экзамен завтра";
  return `До экзамена ${countLabel(days, DAY_FORMS)}`;
}

/** Greeting by local hour. */
export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Доброе утро";
  if (hour >= 12 && hour < 18) return "Добрый день";
  if (hour >= 18 && hour < 23) return "Добрый вечер";
  return "Доброй ночи";
}

/** Compact relative time for lists: "только что", "5 мин назад", "3 ч назад", "вчера", "12 дек.". */
export function formatRelative(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const diff = now.getTime() - d.getTime();
  if (diff < 0) return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  const min = Math.floor(diff / 60000);
  if (min < 1) return "только что";
  if (min < 60) return `${min} мин назад`;
  const days = calendarDaysBetween(d, now);
  if (days === 0) return `${Math.floor(min / 60)} ч назад`;
  if (days === 1) return "вчера";
  if (days < 7) return `${days} ${pluralRu(days, DAY_FORMS)} назад`;
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("ru-RU", sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}

/** Minutes -> "45 мин", "2 ч 15 мин". */
export function formatMinutes(total: number): string {
  const m = Math.max(0, Math.round(total));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (!h) return `${rest} мин`;
  return rest ? `${h} ч ${rest} мин` : `${h} ч`;
}
