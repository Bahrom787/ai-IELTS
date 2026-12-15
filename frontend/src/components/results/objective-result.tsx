"use client";

import { Check, Clock, FileText, Target, X } from "lucide-react";
import * as React from "react";

import { BandRing } from "@/components/exam/band-badge";
import { MODE_LABELS } from "@/components/exam/labels";
import { describeAnswer, indexQuestions, type QuestionInfo } from "@/components/exam/question-utils";
import { TranscriptView } from "@/components/listening/transcript-view";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Attempt, ListeningTest, ObjectiveItem, ObjectiveResult, ReadingTest } from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

import { Disclaimer, SectionTitle } from "./common";

export function ObjectiveResultView({
  attempt,
  result,
  test,
  actions,
}: {
  attempt: Pick<Attempt, "kind" | "mode" | "time_spent_seconds" | "content_title">;
  result: ObjectiveResult;
  test?: ListeningTest | ReadingTest | null;
  actions?: React.ReactNode;
}) {
  const [onlyMistakes, setOnlyMistakes] = React.useState(false);
  const switchId = React.useId();
  const index = React.useMemo(() => (test ? indexQuestions(test) : new Map<number, QuestionInfo>()), [test]);
  const pct = result.total ? Math.round((result.correct / result.total) * 100) : 0;
  const items = onlyMistakes ? result.items.filter((i) => !i.is_correct) : result.items;
  const parts = test ? (test.kind === "listening" ? test.sections : test.passages) : [];
  const partLabel = test?.kind === "reading" ? "Passage" : "Part";

  const byPart = parts.map((p) => {
    const nums = new Set(p.question_groups.flatMap((g) => g.questions.map((q) => q.number)));
    const its = result.items.filter((i) => nums.has(i.number));
    return { number: p.number, title: p.title, correct: its.filter((i) => i.is_correct).length, total: its.length };
  });

  return (
    <div className="space-y-8">
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-success/10" />
        <CardContent className="relative flex flex-col items-center gap-8 md:flex-row md:items-center">
          <BandRing band={result.band} caption="Band ≈" />
          <div className="flex-1 space-y-4 text-center md:text-left">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Правильных ответов</div>
              <div className="font-serif text-5xl font-semibold tabular-nums">
                {result.correct}
                <span className="text-2xl text-muted-foreground"> / {result.total}</span>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2 md:justify-start">
              <Badge variant="secondary">
                <Target /> {pct}%
              </Badge>
              <Badge variant="secondary">
                <Clock /> {formatDuration(attempt.time_spent_seconds)}
              </Badge>
              <Badge variant="outline">{MODE_LABELS[attempt.mode]}</Badge>
            </div>
            {actions && <div className="flex flex-wrap justify-center gap-2 md:justify-start">{actions}</div>}
          </div>
          {byPart.length > 0 && (
            <div className="w-full space-y-3 md:w-64">
              {byPart.map((p) => (
                <div key={p.number}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">
                      {partLabel} {p.number}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {p.correct}/{p.total}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${p.total ? (p.correct / p.total) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Disclaimer ai={false} text={result.disclaimer} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle>Разбор ответов</SectionTitle>
          <div className="flex items-center gap-2">
            <Switch id={switchId} checked={onlyMistakes} onCheckedChange={setOnlyMistakes} />
            <Label htmlFor={switchId} className="font-normal">
              Только ошибки ({result.items.filter((i) => !i.is_correct).length})
            </Label>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Ошибок нет — отличная работа!</div>
        ) : (
          <>
            <Card className="hidden py-0 md:flex">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12">№</TableHead>
                    <TableHead>Вопрос</TableHead>
                    <TableHead>Ваш ответ</TableHead>
                    <TableHead>Правильный ответ</TableHead>
                    <TableHead className="w-12 text-center">Итог</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((it) => (
                    <ItemRow key={it.number} item={it} info={index.get(it.number)} />
                  ))}
                </TableBody>
              </Table>
            </Card>
            <div className="space-y-3 md:hidden">
              {items.map((it) => (
                <ItemCard key={it.number} item={it} info={index.get(it.number)} />
              ))}
            </div>
          </>
        )}
      </section>

      {test?.kind === "listening" && (
        <section className="space-y-4">
          <SectionTitle>Аудиоскрипты</SectionTitle>
          <div className="space-y-3">
            {test.sections.map((s) => (
              <details key={s.number} className="group rounded-2xl border bg-card p-4 shadow-xs open:pb-5">
                <summary className="flex cursor-pointer list-none items-center gap-3 font-medium">
                  <FileText className="size-4 text-primary" />
                  Part {s.number}: {s.title}
                  <span className="ml-auto text-xs text-muted-foreground group-open:hidden">Показать</span>
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">{s.context}</p>
                <TranscriptView lines={s.transcript} className="mt-3" />
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Verdict({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="inline-grid size-6 place-items-center rounded-full bg-success/15 text-success" aria-label="Верно">
      <Check className="size-3.5" />
    </span>
  ) : (
    <span className="inline-grid size-6 place-items-center rounded-full bg-destructive/12 text-destructive" aria-label="Неверно">
      <X className="size-3.5" />
    </span>
  );
}

function questionText(info?: QuestionInfo) {
  if (!info) return null;
  return info.question.text.replace(/_{2,}/g, "_____");
}

function ItemRow({ item, info }: { item: ObjectiveItem; info?: QuestionInfo }) {
  return (
    <>
      <TableRow className={cn(!item.is_correct && "bg-destructive/3")}>
        <TableCell className="align-top font-semibold tabular-nums">{item.number}</TableCell>
        <TableCell className="max-w-md whitespace-normal align-top text-sm">{questionText(info) ?? <span className="text-muted-foreground">—</span>}</TableCell>
        <TableCell className={cn("whitespace-normal align-top font-medium", item.is_correct ? "text-success" : "text-destructive")}>
          {item.your_answer ? describeAnswer(item.your_answer, info) : <span className="italic text-muted-foreground">нет ответа</span>}
        </TableCell>
        <TableCell className="whitespace-normal align-top">{item.correct_answers.map((a) => describeAnswer(a, info)).join(" / ")}</TableCell>
        <TableCell className="text-center align-top">
          <Verdict ok={item.is_correct} />
        </TableCell>
      </TableRow>
      {item.explanation && (
        <TableRow className={cn("border-b hover:bg-transparent", !item.is_correct && "bg-destructive/3")}>
          <TableCell />
          <TableCell colSpan={4} className="whitespace-normal pt-0 text-xs leading-relaxed text-muted-foreground">
            {item.explanation}
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

function ItemCard({ item, info }: { item: ObjectiveItem; info?: QuestionInfo }) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4", !item.is_correct && "border-destructive/25")}>
      <div className="flex items-start gap-3">
        <span className="font-semibold tabular-nums">{item.number}.</span>
        <p className="flex-1 text-sm">{questionText(info) ?? ""}</p>
        <Verdict ok={item.is_correct} />
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Ваш ответ</dt>
        <dd className={cn("font-medium", item.is_correct ? "text-success" : "text-destructive")}>{item.your_answer ? describeAnswer(item.your_answer, info) : "—"}</dd>
        <dt className="text-muted-foreground">Правильно</dt>
        <dd>{item.correct_answers.map((a) => describeAnswer(a, info)).join(" / ")}</dd>
      </dl>
      {item.explanation && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.explanation}</p>}
    </div>
  );
}
