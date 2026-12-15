"use client";

import { ArrowLeft, ClipboardList, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { StatusBadge } from "@/components/exam/catalog";
import { KIND_LABELS, MODE_LABELS } from "@/components/exam/labels";
import { ErrorState, RunnerSkeleton } from "@/components/exam/states";
import { errorText } from "@/components/exam/use-api";
import { Page } from "@/components/layout/app-shell";
import { type AnyContent, AttemptResult } from "@/components/results/attempt-result";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { get } from "@/lib/api";
import type { Attempt } from "@/lib/types";
import { formatDate, formatDuration } from "@/lib/utils";

type Loaded = { id: string; attempt?: Attempt; content?: AnyContent | null; error?: string };

export default function AttemptResultPage() {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = React.useState<Loaded>({ id: "" });
  const [nonce, setNonce] = React.useState(0);
  const [status, setStatus] = React.useState<Attempt["status"] | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const attempt = await get<Attempt>(`/attempts/${id}`);
        // Content gives question texts, transcripts and the task type; the result still renders without it.
        const content = attempt.kind === "mock" ? null : await get<AnyContent>(`/content/${attempt.kind}/${attempt.content_id}`).catch(() => null);
        if (!cancelled) setState({ id, attempt, content });
      } catch (e) {
        if (!cancelled) setState({ id, error: errorText(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, nonce]);

  if (state.id !== id || (!state.attempt && !state.error)) return <RunnerSkeleton />;
  if (state.error || !state.attempt) return <ErrorState message={state.error ?? ""} backHref="/results" onRetry={() => setNonce((n) => n + 1)} />;

  const a = state.attempt;
  const shownStatus = status ?? a.status;
  const retakeHref = a.kind === "mock" ? "/mock-exams" : `/${a.kind}/${a.content_id}?mode=${a.mode}`;

  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/results" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-4" /> История
        </Link>
        {a.parent_id && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/mock-exams/attempt/${a.parent_id}`}>
              <ClipboardList /> К пробному экзамену
            </Link>
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-sm font-semibold uppercase tracking-wider text-primary">{KIND_LABELS[a.kind]}</div>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight">{a.content_title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <StatusBadge status={shownStatus} />
            <Badge variant="outline">{MODE_LABELS[a.mode]}</Badge>
            <span>{formatDate(a.submitted_at ?? a.started_at, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
            {a.time_spent_seconds > 0 && <span>· {formatDuration(a.time_spent_seconds)}</span>}
          </div>
        </div>
      </div>
      <AttemptResult
        key={a.id}
        initial={a}
        content={state.content}
        onChange={(next) => setStatus(next.status)}
        actions={
          a.parent_id ? undefined : (
            <Button variant="outline" asChild>
              <Link href={retakeHref}>
                <RotateCcw /> Пройти ещё раз
              </Link>
            </Button>
          )
        }
      />
    </Page>
  );
}
