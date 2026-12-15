"use client";

import { ChevronLeft, ChevronRight, Eye, EyeOff, Loader2, Send } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { clearStored, ExamTimer, useExamClock } from "@/components/exam/exam-timer";
import { QuestionGroupView } from "@/components/exam/question-group";
import { QuestionNavigator, scrollToQuestion } from "@/components/exam/question-navigator";
import { type AnswerMap, groupNumbers, isAnswered, toAnswerMap } from "@/components/exam/question-utils";
import { RunnerBar } from "@/components/exam/runner-bar";
import { SaveIndicator } from "@/components/exam/save-indicator";
import { SubmitDialog } from "@/components/exam/submit-dialog";
import { errorText } from "@/components/exam/use-api";
import { elapsedKey } from "@/components/exam/use-attempt-bootstrap";
import { useAutosave } from "@/components/exam/use-autosave";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { post } from "@/lib/api";
import type { Attempt, ListeningSection, ListeningTest } from "@/lib/types";
import { cn } from "@/lib/utils";

import { type AudioProgress, FileAudioPlayer, TtsAudioPlayer } from "./audio-players";
import { TranscriptView } from "./transcript-view";
import { useSpeechSupported, useTranscriptSpeech } from "./use-speech";

const audioKey = (id: string) => `ielts-audio-${id}`;

function readProgress(id: string): Record<number, AudioProgress> {
  try {
    const raw = localStorage.getItem(audioKey(id));
    return raw ? (JSON.parse(raw) as Record<number, AudioProgress>) : {};
  } catch {
    return {};
  }
}

