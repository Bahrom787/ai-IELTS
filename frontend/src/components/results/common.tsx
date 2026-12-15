"use client";

import { Info, Lightbulb, ThumbsUp } from "lucide-react";
import * as React from "react";

import { BandBadge, bandTone } from "@/components/exam/band-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CriterionScore } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The mandatory "not an official score" notice. */
export function Disclaimer({ text, ai = true, className }: { text?: string | null; ai?: boolean; className?: string }) {
  return (
    <Alert variant="warning" className={cn("border-warning/50", className)}>
      <Info />
      <AlertTitle>{ai ? "Это приблизительная оценка ИИ, а не официальный балл IELTS" : "Это приблизительный балл, а не официальный результат IELTS"}</AlertTitle>
      {text && <AlertDescription className="text-foreground/75">{text}</AlertDescription>}
    </Alert>
  );
}

const TONE_BAR: Record<string, string> = {
  success: "bg-success",
  primary: "bg-primary",
  warning: "bg-warning",
  destructive: "bg-destructive",
  muted: "bg-muted-foreground",
};

/** One assessment criterion with band, a 0–9 bar and the examiner-style comment. */
export function CriterionCard({ title, hint, score }: { title: string; hint?: string; score: CriterionScore }) {
  const tone = bandTone(score.band);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-semibold leading-tight">{title}</div>
          {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
        </div>
        <BandBadge band={score.band} />
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full transition-all duration-700", TONE_BAR[tone])} style={{ width: `${(score.band / 9) * 100}%` }} />
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">{score.comment}</p>
    </div>
  );
}

export function ListCard({ title, items, icon = "tip", empty }: { title: string; items: string[]; icon?: "tip" | "strength"; empty?: string }) {
  const Icon = icon === "tip" ? Lightbulb : ThumbsUp;
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <span className={cn("grid size-7 place-items-center rounded-lg", icon === "tip" ? "bg-highlight/20 text-highlight-foreground" : "bg-success/15 text-success")}>
            <Icon className="size-4" />
          </span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length ? (
          <ul className="space-y-2.5">
            {items.map((t, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{empty ?? "—"}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function SectionTitle({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="font-serif text-xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
