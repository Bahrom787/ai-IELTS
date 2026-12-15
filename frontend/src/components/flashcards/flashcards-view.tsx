"use client";

import { ArrowLeft, CheckCircle2, Keyboard, Layers, Library, PartyPopper, RotateCcw, Volume2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/blocks/empty-state";
import { ErrorAlert } from "@/components/blocks/error-alert";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { post } from "@/lib/api";
import { CARD_FORMS, countLabel } from "@/lib/study/dates";
import { GRADES, gradeForKey, type Grade, sessionStats, SRS_LABELS, srsStatus } from "@/lib/study/srs";
import { useApiData } from "@/lib/study/use-api-data";
import type { VocabItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const GRADE_STYLE: Record<Grade, string> = {
  again: "border-destructive/30 hover:bg-destructive/10 hover:border-destructive/50 text-destructive",
  hard: "border-warning/40 hover:bg-warning/10 hover:border-warning/60 text-highlight-foreground dark:text-warning",
  good: "border-primary/30 hover:bg-primary/10 hover:border-primary/50 text-primary",
  easy: "border-success/30 hover:bg-success/10 hover:border-success/50 text-success",
};

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB";
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

function FlashCard({ item, flipped, onFlip }: { item: VocabItem; flipped: boolean; onFlip: () => void }) {
  return (
    <div className="perspective-distant">
      <button
        type="button"
        onClick={onFlip}
        aria-label={flipped ? "Показать слово" : "Показать ответ"}
        className="relative block h-80 w-full rounded-3xl text-left outline-none transition-transform duration-500 transform-3d focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:h-96"
        style={{ transform: flipped ? "rotateY(180deg)" : undefined }}
      >
        <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-3xl border bg-card p-8 text-center shadow-xl shadow-primary/5 backface-hidden">
          <div className="bg-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" aria-hidden />
          <Badge variant="secondary" className="relative mb-6">
            {SRS_LABELS[srsStatus(item)]}
          </Badge>
          <div className="relative font-serif text-4xl font-semibold tracking-tight break-words sm:text-5xl">{item.word}</div>
          {item.part_of_speech && <div className="relative mt-2 italic text-muted-foreground">{item.part_of_speech}</div>}
          <div className="relative mt-10 text-sm text-muted-foreground">Нажмите или пробел, чтобы перевернуть</div>
        </div>
        <div className="absolute inset-0 flex flex-col overflow-y-auto rounded-3xl border bg-gradient-to-br from-card to-accent/40 p-8 shadow-xl shadow-primary/5 backface-hidden [transform:rotateY(180deg)]">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-semibold">{item.word}</span>
            {item.part_of_speech && <span className="text-sm italic text-muted-foreground">{item.part_of_speech}</span>}
          </div>
          {item.translation && <div className="mt-1 text-lg font-medium text-primary">{item.translation}</div>}
          {item.definition && <p className="mt-4 leading-relaxed">{item.definition}</p>}
          {item.example && <p className="mt-4 border-l-2 border-primary/40 pl-3 italic text-muted-foreground">{item.example}</p>}
          {item.notes && <p className="mt-4 whitespace-pre-line text-sm text-muted-foreground">{item.notes}</p>}
          {!item.definition && !item.translation && !item.example && (
            <p className="mt-4 text-sm text-muted-foreground">Для этого слова нет определения. Добавьте его в словаре — ИИ поможет заполнить карточку.</p>
          )}
        </div>
      </button>
    </div>
  );
}

function SessionSummary({ grades, onRestart }: { grades: Grade[]; onRestart: () => void }) {
  const s = sessionStats(grades);
  return (
    <div className="mx-auto max-w-xl rounded-3xl border bg-card p-8 text-center shadow-xl shadow-primary/5">
      <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-success/25 to-success/5 text-success">
        <PartyPopper className="size-8" />
      </div>
      <h2 className="mt-5 font-serif text-3xl font-semibold">Сессия завершена</h2>
      <p className="mt-2 text-muted-foreground">
        Вы повторили {countLabel(s.reviewed, CARD_FORMS)} и вспомнили {s.recall}%.
      </p>
      <div className="mt-6 grid grid-cols-4 gap-2">
        {GRADES.map((g) => (
          <div key={g.grade} className={cn("rounded-xl border p-3", GRADE_STYLE[g.grade])}>
            <div className="font-serif text-2xl font-semibold tabular-nums">{s[g.grade]}</div>
            <div className="text-xs">{g.label}</div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-sm text-muted-foreground">Карточки с оценкой «Снова» вернутся в ближайшее время, остальные — через увеличивающиеся интервалы.</p>
      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
        <Button onClick={onRestart}>
          <RotateCcw />
          Проверить новые карточки
        </Button>
        <Button asChild variant="outline">
          <Link href="/vocabulary">
            <Library />
            Мой словарь
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function FlashcardsView() {
  const { data, error, initialLoading, loading, reload } = useApiData<VocabItem[]>("/flashcards/due?limit=20");
  const [session, setSession] = React.useState<{ index: number; flipped: boolean; grades: Grade[]; forData: VocabItem[] | undefined }>({
    index: 0,
    flipped: false,
    grades: [],
    forData: undefined,
  });

  // A fresh server list starts a fresh session.
  if (data !== session.forData) setSession({ index: 0, flipped: false, grades: [], forData: data });

  const cards = data ?? [];
  const card = cards[session.index];
  const done = cards.length > 0 && session.index >= cards.length;

  const flip = React.useCallback(() => setSession((s) => ({ ...s, flipped: !s.flipped })), []);

  const grade = React.useCallback(
    (g: Grade) => {
      if (!card) return;
      setSession((s) => ({ ...s, index: s.index + 1, flipped: false, grades: [...s.grades, g] }));
      post<VocabItem>(`/flashcards/${card.id}/review`, { grade: g }).catch((err: unknown) => {
        toast.error(`Не удалось сохранить оценку для «${card.word}»: ${err instanceof Error ? err.message : "ошибка"}`);
      });
    },
    [card],
  );

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!card || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        flip();
        return;
      }
      const g = gradeForKey(e.key);
      if (g) {
        e.preventDefault();
        if (session.flipped) grade(g);
        else flip();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, flip, grade, session.flipped]);

  return (
    <Page className="max-w-3xl">
      <PageHeader
        title="Карточки"
        description="Интервальные повторения: оценивайте, насколько легко вспомнили слово, — и оно вернётся как раз вовремя."
        actions={
          <Button asChild variant="ghost">
            <Link href="/vocabulary">
              <ArrowLeft />
              Словарь
            </Link>
          </Button>
        }
      />

      {initialLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-96 rounded-3xl" />
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        </div>
      ) : error && !data ? (
        <ErrorAlert message={error} onRetry={reload} />
      ) : cards.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Нет карточек на повторение"
          description="Все слова повторены вовремя. Добавьте новые слова в словарь — они сразу появятся здесь."
          action={
            <>
              <Button asChild>
                <Link href="/vocabulary">
                  <Library />
                  Открыть словарь
                </Link>
              </Button>
              <Button variant="outline" onClick={reload} disabled={loading}>
                <RotateCcw />
                Проверить ещё раз
              </Button>
            </>
          }
        />
      ) : done ? (
        <SessionSummary grades={session.grades} onRestart={reload} />
      ) : card ? (
        <div className="space-y-5">
          <div className="flex items-center gap-3 text-sm">
            <Layers className="size-4 text-muted-foreground" />
            <Progress value={(session.index / cards.length) * 100} className="flex-1" />
            <span className="tabular-nums text-muted-foreground">
              {session.index + 1} / {cards.length}
            </span>
          </div>

          <div className="relative">
            <FlashCard item={card} flipped={session.flipped} onFlip={flip} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => speak(card.word)}
              className="absolute right-4 top-4 z-10 text-muted-foreground"
              aria-label="Произнести слово"
            >
              <Volume2 />
            </Button>
          </div>

          {session.flipped ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Оценка">
              {GRADES.map((g) => (
                <button
                  key={g.grade}
                  onClick={() => grade(g.grade)}
                  className={cn(
                    "flex flex-col items-center rounded-xl border bg-card px-3 py-3 font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30",
                    GRADE_STYLE[g.grade],
                  )}
                >
                  <span>{g.label}</span>
                  <span className="mt-0.5 text-xs font-normal opacity-70">
                    {g.hint} · {g.key}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Button size="lg" className="w-full" onClick={flip}>
              Показать ответ
            </Button>
          )}

          <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Keyboard className="size-3.5" />
            <kbd className="rounded border bg-muted px-1.5 font-mono">Пробел</kbd> перевернуть ·{" "}
            <kbd className="rounded border bg-muted px-1.5 font-mono">1</kbd>–<kbd className="rounded border bg-muted px-1.5 font-mono">4</kbd> оценить
          </p>
        </div>
      ) : null}
    </Page>
  );
}
