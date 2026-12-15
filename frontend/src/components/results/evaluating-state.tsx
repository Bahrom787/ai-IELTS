"use client";

import { Check, Loader2, Sparkles } from "lucide-react";
import * as React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const STEPS = {
  writing: ["Читаем ваш текст", "Проверяем грамматику и лексику", "Анализируем структуру эссе", "Оцениваем по четырём критериям IELTS", "Готовим рекомендации"],
  speaking: ["Собираем записи ответов", "Анализируем беглость и темп речи", "Оцениваем лексику и грамматику", "Смотрим на произношение", "Готовим рекомендации"],
};

/** Waiting screen while the AI evaluates a writing/speaking attempt. */
export function EvaluatingState({ kind, note }: { kind: "writing" | "speaking"; note?: string }) {
  const steps = STEPS[kind];
  const [step, setStep] = React.useState(0);
  React.useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 4500);
    return () => window.clearInterval(id);
  }, [steps.length]);

  return (
    <Card className="relative mx-auto max-w-xl overflow-hidden py-10" aria-live="polite" aria-busy="true">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-highlight/10" />
      <CardContent className="relative flex flex-col items-center text-center">
        <div className="relative grid size-20 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-primary/15" />
          <span className="absolute inset-2 rounded-full bg-primary/10" />
          <Sparkles className="relative size-8 text-primary" />
        </div>
        <h2 className="mt-6 font-serif text-2xl font-semibold">{kind === "writing" ? "ИИ проверяет эссе…" : "ИИ оценивает ваши ответы…"}</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">{note ?? "Обычно это занимает от 20 секунд до пары минут. Можно уйти со страницы — результат сохранится в истории."}</p>
        <ol className="mt-8 w-full max-w-sm space-y-2.5 text-left">
          {steps.map((s, i) => (
            <li key={s} className={cn("flex items-center gap-3 text-sm transition-opacity duration-500", i > step && "opacity-40")}>
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border",
                  i < step && "border-success bg-success text-white",
                  i === step && "border-primary text-primary",
                )}
              >
                {i < step ? <Check className="size-3.5" /> : i === step ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-1.5 rounded-full bg-muted-foreground/40" />}
              </span>
              <span className={cn(i === step && "font-medium")}>{s}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
