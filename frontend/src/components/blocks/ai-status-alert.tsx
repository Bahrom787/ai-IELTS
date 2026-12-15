"use client";

import { Sparkles } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { AIStatus } from "@/lib/types";
import { useApiData } from "@/lib/study/use-api-data";

/** Shows a warning when the AI provider is not configured on the server. Renders nothing otherwise. */
export function AIStatusAlert({ feature = "ИИ-функции" }: { feature?: string }) {
  const { data } = useApiData<AIStatus>("/ai/status");
  if (!data || data.configured) return null;
  return (
    <Alert variant="warning">
      <Sparkles />
      <AlertTitle>ИИ сейчас недоступен</AlertTitle>
      <AlertDescription>
        {feature} не будут работать, пока администратор не настроит подключение к OpenRouter.
        {data.error ? <span className="text-xs opacity-80">Подробности: {data.error}</span> : null}
      </AlertDescription>
    </Alert>
  );
}
