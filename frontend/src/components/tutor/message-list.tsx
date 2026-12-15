"use client";

import { AlertTriangle, BookmarkPlus, Check, Copy, GraduationCap, Square } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Markdown } from "@/components/blocks/markdown";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ChatMessage } from "@/lib/tutor/chat";
import { cn } from "@/lib/utils";

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1.5" role="status" aria-label="Преподаватель печатает">
      {[0, 150, 300].map((d) => (
        <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}

export function TutorAvatar({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-[oklch(0.55_0.2_300)] text-primary-foreground shadow-sm shadow-primary/30",
        className,
      )}
      aria-hidden
    >
      <GraduationCap className="size-4" />
    </span>
  );
}

function IconAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onClick} aria-label={label} className="size-7 text-muted-foreground hover:text-foreground">
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function AssistantMessage({ message, onSaveWord }: { message: ChatMessage; onSaveWord: (word: string) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [copied, setCopied] = React.useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Не удалось скопировать");
    }
  }

  function saveWord() {
    const sel = typeof window !== "undefined" ? window.getSelection() : null;
    let word = "";
    if (sel && !sel.isCollapsed && ref.current && sel.anchorNode && ref.current.contains(sel.anchorNode)) {
      word = sel.toString().replace(/\s+/g, " ").trim().slice(0, 80);
    }
    onSaveWord(word);
  }

  return (
    <div className="group flex gap-3">
      <TutorAvatar className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div ref={ref} className="rounded-2xl rounded-tl-md border bg-card px-4 py-3 shadow-sm">
          {message.content ? (
            <div className="relative">
              <Markdown>{message.content}</Markdown>
              {message.pending && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-primary align-text-bottom" aria-hidden />}
            </div>
          ) : (
            <TypingDots />
          )}
        </div>
        {message.state === "stopped" && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Square className="size-3" />
            Ответ остановлен
          </p>
        )}
        {message.state === "error" && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive">
            <AlertTriangle className="size-3" />
            Ответ получен не полностью
          </p>
        )}
        {!message.pending && message.content && (
          <div className="mt-1 flex gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <IconAction label={copied ? "Скопировано" : "Копировать"} onClick={() => void copy()}>
              {copied ? <Check className="text-success" /> : <Copy />}
            </IconAction>
            <IconAction label="Сохранить выделенное слово в словарь" onClick={saveWord}>
              <BookmarkPlus />
            </IconAction>
          </div>
        )}
      </div>
    </div>
  );
}

function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-md bg-primary px-4 py-2.5 text-[15px] leading-relaxed text-primary-foreground shadow-sm shadow-primary/20">
        {message.content}
      </div>
    </div>
  );
}

/** Scrollable message column; sticks to the bottom while the user has not scrolled up. */
export function MessageList({
  messages,
  onSaveWord,
  stickSignal,
  footer,
}: {
  messages: ChatMessage[];
  onSaveWord: (word: string) => void;
  /** change this value to force scrolling to the bottom (e.g. after sending) */
  stickSignal: number;
  footer?: React.ReactNode;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const stick = React.useRef(true);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  }

  React.useLayoutEffect(() => {
    stick.current = true;
  }, [stickSignal]);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, stickSignal]);

  return (
    <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto" role="region" aria-label="Сообщения">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6">
        {messages.map((m) => (m.role === "user" ? <UserMessage key={m.id} message={m} /> : <AssistantMessage key={m.id} message={m} onSaveWord={onSaveWord} />))}
        {footer}
      </div>
    </div>
  );
}
