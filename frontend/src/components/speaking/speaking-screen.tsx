"use client";

import { Clock, Headphones, MessagesSquare, Mic, RotateCcw, Volume2 } from "lucide-react";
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
import { useSpeechSupported } from "@/components/listening/use-speech";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { AttemptResult } from "@/components/results/attempt-result";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Attempt, SpeakingTopic } from "@/lib/types";

import { useMicrophone, useRecordingSupported } from "./media";
import { MicCheck } from "./mic-check";
import { SpeakingRunner } from "./speaking-runner";

export function SpeakingScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const boot = useAttemptBootstrap<SpeakingTopic>("speaking", id);
  const [done, setDone] = React.useState<Attempt | null>(null);
  const mic = useMicrophone();
  const recordingSupported = useRecordingSupported();
  const ttsSupported = useSpeechSupported();

  if (boot.phase === "error") return <ErrorState message={boot.error ?? ""} backHref="/speaking" />;
  if (boot.phase === "loading" || !boot.content) return <RunnerSkeleton />;
  const topic = boot.content;
  const exitHref = boot.mockId ? `/mock-exams/attempt/${boot.mockId}` : "/speaking";

  if (done) {
    return (
      <Page>
        <PageHeader title="Результат Speaking" description={topic.title} />
        <AttemptResult
          initial={done}
          content={topic}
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
                <Link href="/speaking">Другие темы</Link>
              </Button>
            </>
          }
        />
      </Page>
    );
  }

  if (boot.phase === "running" && boot.attempt) {
    return (
      <SpeakingRunner
        key={boot.attempt.id}
        topic={topic}
        attempt={boot.attempt}
        mic={mic}
        initialElapsed={boot.initialElapsed}
        exitHref={exitHref}
        onSubmitted={(a) => {
          window.scrollTo({ top: 0 });
          if (boot.mockId) {
            toast.success("Speaking завершён", { description: "ИИ оценивает ответы в фоне. Переходим к экзамену." });
            router.push(`/mock-exams/attempt/${boot.mockId}`);
          } else setDone(a);
        }}
      />
    );
  }

  const questions = topic.part1.questions.length + 1 + topic.part3.questions.length;
  return (
    <ExamIntro
      icon={Mic}
      skill="Speaking"
      title={topic.title}
      description={topic.description}
      badges={
        <>
          <Badge variant="outline">{MODULE_LABELS[topic.module]}</Badge>
          <DifficultyBadge difficulty={topic.difficulty} />
        </>
      }
      facts={[
        { icon: MessagesSquare, label: "Вопросов", value: questions },
        { icon: Clock, label: "Время", value: "11–14 мин" },
        { icon: Mic, label: "Части", value: "1 · 2 · 3" },
        { icon: Volume2, label: "Экзаменатор", value: ttsSupported ? "Голос" : "Текст" },
      ]}
      mode={boot.mode}
      onModeChange={boot.setMode}
      lockedMode={!!boot.mockId}
      modeHints={{
        practice: ["Вы сами начинаете ответ", "Вопрос можно прослушать повторно", "Перезапись ответа до перехода дальше"],
        exam: ["Запись начинается сразу после вопроса", "Вопрос звучит один раз", "Строгие лимиты времени на ответ"],
      }}
      onStart={() => void boot.start()}
      starting={boot.starting}
      startDisabled={mic.status !== "ready"}
      backHref={exitHref}
      backLabel={boot.mockId ? "К пробному экзамену" : "К темам"}
      startLabel={mic.status === "ready" ? (boot.mockId ? "Начать Speaking" : "Начать экзамен") : "Сначала проверьте микрофон"}
    >
      <MicCheck mic={mic} />
      {recordingSupported && !ttsSupported && (
        <Alert variant="warning">
          <Volume2 />
          <AlertTitle>Озвучивание вопросов недоступно</AlertTitle>
          <AlertDescription>Браузер не поддерживает синтез речи: вопросы экзаменатора будут показаны только текстом.</AlertDescription>
        </Alert>
      )}
      <Alert variant="info">
        <Headphones />
        <AlertTitle>Лучше в наушниках</AlertTitle>
        <AlertDescription>
          Так голос экзаменатора не попадёт в запись. Лимиты: Part 1 — до 45 секунд на ответ, Part 2 — минута на подготовку и до 2 минут речи, Part 3 — до 60 секунд.
        </AlertDescription>
      </Alert>
      <AiStatusNotice what="записи" speech />
    </ExamIntro>
  );
}
