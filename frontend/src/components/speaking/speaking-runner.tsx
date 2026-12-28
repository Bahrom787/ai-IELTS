"use client";

import {
  AlertCircle,
  ArrowRight,
  Check,
  CircleStop,
  Loader2,
  Mic,
  NotebookPen,
  RefreshCw,
  RotateCcw,
  Send,
  Subtitles,
  Volume2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { AiStatusNotice } from "@/components/exam/ai-status-notice";
import { clearStored, ExamTimer, useExamClock } from "@/components/exam/exam-timer";
import { RunnerBar } from "@/components/exam/runner-bar";
import { errorText } from "@/components/exam/use-api";
import { elapsedKey } from "@/components/exam/use-attempt-bootstrap";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { post, upload } from "@/lib/api";
import type { Attempt, SpeakingAnswer, SpeakingTopic } from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

import { type Microphone, type Recording, useCaptionsSupported, useExaminer, useLiveCaptions, useNow, useRecorder } from "./media";
import { LevelMeter, MicCheck } from "./mic-check";
import { buildSteps, firstPending, PART_INFO, responsesByKey, type SpeakingStep, stepKey } from "./steps";
import { blobToWav } from "./wav";

type Phase = "part-intro" | "asking" | "prep" | "ready" | "recording" | "processing" | "review" | "finishing";

type Take = { wav: Blob; duration: number; url: string } | { error: string };

type UploadState =
  | { status: "uploading"; wav: Blob; duration: number }
  | { status: "error"; wav: Blob; duration: number; error: string }
  | { status: "done"; answer: SpeakingAnswer };

const MIN_SECONDS = 2;

export function SpeakingRunner({
  topic,
  attempt,
  mic,
  initialElapsed,
  exitHref,
  onSubmitted,
}: {
  topic: SpeakingTopic;
  attempt: Attempt;
  mic: Microphone;
  initialElapsed: number;
  exitHref: string;
  onSubmitted: (a: Attempt) => void;
}) {
  const exam = attempt.mode === "exam";
  const steps = React.useMemo(() => buildSteps(topic), [topic]);
  const [uploads, setUploads] = React.useState<Record<string, UploadState>>(() => {
    const out: Record<string, UploadState> = {};
    for (const [k, a] of Object.entries(responsesByKey(attempt.answers))) out[k] = { status: "done", answer: a };
    return out;
  });
  const [idx, setIdx] = React.useState(() => firstPending(steps, responsesByKey(attempt.answers)));
  const step: SpeakingStep | undefined = steps[idx];
  const [phase, setPhase] = React.useState<Phase>(() => (idx >= steps.length ? "finishing" : "part-intro"));
  const [askNonce, setAskNonce] = React.useState(0);
  const [take, setTake] = React.useState<Take | null>(null);
  const [notes, setNotes] = React.useState("");
  const [prepEndsAt, setPrepEndsAt] = React.useState<number | null>(null);
  const [captionsOn, setCaptionsOn] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const captionsId = React.useId();

  const examiner = useExaminer();
  const recorder = useRecorder(mic.stream);
  const captionsSupported = useCaptionsSupported();
  const captions = useLiveCaptions(captionsOn && phase === "recording");
  const now = useNow(phase === "prep" || phase === "recording");

  const elapsedRef = React.useRef(initialElapsed);
  const elapsed = useExamClock({ running: !submitting, initialElapsed, storageKey: elapsedKey(attempt.id) });
  React.useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  // Revoke object URLs of replaced takes.
  React.useEffect(() => {
    const url = take && "url" in take ? take.url : null;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [take]);

  // ---------------------------------------------------------------- recording

  const beginRecording = React.useCallback(() => {
    if (!step) return;
    examiner.cancel();
    setPrepEndsAt(null);
    setTake(null);
    const ok = recorder.start(step.maxSeconds, async (r: Recording) => {
      setPhase("processing");
      try {
        const { wav, duration } = await blobToWav(r.blob);
        setTake({ wav, duration, url: URL.createObjectURL(r.blob) });
      } catch {
        setTake({ error: "Не удалось обработать запись. Попробуйте записать ответ ещё раз." });
      }
      setPhase("review");
    });
    if (ok) setPhase("recording");
    else toast.error("Не удалось начать запись", { description: "Проверьте микрофон и попробуйте ещё раз." });
  }, [step, recorder, examiner]);

  const afterAsk = React.useCallback(() => {
    if (!step) return;
    if (step.prepSeconds > 0) {
      setPrepEndsAt(Date.now() + step.prepSeconds * 1000);
      setPhase("prep");
    } else if (exam) {
      beginRecording();
    } else {
      setPhase("ready");
    }
  }, [step, exam, beginRecording]);

  const afterAskRef = React.useRef(afterAsk);
  const beginRef = React.useRef(beginRecording);
  React.useEffect(() => {
    afterAskRef.current = afterAsk;
    beginRef.current = beginRecording;
  }, [afterAsk, beginRecording]);

  // Examiner reads the question.
  React.useEffect(() => {
    if (phase !== "asking" || !step) return;
    let alive = true;
    void examiner.speak(step.spoken).then(() => {
      if (alive) afterAskRef.current();
    });
    return () => {
      alive = false;
      examiner.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run per question / explicit repeat only
  }, [phase, idx, askNonce]);

  // Part 2 preparation ends -> start speaking automatically.
  React.useEffect(() => {
    if (phase !== "prep" || prepEndsAt == null) return;
    const t = window.setTimeout(() => beginRef.current(), Math.max(0, prepEndsAt - Date.now()));
    return () => window.clearTimeout(t);
  }, [phase, prepEndsAt]);

  // ---------------------------------------------------------------- uploads

  const sendUpload = React.useCallback(
    async (s: SpeakingStep, wav: Blob, duration: number) => {
      const key = stepKey(s.part, s.index);
      setUploads((u) => ({ ...u, [key]: { status: "uploading", wav, duration } }));
      const form = new FormData();
      form.append("file", wav, "answer.wav");
      form.append("part", String(s.part));
      form.append("question_index", String(s.index));
      form.append("duration_seconds", duration.toFixed(2));
      try {
        const answer = await upload<SpeakingAnswer>(`/attempts/${attempt.id}/speaking-audio`, form);
        setUploads((u) => ({ ...u, [key]: { status: "done", answer } }));
      } catch (e) {
        setUploads((u) => ({ ...u, [key]: { status: "error", wav, duration, error: errorText(e) } }));
      }
    },
    [attempt.id],
  );

  const goNext = () => {
    if (!step || !take || !("wav" in take)) return;
    void sendUpload(step, take.wav, take.duration);
    setTake(null);
    if (step.part === 2) setNotes("");
    const next = idx + 1;
    setIdx(next);
    setPhase(next >= steps.length ? "finishing" : steps[next].firstOfPart ? "part-intro" : "asking");
  };

  const reRecord = () => {
    setTake(null);
    if (exam || step?.prepSeconds) beginRecording();
    else setPhase("ready");
  };

  const pending = Object.values(uploads).filter((u) => u.status === "uploading").length;
  const failed = steps.filter((s) => uploads[stepKey(s.part, s.index)]?.status === "error");
  const answered = steps.filter((s) => uploads[stepKey(s.part, s.index)]?.status === "done").length;

  const submit = async () => {
    setSubmitting(true);
    try {
      const a = await post<Attempt>(`/attempts/${attempt.id}/submit`, { time_spent_seconds: elapsedRef.current });
      clearStored(elapsedKey(attempt.id));
      onSubmitted(a);
    } catch (e) {
      setSubmitting(false);
      toast.error("Не удалось завершить экзамен", { description: errorText(e) });
    }
  };

  // ---------------------------------------------------------------- render

  const statusList = <AnswerStatusList steps={steps} uploads={uploads} current={phase === "finishing" ? -1 : idx} onRetry={(s, u) => void sendUpload(s, u.wav, u.duration)} />;

  let main: React.ReactNode;
  if (mic.status !== "ready" && phase !== "finishing") {
    main = (
      <div className="space-y-4">
        <Alert variant="info">
          <Mic />
          <AlertTitle>Нужен микрофон</AlertTitle>
          <AlertDescription>Чтобы продолжить экзамен, включите микрофон. Уже записанные ответы сохранены.</AlertDescription>
        </Alert>
        <MicCheck mic={mic} />
      </div>
    );
  } else if (phase === "finishing" || !step) {
    main = (
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-success/10 via-transparent to-primary/10" />
        <CardContent className="relative space-y-5">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-success/15 text-success">
              <Check className="size-6" />
            </span>
            <div>
              <h2 className="font-serif text-2xl font-semibold">That is the end of the speaking test</h2>
              <p className="text-sm text-muted-foreground">Все части пройдены. Отправьте ответы на оценку.</p>
            </div>
          </div>
          {pending > 0 && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
              <Loader2 className="size-4 animate-spin" /> Отправляем записи: осталось {pending}…
            </p>
          )}
          {failed.length > 0 && pending === 0 && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Не все записи отправлены</AlertTitle>
              <AlertDescription>Нажмите «Повторить» рядом с вопросом в списке. Можно завершить и без них, но оценка будет менее точной.</AlertDescription>
            </Alert>
          )}
          <AiStatusNotice what="записи" speech />
          <Button size="lg" onClick={() => void submit()} disabled={submitting || pending > 0 || answered === 0}>
            {submitting ? <Loader2 className="animate-spin" /> : <Send />}
            Завершить и получить оценку
          </Button>
          {answered === 0 && pending === 0 && <p className="text-sm text-muted-foreground">Нет ни одного отправленного ответа.</p>}
        </CardContent>
      </Card>
    );
  } else if (phase === "part-intro") {
    const info = PART_INFO[step.part];
    main = (
      <Card className="relative overflow-hidden py-10">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-chart-4/12 via-transparent to-primary/10" />
        <CardContent className="relative flex flex-col items-center text-center">
          <div className="text-sm font-semibold uppercase tracking-widest text-primary">{info.title}</div>
          <h2 className="mt-2 font-serif text-3xl font-semibold">{info.subtitle}</h2>
          <p className="mt-3 max-w-md text-muted-foreground">{info.description}</p>
          <Button size="lg" className="mt-6" onClick={() => setPhase("asking")}>
            Начать {info.title} <ArrowRight />
          </Button>
        </CardContent>
      </Card>
    );
  } else {
    const remainingPrep = prepEndsAt ? Math.max(0, Math.ceil((prepEndsAt - now) / 1000)) : step.prepSeconds;
    const recElapsed = recorder.startedAt ? Math.max(0, (now - recorder.startedAt) / 1000) : 0;
    const recRemaining = Math.max(0, Math.ceil(step.maxSeconds - recElapsed));
    main = (
      <div className="space-y-5">
        <QuestionCard step={step} topic={topic} speaking={phase === "asking" && examiner.speaking} />

        {phase === "asking" && (
          <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
            <Volume2 className="size-4 animate-pulse text-primary" />
            {examiner.supported ? "Экзаменатор задаёт вопрос…" : "Озвучивание недоступно — прочитайте вопрос."}
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => examiner.cancel()}>
              Пропустить озвучку
            </Button>
          </div>
        )}

        {phase === "prep" && (
          <Card className="gap-4">
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">Подготовка</div>
                  <p className="text-sm text-muted-foreground">Запишите ключевые слова. Запись начнётся автоматически.</p>
                </div>
                <CountdownPill seconds={remainingPrep} total={step.prepSeconds} label="на подготовку" />
              </div>
              <Label htmlFor="cue-notes" className="sr-only">
                Заметки
              </Label>
              <Textarea id="cue-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Заметки (видны только вам)…" className="min-h-32 font-mono text-sm" />
              <Button onClick={beginRecording}>
                <Mic /> Начать говорить сейчас
              </Button>
            </CardContent>
          </Card>
        )}

        {phase === "ready" && (
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={beginRecording}>
              <Mic /> Начать ответ
            </Button>
            <Button variant="ghost" onClick={() => {
                setAskNonce((n) => n + 1);
                setPhase("asking");
              }}>
              <RotateCcw /> Повторить вопрос
            </Button>
            <span className="text-sm text-muted-foreground">До {step.maxSeconds} секунд</span>
          </div>
        )}

        {phase === "recording" && (
          <Card className="gap-4 border-destructive/30">
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-destructive">
                  <span className="size-2.5 animate-pulse rounded-full bg-destructive" /> Идёт запись
                </span>
                <CountdownPill seconds={recRemaining} total={step.maxSeconds} label="осталось" className="ml-auto" />
              </div>
              <LevelMeter stream={mic.stream} bars={40} className="justify-center rounded-xl bg-muted/50 px-4" />
              {step.part === 2 && notes.trim() && (
                <details className="rounded-xl border bg-muted/30 px-3 py-2 text-sm" open>
                  <summary className="flex cursor-pointer items-center gap-1.5 font-medium">
                    <NotebookPen className="size-4" /> Ваши заметки
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap font-mono text-xs text-muted-foreground">{notes}</p>
                </details>
              )}
              {captionsOn && (
                <div className="rounded-xl border border-dashed p-3">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Черновые субтитры браузера · не влияют на оценку</div>
                  <p className="mt-1 min-h-6 text-sm leading-relaxed">{captions || <span className="text-muted-foreground">…</span>}</p>
                </div>
              )}
              <Button variant="destructive" onClick={recorder.stop}>
                <CircleStop /> Закончить ответ
              </Button>
            </CardContent>
          </Card>
        )}

        {phase === "processing" && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <Loader2 className="size-4 animate-spin" /> Обрабатываем запись…
          </p>
        )}

        {phase === "review" && take && (
          <Card className="gap-4">
            <CardContent className="space-y-4">
              {"error" in take ? (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>Ошибка записи</AlertTitle>
                  <AlertDescription>{take.error}</AlertDescription>
                </Alert>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">Ответ записан</span>
                    <Badge variant="secondary">{formatDuration(take.duration)}</Badge>
                  </div>
                  <audio src={take.url} controls className="w-full" />
                  {take.duration < MIN_SECONDS && (
                    <p className="text-sm text-highlight-foreground dark:text-warning">Очень короткий ответ — возможно, микрофон не записал речь. Попробуйте перезаписать.</p>
                  )}
                </>
              )}
              <div className="flex flex-wrap gap-2">
                {"wav" in take && (
                  <Button onClick={goNext}>
                    {idx + 1 >= steps.length ? "Завершить" : "Следующий вопрос"} <ArrowRight />
                  </Button>
                )}
                <Button variant="outline" onClick={reRecord}>
                  <RefreshCw /> Перезаписать
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Перезаписать можно, пока вы не перешли к следующему вопросу. Ответ отправится на распознавание в фоне.</p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <>
      <RunnerBar
        skill="Speaking"
        title={topic.title}
        mode={attempt.mode}
        exitHref={exitHref}
        progress={(answered / steps.length) * 100}
        status={
          pending > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              <span className="hidden sm:inline">Отправка {pending}</span>
            </span>
          ) : null
        }
        timer={<ExamTimer elapsed={elapsed} limitSeconds={14 * 60} countdown={false} />}
      />
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          {step && phase !== "finishing" && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="outline">{PART_INFO[step.part].title}</Badge>
              <span className="text-muted-foreground">
                Вопрос {idx + 1} из {steps.length}
              </span>
              {captionsSupported && (
                <div className="ml-auto flex items-center gap-2">
                  <Switch id={captionsId} checked={captionsOn} onCheckedChange={setCaptionsOn} />
                  <Label htmlFor={captionsId} className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                    <Subtitles className="size-3.5" /> черновые субтитры браузера
                  </Label>
                </div>
              )}
            </div>
          )}
          {main}
        </div>
        <aside className="space-y-4">
          <div className="lg:sticky lg:top-36">{statusList}</div>
        </aside>
      </div>
    </>
  );
}

