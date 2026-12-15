"use client";

import { Lightbulb, Loader2, Plus, Sparkles } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { patch, post } from "@/lib/api";
import { parseTags } from "@/lib/study/srs";
import type { VocabItem, WordExplanation } from "@/lib/types";

type FormValues = {
  word: string;
  definition: string;
  example: string;
  translation: string;
  part_of_speech: string;
  tags: string;
  notes: string;
};

const EMPTY: FormValues = { word: "", definition: "", example: "", translation: "", part_of_speech: "", tags: "", notes: "" };

function fromItem(item: VocabItem | null, initial?: Partial<FormValues>): FormValues {
  if (!item) return { ...EMPTY, ...initial };
  return {
    word: item.word,
    definition: item.definition,
    example: item.example,
    translation: item.translation,
    part_of_speech: item.part_of_speech,
    tags: item.tags.join(", "),
    notes: item.notes,
  };
}

/**
 * Add/edit a dictionary entry. `item` = null creates a new one.
 * `initial` pre-fills a new entry (e.g. a word selected in the tutor chat).
 */
export function VocabDialog({
  open,
  onOpenChange,
  item,
  initial,
  source = "manual",
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: VocabItem | null;
  initial?: Partial<FormValues>;
  source?: string;
  onSaved: (item: VocabItem, created: boolean) => void;
}) {
  const [values, setValues] = React.useState<FormValues>(() => fromItem(item, initial));
  const [explanation, setExplanation] = React.useState<WordExplanation | null>(null);
  const [explaining, setExplaining] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [wordError, setWordError] = React.useState<string | null>(null);

  const set = (key: keyof FormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (key === "word") setWordError(null);
  };

  async function explain() {
    const word = values.word.trim();
    if (!word) {
      setWordError("Сначала введите слово");
      return;
    }
    setExplaining(true);
    try {
      const ex = await post<WordExplanation>("/vocabulary/explain", { word, context: values.example.trim() || undefined });
      setExplanation(ex);
      setValues((v) => ({
        ...v,
        definition: ex.definition || v.definition,
        part_of_speech: ex.part_of_speech || v.part_of_speech,
        example: ex.example || v.example,
        translation: ex.translation || v.translation,
      }));
      toast.success("ИИ заполнил карточку — проверьте и сохраните");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ИИ не смог объяснить слово");
    } finally {
      setExplaining(false);
    }
  }

  function appendToNotes() {
    if (!explanation) return;
    const parts: string[] = [];
    if (explanation.synonyms.length) parts.push(`Синонимы: ${explanation.synonyms.join(", ")}`);
    if (explanation.collocations.length) parts.push(`Коллокации: ${explanation.collocations.join(", ")}`);
    if (explanation.ielts_tip) parts.push(`Совет: ${explanation.ielts_tip}`);
    setValues((v) => ({ ...v, notes: [v.notes.trim(), ...parts].filter(Boolean).join("\n") }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const word = values.word.trim();
    if (!word) {
      setWordError("Введите слово");
      return;
    }
    setSaving(true);
    const body = {
      word,
      definition: values.definition.trim(),
      example: values.example.trim(),
      translation: values.translation.trim(),
      part_of_speech: values.part_of_speech.trim(),
      notes: values.notes.trim(),
      tags: parseTags(values.tags),
    };
    try {
      const saved = item ? await patch<VocabItem>(`/vocabulary/${item.id}`, body) : await post<VocabItem>("/vocabulary", { ...body, source });
      toast.success(item ? "Слово обновлено" : "Слово добавлено в словарь");
      onSaved(saved, !item);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось сохранить");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">{item ? "Редактировать слово" : "Новое слово"}</DialogTitle>
          <DialogDescription>Заполните вручную или попросите ИИ объяснить слово — поля заполнятся автоматически.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="v-word">Слово или выражение</Label>
              <Input id="v-word" value={values.word} onChange={set("word")} autoFocus={!item} aria-invalid={!!wordError} placeholder="e.g. sustainable" className="h-10" />
            </div>
            <Button type="button" variant="secondary" onClick={() => void explain()} disabled={explaining} className="h-10">
              {explaining ? <Loader2 className="animate-spin" /> : <Sparkles />}
              Объяснить с ИИ
            </Button>
            {wordError && <p className="text-xs font-medium text-destructive sm:col-span-2">{wordError}</p>}
          </div>

          {explanation && (
            <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
              {explanation.synonyms.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Синонимы</div>
                  <div className="flex flex-wrap gap-1.5">
                    {explanation.synonyms.map((s) => (
                      <Badge key={s} variant="secondary">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {explanation.collocations.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Коллокации</div>
                  <div className="flex flex-wrap gap-1.5">
                    {explanation.collocations.map((c) => (
                      <Badge key={c} variant="outline">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {explanation.ielts_tip && (
                <p className="flex gap-2">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-highlight" />
                  <span>{explanation.ielts_tip}</span>
                </p>
              )}
              <Button type="button" size="sm" variant="outline" onClick={appendToNotes}>
                <Plus />
                Добавить в заметки
              </Button>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="v-pos">Часть речи</Label>
              <Input id="v-pos" value={values.part_of_speech} onChange={set("part_of_speech")} placeholder="noun, verb, adjective…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-tr">Перевод</Label>
              <Input id="v-tr" value={values.translation} onChange={set("translation")} placeholder="устойчивый" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="v-def">Определение</Label>
            <Textarea id="v-def" value={values.definition} onChange={set("definition")} rows={2} placeholder="An English definition" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="v-ex">Пример</Label>
            <Textarea id="v-ex" value={values.example} onChange={set("example")} rows={2} placeholder="A sentence that shows the word in context" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="v-tags">Теги</Label>
              <Input id="v-tags" value={values.tags} onChange={set("tags")} placeholder="environment, writing" />
              <p className="text-xs text-muted-foreground">Через запятую</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-notes">Заметки</Label>
              <Textarea id="v-notes" value={values.notes} onChange={set("notes")} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Отмена
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {item ? "Сохранить" : "Добавить в словарь"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
