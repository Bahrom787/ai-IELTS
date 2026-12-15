"use client";

import { Bot, Clock, Gauge, RotateCw, TriangleAlert } from "lucide-react";
import * as React from "react";

import { EmptyState } from "@/components/blocks/empty-state";
import { ErrorAlert } from "@/components/blocks/error-alert";
import { StatCard } from "@/components/blocks/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { featureLabel, formatLatency, formatNumber, summarizeUsage } from "@/lib/admin/admin-utils";
import { formatRelative } from "@/lib/study/dates";
import { useApiData } from "@/lib/study/use-api-data";
import type { AIUsage } from "@/lib/types";
import { cn } from "@/lib/utils";

const LIMITS = ["50", "100", "200"];

export function AdminAIUsage() {
  const [limit, setLimit] = React.useState("100");
  const [status, setStatus] = React.useState<"all" | AIUsage["status"]>("all");
  const [feature, setFeature] = React.useState("all");
  const usage = useApiData<AIUsage[]>(`/admin/ai-usage?limit=${limit}`);

  const features = React.useMemo(() => [...new Set((usage.data ?? []).map((r) => r.feature))].sort(), [usage.data]);
  const rows = React.useMemo(
    () => (usage.data ?? []).filter((r) => (status === "all" || r.status === status) && (feature === "all" || r.feature === feature)),
    [usage.data, status, feature],
  );
  const summary = summarizeUsage(rows);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={status} onValueChange={(v) => setStatus(v as "all" | AIUsage["status"])}>
            <TabsList className="h-10">
              <TabsTrigger value="all">Все</TabsTrigger>
              <TabsTrigger value="ok">Успешные</TabsTrigger>
              <TabsTrigger value="error">Ошибки</TabsTrigger>
            </TabsList>
          </Tabs>
          <Select value={feature} onValueChange={setFeature}>
            <SelectTrigger className="h-10 w-52" aria-label="Функция">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все функции</SelectItem>
              {features.map((f) => (
                <SelectItem key={f} value={f}>
                  {featureLabel(f)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Последние</span>
          <Select value={limit} onValueChange={setLimit}>
            <SelectTrigger className="h-10 w-24" aria-label="Количество записей">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LIMITS.map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" className="size-10" onClick={usage.reload} disabled={usage.loading} aria-label="Обновить">
            <RotateCw className={cn(usage.loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {usage.initialLoading ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </>
      ) : usage.error && !usage.data ? (
        <ErrorAlert message={usage.error} onRetry={usage.reload} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Bot} label="Запросов" value={formatNumber(summary.total)} hint={`токенов: ${formatNumber(summary.tokens)}`} />
            <StatCard icon={TriangleAlert} label="Ошибки" value={`${summary.errorRate}%`} tone={summary.errorRate >= 10 ? "destructive" : "success"} hint={`${formatNumber(summary.errors)} из ${formatNumber(summary.total)}`} />
            <StatCard icon={Clock} label="Средняя задержка" value={formatLatency(summary.avgLatencyMs)} tone="teal" />
            <StatCard icon={Gauge} label="95-й перцентиль" value={formatLatency(summary.p95LatencyMs)} tone="amber" hint="задержки ответа" />
          </div>

          {!rows.length ? (
            <EmptyState icon={Bot} title="Запросов нет" description={usage.data?.length ? "Под выбранные фильтры ничего не подходит." : "Журнал заполнится, когда студенты начнут пользоваться ИИ-функциями."} />
          ) : (
            <Card className={cn("gap-0 overflow-hidden py-0 transition-opacity", usage.loading && "opacity-60")}>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5">Время</TableHead>
                    <TableHead>Пользователь</TableHead>
                    <TableHead>Функция</TableHead>
                    <TableHead>Модель</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Токены (вход / выход)</TableHead>
                    <TableHead className="text-right">Задержка</TableHead>
                    <TableHead className="pr-5">Ошибка</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id} className={cn(r.status === "error" && "bg-destructive/[0.03]")}>
                      <TableCell className="pl-5 text-muted-foreground" title={new Date(r.created_at).toLocaleString("ru-RU")}>
                        {formatRelative(r.created_at)}
                      </TableCell>
                      <TableCell className="max-w-48 truncate">{r.user_email ?? <span className="text-muted-foreground">система</span>}</TableCell>
                      <TableCell>{featureLabel(r.feature)}</TableCell>
                      <TableCell className="max-w-48 truncate font-mono text-xs" title={r.model}>
                        {r.model}
                      </TableCell>
                      <TableCell>{r.status === "ok" ? <Badge variant="success">OK</Badge> : <Badge variant="destructive">Ошибка</Badge>}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatNumber(r.prompt_tokens)} / {formatNumber(r.completion_tokens)}
                      </TableCell>
                      <TableCell className={cn("text-right tabular-nums", r.latency_ms > 30000 && "text-warning")}>{formatLatency(r.latency_ms)}</TableCell>
                      <TableCell className="max-w-72 truncate pr-5 text-xs text-destructive" title={r.error ?? undefined}>
                        {r.error ?? ""}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
