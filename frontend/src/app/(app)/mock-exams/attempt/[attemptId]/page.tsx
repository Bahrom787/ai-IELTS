"use client";

import { ArrowLeft, ArrowRight, BookOpenText, CheckCircle2, CircleDashed, Flag, Headphones, Loader2, Mic, PenLine, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { BandBadge } from "@/components/exam/band-badge";
import { StatusBadge } from "@/components/exam/catalog";
import { MODULE_LABELS } from "@/components/exam/labels";
import { ErrorState, RunnerSkeleton } from "@/components/exam/states";
import { SubmitDialog } from "@/components/exam/submit-dialog";
import { errorText } from "@/components/exam/use-api";
import { Page } from "@/components/layout/app-shell";
import { type MockPart, mockParts, nextPart, resultLinks } from "@/components/mock-exam/mock-parts";
import { Disclaimer } from "@/components/results/common";
import { MockResultView } from "@/components/results/mock-result";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { get, post } from "@/lib/api";
import type { Attempt, MockExam, MockResult, Skill } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

const ICONS: Record<Skill, LucideIcon> = { listening: Headphones, reading: BookOpenText, writing: PenLine, speaking: Mic };

type Loaded = { id: string; attempt?: Attempt; mock?: MockExam; error?: string };

export default function MockAttemptPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [state, setState] = React.useState<Loaded>({ id: "" });
  const [nonce, setNonce] = React.useState(0);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [finishing, setFinishing] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const attempt = await get<Attempt>(`/attempts/${attemptId}`);
        if (attempt.kind !== "mock") throw new Error("Эта попытка не является пробным экзаменом.");
        const mock = await get<MockExam>(`/content/mock/${attempt.content_id}`);
        if (!cancelled) setState({ id: attemptId, attempt, mock });
      } catch (e) {
        if (!cancelled) setState({ id: attemptId, error: errorText(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attemptId, nonce]);

  const attempt = state.id === attemptId ? state.attempt : undefined;
  const busy = !!attempt && (attempt.status === "evaluating" || attempt.children.some((c) => c.status === "evaluating"));

  // While AI evaluates Writing/Speaking (or the mock total), refresh the attempt.
  React.useEffect(() => {
    if (!busy) return;
    const t = window.setInterval(() => {
      get<Attempt>(`/attempts/${attemptId}`).then(
        (a) => setState((s) => (s.id === attemptId && s.mock ? { ...s, attempt: a } : s)),
        () => undefined,
      );
    }, 5000);
    return () => window.clearInterval(t);
  }, [busy, attemptId]);

  if (state.id !== attemptId || (!state.attempt && !state.error)) return <RunnerSkeleton />;
  if (state.error || !state.attempt || !state.mock) return <ErrorState message={state.error ?? ""} backHref="/mock-exams" onRetry={() => setNonce((n) => n + 1)} />;

  const a = state.attempt;
  const mock = state.mock;
  const parts = mockParts(mock, a.children, a.id);
  const next = nextPart(parts);
  const finished = parts.filter((p) => p.state !== "not_started" && p.state !== "in_progress").length;
  const open = a.status === "in_progress";
  const result = a.result?.type === "mock" ? (a.result as MockResult) : null;

  const finish = async () => {
    setFinishing(true);
    try {
      const updated = await post<Attempt>(`/attempts/${a.id}/submit`, { time_spent_seconds: 0 });
      setState((s) => ({ ...s, attempt: updated }));
      setConfirmOpen(false);
      toast.success("Пробный экзамен завершён");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error("Не удалось завершить экзамен", { description: errorText(e) });
    } finally {
      setFinishing(false);
    }
  };

  return (
    <Page className="max-w-5xl">
      <Link href="/mock-exams" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" /> Пробные экзамены
      </Link>

      <div className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold uppercase tracking-wider text-primary">Пробный экзамен</span>
            <Badge variant="outline">{MODULE_LABELS[mock.module]}</Badge>
            <StatusBadge status={a.status} />
          </div>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight">{mock.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Начат {formatDate(a.started_at, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        {open && (
          <Button variant={next ? "outline" : "default"} onClick={() => setConfirmOpen(true)} disabled={finishing}>
            <Flag /> Завершить экзамен
          </Button>
        )}
      </div>

      {result && (
        <div className="mb-10">
          <MockResultView result={result} links={resultLinks(parts)} title="Итог пробного экзамена" />
        </div>
      )}
      {a.status === "evaluating" && (
        <p className="mb-6 flex items-center gap-2 rounded-2xl border bg-card p-4 text-sm text-muted-foreground" aria-live="polite">
          <Loader2 className="size-4 animate-spin text-primary" /> Подсчитываем итоговый балл…
        </p>
      )}

      {open && (
        <div className="mb-6 rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Пройдено частей</span>
            <span className="tabular-nums text-muted-foreground">
              {finished} из {parts.length}
            </span>
          </div>
          <Progress value={(finished / parts.length) * 100} className="mt-2" />
          <p className="mt-3 text-sm text-muted-foreground">
            {next
              ? "Части проходятся в режиме экзамена. Рекомендуемый порядок — как на настоящем IELTS: Listening, Reading, Writing, Speaking. Можно сделать перерыв: прогресс сохраняется."
              : "Все части пройдены. Завершите экзамен, чтобы получить итоговый балл."}
          </p>
        </div>
      )}

      <ol className="space-y-3">
        {parts.map((p, i) => (
          <PartRow key={p.key} part={p} index={i} isNext={open && next?.key === p.key} open={open} />
        ))}
      </ol>

      {open && !next && (
        <div className="mt-6 flex justify-end">
          <Button size="lg" onClick={() => setConfirmOpen(true)} disabled={finishing}>
            {finishing ? <Loader2 className="animate-spin" /> : <Flag />} Завершить и получить итог
          </Button>
        </div>
      )}

      {!result && <Disclaimer className="mt-8" text="Listening и Reading — приблизительный пересчёт в band, Writing и Speaking — оценка ИИ." />}

      <SubmitDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        submitting={finishing}
        onConfirm={() => void finish()}
        title="Завершить пробный экзамен?"
        description={
          next
            ? `Пройдено ${finished} из ${parts.length} частей. Непройденные части не войдут в итог, а продолжить экзамен после завершения нельзя.`
            : "Итоговый балл будет рассчитан по всем четырём навыкам. Если Writing или Speaking ещё проверяются, их оценка подтянется позже."
        }
      />
    </Page>
  );
}