export function ListeningRunner({
  test,
  attempt,
  initialElapsed,
  exitHref,
  onSubmitted,
}: {
  test: ListeningTest;
  attempt: Attempt;
  initialElapsed: number;
  exitHref: string;
  onSubmitted: (a: Attempt) => void;
}) {
  const exam = attempt.mode === "exam";
  const [answers, setAnswers] = React.useState<AnswerMap>(() => toAnswerMap(attempt.answers));
  const [active, setActive] = React.useState(String(test.sections[0]?.number ?? 1));
  const [progress, setProgress] = React.useState<Record<number, AudioProgress>>(() => readProgress(attempt.id));
  const [speed, setSpeed] = React.useState(1);
  const [scriptOpen, setScriptOpen] = React.useState<Record<number, boolean>>({});
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);
  const answersRef = React.useRef(answers);
  const supported = useSpeechSupported();

  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  React.useEffect(() => {
    try {
      localStorage.setItem(audioKey(attempt.id), JSON.stringify(progress));
    } catch {
      /* ignore */
    }
  }, [progress, attempt.id]);

  const markProgress = React.useCallback((section: number, patch: Partial<AudioProgress>) => {
    setProgress((p) => ({ ...p, [section]: { ...(p[section] ?? { started: false, finished: false }), ...patch } }));
  }, []);

  const onSpeechEnded = React.useCallback((section: number) => markProgress(section, { finished: true }), [markProgress]);
  const speech = useTranscriptSpeech({ rate: exam ? 1 : speed, onEnded: onSpeechEnded });
  const autosave = useAutosave(attempt.id, answers, { enabled: !submitting });

  const numbers = React.useMemo(() => test.sections.flatMap((s) => groupNumbers(s.question_groups)), [test]);
  const sectionOf = React.useMemo(() => {
    const m = new Map<number, number>();
    for (const s of test.sections) for (const n of groupNumbers(s.question_groups)) m.set(n, s.number);
    return m;
  }, [test]);
  const answeredCount = numbers.filter((n) => isAnswered(answers, n)).length;
  const limit = (test.duration_minutes || 30) * 60;

  const submit = React.useCallback(
    async (elapsedNow: number) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      speech.stop();
      try {
        const a = await post<Attempt>(`/attempts/${attempt.id}/submit`, { answers: answersRef.current, time_spent_seconds: elapsedNow });
        clearStored(elapsedKey(attempt.id));
        clearStored(audioKey(attempt.id));
        setConfirmOpen(false);
        onSubmitted(a);
      } catch (e) {
        submittingRef.current = false;
        setSubmitting(false);
        toast.error("Не удалось отправить ответы", { description: errorText(e) });
      }
    },
    [attempt.id, onSubmitted, speech],
  );

  const elapsedRef = React.useRef(initialElapsed);
  const elapsed = useExamClock({
    running: !submitting,
    initialElapsed,
    limitSeconds: limit,
    countdown: exam,
    storageKey: elapsedKey(attempt.id),
    onExpire: () => {
      toast.warning("Время вышло", { description: "Ответы отправлены автоматически." });
      void submit(limit);
    },
  });
  React.useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  const setAnswer = React.useCallback((n: number, v: string) => setAnswers((a) => ({ ...a, [String(n)]: v })), []);

  const changeSection = (v: string) => {
    void autosave.flush();
    setActive(v);
  };

  const jump = (n: number) => {
    const s = sectionOf.get(n);
    if (s != null && String(s) !== active) changeSection(String(s));
    scrollToQuestion(n);
  };

  const idx = test.sections.findIndex((s) => String(s.number) === active);

  const navigator = <QuestionNavigator numbers={numbers} isAnswered={(n) => isAnswered(answers, n)} onJump={jump} />;

  return (
    <>
      <RunnerBar
        skill="Listening"
        title={test.title}
        mode={attempt.mode}
        exitHref={exitHref}
        progress={numbers.length ? (answeredCount / numbers.length) * 100 : 0}
        status={<SaveIndicator status={autosave.status} />}
        timer={<ExamTimer elapsed={elapsed} limitSeconds={limit} countdown={exam} />}
        actions={
          <Button size="sm" onClick={() => setConfirmOpen(true)} disabled={submitting}>
            {submitting ? <Loader2 className="animate-spin" /> : <Send />}
            <span className="hidden sm:inline">Завершить</span>
          </Button>
        }
      />

      <div className="mx-auto grid w-full max-w-[1400px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Tabs value={active} onValueChange={changeSection} className="min-w-0 gap-5">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
            {test.sections.map((s) => {
              const ns = groupNumbers(s.question_groups);
              const done = ns.filter((n) => isAnswered(answers, n)).length;
              const playing = speech.state.section === s.number && speech.state.status === "playing";
              return (
                <TabsTrigger key={s.number} value={String(s.number)} className="h-9 gap-2 px-3">
                  {playing && <span className="size-1.5 animate-pulse rounded-full bg-primary" aria-label="звучит" />}
                  Part {s.number}
                  <span className={cn("rounded-md px-1.5 text-[11px] tabular-nums", done === ns.length ? "bg-success/15 text-success" : "bg-muted-foreground/10 text-muted-foreground")}>
                    {done}/{ns.length}
                  </span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {test.sections.map((s, i) => (
            <TabsContent key={s.number} value={String(s.number)} className="space-y-6" forceMount hidden={String(s.number) !== active}>
              <SectionPanel
                section={s}
                attemptMode={attempt.mode}
                progress={progress[s.number] ?? { started: false, finished: false }}
                onStart={() => markProgress(s.number, { started: true })}
                onFinish={() => markProgress(s.number, { finished: true })}
                speech={speech}
                supported={supported}
                speed={speed}
                onSpeedChange={setSpeed}
                scriptOpen={!!scriptOpen[s.number]}
                onToggleScript={() => setScriptOpen((o) => ({ ...o, [s.number]: !o[s.number] }))}
              />
              <div className="space-y-8">
                {s.question_groups.map((g, gi) => (
                  <QuestionGroupView key={gi} group={g} answers={answers} onAnswer={setAnswer} disabled={submitting} />
                ))}
              </div>
              <div className="flex items-center justify-between gap-3 border-t pt-5">
                <Button variant="outline" disabled={i === 0} onClick={() => changeSection(String(test.sections[i - 1]?.number))}>
                  <ChevronLeft /> Назад
                </Button>
                {i < test.sections.length - 1 ? (
                  <Button variant="outline" onClick={() => changeSection(String(test.sections[i + 1]?.number))}>
                    Part {test.sections[i + 1]?.number} <ChevronRight />
                  </Button>
                ) : (
                  <Button onClick={() => setConfirmOpen(true)}>
                    <Send /> Завершить тест
                  </Button>
                )}
              </div>
            </TabsContent>
          ))}
          <div className="lg:hidden">
            <Card className="gap-3 py-4">
              <CardContent className="px-4">{navigator}</CardContent>
            </Card>
          </div>
        </Tabs>

        <aside className="hidden lg:block">
          <div className="sticky top-36 space-y-4">
            <Card className="gap-3 py-4">
              <CardContent className="px-4">{navigator}</CardContent>
            </Card>
            <p className="px-1 text-xs leading-relaxed text-muted-foreground">
              Часть {idx + 1} из {test.sections.length}. Ответы сохраняются автоматически каждые 10 секунд и при переходе между частями.
            </p>
          </div>
        </aside>
      </div>

      <SubmitDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        total={numbers.length}
        unanswered={numbers.length - answeredCount}
        submitting={submitting}
        onConfirm={() => void submit(elapsedRef.current)}
      />
    </>
  );
}

function SectionPanel({
  section,
  attemptMode,
  progress,
  onStart,
  onFinish,
  speech,
  supported,
  speed,
  onSpeedChange,
  scriptOpen,
  onToggleScript,
}: {
  section: ListeningSection;
  attemptMode: Attempt["mode"];
  progress: AudioProgress;
  onStart: () => void;
  onFinish: () => void;
  speech: ReturnType<typeof useTranscriptSpeech>;
  supported: boolean;
  speed: number;
  onSpeedChange: (s: number) => void;
  scriptOpen: boolean;
  onToggleScript: () => void;
}) {
  const practice = attemptMode === "practice";
  return (
    <Card className="gap-4">
      <CardContent className="space-y-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">Part {section.number}</div>
          <h2 className="mt-1 font-serif text-2xl font-semibold">{section.title}</h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">{section.context}</p>
        </div>
        {section.audio_url ? (
          <FileAudioPlayer src={section.audio_url} mode={attemptMode} progress={progress} onStart={onStart} onFinish={onFinish} speed={speed} onSpeedChange={onSpeedChange} />
        ) : (
          <TtsAudioPlayer section={section} speech={speech} supported={supported} mode={attemptMode} progress={progress} onStart={onStart} speed={speed} onSpeedChange={onSpeedChange} />
        )}
        {practice && (
          <div>
            <Button variant="ghost" size="sm" onClick={onToggleScript} disabled={!progress.finished} className="-ml-2">
              {scriptOpen ? <EyeOff /> : <Eye />}
              {scriptOpen ? "Скрыть скрипт" : "Показать скрипт"}
            </Button>
            {!progress.finished && <span className="text-xs text-muted-foreground">доступен после прослушивания</span>}
            {scriptOpen && progress.finished && <TranscriptView lines={section.transcript} className="mt-3" />}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
