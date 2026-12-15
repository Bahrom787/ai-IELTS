"use client";

import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  ChartLine,
  ClipboardList,
  Flame,
  GraduationCap,
  History,
  Layers,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { AttemptList } from "@/components/blocks/attempt-list";
import { BandPill } from "@/components/blocks/band-pill";
import { EmptyState } from "@/components/blocks/empty-state";
import { ErrorAlert } from "@/components/blocks/error-alert";
import { SKILL_META } from "@/components/blocks/skill-meta";
import { BandTimelineChart } from "@/components/charts/band-timeline-chart";
import { Page } from "@/components/layout/app-shell";
import { PlanTaskRow } from "@/components/plan/plan-task-row";
import { usePlanToggle } from "@/components/plan/use-plan-toggle";
import { ProfileForm } from "@/components/profile/profile-form";
import { useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ATTEMPT_FORMS, CARD_FORMS, countLabel, DAY_FORMS, daysUntil, describeCountdown, formatMinutes, greeting, pluralRu } from "@/lib/study/dates";
import { planProgress, upcomingTasks } from "@/lib/study/plan";
import { bandGap, SKILLS } from "@/lib/study/progress";
import { useApiData } from "@/lib/study/use-api-data";
import type { AttemptSummary, ProgressSummary, StudyPlan, User } from "@/lib/types";
import { cn, formatBand, formatDate, SKILL_LABELS } from "@/lib/utils";

function OnboardingCard({ user, onDone }: { user: User; onDone: () => void }) {
  return (
    <Card className="relative overflow-hidden border-primary/30">
      <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-primary/10 blur-3xl" aria-hidden />
      <button onClick={onDone} className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground hover:text-foreground" aria-label="Скрыть">
        <X className="size-4" />
      </button>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary">
            <Sparkles className="size-5" />
          </span>
          <div>
            <CardTitle className="font-serif text-xl">Давайте настроим подготовку</CardTitle>
            <CardDescription>Цель и дата экзамена помогут составить план и показать, сколько осталось до целевого балла.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ProfileForm
          user={user}
          showName={false}
          submitLabel="Сохранить и продолжить"
          onSaved={onDone}
          secondaryAction={
            <Button type="button" variant="ghost" onClick={onDone}>
              Позже
            </Button>
          }
        />
      </CardContent>
    </Card>
  );
}

