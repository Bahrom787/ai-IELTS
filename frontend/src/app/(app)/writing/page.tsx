"use client";

import { Clock, FileBarChart, Mail, PenLine, Play, ScrollText, Timer } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { CatalogSkeleton, ContentCard, RecentAttempts } from "@/components/exam/catalog";
import { MODULE_LABELS } from "@/components/exam/labels";
import { TipsCard } from "@/components/exam/skill-catalog";
import { EmptyState, InlineError } from "@/components/exam/states";
import { useApi } from "@/components/exam/use-api";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ContentSummary, Module } from "@/lib/types";

type ModuleFilter = "mine" | Module | "all";

function taskKind(item: ContentSummary): { label: string; icon: typeof PenLine } {
  if (item.task_type === 2) return { label: "Эссе", icon: ScrollText };
  if (item.module === "general") return { label: "Письмо", icon: Mail };
  return { label: "Описание графика", icon: FileBarChart };
}

export default function WritingCatalogPage() {
  const { user } = useAuth();
  const examType: Module = user?.exam_type ?? "academic";
  const [task, setTask] = React.useState<"1" | "2">("1");
  const [moduleFilter, setModuleFilter] = React.useState<ModuleFilter>("mine");
  const mod = moduleFilter === "mine" ? examType : moduleFilter === "all" ? null : moduleFilter;
  const q = new URLSearchParams({ task_type: task });
  if (mod) q.set("module", mod);
  const { data, error, loading, reload } = useApi<ContentSummary[]>(`/content/writing?${q.toString()}`);

  return (
    <Page>
      <PageHeader
        title="Writing"
        description="Task 1 — 20 минут и минимум 150 слов, Task 2 — эссе на 40 минут и 250 слов. ИИ оценит текст по четырём критериям IELTS и разберёт ошибки."
        actions={
          <Select value={moduleFilter} onValueChange={(v) => setModuleFilter(v as ModuleFilter)}>
            <SelectTrigger className="w-56" aria-label="Модуль">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mine">Мой модуль ({MODULE_LABELS[examType]})</SelectItem>
              <SelectItem value="academic">Academic</SelectItem>
              <SelectItem value="general">General Training</SelectItem>
              <SelectItem value="all">Все модули</SelectItem>
            </SelectContent>
          </Select>
        }
      />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          <Tabs value={task} onValueChange={(v) => setTask(v as "1" | "2")}>
            <TabsList>
              <TabsTrigger value="1" className="px-4">
                Task 1
              </TabsTrigger>
              <TabsTrigger value="2" className="px-4">
                Task 2
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {loading ? (
            <CatalogSkeleton />
          ) : error ? (
            <InlineError message={error} onRetry={reload} />
          ) : !data?.length ? (
            <EmptyState
              icon={PenLine}
              title="Заданий не найдено"
              description={moduleFilter === "all" ? "Материалы появятся, когда администратор их опубликует." : "Попробуйте выбрать «Все модули»."}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {data.map((item) => {
                const k = taskKind(item);
                return (
                  <ContentCard
                    key={item.id}
                    item={item}
                    icon={k.icon}
                    accent="highlight"
                    meta={
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <PenLine className="size-4" />
                          {k.label} · {item.task_type === 2 ? "250" : "150"}+ слов
                        </span>
                        {item.duration_minutes <= 0 && (
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="size-4" />
                            {item.task_type === 2 ? 40 : 20} мин
                          </span>
                        )}
                      </>
                    }
                    actions={
                      <>
                        <Button asChild>
                          <Link href={`/writing/${item.id}?mode=practice`}>
                            <Play /> Практика
                          </Link>
                        </Button>
                        <Button variant="outline" asChild>
                          <Link href={`/writing/${item.id}?mode=exam`}>
                            <Timer /> Экзамен
                          </Link>
                        </Button>
                      </>
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
        <aside className="space-y-5">
          <RecentAttempts kind="writing" />
          <TipsCard
            items={
              task === "1"
                ? [
                    "Academic: начните с перефразированного вступления и обзора главных тенденций (overview).",
                    "Не объясняйте причины — описывайте и сравнивайте данные.",
                    "General: ответьте на все три пункта письма и выдержите нужный тон.",
                  ]
                : [
                    "Чётко ответьте на вопрос задания уже во вступлении.",
                    "Один абзац — одна главная идея с примером.",
                    "Оставьте 3–4 минуты на проверку грамматики и орфографии.",
                  ]
            }
          />
        </aside>
      </div>
    </Page>
  );
}
