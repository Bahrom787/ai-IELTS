"use client";

import { AlertTriangle, BookMarked, CalendarCheck, CalendarDays, ChartLine, Clock, Layers, Target, Trophy } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { BandPill } from "@/components/blocks/band-pill";
import { EmptyState } from "@/components/blocks/empty-state";
import { ErrorAlert } from "@/components/blocks/error-alert";
import { SKILL_META } from "@/components/blocks/skill-meta";
import { StatCard } from "@/components/blocks/stat-card";
import { ActivityChart } from "@/components/charts/activity-chart";
import { ActivityHeatmap } from "@/components/charts/activity-heatmap";
import { BandTimelineChart } from "@/components/charts/band-timeline-chart";
import { SkillRadarChart } from "@/components/charts/skill-radar-chart";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { countLabel, DAY_FORMS, formatMinutes } from "@/lib/study/dates";
import { fillActivity, SKILLS } from "@/lib/study/progress";
import { useApiData } from "@/lib/study/use-api-data";
import type { ProgressSummary, Skill } from "@/lib/types";
import { cn, formatBand, SKILL_LABELS } from "@/lib/utils";

function LoadingState() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

function SkillTable({ summary }: { summary: ProgressSummary }) {
  const target = summary.target_band;
  return (
    <div className="space-y-4">
      {SKILLS.map((s) => {
        const p = summary.skills[s];
        const meta = SKILL_META[s];
        const avg = p.average_band;
        const pct = avg != null ? (avg / 9) * 100 : 0;
        return (
          <div key={s}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className={cn("grid size-8 place-items-center rounded-lg", meta.soft)}>
                  <meta.icon className="size-4" />
                </span>
                <div>
                  <div className="text-sm font-medium">{SKILL_LABELS[s]}</div>
                  <div className="text-xs text-muted-foreground">{p.attempts ? countLabel(p.attempts, ["попытка", "попытки", "попыток"]) : "нет попыток"}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                лучший <BandPill band={p.best_band} size="sm" />
                средний <BandPill band={avg} size="sm" />
              </div>
            </div>
            <div className="relative mt-2">
              <Progress value={pct} indicatorClassName="bg-gradient-to-r from-primary to-chart-2" />
              {target != null && (
                <div
                  className="absolute -top-1 h-4 w-0.5 rounded-full bg-highlight"
                  style={{ left: `${(target / 9) * 100}%` }}
                  title={`Цель ${formatBand(target)}`}
                  aria-hidden
                />
              )}
            </div>
          </div>
        );
      })}
      {target != null && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="h-3 w-0.5 rounded-full bg-highlight" /> целевой балл {formatBand(target)}
        </div>
      )}
    </div>
  );
}

