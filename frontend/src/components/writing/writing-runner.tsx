"use client";

import { AlertTriangle, Loader2, Pilcrow, Send, Type } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { AiStatusNotice, useAiStatus } from "@/components/exam/ai-status-notice";
import { clearStored, ExamTimer, useExamClock } from "@/components/exam/exam-timer";
import { plural } from "@/components/exam/labels";
import { RunnerBar } from "@/components/exam/runner-bar";
import { SaveIndicator } from "@/components/exam/save-indicator";
import { SubmitDialog } from "@/components/exam/submit-dialog";
import { errorText } from "@/components/exam/use-api";
import { elapsedKey } from "@/components/exam/use-attempt-bootstrap";
import { useAutosave } from "@/components/exam/use-autosave";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { post } from "@/lib/api";
import type { Attempt, WritingTask } from "@/lib/types";
import { cn, countWords } from "@/lib/utils";

import { PromptCard } from "./prompt-card";
import { countParagraphs, draftKey, lengthLevel, parseDraft, pickDraft } from "./text-stats";

function serverText(a: Attempt): string {
  const t = (a.answers as { text?: unknown } | null)?.text;
  return typeof t === "string" ? t : "";
}

const LEVEL_CLASSES = {
  empty: { text: "text-muted-foreground", bar: "bg-muted-foreground/40" },
  short: { text: "text-destructive", bar: "bg-destructive" },
  close: { text: "text-highlight-foreground dark:text-warning", bar: "bg-warning" },
  ok: { text: "text-success", bar: "bg-success" },
} as const;

