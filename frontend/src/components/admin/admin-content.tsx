"use client";

import { AudioLines, FileStack, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/blocks/confirm-dialog";
import { EmptyState } from "@/components/blocks/empty-state";
import { ErrorAlert } from "@/components/blocks/error-alert";
import { SKILL_META } from "@/components/blocks/skill-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { del } from "@/lib/api";
import { CONTENT_KIND_LABELS, CONTENT_KINDS, type ContentKind, listeningSections, MODULE_LABELS } from "@/lib/admin/content-templates";
import { formatRelative } from "@/lib/study/dates";
import { useApiData } from "@/lib/study/use-api-data";
import type { AdminContent } from "@/lib/types";
import { cn } from "@/lib/utils";

import { AudioUploadDialog } from "./audio-upload-dialog";
import { ContentEditorDialog } from "./content-editor-dialog";

function audioSummary(item: AdminContent): string | null {
  if (item.kind !== "listening") return null;
  const sections = listeningSections(item.data);
  if (!sections.length) return null;
  const withAudio = sections.filter((s) => s.audio_url).length;
  return `аудио ${withAudio}/${sections.length}`;
}

export function AdminContentTab() {
  const [kind, setKind] = React.useState<"all" | ContentKind>("all");
  const [query, setQuery] = React.useState("");
  const content = useApiData<AdminContent[]>(`/admin/content${kind === "all" ? "" : `?kind=${kind}`}`);
  const [editor, setEditor] = React.useState<{ open: boolean; item: AdminContent | null; key: number }>({ open: false, item: null, key: 0 });
  const [audioItem, setAudioItem] = React.useState<AdminContent | null>(null);
  const [toDelete, setToDelete] = React.useState<AdminContent | null>(null);

  const q = query.trim().toLowerCase();
  const items = React.useMemo(() => {
    const list = (content.data ?? []).filter((c) => kind === "all" || c.kind === kind);
    const filtered = q ? list.filter((c) => c.title.toLowerCase().includes(q) || c.slug.includes(q)) : list;
    return [...filtered].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
  }, [content.data, kind, q]);

  function upsert(saved: AdminContent) {
    content.mutate((list) => {
      const prev = list ?? [];
      return prev.some((x) => x.id === saved.id) ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev];
    });
  }

  async function confirmDelete() {
    const target = toDelete;
    if (!target) return;
    try {
      await del(`/admin/content/${target.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось удалить материал");
      throw err;
    }
    content.mutate((list) => (list ?? []).filter((x) => x.id !== target.id));
    toast.success(`«${target.title}» удалён`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="-mx-1 overflow-x-auto px-1">
          <Tabs value={kind} onValueChange={(v) => setKind(v as "all" | ContentKind)}>
            <TabsList className="h-10">
              <TabsTrigger value="all">Все</TabsTrigger>
              {CONTENT_KINDS.map((k) => (
                <TabsTrigger key={k} value={k}>
                  {CONTENT_KIND_LABELS[k]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 xl:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Название или slug" className="h-10 pl-9" aria-label="Поиск материалов" />
            {query && (
              <button onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Очистить поиск">
                <X className="size-4" />
              </button>
            )}
          </div>
          <Button className="h-10" onClick={() => setEditor((e) => ({ open: true, item: null, key: e.key + 1 }))}>
            <Plus />
            Новый материал
          </Button>
        </div>
      </div>

      {content.initialLoading ? (
        <Card className="gap-0 p-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="my-1.5 h-12" />
          ))}
        </Card>
      ) : content.error && !content.data ? (
        <ErrorAlert message={content.error} onRetry={content.reload} />
      ) : !items.length ? (
        <EmptyState
          icon={FileStack}
          title={q ? "Ничего не найдено" : "Материалов пока нет"}
          description={q ? "Измените запрос или выберите другой вид." : "Создайте материал из шаблона — он проходит ту же проверку схемы, что и файлы в backend/app/content."}
          action={
            !q && (
              <Button onClick={() => setEditor((e) => ({ open: true, item: null, key: e.key + 1 }))}>
                <Plus />
                Новый материал
              </Button>
            )
          }
        />
      ) : (
        <Card className={cn("gap-0 overflow-hidden py-0 transition-opacity", content.loading && "opacity-60")}>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">Материал</TableHead>
                <TableHead>Вид</TableHead>
                <TableHead>Модуль</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead>Обновлён</TableHead>
                <TableHead className="w-12 pr-5">
                  <span className="sr-only">Действия</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((c) => {
                const meta = SKILL_META[c.kind];
                const audio = audioSummary(c);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="pl-5">
                      <button type="button" onClick={() => setEditor((e) => ({ open: true, item: c, key: e.key + 1 }))} className="group block max-w-md text-left">
                        <div className="truncate font-medium group-hover:text-primary">{c.title}</div>
                        <div className="truncate font-mono text-xs text-muted-foreground">{c.slug}</div>
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className={cn("grid size-7 place-items-center rounded-lg", meta.soft)}>
                          <meta.icon className="size-3.5" />
                        </span>
                        <div>
                          <div className="text-sm">{CONTENT_KIND_LABELS[c.kind]}</div>
                          {audio && <div className="text-xs text-muted-foreground">{audio}</div>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{MODULE_LABELS[c.module]}</TableCell>
                    <TableCell>{c.published ? <Badge variant="success">Опубликован</Badge> : <Badge variant="secondary">Черновик</Badge>}</TableCell>
                    <TableCell className="text-muted-foreground" title={new Date(c.updated_at).toLocaleString("ru-RU")}>
                      {formatRelative(c.updated_at)}
                    </TableCell>
                    <TableCell className="pr-5">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Действия: ${c.title}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setEditor((e) => ({ open: true, item: c, key: e.key + 1 }))}>
                            <Pencil />
                            Редактировать
                          </DropdownMenuItem>
                          {c.kind === "listening" && (
                            <DropdownMenuItem onSelect={() => setAudioItem(c)}>
                              <AudioLines />
                              Аудио
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(c)}>
                            <Trash2 />
                            Удалить
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <ContentEditorDialog
        key={editor.key}
        open={editor.open}
        onOpenChange={(open) => setEditor((e) => ({ ...e, open }))}
        item={editor.item}
        defaultKind={kind === "all" ? "reading" : kind}
        onSaved={upsert}
      />
      <AudioUploadDialog
        open={!!audioItem}
        onOpenChange={(o) => !o && setAudioItem(null)}
        item={audioItem}
        onUpdated={(updated) => {
          upsert(updated);
          setAudioItem(updated);
        }}
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Удалить материал?"
        description={
          toDelete
            ? `«${toDelete.title}» (${toDelete.slug}) будет удалён. Пробные экзамены, которые ссылаются на этот slug, перестанут открываться.`
            : undefined
        }
        onConfirm={confirmDelete}
      />
    </div>
  );
}
