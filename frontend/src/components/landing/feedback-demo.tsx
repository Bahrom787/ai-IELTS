import { CheckCircle2, Lightbulb, PenLine, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

const CRITERIA = [
  { name: "Task Response", band: 6.5, note: "Позиция ясна, но второй аргумент раскрыт поверхностно." },
  { name: "Coherence & Cohesion", band: 7.0, note: "Логичные абзацы, хорошие связки." },
  { name: "Lexical Resource", band: 6.5, note: "Есть повторы: «important» — 4 раза." },
  { name: "Grammatical Range & Accuracy", band: 6.0, note: "Ошибки в артиклях и согласовании времён." },
];

/** Static, clearly labelled illustration of the Writing feedback screen (no real data). */
export function FeedbackDemo({ className }: { className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-primary/20 via-chart-2/10 to-highlight/20 blur-2xl" aria-hidden />
      <div className="overflow-hidden rounded-3xl border bg-card shadow-2xl shadow-primary/10">
        <div className="flex items-center justify-between gap-3 border-b bg-muted/40 px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <PenLine className="size-4 text-primary" />
            Writing Task 2 · Opinion essay
          </div>
          <span className="rounded-full border border-dashed border-highlight/70 bg-highlight/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-highlight-foreground dark:text-highlight">
            Пример интерфейса
          </span>
        </div>

        <div className="grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:p-6">
          <div className="flex flex-row items-center gap-4 sm:flex-col sm:items-start">
            <div className="relative grid size-24 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[oklch(0.55_0.2_300)] text-primary-foreground shadow-lg shadow-primary/30">
              <div className="text-center">
                <div className="font-serif text-4xl font-semibold leading-none">6.5</div>
                <div className="mt-1 text-[10px] uppercase tracking-wider opacity-80">Overall</div>
              </div>
            </div>
            <p className="max-w-40 text-xs leading-snug text-muted-foreground">Приблизительная оценка ИИ, не официальный результат IELTS</p>
          </div>

          <div className="space-y-3">
            {CRITERIA.map((c) => (
              <div key={c.name}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="font-semibold tabular-nums text-primary">{c.band.toFixed(1)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-gradient-to-r from-primary to-chart-2" style={{ width: `${(c.band / 9) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{c.note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3 border-t bg-muted/20 p-5 sm:grid-cols-2 sm:p-6">
          <div className="rounded-2xl border bg-card p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ошибка · grammar</div>
            <p className="text-sm">
              <span className="rounded bg-destructive/12 px-1 text-destructive line-through decoration-destructive/60">The technology make</span>{" "}
              <span className="rounded bg-success/15 px-1 font-medium text-success">Technology makes</span> our lives easier.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">Неисчисляемое общее понятие — без артикля; подлежащее в ед. числе → makes.</p>
          </div>
          <div className="space-y-2.5 rounded-2xl border bg-card p-4 text-sm">
            <div className="flex gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              <span>Сильная сторона: чёткое вступление с перефразом темы.</span>
            </div>
            <div className="flex gap-2">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-highlight" />
              <span>Совет: добавьте конкретный пример во второй абзац.</span>
            </div>
            <div className="flex gap-2">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>ИИ покажет улучшенную версию абзаца.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
