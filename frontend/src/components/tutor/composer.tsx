"use client";

import { ArrowUp, Square } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { isSendKey, MAX_MESSAGE_LENGTH } from "@/lib/tutor/chat";
import { cn } from "@/lib/utils";

/** Auto-growing message box: Enter sends, Shift+Enter adds a line; shows Stop while a reply streams. */
export const Composer = React.forwardRef<
  HTMLTextAreaElement,
  {
    value: string;
    onChange: (v: string) => void;
    onSend: () => void;
    onStop: () => void;
    streaming: boolean;
    disabled?: boolean;
    placeholder?: string;
  }
>(function Composer({ value, onChange, onSend, onStop, streaming, disabled = false, placeholder = "Спросите о грамматике, лексике или стратегии экзамена…" }, ref) {
  const innerRef = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(ref, () => innerRef.current as HTMLTextAreaElement);

  React.useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [value]);

  const tooLong = value.length > MAX_MESSAGE_LENGTH;
  const canSend = !disabled && !streaming && !!value.trim() && !tooLong;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-4 sm:px-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) onSend();
        }}
        className={cn(
          "relative flex items-end gap-2 rounded-2xl border bg-card p-2 shadow-lg shadow-primary/5 transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20",
          disabled && "opacity-70",
        )}
      >
        <label htmlFor="tutor-input" className="sr-only">
          Сообщение преподавателю
        </label>
        <textarea
          id="tutor-input"
          ref={innerRef}
          rows={1}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (isSendKey(e)) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
          placeholder={placeholder}
          className="max-h-[220px] min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
        {streaming ? (
          <Button type="button" size="icon" variant="secondary" onClick={onStop} className="size-10 shrink-0 rounded-xl" aria-label="Остановить ответ">
            <Square className="size-3.5 fill-current" />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!canSend} className="size-10 shrink-0 rounded-xl" aria-label="Отправить">
            <ArrowUp className="size-5" />
          </Button>
        )}
      </form>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-muted-foreground">
        <span>
          <kbd className="rounded border bg-muted px-1 font-mono">Enter</kbd> — отправить, <kbd className="rounded border bg-muted px-1 font-mono">Shift+Enter</kbd> — новая
          строка
        </span>
        {tooLong ? (
          <span className="font-medium text-destructive">
            {value.length} / {MAX_MESSAGE_LENGTH} символов
          </span>
        ) : (
          <span>ИИ может ошибаться — проверяйте важное.</span>
        )}
      </div>
    </div>
  );
});
