"use client";

import { ArrowRight, BookOpenText, ClipboardList, Headphones, Loader2, Mic, PenLine, Play, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { CatalogSkeleton, DifficultyBadge, ModuleSwitch, RecentAttempts } from "@/components/exam/catalog";
import { MODULE_LABELS } from "@/components/exam/labels";
import { EmptyState, InlineError } from "@/components/exam/states";
import { errorText, useApi } from "@/components/exam/use-api";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { useAuth } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { post } from "@/lib/api";
import type { Attempt, AttemptSummary, ContentSummary } from "@/lib/types";

const FORMAT: { icon: LucideIcon; label: string; time: string; note: string }[] = [
  { icon: Headphones, label: "Listening", time: "30 мин", note: "4 части, 40 вопросов, аудио звучит один раз" },
  { icon: BookOpenText, label: "Reading", time: "60 мин", note: "3 текста, 40 вопросов" },
  { icon: PenLine, label: "Writing", time: "60 мин", note: "Task 1 (20 мин) и Task 2 (40 мин)" },
  { icon: Mic, label: "Speaking", time: "11–14 мин", note: "Интервью, монолог по карточке, дискуссия" },
];

export default function MockExamsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const examType = user?.exam_type ?? "academic";
  const [all, setAll] = React.useState(false);
  const [starting, setStarting] = React.useState<string | null>(null);
  const { data, error, loading, reload } = useApi<ContentSummary[]>(`/content/mock${all ? "" : `?module=${examType}`}`);
  const attempts = useApi<AttemptSummary[]>("/attempts?kind=mock&limit=50");

  const inProgress = React.useMemo(() => {
    const m = new Map<string, AttemptSummary>();
    for (const a of attempts.data ?? []) if (a.status === "in_progress" && !m.has(a.content_id)) m.set(a.content_id, a);
    return m;
  }, [attempts.data]);

  const start = async (item: ContentSummary) => {
    setStarting(item.id);
    try {
      const a = await post<Attempt>("/attempts", { kind: "mock", content_id: item.id, mode: "exam" });
      router.push(`/mock-exams/attempt/${a.id}`);
    } catch (e) {
      setStarting(null);
      toast.error("Не удалось начать экзамен", { description: errorText(e) });
    }
  };

  return (
    <Page>
      <PageHeader
        title="Пробные экзамены"
        description="Полный IELTS в одном месте: четыре навыка в режиме экзамена и итоговый балл по правилам IELTS. Части можно проходить по очереди и в разные дни."
        actions={<ModuleSwitch examType={examType} all={all} onChange={setAll} />}
      />

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FORMAT.map((f) => (
          <div key={f.label} className="rounded-2xl border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-semibold">
                <f.icon className="size-4 text-primary" /> {f.label}
              </span>
              <Badge variant="secondary">{f.time}</Badge>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{f.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {loading ? (
            <CatalogSkeleton count={2} />
          ) : error ? (
            <InlineError message={error} onRetry={reload} />
          ) : !data?.length ? (
            <EmptyState
              icon={ClipboardList}
              title="Пробных экзаменов пока нет"
              description={all ? "Они появятся, когда администратор их опубликует." : "Для вашего модуля нет экзаменов. Включите «Все модули»."}
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {data.map((item) => {
                const resume = inProgress.get(item.id);
                return (
                  <Card key={item.id} className="relative overflow-hidden">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-primary/12 to-transparent" />
                    <CardHeader className="relative gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
                          <ClipboardList className="size-5" />
                        </span>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Badge variant="outline">{MODULE_LABELS[item.module]}</Badge>
                          <DifficultyBadge difficulty={item.difficulty} />
                        </div>
                      </div>
                      <CardTitle className="font-serif text-xl">{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent className="relative space-y-4">
                      {item.description && <p className="text-sm leading-relaxed text-muted-foreground">{item.description}</p>}
                      <p className="text-sm text-muted-foreground">Около 2 ч 45 мин · Listening, Reading, Writing, Speaking</p>
                      <div className="flex flex-wrap gap-2">
                        {resume ? (
                          <>
                            <Button asChild>
                              <Link href={`/mock-exams/attempt/${resume.id}`}>
                                Продолжить <ArrowRight />
                              </Link>
                            </Button>
                            <Button variant="outline" onClick={() => void start(item)} disabled={starting != null}>
                              {starting === item.id ? <Loader2 className="animate-spin" /> : <Play />} Начать заново
                            </Button>
                          </>
                        ) : (
                          <Button onClick={() => void start(item)} disabled={starting != null}>
                            {starting === item.id ? <Loader2 className="animate-spin" /> : <Play />} Начать экзамен
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
        <aside className="space-y-5">
          <RecentAttempts kind="mock" limit={10} title="Мои пробные экзамены" />
          <div className="rounded-2xl border bg-gradient-to-br from-highlight/15 to-card p-5 text-sm text-muted-foreground">
            <div className="font-semibold text-foreground">Как считается итог</div>
            <p className="mt-2">
              Общий балл — среднее четырёх навыков, округлённое до ближайших 0,5. Writing и Speaking оценивает ИИ — это приблизительная оценка, а не официальный балл IELTS.
            </p>
          </div>
        </aside>
      </div>
    </Page>
  );
}
