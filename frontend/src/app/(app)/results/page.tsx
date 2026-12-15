"use client";

import { ArrowRight, BookOpenText, ClipboardList, Headphones, History, Mic, PenLine, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { BandBadge } from "@/components/exam/band-badge";
import { attemptHref, StatusBadge } from "@/components/exam/catalog";
import { KIND_LABELS, MODE_LABELS, STATUS_LABELS } from "@/components/exam/labels";
import { EmptyState, InlineError } from "@/components/exam/states";
import { useApi } from "@/components/exam/use-api";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AttemptKind, AttemptStatus, AttemptSummary } from "@/lib/types";
import { cn, formatDate, formatDuration } from "@/lib/utils";

const KIND_ICONS: Record<AttemptKind, LucideIcon> = {
  listening: Headphones,
  reading: BookOpenText,
  writing: PenLine,
  speaking: Mic,
  mock: ClipboardList,
};

const KINDS: AttemptKind[] = ["listening", "reading", "writing", "speaking", "mock"];
const STATUSES: AttemptStatus[] = ["completed", "evaluating", "in_progress", "failed"];

function dateOf(a: AttemptSummary) {
  return formatDate(a.submitted_at ?? a.started_at, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function KindCell({ a }: { a: AttemptSummary }) {
  const Icon = KIND_ICONS[a.kind];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-medium">
      <Icon className="size-4 text-muted-foreground" />
      {KIND_LABELS[a.kind]}
    </span>
  );
}

function ScoreText({ a }: { a: AttemptSummary }) {
  return a.score != null && a.max_score != null ? (
    <span className="tabular-nums">
      {a.score}/{a.max_score}
    </span>
  ) : (
    <span className="text-muted-foreground">—</span>
  );
}

function OpenLink({ a }: { a: AttemptSummary }) {
  return (
    <Button variant={a.status === "in_progress" ? "default" : "ghost"} size="sm" asChild>
      <Link href={attemptHref(a)}>
        {a.status === "in_progress" ? "Продолжить" : "Открыть"} <ArrowRight />
      </Link>
    </Button>
  );
}

export default function ResultsHistoryPage() {
  const [kind, setKind] = React.useState<AttemptKind | "all">("all");
  const [status, setStatus] = React.useState<AttemptStatus | "all">("all");
  const q = new URLSearchParams({ limit: "100" });
  if (kind !== "all") q.set("kind", kind);
  if (status !== "all") q.set("status", status);
  const { data, error, loading, reload } = useApi<AttemptSummary[]>(`/attempts?${q.toString()}`);
  const filtered = kind !== "all" || status !== "all";

  return (
    <Page>
      <PageHeader
        title="История попыток"
        description="Все тесты, эссе, ответы Speaking и пробные экзамены. Незавершённые попытки можно продолжить."
        actions={
          <>
            <Select value={kind} onValueChange={(v) => setKind(v as AttemptKind | "all")}>
              <SelectTrigger className="w-44" aria-label="Навык">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все навыки</SelectItem>
                {KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {KIND_LABELS[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => setStatus(v as AttemptStatus | "all")}>
              <SelectTrigger className="w-40" aria-label="Статус">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Любой статус</SelectItem>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      />

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <InlineError message={error} onRetry={reload} />
      ) : !data?.length ? (
        <EmptyState
          icon={History}
          title={filtered ? "Ничего не найдено" : "Пока нет попыток"}
          description={filtered ? "Попробуйте изменить фильтры." : "Пройдите тест Listening или Reading, напишите эссе или запишите ответы Speaking."}
          action={
            filtered ? (
              <Button
                variant="outline"
                onClick={() => {
                  setKind("all");
                  setStatus("all");
                }}
              >
                Сбросить фильтры
              </Button>
            ) : (
              <Button asChild>
                <Link href="/listening">Начать с Listening</Link>
              </Button>
            )
          }
        />
      ) : (
        <>
          <Card className="hidden py-0 md:flex">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Дата</TableHead>
                  <TableHead>Навык</TableHead>
                  <TableHead>Материал</TableHead>
                  <TableHead>Режим</TableHead>
                  <TableHead className="text-right">Счёт</TableHead>
                  <TableHead className="text-center">Band</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((a) => (
                  <TableRow key={a.id} className={cn(a.parent_id && "bg-muted/20")}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{dateOf(a)}</TableCell>
                    <TableCell>
                      <KindCell a={a} />
                    </TableCell>
                    <TableCell className="max-w-72 whitespace-normal">
                      <Link href={attemptHref(a)} className="font-medium hover:text-primary hover:underline">
                        {a.content_title}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                        {a.parent_id && <Badge variant="outline">часть пробного экзамена</Badge>}
                        {a.time_spent_seconds > 0 && <span>{formatDuration(a.time_spent_seconds)}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{MODE_LABELS[a.mode]}</TableCell>
                    <TableCell className="text-right">
                      <ScoreText a={a} />
                    </TableCell>
                    <TableCell className="text-center">{a.band != null ? <BandBadge band={a.band} size="sm" /> : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell>
                      <StatusBadge status={a.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <OpenLink a={a} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <ul className="space-y-3 md:hidden">
            {data.map((a) => (
              <li key={a.id}>
                <Link href={attemptHref(a)} className="block rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:bg-muted/40">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <KindCell a={a} />
                      <div className="mt-1 truncate text-sm font-medium">{a.content_title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {dateOf(a)} · {MODE_LABELS[a.mode]}
                        {a.score != null && a.max_score != null && ` · ${a.score}/${a.max_score}`}
                      </div>
                    </div>
                    {a.band != null ? <BandBadge band={a.band} size="sm" /> : <StatusBadge status={a.status} />}
                  </div>
                  {a.parent_id && (
                    <Badge variant="outline" className="mt-2">
                      часть пробного экзамена
                    </Badge>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          {data.length >= 100 && <p className="mt-4 text-center text-xs text-muted-foreground">Показаны последние 100 попыток.</p>}
        </>
      )}
    </Page>
  );
}