function CountdownPill({ seconds, total, label, className }: { seconds: number; total: number; label: string; className?: string }) {
  const pct = total ? (seconds / total) * 100 : 0;
  const low = seconds <= 10;
  return (
    <div className={cn("relative overflow-hidden rounded-full border bg-card px-3.5 py-1.5 text-sm font-semibold tabular-nums", low && "border-destructive/40 text-destructive", className)} role="timer" aria-label={`${formatDuration(seconds)} ${label}`}>
      <div className={cn("absolute inset-y-0 left-0 transition-[width] duration-300", low ? "bg-destructive/10" : "bg-primary/10")} style={{ width: `${pct}%` }} />
      <span className="relative">
        {formatDuration(seconds)} <span className="text-xs font-normal text-muted-foreground">{label}</span>
      </span>
    </div>
  );
}

function QuestionCard({ step, topic, speaking }: { step: SpeakingStep; topic: SpeakingTopic; speaking: boolean }) {
  if (step.part === 2) {
    return (
      <div className="relative overflow-hidden rounded-3xl border-2 border-dashed border-primary/30 bg-card p-6 shadow-sm sm:p-8">
        <div className="text-xs font-semibold uppercase tracking-widest text-primary">Cue card · {topic.part2.topic}</div>
        <p className="mt-3 font-serif text-2xl font-semibold leading-snug">{topic.part2.cue_card}</p>
        {topic.part2.bullets.length > 0 && (
          <>
            <p className="mt-4 text-sm font-medium text-muted-foreground">You should say:</p>
            <ul className="mt-2 space-y-1.5">
              {topic.part2.bullets.map((b) => (
                <li key={b} className="flex gap-2.5">
                  <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="leading-relaxed">{b}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {speaking && <ExaminerBadge />}
      </div>
    );
  }
  return (
    <div className="relative rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
      <div className="text-xs font-semibold uppercase tracking-widest text-primary">{step.part === 1 ? topic.part1.topic : topic.part3.topic}</div>
      <p className="mt-3 font-serif text-2xl font-semibold leading-snug">{step.question}</p>
      {speaking && <ExaminerBadge />}
    </div>
  );
}

function ExaminerBadge() {
  return (
    <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
      <Volume2 className="size-3.5 animate-pulse" /> Examiner
    </span>
  );
}

function AnswerStatusList({
  steps,
  uploads,
  current,
  onRetry,
}: {
  steps: SpeakingStep[];
  uploads: Record<string, UploadState>;
  current: number;
  onRetry: (s: SpeakingStep, u: Extract<UploadState, { status: "error" }>) => void;
}) {
  return (
    <Card className="gap-3 py-4">
      <CardContent className="px-4">
        <div className="mb-3 text-sm font-semibold">Ваши ответы</div>
        <ol className="space-y-2">
          {steps.map((s, i) => {
            const u = uploads[stepKey(s.part, s.index)];
            return (
              <li key={stepKey(s.part, s.index)} className={cn("rounded-xl border p-2.5 text-xs", i === current && "border-primary/50 bg-primary/5")}>
                <div className="flex items-start gap-2">
                  <span className="mt-px shrink-0 font-semibold text-muted-foreground">
                    P{s.part}·{s.index + 1}
                  </span>
                  <span className="line-clamp-2 flex-1 leading-snug">{s.question}</span>
                  <span className="shrink-0">
                    {u?.status === "done" ? (
                      <Check className="size-4 text-success" aria-label="Распознано" />
                    ) : u?.status === "uploading" ? (
                      <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Отправляется" />
                    ) : u?.status === "error" ? (
                      <AlertCircle className="size-4 text-destructive" aria-label="Ошибка отправки" />
                    ) : null}
                  </span>
                </div>
                {u?.status === "done" && (
                  <details className="mt-1.5">
                    <summary className="cursor-pointer text-muted-foreground">
                      Расшифровка · {formatDuration(u.answer.duration_seconds)} · {Math.round(u.answer.words_per_minute)} сл/мин
                    </summary>
                    <p className="mt-1 leading-relaxed">{u.answer.transcript || <span className="italic text-muted-foreground">речь не распознана</span>}</p>
                  </details>
                )}
                {u?.status === "error" && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-destructive">
                    <span className="line-clamp-2">{u.error}</span>
                    <Button size="sm" variant="outline" className="h-7 shrink-0 px-2" onClick={() => onRetry(s, u)}>
                      Повторить
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
