"use client";

import { ArrowRight, BookOpenText, Headphones, Mic, PenLine } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { BandRing, bandTone, BAND_TEXT_CLASSES } from "@/components/exam/band-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { MockResult } from "@/lib/types";
import { cn, formatBand } from "@/lib/utils";

import { Disclaimer } from "./common";

const SKILLS = [
  { key: "listening", label: "Listening", icon: Headphones, color: "from-primary/15" },
  { key: "reading", label: "Reading", icon: BookOpenText, color: "from-chart-2/20" },
  { key: "writing", label: "Writing", icon: PenLine, color: "from-highlight/25" },
  { key: "speaking", label: "Speaking", icon: Mic, color: "from-chart-4/20" },
] as const;

/** Four skill bands + overall. `links` maps a skill to its detailed result page. */
export function MockResultView({ result, links, title }: { result: MockResult; links?: Partial<Record<(typeof SKILLS)[number]["key"], string>>; title?: string }) {
  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden py-10">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-highlight/15" />
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
        <CardContent className="relative flex flex-col items-center text-center">
          <div className="text-sm font-semibold uppercase tracking-widest text-primary">{title ?? "Итог пробного экзамена"}</div>
          <div className="mt-6">
            <BandRing band={result.overall} size={196} caption="Overall Band" />
          </div>
          <p className="mt-4 max-w-md text-sm text-muted-foreground">
            Общий балл — среднее четырёх навыков, округлённое до ближайших 0,5 по правилам IELTS.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {SKILLS.map((s) => {
          const band = result.bands[s.key];
          const href = links?.[s.key];
          const inner = (
            <div className={cn("relative h-full overflow-hidden rounded-2xl border bg-card p-5 shadow-xs transition-all", href && "hover:-translate-y-0.5 hover:shadow-md")}>
              <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b to-transparent", s.color)} />
              <div className="relative">
                <s.icon className="size-5 text-muted-foreground" />
                <div className="mt-3 text-sm font-medium">{s.label}</div>
                <div className={cn("mt-1 font-serif text-4xl font-semibold tabular-nums", BAND_TEXT_CLASSES[bandTone(band)])}>{formatBand(band)}</div>
                {href ? (
                  <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
                    Подробный разбор <ArrowRight className="size-3" />
                  </div>
                ) : (
                  band == null && <div className="mt-2 text-xs text-muted-foreground">Не сдано</div>
                )}
              </div>
            </div>
          );
          return href ? (
            <Link key={s.key} href={href} className="rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40">
              {inner}
            </Link>
          ) : (
            <div key={s.key}>{inner}</div>
          );
        })}
      </div>

      {!result.complete && (
        <Alert variant="info">
          <AlertTitle>Экзамен пройден не полностью</AlertTitle>
          <AlertDescription>Общий балл рассчитан только по сданным частям, поэтому он менее точен.</AlertDescription>
        </Alert>
      )}
      <Disclaimer text={result.disclaimer} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <Link href="/mock-exams">Все пробные экзамены</Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/progress">Мой прогресс</Link>
        </Button>
      </div>
    </div>
  );
}
