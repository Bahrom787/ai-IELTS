"use client";

import { Brain, CalendarRange, Loader2, Sparkles, Wand2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { SKILL_META } from "@/components/blocks/skill-meta";
import { BandSelect, ExamTypePicker } from "@/components/profile/profile-form";
import { useAuth } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { post } from "@/lib/api";
import { toISODate } from "@/lib/study/dates";
import { ALL_SKILLS } from "@/lib/study/plan";
import { useApiData } from "@/lib/study/use-api-data";
import type { AIStatus, Module, Skill, StudyPlan } from "@/lib/types";
import { cn, SKILL_LABELS } from "@/lib/utils";

const HOURS_PRESETS = [3, 5, 8, 12, 15];

const AI_STEPS = ["Анализируем ваши результаты", "Распределяем нагрузку по неделям", "Подбираем задания под слабые места", "Формулируем советы"];

function GeneratingState({ useAi }: { useAi: boolean }) {
  const [step, setStep] = React.useState(0);
  React.useEffect(() => {
    const t = setInterval(() => setStep((s) => (s + 1) % AI_STEPS.length), 3500);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex flex-col items-center py-12 text-center" role="status" aria-live="polite">
      <div className="relative">
        <div className="absolute inset-0 animate-ping rounded-3xl bg-primary/20" />
        <div className="relative grid size-20 place-items-center rounded-3xl bg-gradient-to-br from-primary to-[oklch(0.55_0.2_300)] text-primary-foreground shadow-xl shadow-primary/30">
          {useAi ? <Brain className="size-9" /> : <CalendarRange className="size-9" />}
        </div>
      </div>
      <h3 className="mt-8 font-serif text-2xl font-semibold">{useAi ? "ИИ составляет ваш план" : "Составляем план"}</h3>
      <p className="mt-2 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        {AI_STEPS[step]}…
      </p>
      {useAi && <p className="mt-4 max-w-sm text-xs text-muted-foreground">Обычно это занимает до 30 секунд. Не закрывайте страницу.</p>}
      <div className="mt-6 h-1.5 w-64 overflow-hidden rounded-full bg-secondary">
        <div className="h-full w-1/3 animate-[plan-progress_1.6s_ease-in-out_infinite] rounded-full bg-primary" />
      </div>
      <style>{`@keyframes plan-progress { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }`}</style>
    </div>
  );
}

/** Form that creates (or re-creates) the personal study plan. */
export function PlanGenerator({ onCreated, onCancel, regenerate = false }: { onCreated: (plan: StudyPlan) => void; onCancel?: () => void; regenerate?: boolean }) {
  const { user } = useAuth();
  const ai = useApiData<AIStatus>("/ai/status");
  const aiAvailable = ai.data ? ai.data.configured : true;

  const [targetBand, setTargetBand] = React.useState(user?.target_band != null ? user.target_band.toFixed(1) : "6.5");
  const [examDate, setExamDate] = React.useState(user?.exam_date ?? "");
  const [examType, setExamType] = React.useState<Module>(user?.exam_type ?? "academic");
  const [hours, setHours] = React.useState(8);
  const [focus, setFocus] = React.useState<Skill[]>(["writing", "speaking"]);
  const [useAiPref, setUseAi] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const useAi = useAiPref && aiAvailable;
  const today = toISODate(new Date());

  function toggleSkill(s: Skill, on: boolean) {
    setFocus((f) => (on ? [...new Set([...f, s])] : f.filter((x) => x !== s)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (hours < 1 || hours > 60) {
      toast.error("Укажите от 1 до 60 часов в неделю");
      return;
    }
    setBusy(true);
    try {
      const plan = await post<StudyPlan>("/study-plan/generate", {
        target_band: Number(targetBand),
        exam_date: examDate || null,
        exam_type: examType,
        hours_per_week: hours,
        focus_skills: focus,
        use_ai: useAi,
      });
      toast.success(plan.source === "ai" ? "ИИ составил персональный план" : "План подготовки готов");
      onCreated(plan);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось составить план");
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      {busy ? (
        <GeneratingState useAi={useAi} />
      ) : (
        <>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-primary/20 to-chart-2/10 text-primary">
                <Wand2 className="size-5" />
              </span>
              <div>
                <CardTitle className="font-serif text-xl">{regenerate ? "Пересоздать план" : "Составим план подготовки"}</CardTitle>
                <CardDescription>Расскажите о цели и свободном времени — мы распределим задания по неделям и дням.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="grid gap-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="g-band">Целевой балл</Label>
                  <BandSelect id="g-band" value={targetBand} onChange={setTargetBand} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="g-date">Дата экзамена</Label>
                  <Input id="g-date" type="date" min={examDate && examDate < today ? undefined : today} value={examDate} onChange={(e) => setExamDate(e.target.value)} className="h-10" />
                  <p className="text-xs text-muted-foreground">Необязательно, но с датой план точнее распределит нагрузку.</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Модуль</Label>
                <ExamTypePicker value={examType} onChange={setExamType} idPrefix="g-exam" />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="g-hours">Часов в неделю</Label>
                  <span className="font-serif text-xl font-semibold tabular-nums">{hours}</span>
                </div>
                <input
                  id="g-hours"
                  type="range"
                  min={1}
                  max={30}
                  step={1}
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="w-full accent-[var(--primary)]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {HOURS_PRESETS.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHours(h)}
                      className={cn("rounded-full border px-3 py-1 text-xs transition-colors", hours === h ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
                    >
                      {h} ч
                    </button>
                  ))}
                </div>
              </div>
              <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-medium">На чём сделать акцент</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ALL_SKILLS.map((s) => {
                    const meta = SKILL_META[s];
                    const checked = focus.includes(s);
                    return (
                      <label
                        key={s}
                        htmlFor={`g-skill-${s}`}
                        className={cn("flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 transition-colors", checked ? "border-primary bg-primary/5" : "hover:bg-accent/50")}
                      >
                        <Checkbox id={`g-skill-${s}`} checked={checked} onCheckedChange={(c) => toggleSkill(s, c === true)} />
                        <meta.icon className={cn("size-4", meta.tone)} />
                        <span className="text-sm font-medium">{SKILL_LABELS[s]}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className={cn("flex items-start justify-between gap-4 rounded-xl border p-4", useAi && "border-primary/30 bg-primary/5")}>
                <div>
                  <Label htmlFor="g-ai" className="flex items-center gap-2">
                    <Sparkles className="size-4 text-primary" />
                    Персонализировать с ИИ
                  </Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {aiAvailable
                      ? "ИИ учтёт ваши результаты и слабые места. Без ИИ план составляется по встроенным правилам."
                      : "ИИ сейчас не настроен — будет составлен базовый план по встроенным правилам."}
                  </p>
                </div>
                <Switch id="g-ai" checked={useAi} disabled={!aiAvailable} onCheckedChange={setUseAi} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="lg">
                  <Wand2 />
                  {regenerate ? "Пересоздать план" : "Составить план"}
                </Button>
                {onCancel && (
                  <Button type="button" variant="ghost" size="lg" onClick={onCancel}>
                    Отмена
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </>
      )}
    </Card>
  );
}
