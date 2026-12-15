import {
  ArrowRight,
  BadgeCheck,
  BookOpenText,
  CalendarCheck,
  ChartLine,
  Check,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  Headphones,
  Info,
  Layers,
  Library,
  Mic,
  PenLine,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { FeedbackDemo } from "./feedback-demo";
import { HeroVisual } from "./hero-visual";

function SectionHeading({ eyebrow, title, description, className }: { eyebrow: string; title: React.ReactNode; description?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto max-w-2xl text-center", className)}>
      <div className="text-sm font-semibold uppercase tracking-wider text-primary">{eyebrow}</div>
      <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
      {description && <p className="mt-4 text-lg text-muted-foreground">{description}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ hero */

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" aria-hidden />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-16 px-4 pb-24 pt-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-32 lg:pt-24">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1 text-sm shadow-sm backdrop-blur">
            <span className="grid size-5 place-items-center rounded-full bg-primary/15 text-primary">
              <Sparkles className="size-3" />
            </span>
            IELTS Academic и General Training
          </div>
          <h1 className="mt-6 font-serif text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Готовьтесь к IELTS с{" "}
            <span className="relative whitespace-nowrap">
              <span className="bg-gradient-to-r from-primary via-[oklch(0.55_0.2_300)] to-chart-4 bg-clip-text text-transparent">персональным</span>
            </span>{" "}
            ИИ-преподавателем
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Все четыре навыка, полные пробные экзамены и подробный разбор каждого эссе и ответа по официальным критериям IELTS. Учитесь в своём темпе — по плану,
            который подстраивается под вашу цель и дату экзамена.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="shadow-lg shadow-primary/25">
              <Link href="/register">
                Начать бесплатно
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#features">Посмотреть возможности</a>
            </Button>
          </div>
          <ul className="mt-8 grid gap-2.5 text-sm text-muted-foreground sm:grid-cols-2">
            {["Оригинальные учебные материалы", "Оценка по 4 критериям IELTS", "Пробные экзамены с таймером", "Словарь и интервальные карточки"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-success/15 text-success">
                  <Check className="size-3" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ skills */

const SKILLS = [
  {
    icon: Headphones,
    name: "Listening",
    tone: "from-chart-2/20 to-chart-2/5 text-chart-2",
    lead: "Четыре части, как на экзамене",
    points: ["Аудиоплеер и таймер", "Заполнение пропусков, выбор ответа, сопоставление", "Мгновенная проверка с пояснениями", "Скрипт после сдачи"],
  },
  {
    icon: BookOpenText,
    name: "Reading",
    tone: "from-primary/20 to-primary/5 text-primary",
    lead: "Академические и бытовые тексты",
    points: ["Выделение текста маркером", "True / False / Not Given и заголовки", "Таймер экзамена на 60 минут", "Подсчёт верных ответов и балл"],
  },
  {
    icon: PenLine,
    name: "Writing",
    tone: "from-highlight/30 to-highlight/10 text-highlight-foreground dark:text-highlight",
    lead: "Task 1 и Task 2 с разбором ИИ",
    points: ["Счётчик слов и таймер", "Грамматика, лексика и структура эссе", "Оценка по четырём критериям", "Объяснение ошибок и улучшенный абзац"],
  },
  {
    icon: Mic,
    name: "Speaking",
    tone: "from-chart-4/20 to-chart-4/5 text-chart-4",
    lead: "Симуляция трёх частей интервью",
    points: ["Запись голоса прямо в браузере", "Распознавание речи", "Беглость, лексика, грамматика", "Заметки о произношении"],
  },
];

export function Skills() {
  return (
    <section id="skills" className="scroll-mt-20 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Четыре навыка"
          title="Всё, что проверяют на экзамене"
          description="Каждый раздел повторяет формат IELTS, а результаты сразу попадают в вашу статистику и план подготовки."
        />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SKILLS.map((s) => (
            <div key={s.name} className="group relative flex flex-col rounded-2xl border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/5">
              <div className={cn("grid size-12 place-items-center rounded-2xl bg-gradient-to-br", s.tone)}>
                <s.icon className="size-6" />
              </div>
              <h3 className="mt-5 font-serif text-2xl font-semibold">{s.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.lead}</p>
              <ul className="mt-5 space-y-2.5 text-sm">
                {s.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ AI feedback */

export function AIFeedback() {
  return (
    <section id="ai-feedback" className="relative scroll-mt-20 overflow-hidden border-y bg-muted/30 py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <div className="text-sm font-semibold uppercase tracking-wider text-primary">ИИ-проверка</div>
          <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Разбор, как от внимательного преподавателя</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Отправьте эссе или запись ответа — через минуту вы получите оценку по каждому критерию, список ошибок с объяснениями и конкретные шаги, чтобы
            поднять балл.
          </p>
          <div className="mt-8 space-y-4">
            {[
              { icon: Target, title: "Четыре официальных критерия", text: "Task Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy." },
              { icon: FileCheck2, title: "Ошибки с исправлениями", text: "Грамматика, лексика, пунктуация и связность — с пояснением на русском." },
              { icon: ChartLine, title: "Анализ структуры", text: "Вступление, основная часть, заключение и комментарии к каждому абзацу." },
            ].map((f) => (
              <div key={f.title} className="flex gap-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="size-5" />
                </div>
                <div>
                  <div className="font-medium">{f.title}</div>
                  <div className="text-sm text-muted-foreground">{f.text}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-8 flex items-start gap-2 rounded-xl border bg-card p-3 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            Справа — иллюстрация интерфейса с вымышленными данными. Оценки ИИ приблизительные и не заменяют официальный результат IELTS.
          </p>
        </div>
        <FeedbackDemo />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ features bento */

function MiniBars() {
  const bars = [30, 55, 20, 70, 45, 85, 60];
  return (
    <div className="flex h-20 items-end gap-1.5" aria-hidden>
      {bars.map((h, i) => (
        <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-primary/50 to-primary" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow="Возможности" title="Подготовка, которая не теряет темп" description="Не просто набор тестов: платформа ведёт вас от первого занятия до дня экзамена." />
        <div className="mt-14 grid gap-5 md:grid-cols-6">
          <div className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-primary to-[oklch(0.4_0.2_290)] p-8 text-primary-foreground shadow-xl shadow-primary/20 md:col-span-4">
            <div className="bg-grid absolute inset-0 opacity-15" aria-hidden />
            <div className="relative">
              <ClipboardList className="size-8 opacity-90" />
              <h3 className="mt-5 font-serif text-2xl font-semibold">Полные пробные экзамены</h3>
              <p className="mt-2 max-w-md text-primary-foreground/85">
                Listening, Reading, Writing и Speaking подряд, с таймером и итоговым Overall Band, рассчитанным по правилам округления IELTS.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 text-sm">
                {["Listening 30 мин", "Reading 60 мин", "Writing 60 мин", "Speaking 11–14 мин"].map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur">
                    <Timer className="size-3.5" />
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border bg-card p-8 shadow-sm md:col-span-2">
            <ChartLine className="size-7 text-chart-2" />
            <h3 className="mt-5 font-serif text-xl font-semibold">Графики прогресса</h3>
            <p className="mt-2 text-sm text-muted-foreground">Динамика балла по навыкам, активность и слабые места.</p>
            <div className="mt-6">
              <MiniBars />
            </div>
          </div>

          <div className="rounded-3xl border bg-card p-8 shadow-sm md:col-span-2">
            <CalendarCheck className="size-7 text-success" />
            <h3 className="mt-5 font-serif text-xl font-semibold">Персональный план</h3>
            <p className="mt-2 text-sm text-muted-foreground">Недели и задачи на каждый день — под вашу цель, дату экзамена и свободное время.</p>
            <div className="mt-5 space-y-2 text-sm">
              {[
                ["Reading: True/False/Not Given", true],
                ["Writing Task 2: эссе-мнение", true],
                ["Карточки: 20 слов", false],
              ].map(([t, done]) => (
                <div key={String(t)} className="flex items-center gap-2.5 rounded-xl border bg-background/60 px-3 py-2">
                  <span className={cn("grid size-4 place-items-center rounded-[5px] border", done ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                    {done ? <Check className="size-3" /> : null}
                  </span>
                  <span className={cn(done && "text-muted-foreground line-through")}>{t}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border bg-card p-8 shadow-sm md:col-span-2">
            <Library className="size-7 text-highlight" />
            <h3 className="mt-5 font-serif text-xl font-semibold">Словарь и карточки</h3>
            <p className="mt-2 text-sm text-muted-foreground">Сохраняйте слова из текстов и чатов. Интервальные повторения напомнят их вовремя.</p>
            <div className="relative mt-6 h-24" aria-hidden>
              <div className="absolute inset-x-6 top-0 h-20 rotate-[-4deg] rounded-2xl border bg-muted" />
              <div className="absolute inset-x-3 top-1 h-20 rotate-[2deg] rounded-2xl border bg-secondary" />
              <div className="absolute inset-x-0 top-2 flex h-20 flex-col justify-center rounded-2xl border bg-card px-4 shadow-md">
                <div className="font-serif text-lg font-semibold">mitigate</div>
                <div className="text-xs text-muted-foreground">смягчать, уменьшать последствия</div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border bg-card p-8 shadow-sm md:col-span-2">
            <GraduationCap className="size-7 text-chart-4" />
            <h3 className="mt-5 font-serif text-xl font-semibold">ИИ-преподаватель</h3>
            <p className="mt-2 text-sm text-muted-foreground">Объяснит грамматику, проверит предложение и устроит тренировку Speaking в чате.</p>
            <div className="mt-5 space-y-2 text-sm">
              <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3 py-2 text-primary-foreground">Когда нужен Present Perfect?</div>
              <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-muted px-3 py-2">Когда важен результат к настоящему моменту: «I have finished…»</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ how it works */

const STEPS = [
  { icon: UserPlus, title: "Создайте аккаунт", text: "Укажите модуль, целевой балл и дату экзамена — это займёт минуту." },
  { icon: CalendarCheck, title: "Получите план", text: "Платформа составит план по неделям с учётом ваших слабых мест." },
  { icon: Sparkles, title: "Тренируйтесь с ИИ", text: "Выполняйте задания и получайте подробный разбор сразу после сдачи." },
  { icon: Target, title: "Сдайте пробный экзамен", text: "Проверьте готовность в условиях, максимально близких к реальным." },
];

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-y bg-muted/30 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow="Как это работает" title="Четыре шага до уверенного результата" />
        <ol className="relative mt-14 grid gap-6 md:grid-cols-4">
          <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent md:block" aria-hidden />
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative text-center">
              <div className="relative mx-auto grid size-14 place-items-center rounded-2xl border bg-card shadow-sm">
                <s.icon className="size-6 text-primary" />
                <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{i + 1}</span>
              </div>
              <h3 className="mt-5 font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ transparency */

export function Transparency() {
  return (
    <section className="py-24">
      <div className="mx-auto grid max-w-6xl gap-5 px-4 sm:px-6 md:grid-cols-2">
        <div className="rounded-3xl border bg-card p-8 shadow-sm">
          <div className="grid size-12 place-items-center rounded-2xl bg-highlight/20 text-highlight-foreground dark:text-highlight">
            <ShieldCheck className="size-6" />
          </div>
          <h3 className="mt-5 font-serif text-2xl font-semibold">Честно об оценках</h3>
          <p className="mt-3 text-muted-foreground">
            Баллы за Writing и Speaking выставляет языковая модель по публичным дескрипторам IELTS. Это приблизительная оценка для самоподготовки, а не
            официальный результат: настоящий балл ставят только сертифицированные экзаменаторы. Оценка произношения ограничена возможностями модели
            распознавания речи — мы прямо указываем это в каждом отчёте.
          </p>
        </div>
        <div className="rounded-3xl border bg-card p-8 shadow-sm">
          <div className="grid size-12 place-items-center rounded-2xl bg-success/15 text-success">
            <BadgeCheck className="size-6" />
          </div>
          <h3 className="mt-5 font-serif text-2xl font-semibold">Оригинальные материалы</h3>
          <p className="mt-3 text-muted-foreground">
            Тексты, аудиоскрипты и задания написаны специально для платформы в формате IELTS. Мы не копируем сборники Cambridge и официальные образцы. AI
            IELTS — независимый проект и не связан с British Council, IDP или Cambridge University Press &amp; Assessment.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ FAQ */

const FAQ = [
  {
    q: "Подходит ли платформа для General Training?",
    a: "Да. При регистрации выберите модуль — Reading и Writing Task 1 будут соответствовать General Training (бытовые тексты и письма), а Listening и Speaking одинаковы для обоих модулей.",
  },
  {
    q: "Насколько точна оценка ИИ?",
    a: "Модель оценивает работу по публичным критериям IELTS и обычно даёт результат в пределах полбалла–балла от оценки преподавателя. Используйте её как ориентир и источник обратной связи, а не как гарантию результата.",
  },
  {
    q: "Как проверяется Speaking?",
    a: "Вы записываете ответы в браузере, речь распознаётся моделью, после чего ИИ анализирует беглость, лексику, грамматику и заметки о произношении. Оценка произношения по аудио ограничена — это указано в отчёте.",
  },
  {
    q: "Откуда берутся задания?",
    a: "Все материалы оригинальные: тексты и аудиоскрипты написаны для проекта. Администратор может добавлять новые материалы и загружать собственные аудиозаписи.",
  },
  {
    q: "Можно ли заниматься без интернета на ИИ?",
    a: "Listening и Reading проверяются автоматически без ИИ. План подготовки тоже можно составить без ИИ — по встроенным правилам. ИИ нужен для проверки Writing, Speaking и чата с преподавателем.",
  },
  {
    q: "Сохраняется ли моя история?",
    a: "Да, все попытки, баллы, словарь и план хранятся в вашем аккаунте — на их основе строятся графики прогресса.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 pb-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionHeading eyebrow="Вопросы" title="Частые вопросы" />
        <div className="mt-12 divide-y rounded-2xl border bg-card shadow-sm">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium outline-none focus-visible:text-primary">
                {f.q}
                <span className="grid size-7 shrink-0 place-items-center rounded-full border text-muted-foreground transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ CTA + footer */

export function FinalCta() {
  return (
    <section className="px-4 pb-24 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary via-[oklch(0.45_0.2_290)] to-[oklch(0.4_0.18_320)] px-6 py-16 text-center text-primary-foreground shadow-2xl shadow-primary/25 sm:px-12">
        <div className="bg-grid absolute inset-0 opacity-15 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" aria-hidden />
        <div className="absolute -right-24 -top-24 size-72 rounded-full bg-highlight/30 blur-3xl" aria-hidden />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Начните подготовку сегодня — первый разбор эссе уже через 10 минут</h2>
          <p className="mx-auto mt-4 max-w-xl text-primary-foreground/80">Бесплатная регистрация, без карты. Выберите цель — и платформа подскажет, с чего начать.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="highlight" className="shadow-lg">
              <Link href="/register">
                Начать бесплатно
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-primary-foreground hover:bg-white/10 hover:text-primary-foreground">
              <Link href="/login">У меня уже есть аккаунт</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">
            Платформа для самостоятельной подготовки к IELTS Academic и General Training. Оценки ИИ — приблизительные и не являются официальными
            результатами IELTS.
          </p>
        </div>
        <div>
          <div className="text-sm font-semibold">Навыки</div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {[
              { label: "Listening", icon: Headphones },
              { label: "Reading", icon: BookOpenText },
              { label: "Writing", icon: PenLine },
              { label: "Speaking", icon: Mic },
            ].map((s) => (
              <li key={s.label} className="flex items-center gap-2">
                <s.icon className="size-3.5" />
                {s.label}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="text-sm font-semibold">Платформа</div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/register" className="hover:text-foreground">
                Регистрация
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-foreground">
                Вход
              </Link>
            </li>
            <li>
              <a href="#faq" className="hover:text-foreground">
                Вопросы и ответы
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Layers className="size-3.5" />
              Карточки и словарь
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>© {new Date().getFullYear()} AI IELTS. Учебные материалы оригинальные.</span>
          <span>IELTS — зарегистрированная торговая марка её владельцев. Проект не связан с организаторами экзамена.</span>
        </div>
      </div>
    </footer>
  );
}
