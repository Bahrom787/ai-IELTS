"use client";

import { BookOpenText, Clock, Highlighter, ListChecks, RotateCcw, ScrollText } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { DifficultyBadge } from "@/components/exam/catalog";
import { ExamIntro } from "@/components/exam/exam-intro";
import { MODULE_LABELS } from "@/components/exam/labels";
import { ErrorState, RunnerSkeleton } from "@/components/exam/states";
import { useAttemptBootstrap } from "@/components/exam/use-attempt-bootstrap";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { AttemptResult } from "@/components/results/attempt-result";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Attempt, ReadingTest } from "@/lib/types";

import { ReadingRunner } from "./reading-runner";

export function ReadingScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const boot = useAttemptBootstrap<ReadingTest>("reading", id);
  const [done, setDone] = React.useState<Attempt | null>(null);

  if (boot.phase === "error") return <ErrorState message={boot.error ?? ""} backHref="/reading" />;
  if (boot.phase === "loading" || !boot.content) return <RunnerSkeleton />;
  const test = boot.content;
  const exitHref = boot.mockId ? `/mock-exams/attempt/${boot.mockId}` : "/reading";

  if (done) {
    return (
      <Page>
        <PageHeader title="Результат Reading" description={test.title} />
        <AttemptResult
          initial={done}
          content={test}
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
                <RotateCcw /> Пройти ещё раз
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/reading">К списку тестов</Link>
              </Button>
            </>
          }
        />
      </Page>
    );
  }

  if (boot.phase === "running" && boot.attempt) {
    return (
      <ReadingRunner
        key={boot.attempt.id}
        test={test}
        attempt={boot.attempt}
        initialElapsed={boot.initialElapsed}
        exitHref={exitHref}
        onSubmitted={(a) => {
          window.scrollTo({ top: 0 });
          if (boot.mockId) {
            toast.success("Reading сдан", { description: "Переходим к следующей части экзамена." });
            router.push(`/mock-exams/attempt/${boot.mockId}`);
          } else setDone(a);
        }}
      />
    );
  }

  return (
    <ExamIntro
      icon={BookOpenText}
      skill="Reading"
      title={test.title}
      description={test.description}
      badges={
        <>
          <Badge variant="outline">{MODULE_LABELS[test.module]}</Badge>
          <DifficultyBadge difficulty={test.difficulty} />
        </>
      }
      facts={[
        { icon: ListChecks, label: "Вопросов", value: test.question_count },
        { icon: Clock, label: "Время", value: `${test.duration_minutes || 60} мин` },
        { icon: ScrollText, label: "Текстов", value: test.passages.length },
        { icon: Highlighter, label: "Выделение", value: "Есть" },
      ]}
      mode={boot.mode}
      onModeChange={boot.setMode}
      lockedMode={!!boot.mockId}
      modeHints={{
        practice: ["Таймер показывает прошедшее время", "Можно не торопиться и разбирать текст", "Разбор ответов сразу после отправки"],
        exam: ["Обратный отсчёт 60 минут", "Автоотправка, когда время выйдет", "Условия, близкие к экзамену"],
      }}
      onStart={() => void boot.start()}
      starting={boot.starting}
      backHref={exitHref}
      backLabel={boot.mockId ? "К пробному экзамену" : "К списку тестов"}
      startLabel={boot.mockId ? "Начать Reading" : "Начать тест"}
    >
      <Alert variant="info">
        <Highlighter />
        <AlertTitle>Работайте с текстом как на бумаге</AlertTitle>
        <AlertDescription>
          Выделите фрагмент мышью или пальцем — появится панель: «Выделить» или «В словарь». Нажмите на выделение, чтобы убрать его. Выделения сохраняются при переключении
          между текстами.
        </AlertDescription>
      </Alert>
    </ExamIntro>
  );
}
