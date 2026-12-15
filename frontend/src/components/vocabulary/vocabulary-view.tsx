"use client";

import { Clock, Layers, Library, MoreHorizontal, Pencil, Plus, Search, Tag, Trash2, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/blocks/confirm-dialog";
import { EmptyState } from "@/components/blocks/empty-state";
import { ErrorAlert } from "@/components/blocks/error-alert";
import { Page, PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { del } from "@/lib/api";
import { countLabel, WORD_FORMS } from "@/lib/study/dates";
import { dueLabel, isDue, SRS_LABELS, srsStatus, type SrsStatus } from "@/lib/study/srs";
import { useApiData } from "@/lib/study/use-api-data";
import type { VocabItem } from "@/lib/types";
import { cn } from "@/lib/utils";

import { VocabDialog } from "./vocab-dialog";

const STATUS_VARIANT: Record<SrsStatus, "secondary" | "warning" | "success"> = { new: "secondary", learning: "warning", mastered: "success" };

function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function VocabCard({ item, now, onEdit, onDelete, onTag }: { item: VocabItem; now: Date; onEdit: () => void; onDelete: () => void; onTag: (t: string) => void }) {
  const status = srsStatus(item);
  const due = isDue(item, now);
  return (
    <div className="group flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="font-serif text-xl font-semibold break-words">{item.word}</h3>
            {item.part_of_speech && <span className="text-sm italic text-muted-foreground">{item.part_of_speech}</span>}
          </div>
          {item.translation && <div className="mt-0.5 text-sm font-medium text-primary">{item.translation}</div>}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="-mr-2 -mt-1 shrink-0 text-muted-foreground" aria-label={`Действия: ${item.word}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil />
              Редактировать
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <Trash2 />
              Удалить
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {item.definition && <p className="mt-3 text-sm leading-relaxed">{item.definition}</p>}
      {item.example && <p className="mt-2 border-l-2 border-primary/30 pl-3 text-sm italic text-muted-foreground">{item.example}</p>}
      {item.notes && <p className="mt-2 whitespace-pre-line text-xs text-muted-foreground">{item.notes}</p>}
      <div className="mt-auto pt-4">
        {item.tags.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {item.tags.map((t) => (
              <button key={t} onClick={() => onTag(t)} className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                #{t}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
          <Badge variant={STATUS_VARIANT[status]}>{SRS_LABELS[status]}</Badge>
          <span className={cn("inline-flex items-center gap-1", due ? "font-medium text-primary" : "text-muted-foreground")}>
            <Clock className="size-3" />
            {dueLabel(item, now)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function VocabularyView() {
  const [query, setQuery] = React.useState("");
  const [tag, setTag] = React.useState<string>("");
  const [status, setStatus] = React.useState<"all" | SrsStatus>("all");
  const q = useDebounced(query.trim());
  const [now] = React.useState(() => new Date());

  const all = useApiData<VocabItem[]>("/vocabulary");
  const filterPath = q || tag ? `/vocabulary?${new URLSearchParams({ ...(q ? { q } : {}), ...(tag ? { tag } : {}) }).toString()}` : null;
  const filtered = useApiData<VocabItem[]>(filterPath);

  const [dialog, setDialog] = React.useState<{ open: boolean; item: VocabItem | null; key: number }>({ open: false, item: null, key: 0 });
  const [toDelete, setToDelete] = React.useState<VocabItem | null>(null);

  const tags = React.useMemo(() => {
    const set = new Set<string>();
    for (const it of all.data ?? []) for (const t of it.tags) set.add(t);
    return [...set].sort();
  }, [all.data]);

  const source = filterPath ? filtered : all;
  const items = (source.data ?? []).filter((it) => status === "all" || srsStatus(it) === status);
  const counts = React.useMemo(() => {
    const c = { new: 0, learning: 0, mastered: 0, due: 0 };
    for (const it of all.data ?? []) {
      c[srsStatus(it)] += 1;
      if (isDue(it, now)) c.due += 1;
    }
    return c;
  }, [all.data, now]);

  function openNew() {
    setDialog((d) => ({ open: true, item: null, key: d.key + 1 }));
  }
  function openEdit(item: VocabItem) {
    setDialog((d) => ({ open: true, item, key: d.key + 1 }));
  }
  function onSaved(saved: VocabItem, created: boolean) {
    const apply = (prev: VocabItem[] | undefined) => (created ? [saved, ...(prev ?? [])] : (prev ?? []).map((x) => (x.id === saved.id ? saved : x)));
    all.mutate(apply);
    if (filterPath) filtered.reload();
  }
  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await del(`/vocabulary/${toDelete.id}`);
      const remove = (prev: VocabItem[] | undefined) => (prev ?? []).filter((x) => x.id !== toDelete.id);
      all.mutate(remove);
      filtered.mutate(remove);
      toast.success(`«${toDelete.word}» удалено`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось удалить");
      throw err;
    }
  }

  const total = all.data?.length ?? 0;
  const hasFilters = !!(query || tag || status !== "all");

  return (
    <Page>
      <PageHeader
        title="Мой словарь"
        description="Слова из текстов, эссе и чата с преподавателем. Повторяйте их карточками по системе интервальных повторений."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/flashcards">
                <Layers />
                Карточки{counts.due ? ` · ${counts.due}` : ""}
              </Link>
            </Button>
            <Button onClick={openNew}>
              <Plus />
              Добавить слово
            </Button>
          </>
        }
      />

      {all.data && total > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Всего", value: total, tone: "text-foreground" },
            { label: "Новые", value: counts.new, tone: "text-muted-foreground" },
            { label: "Изучаются", value: counts.learning, tone: "text-warning" },
            { label: "Выучены", value: counts.mastered, tone: "text-success" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border bg-card px-4 py-3 shadow-sm">
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className={cn("font-serif text-2xl font-semibold tabular-nums", s.tone)}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {(total > 0 || hasFilters) && (
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по слову, определению или переводу" className="h-10 pl-9" aria-label="Поиск" />
            {query && (
              <button onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Очистить поиск">
                <X className="size-4" />
              </button>
            )}
          </div>
          <Select value={tag || "__all"} onValueChange={(v) => setTag(v === "__all" ? "" : v)}>
            <SelectTrigger className="h-10 lg:w-48" aria-label="Фильтр по тегу">
              <Tag className="size-4 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">Все теги</SelectItem>
              {tags.map((t) => (
                <SelectItem key={t} value={t}>
                  #{t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Tabs value={status} onValueChange={(v) => setStatus(v as "all" | SrsStatus)}>
            <TabsList className="h-10">
              <TabsTrigger value="all">Все</TabsTrigger>
              <TabsTrigger value="new">Новые</TabsTrigger>
              <TabsTrigger value="learning">Изучаются</TabsTrigger>
              <TabsTrigger value="mastered">Выучены</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}

      {all.initialLoading || (filterPath && filtered.initialLoading) ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : source.error && !source.data ? (
        <ErrorAlert message={source.error} onRetry={source.reload} />
      ) : total === 0 && !hasFilters ? (
        <EmptyState
          icon={Library}
          title="Словарь пока пуст"
          description="Добавляйте незнакомые слова из текстов Reading, эссе и чата с ИИ-преподавателем. ИИ поможет с определением, переводом и примерами."
          action={
            <Button onClick={openNew}>
              <Plus />
              Добавить первое слово
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Ничего не найдено"
          description="Попробуйте изменить запрос или сбросить фильтры."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setTag("");
                setStatus("all");
              }}
            >
              Сбросить фильтры
            </Button>
          }
        />
      ) : (
        <>
          <div className={cn("grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3", source.loading && "opacity-60")}>
            {items.map((it) => (
              <VocabCard key={it.id} item={it} now={now} onEdit={() => openEdit(it)} onDelete={() => setToDelete(it)} onTag={setTag} />
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-muted-foreground">Показано: {countLabel(items.length, WORD_FORMS)}</p>
        </>
      )}

      <VocabDialog
        key={dialog.key}
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        item={dialog.item}
        onSaved={onSaved}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Удалить «${toDelete?.word ?? ""}»?`}
        description="Слово и история его повторений будут удалены без возможности восстановления."
        onConfirm={confirmDelete}
      />
    </Page>
  );
}