function PartRow({ part: p, index, isNext, open }: { part: MockPart; index: number; isNext: boolean; open: boolean }) {
  const Icon = ICONS[p.skill];
  const done = p.state === "completed";
  const band = p.child?.band ?? null;
  let action: React.ReactNode = null;
  if (p.state === "not_started") {
    action = open ? (
      <Button size="sm" variant={isNext ? "default" : "outline"} asChild>
        <Link href={p.href}>
          Начать <ArrowRight />
        </Link>
      </Button>
    ) : (
      <span className="text-xs text-muted-foreground">Не пройдено</span>
    );
  } else if (p.state === "in_progress") {
    action = open ? (
      <Button size="sm" asChild>
        <Link href={p.href}>
          Продолжить <ArrowRight />
        </Link>
      </Button>
    ) : (
      <span className="text-xs text-muted-foreground">Не завершено</span>
    );
  } else {
    action = (
      <Button size="sm" variant="ghost" asChild>
        <Link href={p.href}>
          Разбор <ArrowRight />
        </Link>
      </Button>
    );
  }

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-colors sm:flex-row sm:items-center sm:gap-4",
        isNext && "border-primary/50 ring-2 ring-primary/15",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className={cn("relative grid size-11 shrink-0 place-items-center rounded-2xl", done ? "bg-success/15 text-success" : "bg-muted text-muted-foreground", isNext && "bg-primary/10 text-primary")}>
          <Icon className="size-5" />
          <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full border bg-card text-[10px] font-bold text-foreground">{index + 1}</span>
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{p.label}</span>
            <span className="text-xs text-muted-foreground">{p.minutes}</span>
            {isNext && <Badge>Следующая</Badge>}
          </div>
          <div className="truncate text-sm text-muted-foreground">{p.title}</div>
        </div>
      </div>
      <div className="flex items-center gap-3 pl-15 sm:pl-0">
        {p.state === "completed" ? (
          band != null ? (
            <BandBadge band={band} />
          ) : (
            <CheckCircle2 className="size-5 text-success" aria-label="Готово" />
          )
        ) : p.state === "evaluating" ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> Проверяется ИИ
          </span>
        ) : p.state === "failed" ? (
          <StatusBadge status="failed" />
        ) : p.state === "in_progress" ? (
          <StatusBadge status="in_progress" />
        ) : (
          <CircleDashed className="size-5 text-muted-foreground/50" aria-label="Не начато" />
        )}
        {action}
      </div>
    </li>
  );
}
