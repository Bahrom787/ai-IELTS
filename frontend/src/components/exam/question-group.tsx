"use client";

import { Check, X } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ObjectiveItem, Option, Question, QuestionGroup } from "@/lib/types";
import { cn } from "@/lib/utils";

import { plural } from "./labels";
import { type AnswerMap, splitGap } from "./question-utils";

export type ReviewMap = Record<number, ObjectiveItem>;

type Props = {
  group: QuestionGroup;
  answers: AnswerMap;
  onAnswer?: (number: number, value: string) => void;
  /** When given, the group is read-only and coloured by correctness. */
  review?: ReviewMap;
  disabled?: boolean;
  className?: string;
};

const TFNG = ["TRUE", "FALSE", "NOT GIVEN"];
const YNNG = ["YES", "NO", "NOT GIVEN"];

function wordLimitText(n: number) {
  return `Не более ${n} ${plural(n, ["слова", "слов", "слов"])}`;
}

/** Renders one IELTS question group (all six question types) for answering or for review. */
export function QuestionGroupView({ group, answers, onAnswer, review, disabled, className }: Props) {
  const readOnly = disabled || !!review || !onAnswer;
  const first = group.questions[0]?.number;
  const last = group.questions[group.questions.length - 1]?.number;
  const set = (n: number, v: string) => {
    if (!readOnly) onAnswer?.(n, v);
  };

  return (
    <section className={cn("space-y-4", className)} aria-label={first != null ? `Вопросы ${first}–${last}` : undefined}>
      <header className="space-y-1.5">
        {first != null && (
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">
            {first === last ? `Вопрос ${first}` : `Вопросы ${first}–${last}`}
          </div>
        )}
        <p className="text-sm font-medium leading-relaxed text-foreground/90">{group.instructions}</p>
        {group.word_limit ? (
          <Badge variant="warning" className="mt-1">
            {wordLimitText(group.word_limit)}
          </Badge>
        ) : null}
      </header>

      {group.type === "matching" && group.options && group.options.length > 0 && <OptionLegend options={group.options} title={group.title} />}

      <div
        className={cn(
          group.type === "gap_fill" && group.title && "rounded-2xl border bg-muted/30 p-4 sm:p-5",
          group.type === "gap_fill" ? "space-y-2.5" : "space-y-3",
        )}
      >
        {group.type === "gap_fill" && group.title && <h4 className="mb-3 text-center font-serif text-base font-semibold">{group.title}</h4>}
        {group.type !== "gap_fill" && group.type !== "matching" && group.title && <h4 className="font-serif text-base font-semibold">{group.title}</h4>}
        {group.questions.map((q) => {
          const item = review?.[q.number];
          const value = answers[String(q.number)] ?? "";
          const common = { q, value, item, readOnly, onChange: (v: string) => set(q.number, v) };
          switch (group.type) {
            case "multiple_choice":
              return <MultipleChoice key={q.number} {...common} />;
            case "true_false_not_given":
              return <Segmented key={q.number} {...common} choices={TFNG} />;
            case "yes_no_not_given":
              return <Segmented key={q.number} {...common} choices={YNNG} />;
            case "matching":
              return <Matching key={q.number} {...common} options={group.options ?? []} />;
            case "gap_fill":
              return <GapFill key={q.number} {...common} />;
            case "short_answer":
            default:
              return <ShortAnswer key={q.number} {...common} />;
          }
        })}
      </div>
    </section>
  );
}

type ItemProps = {
  q: Question;
  value: string;
  item?: ObjectiveItem;
  readOnly: boolean;
  onChange: (v: string) => void;
};

export function QuestionNumber({ n, item, answered }: { n: number; item?: ObjectiveItem; answered?: boolean }) {
  return (
    <span
      className={cn(
        "inline-grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold tabular-nums ring-1 ring-inset",
        item
          ? item.is_correct
            ? "bg-success/15 text-success ring-success/30"
            : "bg-destructive/12 text-destructive ring-destructive/25"
          : answered
            ? "bg-primary text-primary-foreground ring-primary"
            : "bg-card text-foreground ring-border",
      )}
      aria-hidden
    >
      {n}
    </span>
  );
}

