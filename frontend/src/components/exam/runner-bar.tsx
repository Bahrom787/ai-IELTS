"use client";

import { X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AttemptMode } from "@/lib/types";
import { cn } from "@/lib/utils";

import { ModeBadge } from "./exam-intro";

/** Sticky bar of a running test: exit, title, mode, timer, save status and actions. */
export function RunnerBar({
  skill,
  title,
  mode,
  exitHref,
  timer,
  status,
  actions,
  progress,
  className,
}: {
  skill: string;
  title: string;
  mode: AttemptMode;
  exitHref: string;
  timer?: React.ReactNode;
  status?: React.ReactNode;
  actions?: React.ReactNode;
  /** 0..100 answered share, drawn as a thin bar under the header */
  progress?: number;
  className?: string;
}) {
  return (
    <div className={cn("sticky top-16 z-20 border-b bg-background/85 backdrop-blur-md", className)}>
      <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" asChild>
              <Link href={exitHref} aria-label="Выйти (прогресс сохраняется)">
                <X />
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Выйти — ответы сохраняются, можно продолжить позже</TooltipContent>
        </Tooltip>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">{skill}</span>
            <ModeBadge mode={mode} />
          </div>
          <div className="truncate text-sm font-medium">{title}</div>
        </div>
        {status}
        {timer}
        {actions}
      </div>
      {progress != null && (
        <div className="h-0.5 w-full bg-transparent">
          <div className="h-full bg-primary/70 transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      )}
    </div>
  );
}
