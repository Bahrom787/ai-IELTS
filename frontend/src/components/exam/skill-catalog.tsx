"use client";

import { Play, Timer, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Page, PageHeader } from "@/components/layout/app-shell";
import { useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import type { ContentSummary } from "@/lib/types";

import { CatalogSkeleton, ContentCard, ModuleSwitch, RecentAttempts } from "./catalog";
import { EmptyState, InlineError } from "./states";
import { useApi } from "./use-api";

/** Catalogue page shared by Listening, Reading and Speaking. */
export function SkillCatalog({
  kind,
  title,
  description,
  icon,
  accent,
  tips,
  practiceLabel = "Практика",
  examLabel = "Экзамен",
  renderActions,
}: {
  kind: "listening" | "reading" | "speaking";
  title: string;
  description: string;
  icon: LucideIcon;
  accent: "primary" | "chart-2" | "chart-4" | "highlight";
  tips?: React.ReactNode;
  practiceLabel?: string;
  examLabel?: string;
  /** Replaces the default "Практика" / "Экзамен" buttons of each card. */
  renderActions?: (item: ContentSummary) => React.ReactNode;
}) {
  const { user } = useAuth();
  const examType = user?.exam_type ?? "academic";
  const [all, setAll] = React.useState(false);
  const path = `/content/${kind}${all ? "" : `?module=${examType}`}`;
  const { data, error, loading, reload } = useApi<ContentSummary[]>(path);

  return (
    <Page>
      <PageHeader title={title} description={description} actions={<ModuleSwitch examType={examType} all={all} onChange={setAll} />} />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {loading ? (
            <CatalogSkeleton />
          ) : error ? (
            <InlineError message={error} onRetry={reload} />
          ) : !data?.length ? (
            <EmptyState
              icon={icon}
              title="Пока нет материалов"
              description={all ? "Материалы появятся, когда администратор их опубликует." : "Для вашего модуля нет материалов. Включите «Все модули», чтобы увидеть остальные."}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {data.map((item) => (
                <ContentCard
                  key={item.id}
                  item={item}
                  icon={icon}
                  accent={accent}
                  actions={
                    renderActions ? (
                      renderActions(item)
                    ) : (
                    <>
                      <Button asChild>
                        <Link href={`/${kind}/${item.id}?mode=practice`}>
                          <Play /> {practiceLabel}
                        </Link>
                      </Button>
                      <Button variant="outline" asChild>
                        <Link href={`/${kind}/${item.id}?mode=exam`}>
                          <Timer /> {examLabel}
                        </Link>
                      </Button>
                    </>
                    )
                  }
                />
              ))}
            </div>
          )}
        </div>
        <aside className="space-y-5">
          <RecentAttempts kind={kind} />
          {tips}
        </aside>
      </div>
    </Page>
  );
}

export function TipsCard({ title = "Советы", items }: { title?: string; items: string[] }) {
  return (
    <div className="rounded-2xl border bg-gradient-to-br from-highlight/15 to-card p-5">
      <div className="text-sm font-semibold">{title}</div>
      <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
        {items.map((t) => (
          <li key={t} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-highlight" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
