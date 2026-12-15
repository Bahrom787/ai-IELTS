"use client";

import type { ProgressSummary } from "@/lib/types";
import { activityLevel } from "@/lib/study/progress";
import { cn } from "@/lib/utils";

import { shortDate } from "./chart-tooltip";

const LEVELS = ["bg-muted", "bg-primary/25", "bg-primary/45", "bg-primary/70", "bg-primary"];

/** GitHub-style grid of the last N days (expects a filled series, oldest first). */
export function ActivityHeatmap({ activity }: { activity: ProgressSummary["activity"] }) {
  const max = Math.max(0, ...activity.map((a) => a.minutes));
  return (
    <div>
      <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-15">
        {activity.map((a) => {
          const lvl = activityLevel(a.minutes, max);
          return (
            <div
              key={a.date}
              title={`${shortDate(a.date)}: ${a.minutes} мин, попыток: ${a.attempts}`}
              aria-label={`${shortDate(a.date)}: ${a.minutes} минут`}
              className={cn("aspect-square rounded-md ring-1 ring-inset ring-foreground/5 transition-transform hover:scale-110", LEVELS[lvl])}
            />
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
        Меньше
        {LEVELS.map((c) => (
          <span key={c} className={cn("size-3 rounded-[4px]", c)} />
        ))}
        Больше
      </div>
    </div>
  );
}
