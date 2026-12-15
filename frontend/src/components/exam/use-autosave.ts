"use client";

import * as React from "react";

import { put } from "@/lib/api";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Autosaves `answers` to PUT /api/attempts/{id}/answers every `intervalMs` when they changed.
 * `flush()` saves immediately (e.g. on section change). On page hide it sends a keepalive request.
 */
export function useAutosave(attemptId: string | null, answers: unknown, { enabled = true, intervalMs = 10_000 } = {}) {
  const [status, setStatus] = React.useState<SaveStatus>("idle");
  const [savedAt, setSavedAt] = React.useState<Date | null>(null);
  const latest = React.useRef<string>(JSON.stringify(answers));
  const lastSaved = React.useRef<string>(JSON.stringify(answers));
  const inflight = React.useRef<Promise<void> | null>(null);
  const enabledRef = React.useRef(enabled);

  React.useEffect(() => {
    latest.current = JSON.stringify(answers);
  }, [answers]);

  React.useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const flush = React.useCallback(async (): Promise<void> => {
    if (!attemptId || !enabledRef.current) return;
    if (inflight.current) await inflight.current.catch(() => undefined);
    const body = latest.current;
    if (body === lastSaved.current) return;
    setStatus("saving");
    const p = put(`/attempts/${attemptId}/answers`, { answers: JSON.parse(body) as unknown }).then(
      () => {
        lastSaved.current = body;
        setStatus("saved");
        setSavedAt(new Date());
      },
      () => {
        setStatus("error");
      },
    );
    inflight.current = p;
    await p;
    inflight.current = null;
  }, [attemptId]);

  React.useEffect(() => {
    if (!attemptId || !enabled) return;
    const id = window.setInterval(() => void flush(), intervalMs);
    const onHide = () => {
      if (!enabledRef.current || latest.current === lastSaved.current) return;
      try {
        void fetch(`/api/attempts/${attemptId}/answers`, {
          method: "PUT",
          keepalive: true,
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ answers: JSON.parse(latest.current) as unknown }),
        });
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pagehide", onHide);
    };
  }, [attemptId, enabled, intervalMs, flush]);

  return { status, savedAt, flush };
}