export function ProgressView() {
  const { data, error, initialLoading, reload } = useApiData<ProgressSummary>("/progress/summary");
  const [skillFilter, setSkillFilter] = React.useState<"all" | Skill>("all");
  const [now] = React.useState(() => new Date());

  const activity = React.useMemo(() => (data ? fillActivity(data.activity, 30, now) : []), [data, now]);

  return (
    <Page>
      <PageHeader title="Прогресс" description="Как меняются ваши баллы, сколько вы занимаетесь и над чем стоит поработать." />
      {initialLoading ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorAlert message={error} onRetry={reload} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard icon={Trophy} label="Общая оценка" value={formatBand(data.overall_estimate)} hint="приблизительная, не официальная" />
            <StatCard icon={Target} label="Цель" value={formatBand(data.target_band)} tone="amber" hint={data.target_band == null ? <Link href="/settings" className="text-primary hover:underline">Указать в настройках</Link> : "целевой Overall Band"} />
            <StatCard icon={CalendarCheck} label="Учебные дни" value={countLabel(data.study_days, DAY_FORMS)} tone="pink" hint="всего, когда вы занимались" />
            <StatCard icon={Clock} label="Время занятий" value={formatMinutes(data.study_minutes)} tone="teal" hint={`${data.total_attempts} попыток всего`} />
          </div>

          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ChartLine className="size-4 text-primary" />
                  Баллы во времени
                </CardTitle>
                <CardDescription className="mt-1">Средняя оценка за день по каждому навыку</CardDescription>
              </div>
              <Tabs value={skillFilter} onValueChange={(v) => setSkillFilter(v as "all" | Skill)}>
                <TabsList className="h-9 flex-wrap">
                  <TabsTrigger value="all">Все</TabsTrigger>
                  {SKILLS.map((s) => (
                    <TabsTrigger key={s} value={s}>
                      {SKILL_LABELS[s]}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </CardHeader>
            <CardContent>
              {data.timeline.length ? (
                <BandTimelineChart timeline={data.timeline} target={data.target_band} height={320} skills={skillFilter === "all" ? SKILLS : [skillFilter]} />
              ) : (
                <EmptyState
                  icon={ChartLine}
                  title="Пока нет оценённых попыток"
                  description="Завершите тест Listening или Reading, напишите эссе или пройдите Speaking — и здесь появится график."
                  action={
                    <Button asChild>
                      <Link href="/reading">Пройти Reading</Link>
                    </Button>
                  }
                />
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Навыки и цель</CardTitle>
                <CardDescription>Средний и лучший балл по каждому навыку</CardDescription>
              </CardHeader>
              <CardContent>
                <SkillRadarChart summary={data} height={300} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Сравнение с целью</CardTitle>
                <CardDescription>Отметка показывает целевой балл</CardDescription>
              </CardHeader>
              <CardContent>
                <SkillTable summary={data} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="size-4 text-primary" />
                Активность за 30 дней
              </CardTitle>
              <CardDescription>Минуты занятий и количество попыток по дням</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
              <ActivityChart activity={activity} />
              <div>
                <div className="mb-3 text-sm font-medium">Календарь занятий</div>
                <ActivityHeatmap activity={activity} />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="size-4 text-warning" />
                  Над чем поработать
                </CardTitle>
                <CardDescription>Слабые места по результатам последних попыток</CardDescription>
              </CardHeader>
              <CardContent>
                {data.weak_areas.length ? (
                  <ul className="space-y-3">
                    {data.weak_areas.map((w, i) => {
                      const meta = SKILL_META[w.skill];
                      return (
                        <li key={i} className="flex gap-3 rounded-xl border bg-background/50 p-3">
                          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", meta.soft)}>
                            <meta.icon className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium">{SKILL_LABELS[w.skill]}</div>
                            <p className="text-sm text-muted-foreground">{w.note}</p>
                          </div>
                          <Button asChild variant="ghost" size="sm" className="self-center">
                            <Link href={meta.href}>Практика</Link>
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Слабые места появятся, когда накопится несколько попыток.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookMarked className="size-4 text-success" />
                  Словарь
                </CardTitle>
                <CardDescription>Слова и интервальные повторения</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[
                    { label: "Всего", value: data.vocabulary.total },
                    { label: "К повторению", value: data.vocabulary.due },
                    { label: "Выучено", value: data.vocabulary.mastered },
                  ].map((x) => (
                    <div key={x.label} className="rounded-xl bg-muted/60 p-3">
                      <div className="font-serif text-2xl font-semibold tabular-nums">{x.value}</div>
                      <div className="text-xs text-muted-foreground">{x.label}</div>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                    <span>Выучено</span>
                    <span>{data.vocabulary.total ? Math.round((data.vocabulary.mastered / data.vocabulary.total) * 100) : 0}%</span>
                  </div>
                  <Progress value={data.vocabulary.total ? (data.vocabulary.mastered / data.vocabulary.total) * 100 : 0} indicatorClassName="bg-success" />
                </div>
                <div className="flex gap-2">
                  <Button asChild size="sm" className="flex-1">
                    <Link href="/flashcards">
                      <Layers />
                      Повторить
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link href="/vocabulary">Словарь</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Все баллы — приблизительные оценки платформы (Listening/Reading — по шкале 40 вопросов, Writing/Speaking — оценка ИИ). Они не являются официальными
            результатами IELTS.
          </p>
        </div>
      ) : null}
    </Page>
  );
}
