"use client";

import { MessageSquare, MessageSquarePlus, Trash2 } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelative } from "@/lib/study/dates";
import { groupConversations, sortConversations } from "@/lib/tutor/chat";
import type { ConversationSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Sidebar list of tutor conversations, grouped by day. Used in the desktop column and the mobile sheet. */
export function ConversationList({
  conversations,
  loading,
  error,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onRetry,
  disabled = false,
}: {
  conversations: ConversationSummary[] | undefined;
  loading: boolean;
  error: string | null;
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (c: ConversationSummary) => void;
  onRetry: () => void;
  disabled?: boolean;
}) {
  // Re-read the clock whenever the list changes so fresh conversations read "только что".
  const now = React.useMemo(() => (conversations ? new Date() : new Date(0)), [conversations]);
  const groups = React.useMemo(() => groupConversations(sortConversations(conversations ?? []), now), [conversations, now]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="p-3">
        <Button onClick={onNew} className="w-full justify-start" variant="outline" disabled={disabled}>
          <MessageSquarePlus />
          Новый диалог
        </Button>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4" aria-label="Диалоги">
        {loading && !conversations ? (
          <div className="space-y-2 pt-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 rounded-xl" />
            ))}
          </div>
        ) : error && !conversations ? (
          <div className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
            Не удалось загрузить диалоги.
            <Button variant="link" size="sm" onClick={onRetry} className="h-auto px-1">
              Повторить
            </Button>
          </div>
        ) : !groups.length ? (
          <div className="mt-2 rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
            <MessageSquare className="mx-auto mb-2 size-5" />
            Здесь появятся ваши диалоги с преподавателем.
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.label} className="mb-3">
              <div className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">{g.label}</div>
              <ul className="space-y-0.5">
                {g.items.map((c) => {
                  const active = c.id === activeId;
                  return (
                    <li key={c.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => onSelect(c.id)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex w-full flex-col rounded-xl px-3 py-2 pr-9 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30",
                          active ? "bg-primary/10 text-foreground" : "hover:bg-accent",
                        )}
                      >
                        <span className={cn("truncate text-sm", active ? "font-semibold" : "font-medium")}>{c.title || "Без названия"}</span>
                        <span className="text-xs text-muted-foreground">{formatRelative(c.updated_at, now)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(c)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                        aria-label={`Удалить диалог «${c.title || "Без названия"}»`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </nav>
    </div>
  );
}
