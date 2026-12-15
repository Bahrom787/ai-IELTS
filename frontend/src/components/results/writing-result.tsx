"use client";

import { AlertTriangle, ArrowRight, Sparkles } from "lucide-react";
import * as React from "react";

import { BandRing } from "@/components/exam/band-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { LanguageError, WritingResult } from "@/lib/types";
import { cn } from "@/lib/utils";

import { CriterionCard, Disclaimer, ListCard, SectionTitle, Stat } from "./common";
import { locateErrors, splitBySpans } from "./error-spans";

export const ERROR_CATEGORIES: Record<LanguageError["category"], { label: string; underline: string; dot: string; chip: string }> = {
  grammar: { label: "Грамматика", underline: "decoration-destructive", dot: "bg-destructive", chip: "bg-destructive/10 text-destructive" },
  vocabulary: { label: "Лексика", underline: "decoration-primary", dot: "bg-primary", chip: "bg-primary/10 text-primary" },
  spelling: { label: "Орфография", underline: "decoration-chart-4", dot: "bg-chart-4", chip: "bg-chart-4/12 text-chart-4" },
  punctuation: { label: "Пунктуация", underline: "decoration-chart-2", dot: "bg-chart-2", chip: "bg-chart-2/12 text-chart-2" },
  style: { label: "Стиль", underline: "decoration-warning", dot: "bg-warning", chip: "bg-warning/20 text-highlight-foreground dark:text-warning" },
  coherence: { label: "Связность", underline: "decoration-chart-5", dot: "bg-chart-5", chip: "bg-chart-5/12 text-chart-5" },
};

function category(c: string) {
  return ERROR_CATEGORIES[c as LanguageError["category"]] ?? ERROR_CATEGORIES.grammar;
}

/** Text with every located error underlined; clicking an error opens its correction. */
export function AnnotatedText({ text, errors, className }: { text: string; errors: LanguageError[]; className?: string }) {
  const segments = React.useMemo(() => splitBySpans(text, locateErrors(text, errors.map((e) => e.original))), [text, errors]);
  return (
    <div className={cn("whitespace-pre-wrap text-[15px] leading-8", className)}>
      {segments.map((s) => {
        if (s.index == null) return <React.Fragment key={s.start}>{s.text}</React.Fragment>;
        const err = errors[s.index];
        const cat = category(err.category);
        return (
          <Popover key={s.start}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  "cursor-pointer rounded-sm underline decoration-wavy decoration-2 underline-offset-4 transition-colors outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/40",
                  cat.underline,
                )}
                aria-label={`Ошибка (${cat.label}): ${err.original}`}
              >
                {s.text}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-80 space-y-2">
              <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", cat.chip)}>{cat.label}</span>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-destructive line-through">{err.original}</span>
                <ArrowRight className="size-3.5 text-muted-foreground" />
                <span className="font-semibold text-success">{err.correction}</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{err.explanation}</p>
            </PopoverContent>
          </Popover>
        );
      })}
    </div>
  );
}