function HeroCard({ user, summary }: { user: User; summary: ProgressSummary | undefined }) {
  const [hour] = React.useState(() => new Date().getHours());
  const days = daysUntil(user.exam_date);
  const target = summary?.target_band ?? user.target_band;
  const current = summary?.overall_estimate ?? null;
  const gap = bandGap(current, target);
  const firstName = (user.name || "").split(" ")[0];

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[oklch(0.45_0.2_288)] to-[oklch(0.4_0.17_315)] p-6 text-primary-foreground shadow-xl shadow-primary/20 sm:p-8">
      <div className="bg-grid absolute inset-0 opacity-15 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" aria-hidden />
      <div className="absolute -right-16 -top-24 size-72 rounded-full bg-highlight/25 blur-3xl" aria-hidden />
      <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="text-sm text-primary-foreground/75">
            {greeting(hour)}
            {firstName ? `, ${firstName}` : ""}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
            {gap == null ? "Продолжим подготовку к IELTS" : gap === 0 ? "Вы на уровне цели — закрепим результат" : `До цели ${formatBand(gap)} балла`}
          </h1>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur">
              <CalendarClock className="size-4" />
              {describeCountdown(days)}
              {user.exam_date && days != null && days >= 0 && <span className="text-primary-foreground/70">· {formatDate(user.exam_date, { day: "numeric", month: "long" })}</span>}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur">
              <Flame className="size-4" />
              {summary ? `Серия: ${countLabel(summary.streak_days, DAY_FORMS)}` : "Серия: —"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur">
              {user.exam_type === "academic" ? "Academic" : "General Training"}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <div className="text-xs uppercase tracking-wide text-primary-foreground/70">Текущая оценка</div>
            <div className="mt-1 font-serif text-4xl font-semibold tabular-nums">{summary ? formatBand(current) : "…"}</div>
            <div className="mt-1 text-xs text-primary-foreground/70">приблизительно, по попыткам</div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <div className="flex items-center gap-1 text-xs uppercase tracking-wide text-primary-foreground/70">
              <Target className="size-3.5" /> Цель
            </div>
            <div className="mt-1 font-serif text-4xl font-semibold tabular-nums">{formatBand(target)}</div>
            <Link href="/settings" className="mt-1 inline-block text-xs text-primary-foreground/80 underline-offset-4 hover:underline">
              {target == null ? "Указать цель" : "Изменить"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function SkillCards({ summary }: { summary: ProgressSummary | undefined }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {SKILLS.map((s) => {
        const meta = SKILL_META[s];
        const p = summary?.skills[s];
        return (
          <Link
            key={s}
            href={meta.href}
            className="group flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
          >
            <div className="flex items-center justify-between">
              <span className={cn("grid size-10 place-items-center rounded-xl", meta.soft)}>
                <meta.icon className="size-5" />
              </span>
              <ArrowRight className="size-4 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
            </div>
            <div className="mt-4 font-semibold">{SKILL_LABELS[s]}</div>
            {p ? (
              <>
                <div className="mt-3 flex items-end gap-4">
                  <div>
                    <div className="text-xs text-muted-foreground">Последний</div>
                    <div className="font-serif text-2xl font-semibold tabular-nums">{formatBand(p.latest_band)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Лучший</div>
                    <div className="font-serif text-2xl font-semibold tabular-nums text-muted-foreground">{formatBand(p.best_band)}</div>
                  </div>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">{p.attempts ? countLabel(p.attempts, ATTEMPT_FORMS) : "Ещё нет попыток — начните практику"}</div>
              </>
            ) : (
              <div className="mt-3 space-y-2">
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
            )}
          </Link>
        );
      })}
    </div>
  );
}

function TodayPlan() {
  const plan = useApiData<StudyPlan | null>("/study-plan");
  const toggle = usePlanToggle(plan.mutate);
  const [now] = React.useState(() => new Date());

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarCheck className="size-4 text-success" />
            План на сегодня
          </CardTitle>
          {plan.data && <CardDescription className="mt-1">Выполнено {planProgress(plan.data).percent}% плана</CardDescription>}
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/plan">Весь план</Link>
        </Button>
      </CardHeader>
      <CardContent className="flex-1">
        {plan.initialLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : plan.error ? (
          <ErrorAlert message={plan.error} onRetry={plan.reload} />
        ) : !plan.data ? (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center">
            <CalendarCheck className="size-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Плана подготовки пока нет</p>
            <p className="mt-1 text-xs text-muted-foreground">Составим расписание по неделям под вашу цель.</p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/plan">Составить план</Link>
            </Button>
          </div>
        ) : (
          (() => {
            const tasks = upcomingTasks(plan.data, now, 4);
            const progress = planProgress(plan.data);
            return (
              <div className="space-y-3">
                <Progress value={progress.percent} indicatorClassName="bg-success" />
                {tasks.length ? (
                  tasks.map((t) => <PlanTaskRow key={t.id} task={t} compact onToggle={(d) => void toggle(t.id, d)} />)
                ) : (
                  <p className="rounded-xl bg-success/10 p-4 text-sm text-success">Все задачи на сегодня выполнены. Отличная работа!</p>
                )}
              </div>
            );
          })()
        )}
      </CardContent>
    </Card>
  );
}

function RecentAttempts() {
  const attempts = useApiData<AttemptSummary[]>("/attempts?limit=5");
  return (
    <Card className="gap-3 pb-2">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-primary" />
          Последние попытки
        </CardTitle>
        <Button asChild variant="ghost" size="sm">
          <Link href="/results">Вся история</Link>
        </Button>
      </CardHeader>
      {attempts.initialLoading ? (
        <CardContent className="space-y-3 pb-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </CardContent>
      ) : attempts.error ? (
        <CardContent className="pb-4">
          <ErrorAlert message={attempts.error} onRetry={attempts.reload} />
        </CardContent>
      ) : !attempts.data?.length ? (
        <CardContent className="pb-4">
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Здесь появятся ваши тесты и эссе.{" "}
            <Link href="/reading" className="font-medium text-primary hover:underline">
              Начните с Reading
            </Link>
          </div>
        </CardContent>
      ) : (
        <AttemptList attempts={attempts.data} />
      )}
    </Card>
  );
}

export function DashboardView() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const summary = useApiData<ProgressSummary>("/progress/summary");
  const [dismissed, setDismissed] = React.useState(false);

  if (!user) return null;
  const welcome = params.get("welcome") === "1";
  const needsSetup = user.target_band == null || !user.exam_date;
  const showOnboarding = !dismissed && (welcome || needsSetup);

  function closeOnboarding() {
    setDismissed(true);
    if (welcome) router.replace("/dashboard");
    summary.reload();
  }

  const s = summary.data;
  const due = s?.vocabulary.due ?? 0;

  return (
    <Page className="space-y-6">
      {showOnboarding && <OnboardingCard user={user} onDone={closeOnboarding} />}
      <HeroCard user={user} summary={s} />
      {summary.error && <ErrorAlert message={summary.error} onRetry={summary.reload} />}
      <SkillCards summary={s} />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ChartLine className="size-4 text-chart-2" />
                Динамика баллов
              </CardTitle>
              <CardDescription className="mt-1">Оценки по навыкам за всё время</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/progress">Подробнее</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {!s ? (
              <Skeleton className="h-[260px]" />
            ) : s.timeline.length ? (
              <BandTimelineChart timeline={s.timeline} target={s.target_band} height={260} />
            ) : (
              <EmptyState
                icon={ChartLine}
                title="Графику нужны данные"
                description="Пройдите первый тест — и здесь появится линия вашего прогресса."
                className="py-10"
                action={
                  <Button asChild size="sm">
                    <Link href="/listening">Начать с Listening</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>
        <TodayPlan />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <RecentAttempts />
        <div className="grid gap-4">
          <Link
            href="/flashcards"
            className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
          >
            <div className="flex items-start justify-between">
              <span className="grid size-10 place-items-center rounded-xl bg-success/12 text-success">
                <Layers className="size-5" />
              </span>
              <span className="font-serif text-3xl font-semibold tabular-nums">{s ? due : "…"}</span>
            </div>
            <div className="mt-3 font-semibold">Карточки на повторение</div>
            <div className="text-sm text-muted-foreground">
              {s
                ? due
                  ? `${due} ${pluralRu(due, CARD_FORMS)} ждут повторения`
                  : s.vocabulary.total
                    ? "На сегодня всё повторено"
                    : "Добавьте слова в словарь"
                : "Загрузка…"}
            </div>
            {s && (
              <div className="mt-3 text-xs text-muted-foreground">
                В словаре {s.vocabulary.total}, выучено {s.vocabulary.mastered}
              </div>
            )}
          </Link>
          <div className="grid grid-cols-2 gap-4">
            <Link href="/mock-exams" className="group rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary">
                <ClipboardList className="size-5" />
              </span>
              <div className="mt-3 font-semibold">Пробный экзамен</div>
              <div className="text-xs text-muted-foreground">Все 4 части с таймером</div>
            </Link>
            <Link href="/tutor" className="group rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg">
              <span className="grid size-10 place-items-center rounded-xl bg-chart-4/12 text-chart-4">
                <GraduationCap className="size-5" />
              </span>
              <div className="mt-3 font-semibold">ИИ-преподаватель</div>
              <div className="text-xs text-muted-foreground">Спросите что угодно</div>
            </Link>
          </div>
          {s && (
            <div className="rounded-2xl border bg-card p-5 text-sm shadow-sm">
              <div className="text-muted-foreground">Всего занятий</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-serif text-2xl font-semibold">{formatMinutes(s.study_minutes)}</span>
                <span className="text-muted-foreground">{countLabel(s.total_attempts, ATTEMPT_FORMS)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {s && s.overall_estimate != null && (
        <p className="text-center text-xs text-muted-foreground">
          Текущая оценка <BandPill band={s.overall_estimate} size="sm" className="mx-1 align-middle" /> рассчитана по вашим попыткам и не является официальным
          результатом IELTS.
        </p>
      )}
    </Page>
  );
}
