"use client";

import { ArrowRight, Clock, History, ListChecks, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { AttemptKind, AttemptSummary, ContentSummary, Module } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

import { BandBadge } from "./band-badge";
import { DIFFICULTY_LABELS, DIFFICULTY_VARIANT, MODE_LABELS, MODULE_LABELS, STATUS_LABELS, plural, runnerHref } from "./labels";
import { InlineError } from "./states";
import { useApi } from "./use-api";

export function DifficultyBadge({ difficulty }: { difficulty: ContentSummary["difficulty"] }) {
  return <Badge variant={DIFFICULTY_VARIANT[difficulty]}>{DIFFICULTY_LABELS[difficulty]}</Badge>;
}

/** "Только мой модуль" switch. */
export function ModuleSwitch({ examType, all, onChange }: { examType: Module; all: boolean; onChange: (all: boolean) => void }) {
  const id = React.useId();
  return (
    <div className="flex items-center gap-2.5 rounded-full border bg-card px-3.5 py-2 shadow-xs">
      <Switch id={id} checked={all} onCheckedChange={onChange} />
      <Label htmlFor={id} className="cursor-pointer text-sm font-normal">
        Все модули
        {!all && <span className="text-muted-foreground"> · сейчас {MODULE_LABELS[examType]}</span>}
      </Label>
    </div>
  );
}

export function ContentCard({
  item,
  icon: Icon,
  accent = "primary",
  actions,
  meta,
}: {
  item: ContentSummary;
  icon: LucideIcon;
  accent?: "primary" | "chart-2" | "chart-4" | "highlight";
  actions: React.ReactNode;
  meta?: React.ReactNode;
}) {
  const accentClass = {
    primary: "from-primary/15 text-primary",
    "chart-2": "from-chart-2/20 text-chart-2",
    "chart-4": "from-chart-4/20 text-chart-4",
    highlight: "from-highlight/25 text-highlight-foreground",
  }[accent];
  return (
    <Card className="group relative gap-4 overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b to-transparent opacity-70", accentClass.split(" ")[0])} />
      <CardHeader className="relative gap-3">
        <div className="flex items-start justify-between gap-3">
          <span className={cn("grid size-11 place-items-center rounded-2xl bg-card shadow-sm ring-1 ring-border", accentClass.split(" ")[1])}>
            <Icon className="size-5" />
          </span>
          <div className="flex flex-wrap justify-end gap-1.5">
            <Badge variant="outline">{MODULE_LABELS[item.module]}</Badge>
            <DifficultyBadge difficulty={item.difficulty} />
          </div>
        </div>
        <CardTitle className="font-serif text-xl">{item.title}</CardTitle>
      </CardHeader>
      <CardContent className="relative flex flex-1 flex-col gap-4">
        {item.description && <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{item.description}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          {item.question_count > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <ListChecks className="size-4" />
              {item.question_count} {plural(item.question_count, ["вопрос", "вопроса", "вопросов"])}
            </span>
          )}
          {item.duration_minutes > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" />
              {item.duration_minutes} мин
            </span>
          )}
          {meta}
        </div>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">{actions}</div>
      </CardContent>
    </Card>
  );
}

export function CatalogSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-72 rounded-2xl" />
      ))}
    </div>
  );
}

/** "Recent attempts" panel for a catalogue page. */
export function RecentAttempts({ kind, limit = 5, title = "Недавние попытки" }: { kind: AttemptKind; limit?: number; title?: string }) {
  const { data, error, loading, reload } = useApi<AttemptSummary[]>(`/attempts?kind=${kind}&limit=${limit}`);
  return (
    <Card className="gap-3">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="size-4 text-muted-foreground" /> {title}
        </CardTitle>
        <Button variant="link" size="sm" asChild className="h-auto px-0">
          <Link href="/results">
            Вся история <ArrowRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : error ? (
          <InlineError message={error} onRetry={reload} />
        ) : !data?.length ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Пока нет попыток — выберите тест и начните.</p>
        ) : (
          <ul className="divide-y">
            {data.map((a) => (
              <li key={a.id}>
                <AttemptRow attempt={a} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function attemptHref(a: AttemptSummary) {
  return a.status === "in_progress" ? runnerHref(a.kind, a.content_id, a.id, a.parent_id) : a.kind === "mock" ? `/mock-exams/attempt/${a.id}` : `/results/${a.id}`;
}

export function StatusBadge({ status }: { status: AttemptSummary["status"] }) {
  const variant = status === "completed" ? "success" : status === "failed" ? "destructive" : status === "evaluating" ? "warning" : "secondary";
  return <Badge variant={variant}>{STATUS_LABELS[status]}</Badge>;
}

function AttemptRow({ attempt: a }: { attempt: AttemptSummary }) {
  return (
    <Link href={attemptHref(a)} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/60">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{a.content_title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{formatDate(a.submitted_at ?? a.started_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
          <span>·</span>
          <span>{MODE_LABELS[a.mode]}</span>
          {a.score != null && a.max_score != null && (
            <>
              <span>·</span>
              <span className="tabular-nums">
                {a.score}/{a.max_score}
              </span>
            </>
          )}
        </div>
      </div>
      {a.status === "completed" && a.band != null ? <BandBadge band={a.band} size="sm" /> : <StatusBadge status={a.status} />}
    </Link>
  );
}