export function ErrorsByCategory({ errors }: { errors: LanguageError[] }) {
  const groups = Object.entries(ERROR_CATEGORIES)
    .map(([key, meta]) => ({ key, meta, list: errors.filter((e) => e.category === key) }))
    .filter((g) => g.list.length > 0);
  const other = errors.filter((e) => !(e.category in ERROR_CATEGORIES));
  if (other.length) groups.push({ key: "other", meta: ERROR_CATEGORIES.grammar, list: other });
  if (!groups.length) return <p className="text-sm text-muted-foreground">ИИ не нашёл языковых ошибок.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {groups.map((g) => (
        <Card key={g.key} className="gap-3 py-5">
          <CardHeader className="px-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className={cn("size-2.5 rounded-full", g.meta.dot)} />
              {g.meta.label}
              <Badge variant="secondary" className="ml-auto">
                {g.list.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            <ul className="space-y-3">
              {g.list.map((e, i) => (
                <li key={i} className="text-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-destructive line-through">{e.original}</span>
                    <ArrowRight className="size-3.5 text-muted-foreground" />
                    <span className="font-semibold text-success">{e.correction}</span>
                  </div>
                  <p className="mt-0.5 leading-relaxed text-muted-foreground">{e.explanation}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function WritingResultView({
  result,
  essay,
  taskType,
  prompt,
  actions,
}: {
  result: WritingResult;
  essay: string;
  taskType: 1 | 2 | null;
  prompt?: string | null;
  actions?: React.ReactNode;
}) {
  const c = result.criteria;
  const firstLabel = taskType === 1 ? "Task Achievement" : taskType === 2 ? "Task Response" : "Task Achievement / Response";
  const counts = Object.entries(ERROR_CATEGORIES)
    .map(([k, meta]) => ({ k, meta, n: result.errors.filter((e) => e.category === k).length }))
    .filter((x) => x.n > 0);
  const s = result.stats;

  return (
    <div className="space-y-8">
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/12 via-transparent to-highlight/12" />
        <CardContent className="relative flex flex-col items-center gap-8 md:flex-row md:items-start">
          <div className="flex flex-col items-center gap-2">
            <BandRing band={result.overall_band} size={152} caption="Overall" />
          </div>
          <div className="flex-1 space-y-3 text-center md:text-left">
            <div className="text-sm font-semibold uppercase tracking-wider text-primary">Writing {taskType ? `Task ${taskType}` : ""}</div>
            <p className="text-base leading-relaxed">{result.summary}</p>
            {actions && <div className="flex flex-wrap justify-center gap-2 pt-1 md:justify-start">{actions}</div>}
          </div>
        </CardContent>
      </Card>

      <Disclaimer text={result.disclaimer} />

      {result.under_length && (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertTitle>Текст короче требуемого объёма</AlertTitle>
          <AlertDescription>
            В работе {s.word_count} слов. На экзамене недостаточный объём снижает оценку по критерию {firstLabel}.
          </AlertDescription>
        </Alert>
      )}

      <section className="space-y-4">
        <SectionTitle>Критерии оценки</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          <CriterionCard title={firstLabel} hint="Выполнение задания" score={c.task_achievement} />
          <CriterionCard title="Coherence & Cohesion" hint="Связность и логика" score={c.coherence_cohesion} />
          <CriterionCard title="Lexical Resource" hint="Словарный запас" score={c.lexical_resource} />
          <CriterionCard title="Grammatical Range & Accuracy" hint="Грамматика" score={c.grammatical_range_accuracy} />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionTitle>Ваш текст с пометками</SectionTitle>
          <div className="flex flex-wrap gap-1.5">
            {counts.map((x) => (
              <span key={x.k} className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", x.meta.chip)}>
                <span className={cn("size-1.5 rounded-full", x.meta.dot)} />
                {x.meta.label} · {x.n}
              </span>
            ))}
          </div>
        </div>
        {prompt && (
          <details className="rounded-2xl border bg-muted/30 px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium">Задание</summary>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed text-muted-foreground">{prompt}</p>
          </details>
        )}
        <Card>
          <CardContent>
            {essay.trim() ? <AnnotatedText text={essay} errors={result.errors} /> : <p className="text-sm text-muted-foreground">Текст не найден.</p>}
            <p className="mt-4 text-xs text-muted-foreground">Нажмите на подчёркнутый фрагмент, чтобы увидеть исправление и объяснение.</p>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <SectionTitle>Ошибки по категориям</SectionTitle>
        <ErrorsByCategory errors={result.errors} />
      </section>

      <section className="space-y-4">
        <SectionTitle>Структура</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Вступление", result.structure.introduction],
            ["Основная часть", result.structure.body],
            ["Заключение", result.structure.conclusion],
          ].map(([t, v]) => (
            <div key={t} className="rounded-2xl border bg-card p-5">
              <div className="text-sm font-semibold">{t}</div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{v || "—"}</p>
            </div>
          ))}
        </div>
        {result.structure.paragraph_feedback.length > 0 && (
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-base">По абзацам</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3">
                {result.structure.paragraph_feedback.map((p) => (
                  <li key={p.paragraph} className="flex gap-3 text-sm">
                    <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">{p.paragraph}</span>
                    <span className="leading-relaxed">{p.comment}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <ListCard title="Сильные стороны" items={result.strengths} icon="strength" />
        <ListCard title="Рекомендации" items={result.recommendations} />
      </div>

      {result.improved_paragraph && (
        <section className="space-y-4">
          <SectionTitle>Улучшенный вариант абзаца</SectionTitle>
          <div className="relative rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
            <Sparkles className="absolute right-4 top-4 size-5 text-primary/50" />
            <p className="whitespace-pre-wrap font-serif text-[15px] leading-8">{result.improved_paragraph}</p>
          </div>
        </section>
      )}

      <section className="space-y-4">
        <SectionTitle>Статистика текста</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <Stat label="Слов" value={s.word_count} />
          <Stat label="Предложений" value={s.sentence_count} />
          <Stat label="Абзацев" value={s.paragraph_count} />
          <Stat label="Средняя длина" value={s.avg_sentence_length.toFixed(1)} hint="слов в предложении" />
          <Stat label="Разнообразие лексики" value={`${Math.round(s.unique_word_ratio * 100)}%`} hint="уникальных слов" />
          <Stat label="Длинные слова" value={`${Math.round(s.long_words_ratio * 100)}%`} hint="7+ букв" />
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <div className="text-sm font-semibold">Связующие слова</div>
          {s.linking_words.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {s.linking_words.map((w, i) => (
                <Badge key={`${w}-${i}`} variant="secondary">
                  {w}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Связующие слова не найдены — используйте however, moreover, as a result и т. п.</p>
          )}
        </div>
      </section>

      {result.model && <p className="text-xs text-muted-foreground">Модель: {result.model}</p>}
    </div>
  );
}
