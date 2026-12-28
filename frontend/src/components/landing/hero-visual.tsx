import { CalendarCheck, CalendarClock, GraduationCap, Layers } from "lucide-react";

const SKILLS = [
  { name: "Listening", band: 7.0, color: "var(--chart-2)" },
  { name: "Reading", band: 7.5, color: "var(--chart-1)" },
  { name: "Writing", band: 6.0, color: "var(--chart-3)" },
  { name: "Speaking", band: 6.5, color: "var(--chart-4)" },
];

// Illustrative sparkline points (band estimates over 8 weeks).
const POINTS = [5.5, 5.5, 6.0, 5.5, 6.0, 6.5, 6.5, 7.0];

function sparkPath(values: number[], w: number, h: number) {
  const min = 5;
  const max = 7.5;
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / (max - min)) * h;
      return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/** Decorative hero composition (static demo data). */
export function HeroVisual() {
  const line = sparkPath(POINTS, 280, 70);
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden>
      <div className="absolute -inset-10 -z-10 rounded-full bg-gradient-to-tr from-primary/25 via-chart-2/15 to-highlight/25 blur-3xl" />

      <div className="rounded-3xl border bg-card/90 p-6 shadow-2xl shadow-primary/10 backdrop-blur">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-sm text-muted-foreground">Оценка уровня</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-serif text-5xl font-semibold tracking-tight">6.5</span>
              <span className="text-sm text-muted-foreground">→ цель 7.0</span>
            </div>
          </div>
          <span className="rounded-full bg-success/15 px-2.5 py-1 text-xs font-semibold text-success">+1.0 за 8 недель</span>
        </div>

        <svg viewBox="0 0 280 80" className="mt-4 h-20 w-full overflow-visible">
          <defs>
            <linearGradient id="hero-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line} L280,80 L0,80 Z`} fill="url(#hero-area)" />
          <path d={line} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="280" cy="14" r="5" fill="var(--primary)" stroke="var(--card)" strokeWidth="3" />
        </svg>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {SKILLS.map((s) => (
            <div key={s.name} className="rounded-2xl border bg-background/60 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{s.name}</span>
                <span className="font-semibold tabular-nums">{s.band.toFixed(1)}</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-secondary">
                <div className="h-full rounded-full" style={{ width: `${(s.band / 9) * 100}%`, background: s.color }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute -left-4 top-8 hidden items-center gap-2.5 rounded-2xl border bg-card px-3.5 py-2.5 shadow-xl sm:flex lg:-left-10">
        <span className="grid size-8 place-items-center rounded-xl bg-highlight/25 text-highlight-foreground dark:text-highlight">
          <CalendarCheck className="size-4" />
        </span>
        <div className="text-xs">
          <div className="font-semibold">12 дней занятий</div>
          <div className="text-muted-foreground">за последний месяц</div>
        </div>
      </div>

      <div className="absolute -right-3 -top-5 hidden items-center gap-2.5 rounded-2xl border bg-card px-3.5 py-2.5 shadow-xl sm:flex lg:-right-8">
        <span className="grid size-8 place-items-center rounded-xl bg-primary/15 text-primary">
          <CalendarClock className="size-4" />
        </span>
        <div className="text-xs">
          <div className="font-semibold">46 дней</div>
          <div className="text-muted-foreground">до экзамена</div>
        </div>
      </div>

      <div className="absolute -bottom-8 -right-2 hidden w-56 rotate-2 rounded-2xl border bg-card p-4 shadow-xl sm:block lg:-right-10">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Layers className="size-3.5" /> Карточка
        </div>
        <div className="mt-2 font-serif text-xl font-semibold">resilient</div>
        <div className="text-xs text-muted-foreground">adj. · устойчивый, быстро восстанавливающийся</div>
      </div>

      <div className="absolute -bottom-6 left-6 hidden items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs shadow-lg sm:flex">
        <GraduationCap className="size-3.5 text-primary" />
        ИИ-преподаватель онлайн
        <span className="size-1.5 rounded-full bg-success" />
      </div>
    </div>
  );
}
