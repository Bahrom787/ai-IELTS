// Shapes ProgressSummary data for charts.
import type { ProgressSummary, Skill } from "@/lib/types";

import { toISODate } from "./dates";

export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

export const SKILL_COLORS: Record<Skill, string> = {
  listening: "var(--chart-2)",
  reading: "var(--chart-1)",
  writing: "var(--chart-3)",
  speaking: "var(--chart-4)",
};

export type TimelineRow = { date: string } & Partial<Record<Skill, number>>;

/**
 * Pivots the flat timeline into one row per date with a column per skill.
 * Several attempts of the same skill on one day are averaged (rounded to 0.5).
 */
export function pivotTimeline(timeline: ProgressSummary["timeline"]): TimelineRow[] {
  const byDate = new Map<string, Map<Skill, number[]>>();
  for (const p of timeline) {
    const date = p.date.slice(0, 10);
    const skills = byDate.get(date) ?? new Map<Skill, number[]>();
    const list = skills.get(p.kind) ?? [];
    list.push(p.band);
    skills.set(p.kind, list);
    byDate.set(date, skills);
  }
  return [...byDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([date, skills]) => {
      const row: TimelineRow = { date };
      for (const [skill, bands] of skills) row[skill] = roundHalf(bands.reduce((s, b) => s + b, 0) / bands.length);
      return row;
    });
}

/** IELTS-style rounding to the nearest 0.5. */
export function roundHalf(n: number): number {
  return Math.round(n * 2) / 2;
}

/** Ensures exactly `days` consecutive days ending today, filling gaps with zeros. */
export function fillActivity(activity: ProgressSummary["activity"], days = 30, now: Date = new Date()): ProgressSummary["activity"] {
  const map = new Map(activity.map((a) => [a.date.slice(0, 10), a]));
  const out: ProgressSummary["activity"] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = toISODate(d);
    const found = map.get(key);
    out.push({ date: key, minutes: found?.minutes ?? 0, attempts: found?.attempts ?? 0 });
  }
  return out;
}

/** Intensity bucket 0..4 for a heatmap cell, relative to the busiest day. */
export function activityLevel(minutes: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0 || max <= 0) return 0;
  const r = minutes / max;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

/** Remaining band points to the target (never negative); null when unknown. */
export function bandGap(current: number | null, target: number | null): number | null {
  if (current == null || target == null) return null;
  return Math.max(0, roundHalf(target - current));
}
