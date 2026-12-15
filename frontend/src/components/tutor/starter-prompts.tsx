import { BookA, Lightbulb, MessageCircleQuestion, Mic, PenLine, SpellCheck2, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { TutorAvatar } from "./message-list";

export const STARTER_PROMPTS: { icon: LucideIcon; tone: string; label: string; prompt: string }[] = [
  {
    icon: BookA,
    tone: "bg-chart-1/12 text-chart-1",
    label: "Грамматика",
    prompt: "Объясни разницу между Present Perfect и Past Simple с примерами, которые пригодятся на IELTS.",
  },
  {
    icon: SpellCheck2,
    tone: "bg-destructive/10 text-destructive",
    label: "Проверка предложения",
    prompt: "Проверь моё предложение и объясни ошибки: «Nowadays people has more free time then before, but they spends it on phones.»",
  },
  {
    icon: Lightbulb,
    tone: "bg-highlight/20 text-highlight-foreground dark:text-highlight",
    label: "Лексика",
    prompt: "Дай 10 полезных слов и коллокаций по теме Environment для Writing Task 2 с примерами употребления.",
  },
  {
    icon: Mic,
    tone: "bg-chart-4/12 text-chart-4",
    label: "Speaking",
    prompt: "Давай потренируем Speaking Part 1 на тему Hometown: задавай мне вопросы по одному и комментируй мои ответы.",
  },
  {
    icon: PenLine,
    tone: "bg-chart-2/12 text-chart-2",
    label: "Writing Task 2",
    prompt: "Как построить эссе-мнение (opinion essay) на 7+? Покажи структуру абзацев и полезные связки.",
  },
  {
    icon: MessageCircleQuestion,
    tone: "bg-success/12 text-success",
    label: "Стратегия",
    prompt: "Как лучше распределить время на Reading, чтобы успеть ответить на все 40 вопросов?",
  },
];

/** Empty-chat welcome with clickable example prompts. */
export function StarterPrompts({ name, onPick, disabled = false }: { name?: string; onPick: (prompt: string) => void; disabled?: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 py-10 text-center sm:px-6 sm:py-16">
      <div className="relative">
        <div className="absolute -inset-6 rounded-full bg-primary/15 blur-2xl" aria-hidden />
        <TutorAvatar className="relative size-14 rounded-2xl [&_svg]:size-7" />
      </div>
      <h2 className="mt-6 font-serif text-3xl font-semibold tracking-tight">{name ? `Чем помочь, ${name}?` : "Чем помочь сегодня?"}</h2>
      <p className="mt-2 max-w-lg text-muted-foreground">
        Я ваш ИИ-преподаватель IELTS: объясню грамматику, проверю предложение, подберу лексику и потренирую Speaking. Пишите по-русски или по-английски.
      </p>
      <div className="mt-8 grid w-full gap-3 text-left sm:grid-cols-2">
        {STARTER_PROMPTS.map((p) => (
          <button
            key={p.label}
            type="button"
            disabled={disabled}
            onClick={() => onPick(p.prompt)}
            className="group flex gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-all outline-none hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-60"
          >
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", p.tone)}>
              <p.icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{p.label}</span>
              <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">{p.prompt}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