function ReviewNote({ item }: { item?: ObjectiveItem }) {
  if (!item) return null;
  return (
    <div className={cn("mt-2 rounded-xl px-3 py-2 text-sm", item.is_correct ? "bg-success/8" : "bg-destructive/6")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn("inline-flex items-center gap-1 font-medium", item.is_correct ? "text-success" : "text-destructive")}>
          {item.is_correct ? <Check className="size-4" /> : <X className="size-4" />}
          {item.is_correct ? "Верно" : item.your_answer ? "Неверно" : "Нет ответа"}
        </span>
        {!item.is_correct && (
          <span className="text-muted-foreground">
            Правильный ответ: <span className="font-semibold text-foreground">{item.correct_answers.join(" / ")}</span>
          </span>
        )}
      </div>
      {item.explanation && <p className="mt-1 text-muted-foreground">{item.explanation}</p>}
    </div>
  );
}

function Row({ q, value, item, children }: { q: Question; value: string; item?: ObjectiveItem; children: React.ReactNode }) {
  return (
    <div id={`q-${q.number}`} className="scroll-mt-32 rounded-2xl border bg-card p-4 shadow-xs transition-colors">
      <div className="flex gap-3">
        <QuestionNumber n={q.number} item={item} answered={!!value.trim()} />
        <div className="min-w-0 flex-1 space-y-3">{children}</div>
      </div>
      <ReviewNote item={item} />
    </div>
  );
}

function MultipleChoice({ q, value, item, readOnly, onChange }: ItemProps) {
  const options = q.options ?? [];
  const correct = new Set(item?.correct_answers ?? []);
  return (
    <Row q={q} value={value} item={item}>
      <p className="pt-0.5 font-medium leading-relaxed" id={`q-${q.number}-label`}>
        {q.text}
      </p>
      <RadioGroup value={value} onValueChange={onChange} disabled={readOnly} aria-labelledby={`q-${q.number}-label`} className="gap-2">
        {options.map((o) => {
          const id = `q-${q.number}-${o.key}`;
          const chosen = value === o.key;
          const isRight = !!item && correct.has(o.key);
          const isWrong = !!item && chosen && !isRight;
          return (
            <label
              key={o.key}
              htmlFor={id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-all",
                !readOnly && "hover:border-primary/40 hover:bg-accent/50",
                chosen && !item && "border-primary bg-primary/5 ring-1 ring-primary/30",
                isRight && "border-success/50 bg-success/8",
                isWrong && "border-destructive/50 bg-destructive/6",
                readOnly && "cursor-default",
              )}
            >
              <RadioGroupItem id={id} value={o.key} className="mt-0.5" />
              <span className="w-5 shrink-0 font-semibold text-muted-foreground">{o.key}</span>
              <span className="leading-relaxed">{o.text}</span>
              {isRight && <Check className="ml-auto size-4 shrink-0 text-success" aria-label="Правильный вариант" />}
              {isWrong && <X className="ml-auto size-4 shrink-0 text-destructive" aria-label="Ваш неверный вариант" />}
            </label>
          );
        })}
      </RadioGroup>
    </Row>
  );
}

