import { CheckCircle2, FileText } from "lucide-react";

import type { WritingTask } from "@/lib/types";
import { cn } from "@/lib/utils";

import { ChartVisual } from "./chart-visual";

/** The task as the candidate sees it: prompt text, Task 1 visual or letter bullets, instructions. */
export function PromptCard({ task, className, compactVisual }: { task: WritingTask; className?: string; compactVisual?: boolean }) {
  // GT letter prompts already list the bullets in the prompt text; show them as a checklist instead.
  const prompt = task.bullets.length
    ? task.prompt
        .split("\n")
        .filter((l) => !task.bullets.some((b) => l.replace(/^[\s\-•*]+/, "").trim() === b.trim()))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
    : task.prompt;
  const [before, after] = task.bullets.length ? splitAtLetterIntro(prompt) : [prompt, ""];

  return (
    <div className={cn("space-y-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-6", className)}>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        <FileText className="size-4" /> Writing Task {task.task_type}
      </div>
      <p className="whitespace-pre-line font-serif text-[1.0625rem] leading-relaxed">{before.trim()}</p>
      {task.bullets.length > 0 && (
        <ul className="space-y-2 rounded-xl border border-primary/15 bg-primary/4 p-4">
          {task.bullets.map((b) => (
            <li key={b} className="flex gap-2.5 text-sm leading-relaxed">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}
      {after.trim() && <p className="whitespace-pre-line font-serif text-[1.0625rem] leading-relaxed">{after.trim()}</p>}
      {task.visual && <ChartVisual visual={task.visual} height={compactVisual ? 260 : 320} />}
      <p className="rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm font-medium">{task.instructions}</p>
    </div>
  );
}

/** Splits a letter prompt at "Begin your letter as follows" so the bullets sit before it. */
function splitAtLetterIntro(prompt: string): [string, string] {
  const i = prompt.search(/Begin your letter/i);
  return i < 0 ? [prompt, ""] : [prompt.slice(0, i), prompt.slice(i)];
}