export function WritingRunner({
  task,
  attempt,
  initialElapsed,
  exitHref,
  onSubmitted,
}: {
  task: WritingTask;
  attempt: Attempt;
  initialElapsed: number;
  exitHref: string;
  onSubmitted: (a: Attempt) => void;
}) {
  const exam = attempt.mode === "exam";
  const [initial] = React.useState(() => {
    let local = null;
    try {
      local = parseDraft(localStorage.getItem(draftKey(attempt.id)));
    } catch {
      /* storage unavailable */
    }
    return pickDraft(serverText(attempt), local);
  });
  const [text, setText] = React.useState(initial.text);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [mobileTab, setMobileTab] = React.useState<"task" | "answer">("answer");
  const submittingRef = React.useRef(false);
  const textRef = React.useRef(text);
  const { configured } = useAiStatus();

  React.useEffect(() => {
    if (initial.restored) toast.info("Восстановлен черновик", { description: "Текст взят из локальной копии в этом браузере." });
  }, [initial.restored]);

  React.useEffect(() => {
    textRef.current = text;
    try {
      localStorage.setItem(draftKey(attempt.id), JSON.stringify({ text, savedAt: Date.now() }));
    } catch {
      /* ignore */
    }
  }, [text, attempt.id]);

  const answers = React.useMemo(() => ({ text }), [text]);
  const autosave = useAutosave(attempt.id, answers, { enabled: !submitting });

  const words = countWords(text);
  const paragraphs = countParagraphs(text);
  const level = lengthLevel(words, task.min_words);
  const limit = (task.time_minutes || (task.task_type === 2 ? 40 : 20)) * 60;

  const submit = React.useCallback(
    async (elapsedNow: number) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      try {
        const a = await post<Attempt>(`/attempts/${attempt.id}/submit`, { answers: { text: textRef.current }, time_spent_seconds: elapsedNow });
        clearStored(elapsedKey(attempt.id));
        clearStored(draftKey(attempt.id));
        setConfirmOpen(false);
        onSubmitted(a);
      } catch (e) {
        submittingRef.current = false;
        setSubmitting(false);
        toast.error("Не удалось отправить текст", { description: `${errorText(e)}. Текст сохранён в черновике.` });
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
      toast.warning("Время вышло", { description: "Текст отправлен на проверку автоматически." });
      void submit(limit);
    },
  });
  React.useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  const counter = (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className={cn("inline-flex items-center gap-1.5 font-semibold tabular-nums", LEVEL_CLASSES[level].text)} aria-live="polite">
          <Type className="size-4" />
          {words} {plural(words, ["слово", "слова", "слов"])}
          <span className="font-normal text-muted-foreground">/ мин. {task.min_words}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums text-muted-foreground">
          <Pilcrow className="size-4" />
          {paragraphs} {plural(paragraphs, ["абзац", "абзаца", "абзацев"])}
        </span>
        {level === "ok" && <span className="text-xs font-medium text-success">Минимальный объём набран</span>}
        {(level === "short" || level === "close") && (
          <span className="text-xs text-muted-foreground">
            ещё {task.min_words - words} {plural(task.min_words - words, ["слово", "слова", "слов"])}
          </span>
        )}
      </div>
      <Progress value={Math.min(100, (words / task.min_words) * 100)} className="h-1.5" indicatorClassName={LEVEL_CLASSES[level].bar} aria-label="Объём текста" />
    </div>
  );

  const editor = (
    <div className="flex flex-col gap-3">
      <label htmlFor="essay" className="sr-only">
        Ваш ответ
      </label>
      <textarea
        id="essay"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={submitting}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="sentences"
        placeholder={task.task_type === 2 ? "Начните эссе здесь. Разделяйте абзацы пустой строкой…" : task.visual ? "Опишите график: вступление, обзор, детали…" : "Dear …,"}
        className="min-h-[24rem] w-full flex-1 resize-y rounded-2xl border border-input bg-card px-5 py-4 font-serif text-[1.0625rem] leading-8 shadow-xs outline-none transition-[box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:opacity-60 lg:min-h-[calc(100dvh-20rem)]"
      />
      {counter}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">Автосохранение каждые 10 секунд и копия в этом браузере. Проверка орфографии браузера отключена, как на экзамене.</p>
        <Button onClick={() => setConfirmOpen(true)} disabled={submitting || words === 0}>
          {submitting ? <Loader2 className="animate-spin" /> : <Send />}
          Отправить на проверку
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <RunnerBar
        skill={`Writing · Task ${task.task_type}`}
        title={task.title}
        mode={attempt.mode}
        exitHref={exitHref}
        progress={Math.min(100, (words / task.min_words) * 100)}
        status={<SaveIndicator status={autosave.status} />}
        timer={<ExamTimer elapsed={elapsed} limitSeconds={limit} countdown={exam} />}
        actions={
          <Button size="sm" onClick={() => setConfirmOpen(true)} disabled={submitting || words === 0}>
            {submitting ? <Loader2 className="animate-spin" /> : <Send />}
            <span className="hidden sm:inline">Завершить</span>
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6">
        {configured === false && <AiStatusNotice what="текст" className="mb-5" />}

        {/* Mobile: switch between task and answer; desktop: side by side */}
        <div role="tablist" aria-label="Панель" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 lg:hidden">
          {(
            [
              ["task", "Задание"],
              ["answer", `Ответ · ${words}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={mobileTab === k}
              onClick={() => setMobileTab(k)}
              className={cn(
                "h-8 rounded-lg text-sm font-medium text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                mobileTab === k && "bg-card text-foreground shadow-sm",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className={cn(mobileTab === "task" ? "block" : "hidden lg:block")}>
            <div className="lg:sticky lg:top-36 lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto lg:pb-2">
              <PromptCard task={task} compactVisual />
            </div>
          </div>
          <div className={cn(mobileTab === "answer" ? "block" : "hidden lg:block")}>{editor}</div>
        </div>
      </div>

      <SubmitDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        submitting={submitting}
        title="Отправить текст на проверку?"
        onConfirm={() => void submit(elapsedRef.current)}
        description={
          <span className="block space-y-2">
            <span className="block">
              В тексте {words} {plural(words, ["слово", "слова", "слов"])} и {paragraphs} {plural(paragraphs, ["абзац", "абзаца", "абзацев"])}. После отправки
              изменить его нельзя — ИИ оценит работу по четырём критериям.
            </span>
            {words < task.min_words && (
              <span className="flex gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                Меньше минимума ({task.min_words} слов). На экзамене это снижает балл.
              </span>
            )}
            {configured === false && (
              <span className="block text-destructive">ИИ сейчас не настроен: оценка не будет получена, но проверку можно повторить позже.</span>
            )}
          </span>
        }
      />
    </>
  );
}