function Segmented({ q, value, item, readOnly, onChange, choices }: ItemProps & { choices: string[] }) {
  const correct = new Set(item?.correct_answers.map((a) => a.toUpperCase()) ?? []);
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const idx = choices.indexOf(value);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(choices[(idx + 1 + choices.length) % choices.length]);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(choices[(idx - 1 + choices.length * 2) % choices.length]);
    }
  };
  return (
    <Row q={q} value={value} item={item}>
      <p className="pt-0.5 font-medium leading-relaxed" id={`q-${q.number}-label`}>
        {q.text}
      </p>
      <div role="radiogroup" aria-labelledby={`q-${q.number}-label`} onKeyDown={onKeyDown} className="inline-flex flex-wrap gap-1 rounded-xl bg-muted p-1">
        {choices.map((c, i) => {
          const chosen = value === c;
          const isRight = !!item && correct.has(c);
          const isWrong = !!item && chosen && !isRight;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={chosen}
              tabIndex={chosen || (!value && i === 0) ? 0 : -1}
              disabled={readOnly}
              onClick={() => onChange(chosen ? "" : c)}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-default",
                !readOnly && "hover:text-foreground",
                chosen && !item && "bg-primary text-primary-foreground shadow-sm hover:text-primary-foreground",
                isRight && "bg-success text-white",
                isWrong && "bg-destructive text-destructive-foreground",
                chosen && item && !isRight && !isWrong && "bg-card text-foreground",
              )}
            >
              {c}
            </button>
          );
        })}
      </div>
    </Row>
  );
}

function OptionLegend({ options, title }: { options: Option[]; title?: string | null }) {
  return (
    <div className="rounded-2xl border border-primary/15 bg-primary/4 p-4">
      {title && <div className="mb-2 font-serif text-sm font-semibold">{title}</div>}
      <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
        {options.map((o) => (
          <div key={o.key} className="flex gap-2.5">
            <dt className="w-7 shrink-0 font-bold text-primary">{o.key}</dt>
            <dd className="leading-snug">{o.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Matching({ q, value, item, readOnly, onChange, options }: ItemProps & { options: Option[] }) {
  return (
    <Row q={q} value={value} item={item}>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-medium leading-relaxed" id={`q-${q.number}-label`}>
          {q.text}
        </p>
        <Select value={value || undefined} onValueChange={onChange} disabled={readOnly}>
          <SelectTrigger
            className={cn(
              "w-full sm:w-44",
              value && !item && "border-primary/50 bg-primary/5 font-semibold",
              item && (item.is_correct ? "border-success/50" : "border-destructive/50"),
            )}
            aria-labelledby={`q-${q.number}-label`}
          >
            <SelectValue placeholder="Выберите…" />
          </SelectTrigger>
          <SelectContent className="max-w-[min(28rem,calc(100vw-2rem))]">
            {options.map((o) => (
              <SelectItem key={o.key} value={o.key}>
                <span className="font-semibold">{o.key}</span>
                <span className="ml-1.5 truncate text-muted-foreground">{o.text}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </Row>
  );
}

function AnswerInput({ q, value, readOnly, onChange, item, className }: ItemProps & { className?: string }) {
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      readOnly={readOnly}
      aria-label={`Ответ на вопрос ${q.number}`}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      className={cn(
        "h-8 font-medium",
        value && !item && "border-primary/50 bg-primary/5",
        item && (item.is_correct ? "border-success/60 bg-success/8 text-success" : "border-destructive/50 bg-destructive/6 text-destructive line-through decoration-1"),
        className,
      )}
    />
  );
}

function GapFill(props: ItemProps) {
  const { q, value, item } = props;
  const parts = splitGap(q.text);
  return (
    <div id={`q-${q.number}`} className="scroll-mt-32">
      <div className="flex items-start gap-3 rounded-xl px-1 py-1">
        <QuestionNumber n={q.number} item={item} answered={!!value.trim()} />
        <p className="min-w-0 flex-1 pt-0.5 leading-8">
          {parts.before}
          <AnswerInput {...props} className="mx-1 inline-flex w-44 max-w-full align-middle" />
          {parts.after}
        </p>
      </div>
      {item && (
        <div className="pl-10">
          <ReviewNote item={item} />
        </div>
      )}
    </div>
  );
}

function ShortAnswer(props: ItemProps) {
  const { q, value, item } = props;
  return (
    <Row q={q} value={value} item={item}>
      <p className="pt-0.5 font-medium leading-relaxed">{q.text}</p>
      <AnswerInput {...props} className="h-9 max-w-sm" />
    </Row>
  );
}
