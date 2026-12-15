"use client";

import { BarChart3, Clock, Headphones, ListChecks, RotateCcw, Volume2 } from "lucide-react";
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
import type { Attempt, ListeningTest } from "@/lib/types";

import { ListeningRunner } from "./listening-runner";
import { useSpeechSupported } from "./use-speech";

export function ListeningScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const boot = useAttemptBootstrap<ListeningTest>("listening", id);
  const [done, setDone] = React.useState<Attempt | null>(null);
  const supported = useSpeechSupported();

  if (boot.phase === "error") return <ErrorState message={boot.error ?? ""} backHref="/listening" />;
  if (boot.phase === "loading" || !boot.content) return <RunnerSkeleton />;
  const test = boot.content;
  const exitHref = boot.mockId ? `/mock-exams/attempt/${boot.mockId}` : "/listening";

  if (done) {
    return (
      <Page>
        <PageHeader title="Результат Listening" description={test.title} />
        <AttemptResult
          initial={done}
          content={test}
          actions={
            <>
              <Button variant="outline" onClick={() => {
                  boot.reset();
                  setDone(null);
                  window.scrollTo({ top: 0 });
                }}>
                <RotateCcw /> Пройти ещё раз
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/listening">К списку тестов</Link>
              </Button>
            </>
          }
        />
      </Page>
    );
  }

  if (boot.phase === "running" && boot.attempt) {
    return (
      <ListeningRunner
        key={boot.attempt.id}
        test={test}
        attempt={boot.attempt}
        initialElapsed={boot.initialElapsed}
        exitHref={exitHref}
        onSubmitted={(a) => {
          window.scrollTo({ top: 0 });
          if (boot.mockId) {
            toast.success("Listening сдан", { description: "Переходим к следующей части экзамена." });
            router.push(`/mock-exams/attempt/${boot.mockId}`);
          } else setDone(a);
        }}
      />
    );
  }

  const needsTts = test.sections.some((s) => !s.audio_url);
  return (
    <ExamIntro
      icon={Headphones}
      skill="Listening"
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
        { icon: Clock, label: "Время", value: `${test.duration_minutes} мин` },
        { icon: BarChart3, label: "Частей", value: test.sections.length },
        { icon: Volume2, label: "Аудио", value: needsTts ? "Синтез речи" : "Запись" },
      ]}
      mode={boot.mode}
      onModeChange={boot.setMode}
      lockedMode={!!boot.mockId}
      modeHints={{
        practice: ["Таймер показывает прошедшее время", "Пауза, перемотка и скорость 0.75–1.25×", "Скрипт доступен после прослушивания"],
        exam: ["Обратный отсчёт и автоотправка", "Каждая часть звучит один раз", "Скрипт — только после отправки"],
      }}
      onStart={() => void boot.start()}
      starting={boot.starting}
      backHref={exitHref}
      backLabel={boot.mockId ? "К пробному экзамену" : "К списку тестов"}
      startLabel={boot.mockId ? "Начать Listening" : "Начать тест"}
    >
      {needsTts && !supported && (
        <Alert variant="warning">
          <Volume2 />
          <AlertTitle>Браузер не поддерживает синтез речи</AlertTitle>
          <AlertDescription>Аудио к этому тесту воспроизводится средствами браузера. Откройте страницу в актуальном Chrome, Edge или Safari.</AlertDescription>
        </Alert>
      )}
      {needsTts && supported && (
        <Alert variant="info">
          <Headphones />
          <AlertTitle>Наденьте наушники и проверьте громкость</AlertTitle>
          <AlertDescription>Аудио озвучивается голосами вашего браузера (лучше всего британские голоса en-GB). Звучание может отличаться от реального экзамена.</AlertDescription>
        </Alert>
      )}
    </ExamIntro>
  );
}
