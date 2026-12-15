"use client";

import { ArrowUpRight, Clock } from "lucide-react";
import Link from "next/link";

import { planTaskMeta } from "@/components/blocks/skill-meta";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PLAN_SKILL_LABELS, safeTaskLink } from "@/lib/study/plan";
import type { PlanTask } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One plan task with a "done" checkbox and a link to the matching practice page. */
export function PlanTaskRow({ task, onToggle, compact = false, disabled = false }: { task: PlanTask; onToggle: (done: boolean) => void; compact?: boolean; disabled?: boolean }) {
  const meta = planTaskMeta(task.skill);
  const link = safeTaskLink(task.link);
  const id = `task-${task.id}`;
  return (
    <div className={cn("group flex items-start gap-3 rounded-xl border bg-card p-3 transition-colors", task.done && "bg-muted/40")}>
      <Checkbox id={id} checked={task.done} disabled={disabled} onCheckedChange={(c) => onToggle(c === true)} className="mt-1" aria-label={`Отметить выполненной: ${task.title}`} />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className={cn("block cursor-pointer text-sm font-medium leading-snug", task.done && "text-muted-foreground line-through")}>
          {task.title}
        </label>
        {!compact && task.description && <p className="mt-1 text-sm text-muted-foreground">{task.description}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium", meta.soft)}>
            <meta.icon className="size-3" />
            {PLAN_SKILL_LABELS[task.skill]}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" />
            {task.minutes} мин
          </span>
        </div>
      </div>
      {link && (
        <Button asChild variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground hover:text-primary" aria-label="Открыть задание">
          <Link href={link}>
            <ArrowUpRight />
          </Link>
        </Button>
      )}
    </div>
  );
}
