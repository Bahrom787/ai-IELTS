"use client";

import { Loader2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { patch } from "@/lib/api";
import { BAND_OPTIONS } from "@/lib/study/plan";
import { toISODate } from "@/lib/study/dates";
import type { Module, User } from "@/lib/types";
import { cn } from "@/lib/utils";

const LANGUAGES = ["Русский", "Узбекский", "Казахский", "Украинский", "Кыргызский", "Таджикский", "Азербайджанский", "Армянский", "Грузинский", "Белорусский"];

export type ProfileValues = {
  name: string;
  exam_type: Module;
  target_band: string; // "" = not set
  exam_date: string; // "" = not set
  native_language: string;
};

export function profileValuesFromUser(u: User): ProfileValues {
  return {
    name: u.name,
    exam_type: u.exam_type,
    target_band: u.target_band != null ? u.target_band.toFixed(1) : "",
    exam_date: u.exam_date ?? "",
    native_language: u.native_language ?? "",
  };
}

export function ExamTypePicker({ value, onChange, idPrefix = "exam" }: { value: Module; onChange: (m: Module) => void; idPrefix?: string }) {
  const opts: { value: Module; title: string; text: string }[] = [
    { value: "academic", title: "Academic", text: "Для учёбы в университете" },
    { value: "general", title: "General Training", text: "Для работы и иммиграции" },
  ];
  return (
    <div role="radiogroup" aria-label="Модуль экзамена" className="grid grid-cols-2 gap-2">
      {opts.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            id={`${idPrefix}-${o.value}`}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-xl border bg-card p-3 text-left transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30",
              active ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:border-primary/40",
            )}
          >
            <div className="text-sm font-semibold">{o.title}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">{o.text}</div>
          </button>
        );
      })}
    </div>
  );
}

export function BandSelect({ value, onChange, id, placeholder = "Выберите балл" }: { value: string; onChange: (v: string) => void; id?: string; placeholder?: string }) {
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger id={id} className="h-10">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {BAND_OPTIONS.map((b) => (
          <SelectItem key={b} value={b.toFixed(1)}>
            {b.toFixed(1)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Profile form shared by onboarding and settings. PATCHes /api/auth/me and updates the auth context.
 */
export function ProfileForm({
  user,
  showName = true,
  submitLabel = "Сохранить",
  onSaved,
  secondaryAction,
  className,
}: {
  user: User;
  showName?: boolean;
  submitLabel?: string;
  onSaved?: (u: User) => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}) {
  const { setUser } = useAuth();
  const [values, setValues] = React.useState<ProfileValues>(() => profileValuesFromUser(user));
  const [busy, setBusy] = React.useState(false);
  const [nameError, setNameError] = React.useState<string | null>(null);
  const today = toISODate(new Date());

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (showName && !values.name.trim()) {
      setNameError("Введите имя");
      return;
    }
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        exam_type: values.exam_type,
        target_band: values.target_band ? Number(values.target_band) : null,
        exam_date: values.exam_date || null,
        native_language: values.native_language.trim() || null,
      };
      if (showName) body.name = values.name.trim();
      const u = await patch<User>("/auth/me", body);
      setUser(u);
      toast.success("Профиль сохранён");
      onSaved?.(u);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось сохранить профиль");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className={cn("grid gap-5", className)}>
      {showName && (
        <div className="space-y-1.5">
          <Label htmlFor="pf-name">Имя</Label>
          <Input
            id="pf-name"
            value={values.name}
            onChange={(e) => {
              setValues((v) => ({ ...v, name: e.target.value }));
              setNameError(null);
            }}
            aria-invalid={!!nameError}
            className="h-10"
          />
          {nameError && <p className="text-xs font-medium text-destructive">{nameError}</p>}
        </div>
      )}
      <div className="space-y-1.5">
        <Label>Модуль экзамена</Label>
        <ExamTypePicker value={values.exam_type} onChange={(m) => setValues((v) => ({ ...v, exam_type: m }))} />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="pf-band">Целевой балл</Label>
          <BandSelect id="pf-band" value={values.target_band} onChange={(b) => setValues((v) => ({ ...v, target_band: b }))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-date">Дата экзамена</Label>
          <Input
            id="pf-date"
            type="date"
            min={values.exam_date && values.exam_date < today ? undefined : today}
            value={values.exam_date}
            onChange={(e) => setValues((v) => ({ ...v, exam_date: e.target.value }))}
            className="h-10"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pf-lang">Родной язык</Label>
          <Input
            id="pf-lang"
            list="pf-lang-list"
            placeholder="Например, русский"
            value={values.native_language}
            onChange={(e) => setValues((v) => ({ ...v, native_language: e.target.value }))}
            className="h-10"
          />
          <datalist id="pf-lang-list">
            {LANGUAGES.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {submitLabel}
        </Button>
        {secondaryAction}
      </div>
    </form>
  );
}
