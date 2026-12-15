"use client";

import { AlertTriangle, MessagesSquare, MessageSquarePlus, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { AIStatusAlert } from "@/components/blocks/ai-status-alert";
import { ConfirmDialog } from "@/components/blocks/confirm-dialog";
import { useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { VocabDialog } from "@/components/vocabulary/vocab-dialog";
import { ApiError, del, get, post, streamSSE } from "@/lib/api";
import { useApiData } from "@/lib/study/use-api-data";
import { appendDelta, type ChatMessage, draftTitle, finishMessage, localId, upsertConversation } from "@/lib/tutor/chat";
import type { AIStatus, Conversation, ConversationSummary } from "@/lib/types";

import { Composer } from "./composer";
import { ConversationList } from "./conversation-list";
import { MessageList } from "./message-list";
import { StarterPrompts } from "./starter-prompts";

type Thread = {
  /** conversation id, null = new unsaved chat */
  id: string | null;
  messages: ChatMessage[];
  status: "idle" | "loading" | "error";
  error?: string;
};

/** Keeps ?c=<id> in the address bar without a navigation (Next.js syncs useSearchParams with history). */
function syncUrl(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("c", id);
  else url.searchParams.delete("c");
  window.history.replaceState(null, "", url.pathname + url.search);
}

function ThreadSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6" aria-hidden>
      <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
      <div className="flex gap-3">
        <Skeleton className="size-8 rounded-xl" />
        <Skeleton className="h-32 flex-1 rounded-2xl" />
      </div>
      <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
      <div className="flex gap-3">
        <Skeleton className="size-8 rounded-xl" />
        <Skeleton className="h-24 flex-1 rounded-2xl" />
      </div>
    </div>
  );
}

