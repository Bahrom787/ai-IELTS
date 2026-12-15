import { BookOpenText, Headphones, Mic, PenLine, Quote } from "lucide-react";

const SKILLS = [
  { icon: Headphones, label: "Listening" },
  { icon: BookOpenText, label: "Reading" },
  { icon: PenLine, label: "Writing" },
  { icon: Mic, label: "Speaking" },
];

/** Decorative right-hand panel of the auth screens. */
export function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-[oklch(0.42_0.2_288)] to-[oklch(0.36_0.17_315)] p-12 text-primary-foreground lg:flex lg:flex-col">
      <div className="bg-grid absolute inset-0 opacity-15 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" aria-hidden />
      <div className="absolute -right-32 -top-32 size-96 rounded-full bg-highlight/25 blur-3xl" aria-hidden />
      <div className="absolute -bottom-40 -left-20 size-96 rounded-full bg-chart-2/25 blur-3xl" aria-hidden />

      <div className="relative mt-auto max-w-lg">
        <div className="flex flex-wrap gap-2">
          {SKILLS.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-sm backdrop-blur">
              <s.icon className="size-3.5" />
              {s.label}
            </span>
          ))}
        </div>
        <h2 className="mt-6 font-serif text-4xl font-semibold leading-tight tracking-tight">Каждое занятие приближает вас к целевому баллу</h2>
        <p className="mt-4 text-lg text-primary-foreground/80">
          Подробный разбор эссе и ответов по критериям IELTS, пробные экзамены и план, который подстраивается под вашу дату экзамена.
        </p>

        <figure className="mt-10 rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
          <Quote className="size-6 text-highlight" />
          <blockquote className="mt-3 text-primary-foreground/90">
            «Writing — это навык, а не талант. Пишите регулярно, разбирайте ошибки и переписывайте слабые абзацы — так растёт балл.»
          </blockquote>
          <figcaption className="mt-3 text-sm text-primary-foreground/60">Принцип, на котором построена платформа</figcaption>
        </figure>
      </div>
    </aside>
  );
}
