"use client";

import * as React from "react";
import { toast } from "sonner";

import { patch } from "@/lib/api";
import { setTaskDone } from "@/lib/study/plan";
import type { StudyPlan } from "@/lib/types";

/** Optimistic toggle of a plan task; reverts and toasts on error. */
export function usePlanToggle(mutate: (updater: (prev: StudyPlan | null | undefined) => StudyPlan | null) => void) {
  return React.useCallback(
    async (taskId: string, done: boolean) => {
      mutate((prev) => (prev ? setTaskDone(prev, taskId, done) : null));
      try {
        const next = await patch<StudyPlan>(`/study-plan/tasks/${taskId}`, { done });
        mutate(() => next);
      } catch (err) {
        mutate((prev) => (prev ? setTaskDone(prev, taskId, !done) : null));
        toast.error(err instanceof Error ? err.message : "Не удалось обновить задачу");
      }
    },
    [mutate],
  );
}
