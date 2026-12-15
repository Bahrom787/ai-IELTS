"use client";

import { BookmarkPlus, Eraser, Highlighter, Loader2 } from "lucide-react";
import * as React from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import type { ReadingPassage } from "@/lib/types";
import { cn } from "@/lib/utils";

import { addRange, type HRange, removeRangeAt, segmentText, sentenceAround, trimRange, wordCount } from "./highlights";

export type PassageHighlights = Record<number, HRange[]>; // paragraph index -> ranges

type Toolbar =
  | { kind: "selection"; para: number; start: number; end: number; x: number; y: number }
  | { kind: "mark"; para: number; pos: number; start: number; end: number; x: number; y: number };

function offsetIn(container: HTMLElement, node: Node, offset: number): number {
  const r = document.createRange();
  r.selectNodeContents(container);
  r.setEnd(node, offset);
  return r.toString().length;
}

function paraOf(node: Node | null): HTMLElement | null {
  const el = node instanceof HTMLElement ? node : node?.parentElement;
  return el?.closest<HTMLElement>("[data-para]") ?? null;
}

/**
 * Reading passage with paragraph labels and user highlights. Select text to get a floating
 * toolbar: highlight it or add it to the vocabulary. Click a highlight to remove it.
 */
export function PassageView({
  passage,
  highlights,
  onHighlightsChange,
  onAddWord,
  className,
}: {
  passage: ReadingPassage;
  highlights: PassageHighlights;
  onHighlightsChange: (next: PassageHighlights) => void;
  onAddWord?: (word: string, sentence: string) => Promise<void>;
  className?: string;
}) {
  const [toolbar, setToolbar] = React.useState<Toolbar | null>(null);
  const [adding, setAdding] = React.useState(false);
  const toolbarRef = React.useRef<HTMLDivElement>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);

  // Hide the toolbar when scrolling or clicking elsewhere.
  React.useEffect(() => {
    if (!toolbar) return;
    const hide = () => setToolbar(null);
    const onDown = (e: PointerEvent) => {
      if (toolbarRef.current?.contains(e.target as Node)) return;
      if (rootRef.current?.contains(e.target as Node)) return;
      setToolbar(null);
    };
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [toolbar]);

  const openForMark = (mark: HTMLElement) => {
    const para = Number(mark.dataset.paraIdx);
    const start = Number(mark.dataset.start);
    const end = Number(mark.dataset.end);
    const rect = mark.getBoundingClientRect();
    setToolbar({ kind: "mark", para, pos: start, start, end, x: rect.left + rect.width / 2, y: rect.top });
  };

  const inspectSelection = (target: EventTarget | null) => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      const mark = target instanceof HTMLElement ? target.closest<HTMLElement>("mark.user-highlight") : null;
      if (mark && rootRef.current?.contains(mark)) openForMark(mark);
      else setToolbar(null);
      return;
    }
    const range = sel.getRangeAt(0);
    const pa = paraOf(range.startContainer);
    const pb = paraOf(range.endContainer);
    if (!pa || !pb || !rootRef.current?.contains(pa)) {
      setToolbar(null);
      return;
    }
    if (pa !== pb) {
      toast.info("Выделяйте текст в пределах одного абзаца");
      setToolbar(null);
      return;
    }
    const idx = Number(pa.dataset.para);
    const text = passage.paragraphs[idx]?.text ?? "";
    const t = trimRange(text, offsetIn(pa, range.startContainer, range.startOffset), offsetIn(pa, range.endContainer, range.endOffset));
    if (t.end <= t.start) {
      setToolbar(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    setToolbar({ kind: "selection", para: idx, start: t.start, end: t.end, x: rect.left + rect.width / 2, y: rect.top });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const target = e.target;
    // Let the browser finish updating the selection first.
    window.setTimeout(() => inspectSelection(target), 0);
  };

  const onKeyUp = (e: React.KeyboardEvent) => {
    if (e.shiftKey || e.key === "Shift") inspectSelection(e.target);
  };

  const highlight = () => {
    if (toolbar?.kind !== "selection") return;
    const cur = highlights[toolbar.para] ?? [];
    onHighlightsChange({ ...highlights, [toolbar.para]: addRange(cur, { start: toolbar.start, end: toolbar.end }) });
    window.getSelection()?.removeAllRanges();
    setToolbar(null);
  };

  const removeMark = () => {
    if (toolbar?.kind !== "mark") return;
    const cur = highlights[toolbar.para] ?? [];
    onHighlightsChange({ ...highlights, [toolbar.para]: removeRangeAt(cur, toolbar.pos) });
    setToolbar(null);
  };

  const addWord = async () => {
    if (!toolbar || !onAddWord) return;
    const text = passage.paragraphs[toolbar.para]?.text ?? "";
    const word = text
      .slice(toolbar.start, toolbar.end)
      .replace(/\s+/g, " ")
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (!word) return;
    if (wordCount(word) > 5) {
      toast.error("Слишком длинный фрагмент", { description: "Для словаря выделите слово или фразу до 5 слов." });
      return;
    }
    setAdding(true);
    try {
      await onAddWord(word, sentenceAround(text, toolbar.start, toolbar.end));
      window.getSelection()?.removeAllRanges();
      setToolbar(null);
    } finally {
      setAdding(false);
    }
  };

  return (
    <article ref={rootRef} className={cn("select-text", className)} onPointerUp={onPointerUp} onKeyUp={onKeyUp}>
      <header className="mb-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-primary">Reading Passage {passage.number}</div>
        <h2 className="mt-1.5 font-serif text-2xl font-semibold leading-tight sm:text-[1.75rem]">{passage.title}</h2>
        {passage.subtitle && <p className="mt-2 font-serif text-base italic text-muted-foreground">{passage.subtitle}</p>}
      </header>
      <div className="space-y-4 font-serif text-[1.0625rem] leading-[1.85]">
        {passage.paragraphs.map((p, i) => (
          <div key={i} className="flex gap-3">
            {p.label && <span className="w-5 shrink-0 pt-px font-sans text-sm font-bold text-primary">{p.label}</span>}
            <p data-para={i} className="min-w-0 flex-1">
              {segmentText(p.text, highlights[i] ?? []).map((s) =>
                s.marked ? (
                  <mark
                    key={s.start}
                    className="user-highlight cursor-pointer"
                    data-para-idx={i}
                    data-start={s.start}
                    data-end={s.end}
                    tabIndex={0}
                    role="button"
                    aria-label={`Выделение: ${s.text}. Нажмите Enter, чтобы удалить`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openForMark(e.currentTarget);
                      }
                    }}
                  >
                    {s.text}
                  </mark>
                ) : (
                  <React.Fragment key={s.start}>{s.text}</React.Fragment>
                ),
              )}
            </p>
          </div>
        ))}
      </div>

      {toolbar &&
        createPortal(
          <div
            ref={toolbarRef}
            role="toolbar"
            aria-label="Действия с выделенным текстом"
            className="fixed z-50 flex -translate-x-1/2 -translate-y-full items-center gap-0.5 rounded-xl border bg-popover p-1 text-sm shadow-xl animate-in fade-in-0 zoom-in-95"
            style={{ left: Math.max(90, Math.min(toolbar.x, window.innerWidth - 90)), top: Math.max(8, toolbar.y - 8) }}
            onPointerDown={(e) => e.preventDefault()}
          >
            {toolbar.kind === "selection" ? (
              <>
                <ToolbarButton onClick={highlight}>
                  <Highlighter className="size-4 text-highlight-foreground dark:text-highlight" /> Выделить
                </ToolbarButton>
                {onAddWord && (
                  <ToolbarButton onClick={() => void addWord()} disabled={adding}>
                    {adding ? <Loader2 className="size-4 animate-spin" /> : <BookmarkPlus className="size-4 text-primary" />} В словарь
                  </ToolbarButton>
                )}
              </>
            ) : (
              <>
                <ToolbarButton onClick={removeMark}>
                  <Eraser className="size-4 text-destructive" /> Удалить выделение
                </ToolbarButton>
                {onAddWord && (
                  <ToolbarButton onClick={() => void addWord()} disabled={adding}>
                    {adding ? <Loader2 className="size-4 animate-spin" /> : <BookmarkPlus className="size-4 text-primary" />} В словарь
                  </ToolbarButton>
                )}
              </>
            )}
          </div>,
          document.body,
        )}
    </article>
  );
}

function ToolbarButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium transition-colors outline-none hover:bg-accent focus-visible:bg-accent disabled:opacity-60"
    >
      {children}
    </button>
  );
}
