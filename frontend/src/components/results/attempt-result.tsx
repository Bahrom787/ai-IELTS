"use client";

import { AlertCircle, ArrowRight, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { runnerHref } from "@/components/exam/labels";
import { errorText } from "@/components/exam/use-api";
import { usePollAttempt } from "@/components/exam/use-poll-attempt";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { post } from "@/lib/api";
import type { Attempt, ListeningTest, MockExam, ObjectiveResult, ReadingTest, SpeakingResult, SpeakingTopic, WritingResult, WritingTask } from "@/lib/types";

import { EvaluatingState } from "./evaluating-state";
import { MockResultView } from "./mock-result";
import { ObjectiveResultView } from "./objective-result";
import { SpeakingResultView } from "./speaking-result";
import { WritingResultView } from "./writing-result";

export type AnyContent = ListeningTest | ReadingTest | WritingTask | SpeakingTopic | MockExam;

export function essayOf(a: Attempt): string {
  const t = (a.answers as { text?: unknown } | null)?.text;
  return typeof t === "string" ? t : "";
}

/** Links from a mock attempt's skill bands to the children's detailed results (latest finished child per skill). */
export function mockChildLinks(a: Attempt) {
  const pick = (kind: string) =>
    [...a.children]
      .filter((c) => c.kind === kind && c.status !== "in_progress")
      .sort((x, y) => (y.submitted_at ?? y.started_at).localeCompare(x.submitted_at ?? x.started_at))[0];
  const out: Partial<Record<"listening" | "reading" | "writing" | "speaking", string>> = {};
  for (const k of ["listening", "reading", "speaking"] as const) {
    const c = pick(k);
    if (c) out[k] = `/results/${c.id}`;
  }
  const w = pick("writing");
  if (w) out.writing = `/results/${w.id}`;
  return out;
}

/**
 * Renders any attempt by status: polling while the AI evaluates, retry when it failed,
 * a resume link when still in progress, and the right result view when completed.
 */
export function AttemptResult({
  initial,
  content,
  actions,
  onChange,
}: {
  initial: Attempt;
  content?: AnyContent | null;
  actions?: React.ReactNode;
  onChange?: (a: Attempt) => void;
}) {
  const [attempt, setAttempt] = React.useState(initial);
  const [retrying, setRetrying] = React.useState(false);

  const update = React.useCallback(
    (a: Attempt) => {
      setAttempt(a);
      onChange?.(a);
    },
    [onChange],
  );

  usePollAttempt(attempt.id, attempt.status === "evaluating", update);

  const retry = async () => {
    setRetrying(true);
    try {
      update(await post<Attempt>(`/attempts/${attempt.id}/retry`));
      toast.success("Проверка запущена повторно");
    } catch (e) {
      toast.error("Не удалось перезапустить проверку", { description: errorText(e) });
    } finally {
      setRetrying(false);
    }
  };

  if (attempt.status === "evaluating") {
    return <EvaluatingState kind={attempt.kind === "speaking" ? "speaking" : "writing"} />;
  }

  if (attempt.status === "failed") {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Не удалось получить оценку ИИ</AlertTitle>
          <AlertDescription>{attempt.error || "Сервис оценки временно недоступен. Ваши ответы сохранены."}</AlertDescription>
        </Alert>
        <Button onClick={() => void retry()} disabled={retrying}>
          {retrying ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          Повторить проверку
        </Button>
      </div>
    );
  }

  if (attempt.status === "in_progress") {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border bg-card p-6 text-center">
        <h2 className="font-serif text-xl font-semibold">Попытка ещё не завершена</h2>
        <p className="mt-2 text-sm text-muted-foreground">Ответы сохранены. Продолжите с того места, где остановились.</p>
        <Button className="mt-4" asChild>
          <Link href={runnerHref(attempt.kind, attempt.content_id, attempt.id, attempt.parent_id)}>
            Продолжить <ArrowRight />
          </Link>
        </Button>
      </div>
    );
  }

  const r = attempt.result;
  if (!r) {
    return (
      <Alert>
        <AlertCircle />
        <AlertTitle>Результат пока недоступен</AlertTitle>
        <AlertDescription>Попробуйте обновить страницу позже.</AlertDescription>
      </Alert>
    );
  }

  switch (r.type) {
    case "objective":
      return (
        <ObjectiveResultView
          attempt={attempt}
          result={r as ObjectiveResult}
          test={content && (content.kind === "listening" || content.kind === "reading") ? content : null}
          actions={actions}
        />
      );
    case "writing": {
      const task = content?.kind === "writing" ? content : null;
      return <WritingResultView result={r as WritingResult} essay={essayOf(attempt)} taskType={task?.task_type ?? null} prompt={task?.prompt} actions={actions} />;
    }
    case "speaking":
      return <SpeakingResultView result={r as SpeakingResult} actions={actions} />;
    case "mock":
      return <MockResultView result={r} links={mockChildLinks(attempt)} title={attempt.content_title} />;
    default:
      return null;
  }
}
