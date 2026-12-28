"use client";

import { Sparkles, TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { AIStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

import { useApi } from "./use-api";

/** GET /api/ai/status. `configured` is null while loading or when the status could not be read. */
export function useAiStatus() {
  const { data, error, loading } = useApi<AIStatus>("/ai/status");
  return { status: data ?? null, configured: data ? data.configured : null, loading, error };
}

/** Warning shown before writing/speaking when the AI evaluator is not configured. */
export function AiStatusNotice({ what = "текст", className, speech = false }: { what?: string; className?: string; speech?: boolean }) {
  const { status } = useAiStatus();
  if (!status) return null;
  if (!status.configured) {
    return (
      <Alert variant="warning" className={className}>
        <TriangleAlert />
        <AlertTitle>ИИ-проверка сейчас не настроена</AlertTitle>
        <AlertDescription>
          Вы можете выполнить задание — {what} сохранится, но оценка не будет получена, пока администратор не подключит ИИ. Проверку можно будет запустить повторно из истории
          результатов.
          {status.error && <span className="mt-1 block text-xs text-muted-foreground">{status.error}</span>}
        </AlertDescription>
      </Alert>
    );
  }
  if (speech && status.audio_error) {
    return (
      <Alert variant="warning" className={className}>
        <TriangleAlert />
        <AlertTitle>Распознавание речи не работает</AlertTitle>
        <AlertDescription>{status.audio_error}</AlertDescription>
      </Alert>
    );
  }
  return (
    <p className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <Sparkles className="size-3.5 text-primary" /> Оценку выставит ИИ ({status.text_model}). Это приблизительная оценка, а не официальный балл IELTS.
    </p>
  );
}
