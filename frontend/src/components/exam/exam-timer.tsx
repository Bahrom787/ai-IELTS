"use client";

import { Clock, Timer } from "lucide-react";
import * as React from "react";

import { cn, formatDuration } from "@/lib/utils";

/**
 * Exam clock. Counts elapsed seconds while `running`. With `limitSeconds` and `countdown`
 * it calls onExpire once when the limit is reached. Elapsed time is mirrored to localStorage
 * under `storageKey` so a reload can resume the clock.
 */
export function useExamClock({
  running,
  initialElapsed = 0,
  limitSeconds,
  countdown,
  onExpire,
  storageKey,
}: {
  running: boolean;
  initialElapsed?: number;
  limitSeconds?: number;
  countdown?: boolean;
  onExpire?: () => void;
  storageKey?: string;
}) {
  const [elapsed, setElapsed] = React.useState(initialElapsed);
  const elapsedRef = React.useRef(initialElapsed);
  const firedRef = React.useRef(false);
  const onExpireRef = React.useRef(onExpire);

  React.useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  React.useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      elapsedRef.current += 1;
      const value = elapsedRef.current;
      setElapsed(value);
      if (storageKey && value % 5 === 0) {
        try {
          localStorage.setItem(storageKey, String(value));
        } catch {
          /* storage unavailable */
        }
      }
      if (countdown && limitSeconds && value >= limitSeconds && !firedRef.current) {
        firedRef.current = true;
        onExpireRef.current?.();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, countdown, limitSeconds, storageKey]);

  return elapsed;
}

export function readStoredElapsed(key: string): number {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
}

export function clearStored(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Timer pill: countdown (warning under 5 min, danger under 1 min) or elapsed time. */
export function ExamTimer({ elapsed, limitSeconds, countdown, className }: { elapsed: number; limitSeconds: number; countdown: boolean; className?: string }) {
  const remaining = Math.max(0, limitSeconds - elapsed);
  const warn = countdown && remaining <= 300;
  const danger = countdown && remaining <= 60;
  const overtime = !countdown && elapsed > limitSeconds;
  const Icon = countdown ? Timer : Clock;
  return (
    <div
      role="timer"
      aria-label={countdown ? `Осталось ${formatDuration(remaining)}` : `Прошло ${formatDuration(elapsed)}`}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm font-semibold tabular-nums shadow-xs transition-colors",
        warn && "border-warning/50 bg-warning/15 text-highlight-foreground dark:text-warning",
        danger && "animate-pulse border-destructive/50 bg-destructive/10 text-destructive",
        overtime && "text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-4" />
      <span>{countdown ? formatDuration(remaining) : formatDuration(elapsed)}</span>
      <span className="hidden text-xs font-normal text-muted-foreground sm:inline">
        {countdown ? "осталось" : `из ${Math.round(limitSeconds / 60)} мин`}
      </span>
    </div>
  );
}
