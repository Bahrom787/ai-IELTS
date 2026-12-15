"use client";

import { ArrowLeft, Check, Loader2, Play, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Page } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AttemptMode } from "@/lib/types";
import { cn } from "@/lib/utils";

export type IntroFact = { icon: LucideIcon; label: string; value: React.ReactNode };

/** Start screen shared by all runners: summary, facts, practice/exam choice, start button. */
export function ExamIntro({
  icon: Icon,
  skill,
  title,
  description,
  facts,
  mode,
  onModeChange,
  modeHints,
  lockedMode,
  onStart,
  starting,
  startDisabled,
  startLabel = "Начать",
  backHref,
  backLabel = "К списку",
  badges,
  children,
}: {
  icon: LucideIcon;
  skill: string;
  title: string;
  description?: string;
  facts: IntroFact[];
  mode: AttemptMode;
  onModeChange: (m: AttemptMode) => void;
  modeHints: Record<AttemptMode, string[]>;
  lockedMode?: boolean;
  onStart: () => void;
  starting?: boolean;
  startDisabled?: boolean;
  startLabel?: string;
  backHref: string;
  backLabel?: string;
  badges?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Page className="max-w-4xl">
      <Link href={backHref} className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> {backLabel}
      </Link>

      <div className="relative overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-highlight/10" />
        <div className="relative p-6 sm:p-10">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
              <Icon className="size-6" />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold uppercase tracking-wider text-primary">{skill}</span>
              {badges}
            </div>
          </div>
          <h1 className="mt-5 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          {description && <p className="mt-3 max-w-2xl text-muted-foreground">{description}</p>}

          <dl className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label} className="rounded-2xl border bg-background/60 p-3.5 backdrop-blur">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <f.icon className="size-3.5" /> {f.label}
                </dt>
                <dd className="mt-1 font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Режим">
        {(["practice", "exam"] as const).map((m) => {
          const active = mode === m;
          const disabled = lockedMode && !active;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onModeChange(m)}
              className={cn(
                "group rounded-2xl border bg-card p-5 text-left shadow-xs transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                active ? "border-primary ring-2 ring-primary/25" : "hover:border-primary/40",
                disabled && "cursor-not-allowed opacity-50",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{m === "practice" ? "Практика" : "Экзамен"}</span>
                <span className={cn("grid size-5 place-items-center rounded-full border", active && "border-primary bg-primary text-primary-foreground")}>
                  {active && <Check className="size-3" />}
                </span>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                {modeHints[m].map((h) => (
                  <li key={h} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground/60" />
                    {h}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
      {lockedMode && <p className="mt-2 text-sm text-muted-foreground">Часть пробного экзамена всегда проходит в режиме экзамена.</p>}

      {children && <div className="mt-6 space-y-4">{children}</div>}

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <Button variant="ghost" asChild>
          <Link href={backHref}>Отмена</Link>
        </Button>
        <Button size="lg" onClick={onStart} disabled={starting || startDisabled} className="sm:min-w-48">
          {starting ? <Loader2 className="animate-spin" /> : <Play />}
          {startLabel}
        </Button>
      </div>
    </Page>
  );
}

export function ModeBadge({ mode }: { mode: AttemptMode }) {
  return <Badge variant={mode === "exam" ? "default" : "secondary"}>{mode === "exam" ? "Экзамен" : "Практика"}</Badge>;
}
