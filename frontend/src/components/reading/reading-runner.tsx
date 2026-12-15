"use client";

import { ChevronLeft, ChevronRight, Grid3x3, Loader2, ScrollText, Send, SquarePen } from "lucide-react";
import Link from "next/link";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { post } from "@/lib/api";
import type { Attempt, ReadingTest, VocabItem } from "@/lib/types";
import { cn } from "@/lib/utils";

import type { HRange } from "./highlights";
import { type PassageHighlights, PassageView } from "./passage-view";

/** passage number -> paragraph index -> ranges */
export type TestHighlights = Record<number, PassageHighlights>;

const hlKey = (attemptId: string) => `ielts-highlights-${attemptId}`;

function readHighlights(attemptId: string): TestHighlights {
  try {
    const raw = localStorage.getItem(hlKey(attemptId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, HRange[]>>;
    const out: TestHighlights = {};
    for (const [p, paras] of Object.entries(parsed)) {
      out[Number(p)] = {};
      for (const [i, ranges] of Object.entries(paras)) {
        if (Array.isArray(ranges)) out[Number(p)][Number(i)] = ranges.filter((r) => typeof r?.start === "number" && typeof r?.end === "number");
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function ReadingRunner({
  test,
  attempt,
  initialElapsed,
  exitHref,
  onSubmitted,
}: {
  test: ReadingTest;
  attempt: Attempt;
  initialElapsed: number;
  exitHref: string;
  onSubmitted: (a: Attempt) => void;
}) {
  const exam = attempt.mode === "exam";
  const [answers, setAnswers] = React.useState<AnswerMap>(() => toAnswerMap(attempt.answers));
  const [active, setActive] = React.useState<number>(test.passages[0]?.number ?? 1);
  const [pane, setPane] = React.useState<"text" | "questions">("text");
  const [highlights, setHighlights] = React.useState<TestHighlights>(() => readHighlights(attempt.id));
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [navOpen, setNavOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);
  const answersRef = React.useRef(answers);
  const questionsRef = React.useRef<HTMLDivElement>(null);
  const passageRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  React.useEffect(() => {
    try {
      localStorage.setItem(hlKey(attempt.id), JSON.stringify(highlights));
    } catch {
      /* ignore */
    }
  }, [highlights, attempt.id]);

  const autosave = useAutosave(attempt.id, answers, { enabled: !submitting });

  const numbers = React.useMemo(() => test.passages.flatMap((p) => groupNumbers(p.question_groups)), [test]);
  const passageOf = React.useMemo(() => {
    const m = new Map<number, number>();
    for (const p of test.passages) for (const n of groupNumbers(p.question_groups)) m.set(n, p.number);
    return m;
  }, [test]);
  const answeredCount = numbers.filter((n) => isAnswered(answers, n)).length;
  const limit = (test.duration_minutes || 60) * 60;

  const submit = React.useCallback(
    async (elapsedNow: number) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const a = await post<Attempt>(`/attempts/${attempt.id}/submit`, { answers: answersRef.current, time_spent_seconds: elapsedNow });
        clearStored(elapsedKey(attempt.id));
        clearStored(hlKey(attempt.id));
        setConfirmOpen(false);
        onSubmitted(a);
      } catch (e) {
        submittingRef.current = false;
        setSubmitting(false);
        toast.error("Не удалось отправить ответы", { description: errorText(e) });
      }
    },
    [attempt.id, onSubmitted],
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

  const changePassage = (n: number) => {
    if (n === active) return;
    void autosave.flush();
    setActive(n);
    if (passageRef.current) passageRef.current.scrollTop = 0;
    if (questionsRef.current) questionsRef.current.scrollTop = 0;
  };

  const jump = (n: number) => {
    const p = passageOf.get(n);
    if (p != null && p !== active) changePassage(p);
    setPane("questions");
    setNavOpen(false);
    scrollToQuestion(n);
  };

  const addWord = React.useCallback(
    async (word: string, sentence: string) => {
      try {
        await post<VocabItem>("/vocabulary", { word, source: `reading: ${test.title}`, notes: sentence });
        toast.success(`«${word}» добавлено в словарь`, {
          action: { label: "Открыть", onClick: () => window.open("/vocabulary", "_blank", "noopener") },
        });
      } catch (e) {
        toast.error("Не удалось добавить слово", { description: errorText(e) });
      }
    },
    [test.title],
  );

  const idx = test.passages.findIndex((p) => p.number === active);
  const passage = test.passages[idx] ?? test.passages[0];
  const passageNumbers = groupNumbers(passage.question_groups);
  const isAns = (n: number) => isAnswered(answers, n);

  return (
    <>
      <RunnerBar
        skill="Reading"
        title={test.title}
        mode={attempt.mode}
        exitHref={exitHref}
        progress={numbers.length ? (answeredCount / numbers.length) * 100 : 0}
        status={<SaveIndicator status={autosave.status} />}
        timer={<ExamTimer elapsed={elapsed} limitSeconds={limit} countdown={exam} />}
        actions={
          <>
            <Popover open={navOpen} onOpenChange={setNavOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Все вопросы">
                  <Grid3x3 />
                  <span className="hidden tabular-nums md:inline">
                    {answeredCount}/{numbers.length}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))]">
                <QuestionNavigator numbers={numbers} isAnswered={isAns} onJump={jump} />
              </PopoverContent>
            </Popover>
            <Button size="sm" onClick={() => setConfirmOpen(true)} disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <Send />}
              <span className="hidden sm:inline">Завершить</span>
            </Button>
          </>
        }
      />

      <div className="mx-auto flex h-[calc(100dvh-7.6rem)] min-h-[32rem] w-full max-w-[1600px] flex-col px-3 pt-3 sm:px-6">
        {/* Passage tabs + mobile pane switch */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-3">
          <div role="tablist" aria-label="Тексты" className="inline-flex gap-1 rounded-xl bg-muted p-1">
            {test.passages.map((p) => {
              const ns = groupNumbers(p.question_groups);
              const done = ns.filter(isAns).length;
              const on = p.number === active;
              return (
                <button
                  key={p.number}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-label={`Passage ${p.number}, отвечено ${done} из ${ns.length}`}
                  onClick={() => changePassage(p.number)}
                  className={cn(
                    "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                    on && "bg-card text-foreground shadow-sm",
                  )}
                >
                  <span className="hidden sm:inline">Passage</span>
                  <span className="sm:hidden">Текст</span> {p.number}
                  <span className={cn("rounded-md px-1.5 text-[11px] tabular-nums", done === ns.length ? "bg-success/15 text-success" : "bg-muted-foreground/10")}>
                    {done}/{ns.length}
                  </span>
                </button>
              );
            })}
          </div>
          <div role="tablist" aria-label="Панель" className="inline-flex gap-1 rounded-xl bg-muted p-1 lg:hidden">
            {(
              [
                ["text", "Текст", ScrollText],
                ["questions", "Вопросы", SquarePen],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={pane === k}
                onClick={() => setPane(k)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  pane === k && "bg-card text-foreground shadow-sm",
                )}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 pb-3 lg:grid-cols-2">
          <div
            ref={passageRef}
            className={cn("min-h-0 overflow-y-auto rounded-2xl border bg-card px-5 py-6 shadow-xs sm:px-8", pane === "text" ? "block" : "hidden lg:block")}
          >
            <PassageView
              key={passage.number}
              passage={passage}
              highlights={highlights[passage.number] ?? {}}
              onHighlightsChange={(next) => setHighlights((h) => ({ ...h, [passage.number]: next }))}
              onAddWord={addWord}
            />
          </div>

          <div
            ref={questionsRef}
            className={cn("min-h-0 overflow-y-auto rounded-2xl border bg-muted/25 px-4 py-5 sm:px-6", pane === "questions" ? "block" : "hidden lg:block")}
          >
            <div className="mb-5 rounded-2xl border bg-card p-3">
              <QuestionNavigator numbers={passageNumbers} isAnswered={isAns} onJump={jump} compact />
            </div>
            <div className="space-y-8">
              {passage.question_groups.map((g, gi) => (
                <QuestionGroupView key={`${passage.number}-${gi}`} group={g} answers={answers} onAnswer={setAnswer} disabled={submitting} />
              ))}
            </div>
            <div className="mt-8 flex items-center justify-between gap-3 border-t pt-5">
              <Button variant="outline" disabled={idx <= 0} onClick={() => changePassage(test.passages[idx - 1]?.number)}>
                <ChevronLeft /> Назад
              </Button>
              {idx < test.passages.length - 1 ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    changePassage(test.passages[idx + 1]?.number);
                    setPane("text");
                  }}
                >
                  Passage {test.passages[idx + 1]?.number} <ChevronRight />
                </Button>
              ) : (
                <Button onClick={() => setConfirmOpen(true)}>
                  <Send /> Завершить тест
                </Button>
              )}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Ответы сохраняются автоматически. Можно <Link href={exitHref} className="underline underline-offset-2">выйти</Link> и продолжить позже.
            </p>
          </div>
        </div>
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
