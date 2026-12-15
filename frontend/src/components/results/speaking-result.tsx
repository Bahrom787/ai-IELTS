"use client";

import { ArrowRight, AudioLines, Info, MessageSquareQuote } from "lucide-react";
import * as React from "react";

import { BandRing } from "@/components/exam/band-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SpeakingAnswer, SpeakingResult } from "@/lib/types";
import { formatDuration } from "@/lib/utils";

import { CriterionCard, Disclaimer, ListCard, SectionTitle, Stat } from "./common";
import { ErrorsByCategory } from "./writing-result";

const PART_TITLES: Record<number, string> = {
  1: "Part 1 — Introduction & interview",
  2: "Part 2 — Long turn",
  3: "Part 3 — Discussion",
};

export function SpeakingResultView({ result, actions }: { result: SpeakingResult; actions?: React.ReactNode }) {
  const c = result.criteria;
  const parts = [1, 2, 3].map((p) => ({
    part: p,
    list: result.responses.filter((r) => r.part === p).sort((a, b) => a.question_index - b.question_index),
  }));
  const fillers = Object.entries(result.stats.filler_words ?? {}).sort((a, b) => b[1] - a[1]);
  const fillerTotal = fillers.reduce((s, [, n]) => s + n, 0);

  return (
    <div className="space-y-8">
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-chart-4/12 via-transparent to-primary/12" />
        <CardContent className="relative flex flex-col items-center gap-8 md:flex-row md:items-start">
          <BandRing band={result.overall_band} size={152} caption="Overall" />
          <div className="flex-1 space-y-3 text-center md:text-left">
            <div className="text-sm font-semibold uppercase tracking-wider text-primary">Speaking</div>
            <p className="text-base leading-relaxed">{result.summary}</p>
            {actions && <div className="flex flex-wrap justify-center gap-2 pt-1 md:justify-start">{actions}</div>}
          </div>
        </CardContent>
      </Card>

      <Disclaimer text={result.disclaimer} />

      <section className="space-y-4">
        <SectionTitle>Критерии оценки</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          <CriterionCard title="Fluency & Coherence" hint="Беглость и связность" score={c.fluency_coherence} />
          <CriterionCard title="Lexical Resource" hint="Словарный запас" score={c.lexical_resource} />
          <CriterionCard title="Grammatical Range & Accuracy" hint="Грамматика" score={c.grammatical_range_accuracy} />
          <CriterionCard title="Pronunciation" hint="Произношение" score={c.pronunciation} />
        </div>
        {result.limitations && (
          <Alert variant="info">
            <Info />
            <AlertTitle>Ограничения автоматической оценки</AlertTitle>
            <AlertDescription>{result.limitations}</AlertDescription>
          </Alert>
        )}
      </section>

      <section className="space-y-4">
        <SectionTitle>Статистика речи</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Слов всего" value={result.stats.total_words} />
          <Stat label="Темп" value={Math.round(result.stats.words_per_minute)} hint="слов в минуту" />
          <Stat label="Время речи" value={formatDuration(result.stats.speaking_seconds)} />
          <Stat label="Слова-паразиты" value={fillerTotal} />
        </div>
        {fillers.length > 0 && (
          <div className="rounded-2xl border bg-card p-5">
            <div className="text-sm font-semibold">Слова-паразиты и заполнители пауз</div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {fillers.map(([w, n]) => (
                <Badge key={w} variant="secondary" className="gap-1.5">
                  «{w}» <span className="tabular-nums text-muted-foreground">×{n}</span>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <SectionTitle>Ваши ответы</SectionTitle>
        {parts.map(
          (p) =>
            p.list.length > 0 && (
              <Card key={p.part} className="gap-4">
                <CardHeader>
                  <CardTitle className="font-serif text-lg">{PART_TITLES[p.part]}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {p.list.map((r) => (
                    <ResponseItem key={`${r.part}-${r.question_index}`} r={r} />
                  ))}
                </CardContent>
              </Card>
            ),
        )}
        {result.responses.length === 0 && <p className="text-sm text-muted-foreground">Ответы не найдены.</p>}
      </section>

      <section className="space-y-4">
        <SectionTitle>Ошибки</SectionTitle>
        <ErrorsByCategory errors={result.errors} />
      </section>

      {result.vocabulary_suggestions.length > 0 && (
        <section className="space-y-4">
          <SectionTitle>Как сказать лучше</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {result.vocabulary_suggestions.map((v, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-4 text-sm">
                <span className="text-muted-foreground">вместо</span>
                <span className="font-medium line-through decoration-muted-foreground/50">{v.instead_of}</span>
                <ArrowRight className="size-4 text-primary" />
                <span className="font-semibold text-primary">{v.try}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ListCard title="Произношение" items={result.pronunciation_notes} empty="Замечаний нет." />
        <ListCard title="Рекомендации" items={result.recommendations} />
      </div>

      {result.model && <p className="text-xs text-muted-foreground">Модель: {result.model}</p>}
    </div>
  );
}

function ResponseItem({ r }: { r: SpeakingAnswer }) {
  return (
    <div className="rounded-2xl border bg-muted/20 p-4">
      <div className="flex items-start gap-2">
        <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="font-medium leading-relaxed">{r.question}</p>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{r.transcript || <span className="italic text-muted-foreground">Речь не распознана</span>}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <Badge variant="outline">{formatDuration(r.duration_seconds)}</Badge>
        <Badge variant="outline">{Math.round(r.words_per_minute)} слов/мин</Badge>
      </div>
      {r.audio_notes && (
        <p className="mt-2 flex gap-2 text-xs leading-relaxed text-muted-foreground">
          <AudioLines className="mt-0.5 size-3.5 shrink-0" /> {r.audio_notes}
        </p>
      )}
    </div>
  );
}
