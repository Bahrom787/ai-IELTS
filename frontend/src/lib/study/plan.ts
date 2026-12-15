// Pure helpers for the personal study plan (progress maths, "today" lookup, optimistic updates).
import type { PlanTask, Skill, StudyPlan } from "@/lib/types";

import { calendarDaysBetween } from "./dates";

export type PlanWeek = StudyPlan["weeks"][number];

export interface ProgressStats {
  done: number;
  total: number;
  percent: number; // 0..100, integer
  minutesDone: number;
  minutesTotal: number;
}

export function tasksProgress(tasks: PlanTask[]): ProgressStats {
  let done = 0;
  let minutesDone = 0;
  let minutesTotal = 0;
  for (const t of tasks) {
    minutesTotal += t.minutes;
    if (t.done) {
      done += 1;
      minutesDone += t.minutes;
    }
  }
  const total = tasks.length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0, minutesDone, minutesTotal };
}

export function weekProgress(week: PlanWeek): ProgressStats {
  return tasksProgress(week.tasks);
}

export function planProgress(plan: StudyPlan): ProgressStats {
  return tasksProgress(plan.weeks.flatMap((w) => w.tasks));
}

/**
 * Where the learner is in the plan today: week 1 day 1 is the day the plan was created.
 * Past the last week we stay on the last day of the last week; before creation, on day 1.
 */
export function currentPlanPosition(plan: Pick<StudyPlan, "created_at" | "weeks">, now: Date = new Date()): { week: number; day: number } {
  const weeks = plan.weeks.length ? plan.weeks.map((w) => w.week) : [1];
  const first = Math.min(...weeks);
  const last = Math.max(...weeks);
  const created = new Date(plan.created_at);
  const elapsed = Number.isNaN(created.getTime()) ? 0 : Math.max(0, calendarDaysBetween(created, now));
  const week = first + Math.floor(elapsed / 7);
  if (week > last) return { week: last, day: 7 };
  return { week, day: (elapsed % 7) + 1 };
}

/** Tasks scheduled for today. */
export function todaysTasks(plan: StudyPlan, now: Date = new Date()): PlanTask[] {
  const pos = currentPlanPosition(plan, now);
  const week = plan.weeks.find((w) => w.week === pos.week);
  return week ? week.tasks.filter((t) => t.day === pos.day) : [];
}

/**
 * Tasks to show on the dashboard: today's tasks; when today is empty, the next unfinished
 * tasks of the current week (and then later weeks), up to `limit`.
 */
export function upcomingTasks(plan: StudyPlan, now: Date = new Date(), limit = 4): PlanTask[] {
  const today = todaysTasks(plan, now);
  if (today.length) return today.slice(0, limit);
  const pos = currentPlanPosition(plan, now);
  const ordered = [...plan.weeks]
    .filter((w) => w.week >= pos.week)
    .sort((a, b) => a.week - b.week)
    .flatMap((w) => [...w.tasks].sort((a, b) => a.day - b.day).filter((t) => w.week > pos.week || t.day >= pos.day));
  return ordered.filter((t) => !t.done).slice(0, limit);
}

/** Returns a copy of the plan with one task's `done` flag changed (for optimistic UI). */
export function setTaskDone(plan: StudyPlan, taskId: string, done: boolean): StudyPlan {
  return {
    ...plan,
    weeks: plan.weeks.map((w) => ({
      ...w,
      tasks: w.tasks.map((t) => (t.id === taskId ? { ...t, done } : t)),
    })),
  };
}

/** Tasks of a week grouped by day (1..7), days without tasks omitted, sorted by day. */
export function groupTasksByDay(tasks: PlanTask[]): { day: number; tasks: PlanTask[] }[] {
  const map = new Map<number, PlanTask[]>();
  for (const t of tasks) {
    const list = map.get(t.day) ?? [];
    list.push(t);
    map.set(t.day, list);
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([day, list]) => ({ day, tasks: list }));
}

export const PLAN_SKILL_LABELS: Record<PlanTask["skill"], string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  vocabulary: "Лексика",
  review: "Повторение",
};

export const DAY_NAMES = ["День 1", "День 2", "День 3", "День 4", "День 5", "День 6", "День 7"];

/** Band options 4.0 .. 9.0 step 0.5. */
export const BAND_OPTIONS: number[] = Array.from({ length: 11 }, (_, i) => 4 + i * 0.5);

export const ALL_SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

/** Only allow internal app paths as task links (defence against odd model output). */
export function safeTaskLink(link: string | null | undefined): string | null {
  if (!link) return null;
  return /^\/(?!\/)[\w\-/?=&.%]*$/.test(link) ? link : null;
}
