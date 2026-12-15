"use client";

import type { ObjectiveItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Grid of question chips (1..N). Shows answered / correct state; click jumps to a question. */
export function QuestionNavigator({
  numbers,
  isAnswered,
  onJump,
  review,
  className,
  compact,
}: {
  numbers: number[];
  isAnswered: (n: number) => boolean;
  onJump: (n: number) => void;
  review?: Record<number, ObjectiveItem>;
  className?: string;
  compact?: boolean;
}) {
  const answered = numbers.filter(isAnswered).length;
  return (
    <nav aria-label="Навигация по вопросам" className={cn("space-y-3", className)}>
      {!compact && (
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Вопросы</span>
          <span className="tabular-nums text-muted-foreground">
            {answered} / {numbers.length}
          </span>
        </div>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1.5">
        {numbers.map((n) => {
          const item = review?.[n];
          const done = isAnswered(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => onJump(n)}
              aria-label={`Вопрос ${n}${item ? (item.is_correct ? ", верно" : ", неверно") : done ? ", есть ответ" : ", без ответа"}`}
              className={cn(
                "h-9 rounded-lg border text-xs font-semibold tabular-nums transition-all outline-none hover:-translate-y-px hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/40",
                item
                  ? item.is_correct
                    ? "border-success/40 bg-success/15 text-success"
                    : "border-destructive/40 bg-destructive/10 text-destructive"
                  : done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground",
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      {!compact && !review && (
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary" /> Есть ответ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border bg-card" /> Без ответа
          </span>
        </div>
      )}
    </nav>
  );
}

/** Scrolls to a question anchor (id="q-<n>") and focuses its first control. */
export function scrollToQuestion(n: number) {
  const run = () => {
    const el = document.getElementById(`q-${n}`);
    if (!el || el.getClientRects().length === 0) return false;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("ring-2", "ring-primary/40");
    window.setTimeout(() => el.classList.remove("ring-2", "ring-primary/40"), 1400);
    const focusable = el.querySelector<HTMLElement>("input, button[role=radio], button[role=combobox], [tabindex='0']");
    focusable?.focus({ preventScroll: true });
    return true;
  };
  // The target may live in a tab that is being switched to: retry for a few frames.
  let tries = 0;
  const loop = () => {
    if (run() || ++tries > 20) return;
    requestAnimationFrame(loop);
  };
  loop();
}