export function TutorView() {
  const { user } = useAuth();
  const params = useSearchParams();
  const conversations = useApiData<ConversationSummary[]>("/tutor/conversations");
  const ai = useApiData<AIStatus>("/ai/status");
  const aiDown = ai.data ? !ai.data.configured : false;

  const [initialId] = React.useState(() => params.get("c"));
  const [thread, setThread] = React.useState<Thread>(() => ({ id: initialId, messages: [], status: initialId ? "loading" : "idle" }));
  const [input, setInput] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [stickSignal, setStickSignal] = React.useState(0);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<ConversationSummary | null>(null);
  const [vocab, setVocab] = React.useState<{ open: boolean; key: number; word: string }>({ open: false, key: 0, word: "" });

  const abortRef = React.useRef<AbortController | null>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const loadSeq = React.useRef(0);

  const loadConversation = React.useCallback((id: string) => {
    const seq = ++loadSeq.current;
    get<Conversation>(`/tutor/conversations/${id}`).then(
      (conv) => {
        if (seq !== loadSeq.current) return;
        setThread({ id, messages: conv.messages, status: "idle" });
        setStickSignal((n) => n + 1);
      },
      (err: unknown) => {
        if (seq !== loadSeq.current) return;
        const notFound = err instanceof ApiError && err.status === 404;
        setThread({ id, messages: [], status: "error", error: notFound ? "Диалог не найден — возможно, он был удалён." : err instanceof Error ? err.message : "Ошибка загрузки" });
      },
    );
  }, []);

  // Open the conversation from ?c= once on mount (state is only set when the request resolves).
  React.useEffect(() => {
    if (initialId) loadConversation(initialId);
  }, [initialId, loadConversation]);

  // Stop a running stream when leaving the page.
  React.useEffect(() => () => abortRef.current?.abort(), []);

  const activeTitle = React.useMemo(() => {
    if (!thread.id) return "Новый диалог";
    return conversations.data?.find((c) => c.id === thread.id)?.title || "Диалог";
  }, [thread.id, conversations.data]);

  function focusInput() {
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function openConversation(id: string) {
    setSheetOpen(false);
    if (id === thread.id && thread.status !== "error") return;
    abortRef.current?.abort();
    setThread({ id, messages: [], status: "loading" });
    syncUrl(id);
    loadConversation(id);
  }

  function newChat() {
    setSheetOpen(false);
    abortRef.current?.abort();
    loadSeq.current++;
    setThread({ id: null, messages: [], status: "idle" });
    syncUrl(null);
    focusInput();
  }

  async function deleteConversation() {
    const target = toDelete;
    if (!target) return;
    try {
      await del(`/tutor/conversations/${target.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось удалить диалог");
      throw err;
    }
    conversations.mutate((list) => (list ?? []).filter((c) => c.id !== target.id));
    if (target.id === thread.id) newChat();
    toast.success("Диалог удалён");
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || streaming) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setInput("");
    setStickSignal((n) => n + 1);

    const userMsg: ChatMessage = { id: localId("user"), role: "user", content, created_at: new Date().toISOString() };
    const assistantId = localId("assistant");
    const assistantMsg: ChatMessage = { id: assistantId, role: "assistant", content: "", created_at: new Date().toISOString(), pending: true };

    let convId = thread.id;
    let received = false;
    let finished = false;
    const update = (fn: (messages: ChatMessage[]) => ChatMessage[]) => setThread((t) => (t.id === convId ? { ...t, messages: fn(t.messages) } : t));

    try {
      if (!convId) {
        // Show the question immediately while the conversation is being created.
        setThread({ id: null, messages: [userMsg, assistantMsg], status: "idle" });
        const created = await post<ConversationSummary>("/tutor/conversations", { title: draftTitle(content) });
        conversations.mutate((list) => upsertConversation(list ?? [], created));
        if (controller.signal.aborted) throw new DOMException("aborted", "AbortError");
        convId = created.id;
        setThread((t) => (t.id === null ? { ...t, id: created.id } : t));
        syncUrl(created.id);
      } else {
        update((m) => [...m, userMsg, assistantMsg]);
      }

      const id = convId;
      await streamSSE(
        `/tutor/conversations/${id}/messages`,
        { content },
        (event, data) => {
          if (event === "delta") {
            const piece = typeof data.text === "string" ? data.text : "";
            if (piece) received = true;
            update((m) => appendDelta(m, assistantId, piece));
          } else if (event === "done") {
            finished = true;
            const serverId = typeof data.message_id === "string" ? data.message_id : undefined;
            update((m) => finishMessage(m, assistantId, { serverId }));
            const title = typeof data.title === "string" && data.title ? data.title : undefined;
            conversations.mutate((list) => {
              const prev = (list ?? []).find((c) => c.id === id);
              return upsertConversation(list ?? [], { id, title: title ?? prev?.title ?? draftTitle(content), updated_at: new Date().toISOString() });
            });
          } else if (event === "error") {
            finished = true;
            const detail = typeof data.detail === "string" && data.detail ? data.detail : "Не удалось получить ответ";
            toast.error(detail);
            update((m) => finishMessage(m, assistantId, { state: "error" }));
          }
        },
        controller.signal,
      );
      if (!finished) {
        update((m) => finishMessage(m, assistantId, { state: "error" }));
        toast.error("Соединение прервалось до конца ответа");
      }
    } catch (err) {
      const aborted = controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError");
      if (aborted) {
        update((m) => finishMessage(m, assistantId, { state: "stopped" }));
      } else if (!received) {
        // Nothing was answered: take the question back into the box so it can be re-sent.
        update((m) => m.filter((x) => x.id !== userMsg.id && x.id !== assistantId));
        setInput((cur) => cur || content);
        toast.error(err instanceof Error ? err.message : "Не удалось отправить сообщение");
      } else {
        update((m) => finishMessage(m, assistantId, { state: "error" }));
        toast.error(err instanceof Error ? err.message : "Ответ прервался");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setStreaming(false);
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  const list = (
    <ConversationList
      conversations={conversations.data}
      loading={conversations.initialLoading}
      error={conversations.error}
      activeId={thread.id}
      onSelect={openConversation}
      onNew={newChat}
      onDelete={setToDelete}
      onRetry={conversations.reload}
    />
  );

  const firstName = (user?.name || "").split(" ")[0] || undefined;
  const showStarters = thread.status === "idle" && thread.messages.length === 0;

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0">
      <aside className="hidden w-72 shrink-0 flex-col border-r bg-card/40 xl:flex">
        <div className="flex h-14 items-center gap-2 border-b px-4 text-sm font-semibold">
          <MessagesSquare className="size-4 text-primary" />
          Диалоги
        </div>
        {list}
      </aside>

      <section className="relative flex min-w-0 flex-1 flex-col">
        <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-64 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <header className="relative flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur sm:px-4">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="xl:hidden" aria-label="Список диалогов">
                <MessagesSquare />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80">
              <SheetTitle className="flex h-14 items-center gap-2 border-b px-4 text-sm font-semibold">
                <MessagesSquare className="size-4 text-primary" />
                Диалоги
              </SheetTitle>
              {list}
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold sm:text-base">{activeTitle}</h1>
            <p className="hidden text-xs text-muted-foreground sm:block">ИИ-преподаватель IELTS</p>
          </div>
          {thread.id && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-destructive"
              aria-label="Удалить диалог"
              onClick={() => {
                const c = conversations.data?.find((x) => x.id === thread.id);
                setToDelete(c ?? { id: thread.id!, title: activeTitle, updated_at: new Date().toISOString() });
              }}
            >
              <Trash2 />
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={newChat} disabled={!thread.id && !thread.messages.length}>
            <MessageSquarePlus />
            <span className="hidden sm:inline">Новый диалог</span>
          </Button>
        </header>

        {aiDown && (
          <div className="relative mx-auto w-full max-w-3xl px-4 pt-4 sm:px-6">
            <AIStatusAlert feature="Ответы преподавателя" />
          </div>
        )}

        {thread.status === "loading" ? (
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <ThreadSkeleton />
          </div>
        ) : thread.status === "error" ? (
          <div className="relative grid min-h-0 flex-1 place-items-center p-6">
            <div className="max-w-sm text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
                <AlertTriangle className="size-6" />
              </div>
              <p className="mt-4 font-medium">{thread.error}</p>
              <div className="mt-4 flex justify-center gap-2">
                {thread.id && (
                  <Button variant="outline" onClick={() => openConversation(thread.id!)}>
                    Повторить
                  </Button>
                )}
                <Button onClick={newChat}>Новый диалог</Button>
              </div>
            </div>
          </div>
        ) : showStarters ? (
          <div className="relative min-h-0 flex-1 overflow-y-auto">
            <StarterPrompts name={firstName} onPick={(p) => void send(p)} disabled={aiDown || streaming} />
          </div>
        ) : (
          <MessageList
            messages={thread.messages}
            stickSignal={stickSignal}
            onSaveWord={(word) => setVocab((v) => ({ open: true, key: v.key + 1, word }))}
          />
        )}

        <div className="relative shrink-0 bg-gradient-to-t from-background via-background to-background/0 pt-2">
          <Composer
            ref={inputRef}
            value={input}
            onChange={setInput}
            onSend={() => void send()}
            onStop={stop}
            streaming={streaming}
            disabled={aiDown || thread.status !== "idle"}
            placeholder={aiDown ? "ИИ сейчас недоступен" : undefined}
          />
        </div>
      </section>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Удалить диалог?"
        description={toDelete ? `«${toDelete.title || "Без названия"}» и все сообщения в нём будут удалены без возможности восстановления.` : undefined}
        onConfirm={deleteConversation}
      />
      <VocabDialog
        key={vocab.key}
        open={vocab.open}
        onOpenChange={(open) => setVocab((v) => ({ ...v, open }))}
        item={null}
        initial={{ word: vocab.word }}
        source="tutor"
        onSaved={() => undefined}
      />
    </div>
  );
}
