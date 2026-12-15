"use client";

import { Activity, Bot, ClipboardList, FileStack, UserPlus, Users } from "lucide-react";

import { ErrorAlert } from "@/components/blocks/error-alert";
import { StatCard } from "@/components/blocks/stat-card";
import { shortDate } from "@/components/charts/chart-tooltip";
import { SimpleBarChart } from "@/components/charts/simple-bar-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { attemptsByKindRows, formatNumber } from "@/lib/admin/admin-utils";
import { CONTENT_KIND_LABELS, type ContentKind } from "@/lib/admin/content-templates";
import { useApiData } from "@/lib/study/use-api-data";
import type { AdminStats } from "@/lib/types";
import { SKILL_LABELS } from "@/lib/utils";

export function AdminOverview() {
  const { data, error, initialLoading, reload } = useApiData<AdminStats>("/admin/stats");

  if (initialLoading)
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  if (error && !data) return <ErrorAlert message={error} onRetry={reload} />;
  if (!data) return null;

  const signups = data.signups_by_day.map((d) => ({ date: d.date, count: d.count }));
  const signups14 = signups.reduce((s, d) => s + d.count, 0);
  const errorRate = data.ai_requests_7d ? Math.round((data.ai_errors_7d / data.ai_requests_7d) * 100) : 0;
  const contentEntries = Object.entries(data.content_counts ?? {}).sort((a, b) => b[1] - a[1]);
  const contentTotal = contentEntries.reduce((s, [, n]) => s + n, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Пользователи" value={formatNumber(data.users)} hint={`+${formatNumber(signups14)} за 14 дней`} />
        <StatCard
          icon={Activity}
          label="Активны за 7 дней"
          value={formatNumber(data.active_users_7d)}
          tone="teal"
          hint={data.users ? `${Math.round((data.active_users_7d / data.users) * 100)}% от всех` : undefined}
        />
        <StatCard icon={ClipboardList} label="Попыток всего" value={formatNumber(data.attempts_total)} tone="pink" />
        <StatCard
          icon={Bot}
          label="ИИ-запросов за 7 дней"
          value={formatNumber(data.ai_requests_7d)}
          tone={errorRate >= 10 ? "destructive" : "amber"}
          hint={`Ошибок: ${formatNumber(data.ai_errors_7d)} (${errorRate}%)`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="size-4 text-primary" />
              Регистрации
            </CardTitle>
            <CardDescription>Новые пользователи за последние 14 дней</CardDescription>
          </CardHeader>
          <CardContent>
            {signups.length ? (
              <SimpleBarChart data={signups} xKey="date" yKey="count" name="Регистрации" xFormatter={shortDate} height={260} />
            ) : (
              <p className="grid h-[260px] place-items-center text-sm text-muted-foreground">Нет данных</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="size-4 text-chart-4" />
              Попытки по разделам
            </CardTitle>
            <CardDescription>За всё время</CardDescription>
          </CardHeader>
          <CardContent>
            <SimpleBarChart data={attemptsByKindRows(data, SKILL_LABELS)} xKey="kind" yKey="count" name="Попытки" multicolor height={260} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileStack className="size-4 text-success" />
            Материалы
          </CardTitle>
          <CardDescription>Всего {formatNumber(contentTotal)} в базе</CardDescription>
        </CardHeader>
        <CardContent>
          {contentEntries.length ? (
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {contentEntries.map(([kind, count]) => (
                <div key={kind} className="rounded-xl border bg-background/50 p-4">
                  <div className="text-xs text-muted-foreground">{CONTENT_KIND_LABELS[kind as ContentKind] ?? kind}</div>
                  <div className="mt-1 font-serif text-2xl font-semibold tabular-nums">{formatNumber(count)}</div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-success" style={{ width: `${contentTotal ? (count / contentTotal) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Материалов пока нет.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
