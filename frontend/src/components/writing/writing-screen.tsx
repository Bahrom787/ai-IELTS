"use client";

import { Clock, FileBarChart, Mail, PenLine, RotateCcw, ScrollText, Type } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { AiStatusNotice } from "@/components/exam/ai-status-notice";
import { DifficultyBadge } from "@/components/exam/catalog";
import { ExamIntro } from "@/components/exam/exam-intro";
import { MODULE_LABELS } from "@/components/exam/labels";
import { ErrorState, RunnerSkeleton } from "@/components/exam/states";
import { useAttemptBootstrap } from "@/components/exam/use-attempt-bootstrap";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { AttemptResult } from "@/components/results/attempt-result";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Attempt, WritingTask } from "@/lib/types";

import { PromptCard } from "./prompt-card";
import { WritingRunner } from "./writing-runner";

export function WritingScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const boot = useAttemptBootstrap<WritingTask>("writing", id);
  const [done, setDone] = React.useState<Attempt | null>(null);

  if (boot.phase === "error") return <ErrorState message={boot.error ?? ""} backHref="/writing" />;
  if (boot.phase === "loading" || !boot.content) return <RunnerSkeleton />;
  const task = boot.content;
  const exitHref = boot.mockId ? `/mock-exams/attempt/${boot.mockId}` : "/writing";

  if (done) {
    return (
      <Page>
        <PageHeader title={`Результат Writing Task ${task.task_type}`} description={task.title} />
        <AttemptResult
          initial={done}
          content={task}
          actions={
            <>
              <Button
                variant="outline"
                onClick={() => {
                  boot.reset();
                  setDone(null);
                  window.scrollTo({ top: 0 });
                }}
              >
                <RotateCcw /> Написать заново
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/writing">Другие задания</Link>
              </Button>
            </>
          }
        />
      </Page>
    );
  }

  if (boot.phase === "running" && boot.attempt) {
    return (
      <WritingRunner
        key={boot.attempt.id}
        task={task}
        attempt={boot.attempt}
        initialElapsed={boot.initialElapsed}
        exitHref={exitHref}
        onSubmitted={(a) => {
          window.scrollTo({ top: 0 });
          if (boot.mockId) {
            toast.success(`Writing Task ${task.task_type} отправлен`, { description: "ИИ проверяет текст в фоне. Переходим к экзамену." });
            router.push(`/mock-exams/attempt/${boot.mockId}`);
          } else setDone(a);
        }}
      />
    );
  }

  const kindLabel = task.task_type === 2 ? "Эссе" : task.visual ? "Описание графика" : "Письмо";
  const KindIcon = task.task_type === 2 ? ScrollText : task.visual ? FileBarChart : Mail;
  return (
    <ExamIntro
      icon={PenLine}
      skill={`Writing · Task ${task.task_type}`}
      title={task.title}
      description={task.description}
      badges={
        <>
          <Badge variant="outline">{MODULE_LABELS[task.module]}</Badge>
          <DifficultyBadge difficulty={task.difficulty} />
        </>
      }
      facts={[
        { icon: KindIcon, label: "Тип", value: kindLabel },
        { icon: Type, label: "Минимум", value: `${task.min_words} слов` },
        { icon: Clock, label: "Время", value: `${task.time_minutes} мин` },
        { icon: PenLine, label: "Проверка", value: "ИИ, 4 критерия" },
      ]}
      mode={boot.mode}
      onModeChange={boot.setMode}
      lockedMode={!!boot.mockId}
      modeHints={{
        practice: ["Таймер показывает прошедшее время", "Можно писать дольше лимита", "Черновик сохраняется автоматически"],
        exam: [`Обратный отсчёт ${task.time_minutes} минут`, "Автоотправка, когда время выйдет", "Без проверки орфографии — как на экзамене"],
      }}
      onStart={() => void boot.start()}
      starting={boot.starting}
      backHref={exitHref}
      backLabel={boot.mockId ? "К пробному экзамену" : "К заданиям"}
      startLabel={boot.mockId ? `Начать Task ${task.task_type}` : "Начать писать"}
    >
      <AiStatusNotice what="текст" />
      {boot.mode === "practice" ? (
        <PromptCard task={task} />
      ) : (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">В режиме экзамена задание откроется вместе с таймером.</p>
      )}
    </ExamIntro>
  );
}
