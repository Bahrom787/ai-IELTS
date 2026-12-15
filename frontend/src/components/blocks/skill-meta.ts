import { BookOpenText, ClipboardList, Headphones, Layers, Mic, PenLine, RotateCcw, type LucideIcon } from "lucide-react";

import type { AttemptKind, AttemptStatus, PlanTask } from "@/lib/types";

export const SKILL_META: Record<AttemptKind | "vocabulary" | "review", { icon: LucideIcon; href: string; tone: string; soft: string }> = {
  listening: { icon: Headphones, href: "/listening", tone: "text-chart-2", soft: "bg-chart-2/12 text-chart-2" },
  reading: { icon: BookOpenText, href: "/reading", tone: "text-chart-1", soft: "bg-chart-1/12 text-chart-1" },
  writing: { icon: PenLine, href: "/writing", tone: "text-highlight-foreground dark:text-highlight", soft: "bg-highlight/20 text-highlight-foreground dark:text-highlight" },
  speaking: { icon: Mic, href: "/speaking", tone: "text-chart-4", soft: "bg-chart-4/12 text-chart-4" },
  mock: { icon: ClipboardList, href: "/mock-exams", tone: "text-primary", soft: "bg-primary/12 text-primary" },
  vocabulary: { icon: Layers, href: "/flashcards", tone: "text-success", soft: "bg-success/12 text-success" },
  review: { icon: RotateCcw, href: "/progress", tone: "text-muted-foreground", soft: "bg-muted text-muted-foreground" },
};

export function planTaskMeta(skill: PlanTask["skill"]) {
  return SKILL_META[skill];
}

export const STATUS_LABELS: Record<AttemptStatus, { label: string; variant: "secondary" | "warning" | "success" | "destructive" }> = {
  in_progress: { label: "В процессе", variant: "secondary" },
  evaluating: { label: "Проверяется", variant: "warning" },
  completed: { label: "Завершено", variant: "success" },
  failed: { label: "Ошибка", variant: "destructive" },
};
