"use client";

import * as React from "react";

import { get } from "@/lib/api";
import type { Attempt } from "@/lib/types";

/** Polls GET /api/attempts/{id} every `intervalMs` while `active`; calls onUpdate with each result. */
export function usePollAttempt(id: string | null, active: boolean, onUpdate: (a: Attempt) => void, intervalMs = 3000) {
  const cb = React.useRef(onUpdate);
  React.useEffect(() => {
    cb.current = onUpdate;
  }, [onUpdate]);

  React.useEffect(() => {
    if (!id || !active) return;
    let stopped = false;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const a = await get<Attempt>(`/attempts/${id}`);
        if (stopped) return;
        cb.current(a);
        if (a.status === "evaluating") timer = window.setTimeout(tick, intervalMs);
      } catch {
        if (!stopped) timer = window.setTimeout(tick, intervalMs * 2);
      }
    };
    timer = window.setTimeout(tick, intervalMs);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [id, active, intervalMs]);
}
