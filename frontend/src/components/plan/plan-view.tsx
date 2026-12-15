"use client";

import { Bot, CalendarClock, CheckCircle2, Clock, Flag, Lightbulb, RefreshCw, Target } from "lucide-react";
import * as React from "react";

import { ErrorAlert } from "@/components/blocks/error-alert";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { describeCountdown, daysUntil, formatMinutes } from "@/lib/study/dates";
import { currentPlanPosition, groupTasksByDay, planProgress, weekProgress } from "@/lib/study/plan";
import { useApiData } from "@/lib/study/use-api-data";
import type { StudyPlan } from "@/lib/types";
import { cn, formatBand, formatDate } from "@/lib/utils";

import { PlanGenerator } from "./plan-generator";
import { PlanTaskRow } from "./plan-task-row";
import { usePlanToggle } from "./use-plan-toggle";

function ProgressRing({ percent, size = 96 }: { percent: number; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--secondary)" strokeWidth={8} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--success)"
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percent / 100)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-serif text-2xl font-semibold tabular-nums">{percent}%</span>
      </div>
    </div>
  );
}

function PlanOverview({ plan }: { plan: StudyPlan }) {
  const progress = planProgress(plan);
  const days = daysUntil(plan.exam_date);
  return (
    <Card className="overflow-hidden">
      <CardContent className="grid gap-6 md:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-4 md:flex-col md:items-start">
          <ProgressRing percent={progress.percent} />
          <div className="text-sm text-muted-foreground">
            {progress.done} из {progress.total} задач
            <br />
            {formatMinutes(progress.minutesDone)} из {formatMinutes(progress.minutesTotal)}
          </div>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {plan.source === "ai" ? (
              <Badge className="bg-gradient-to-r from-primary to-[oklch(0.55_0.2_300)]">
                <Bot />
                Составлен ИИ
              </Badge>
            ) : (
              <Badge variant="secondary">Базовый план без ИИ</Badge>
            )}
            <Badge variant="outline">{plan.exam_type === "academic" ? "Academic" : "General Training"}</Badge>
            <span className="text-xs text-muted-foreground">создан {formatDate(plan.created_at)}</span>
          </div>
          <p className="mt-3 leading-relaxed">{plan.summary}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 rounded-xl bg-muted/60 p-3">
              <Target className="size-4 text-primary" />
              <div className="text-sm">
                <div className="text-xs text-muted-foreground">Цель</div>
                <div className="font-semibold">{formatBand(plan.target_band)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-muted/60 p-3">
              <CalendarClock className="size-4 text-chart-4" />
              <div className="text-sm">
                <div className="text-xs text-muted-foreground">{plan.exam_date ? describeCountdown(days) : "Экзамен"}</div>
                <div className="font-semibold">{plan.exam_date ? formatDate(plan.exam_date, { day: "numeric", month: "long" }) : "дата не указана"}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-muted/60 p-3">
              <Clock className="size-4 text-chart-2" />
              <div className="text-sm">
                <div className="text-xs text-muted-foreground">Нагрузка</div>
                <div className="font-semibold">{plan.hours_per_week} ч в неделю</div>
              </div>
            </div>
          </div>
          {plan.model && <p className="mt-3 text-xs text-muted-foreground">Модель: {plan.model}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function PlanWeeks({ plan, onToggle }: { plan: StudyPlan; onToggle: (taskId: string, done: boolean) => void }) {
  const [now] = React.useState(() => new Date());
  const pos = currentPlanPosition(plan, now);
  const [tab, setTab] = React.useState(String(pos.week));
  const weeks = [...plan.weeks].sort((a, b) => a.week - b.week);

  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-4">
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <TabsList className="h-auto w-max gap-1 p-1">
          {weeks.map((w) => {
            const p = weekProgress(w);
            return (
              <TabsTrigger key={w.week} value={String(w.week)} className="h-auto flex-col gap-1 px-4 py-2">
                <span className="flex items-center gap-1.5">
                  Неделя {w.week}
                  {p.percent === 100 && <CheckCircle2 className="size-3.5 text-success" />}
                  {w.week === pos.week && p.percent < 100 && <span className="size-1.5 rounded-full bg-primary" aria-label="текущая неделя" />}
                </span>
                <span className="h-1 w-14 overflow-hidden rounded-full bg-secondary">
                  <span className="block h-full rounded-full bg-success transition-all" style={{ width: `${p.percent}%` }} />
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>
      </div>
      {weeks.map((w) => {
        const p = weekProgress(w);
        const days = groupTasksByDay(w.tasks);
        return (
          <TabsContent key={w.week} value={String(w.week)} className="space-y-4">
            <Card>
              <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle className="font-serif text-xl">
                    Неделя {w.week}
                    {w.week === pos.week && <span className="ml-2 align-middle text-xs font-sans font-medium text-primary">текущая</span>}
                  </CardTitle>
                  <CardDescription className="mt-1 flex items-center gap-1.5">
                    <Flag className="size-3.5" />
                    {w.focus}
                  </CardDescription>
                </div>
                <div className="w-full sm:w-48">
                  <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                    <span>
                      {p.done}/{p.total} задач
                    </span>
                    <span>{p.percent}%</span>
                  </div>
                  <Progress value={p.percent} indicatorClassName="bg-success" />
                </div>
              </CardHeader>
              {w.goals.length > 0 && (
                <CardContent>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {w.goals.map((g, i) => (
                      <li key={i} className="flex gap-2 text-sm">
                        <Target className="mt-0.5 size-4 shrink-0 text-primary" />
                        {g}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              )}
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              {days.map((d) => {
                const today = w.week === pos.week && d.day === pos.day;
                return (
                  <div key={d.day} className={cn("rounded-2xl border bg-card/60 p-4", today && "border-primary/40 ring-1 ring-primary/20")}>
                    <div className="mb-3 flex items-center justify-between">
                      <div className="text-sm font-semibold">
                        День {d.day}
                        {today && <Badge className="ml-2">Сегодня</Badge>}
                      </div>
                      <span className="text-xs text-muted-foreground">{formatMinutes(d.tasks.reduce((s, t) => s + t.minutes, 0))}</span>
                    </div>
                    <div className="space-y-2">
                      {d.tasks.map((t) => (
                        <PlanTaskRow key={t.id} task={t} onToggle={(done) => onToggle(t.id, done)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

export function PlanView() {
  const plan = useApiData<StudyPlan | null>("/study-plan");
  const toggle = usePlanToggle(plan.mutate);
  const [regenerating, setRegenerating] = React.useState(false);

  function onCreated(p: StudyPlan) {
    plan.mutate(p);
    setRegenerating(false);
  }

  return (
    <Page>
      <PageHeader
        title="План подготовки"
        description="Задания на каждую неделю с учётом цели, даты экзамена и ваших слабых мест."
        actions={
          plan.data && !regenerating ? (
            <Button variant="outline" onClick={() => setRegenerating(true)}>
              <RefreshCw />
              Пересоздать план
            </Button>
          ) : null
        }
      />
      {plan.initialLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-14 w-96 rounded-xl" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        </div>
      ) : plan.error && plan.data === undefined ? (
        <ErrorAlert message={plan.error} onRetry={plan.reload} />
      ) : !plan.data || regenerating ? (
        <div className="mx-auto max-w-3xl">
          {regenerating && (
            <p className="mb-4 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
              Новый план заменит текущий, отметки о выполнении будут сброшены.
            </p>
          )}
          <PlanGenerator onCreated={onCreated} regenerate={regenerating} onCancel={regenerating ? () => setRegenerating(false) : undefined} />
        </div>
      ) : (
        <div className="space-y-6">
          <PlanOverview plan={plan.data} />
          <PlanWeeks key={plan.data.id} plan={plan.data} onToggle={(id, done) => void toggle(id, done)} />
          {plan.data.tips.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="size-4 text-highlight" />
                  Советы
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-3 md:grid-cols-2">
                  {plan.data.tips.map((t, i) => (
                    <li key={i} className="flex gap-3 rounded-xl bg-muted/50 p-3 text-sm">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-highlight/25 text-xs font-semibold text-highlight-foreground dark:text-highlight">
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </Page>
  );
}
