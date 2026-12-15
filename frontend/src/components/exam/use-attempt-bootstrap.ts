"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { get, post } from "@/lib/api";
import type { Attempt, AttemptMode, Skill } from "@/lib/types";

import { readStoredElapsed } from "./exam-timer";
import { errorText } from "./use-api";

export const elapsedKey = (attemptId: string) => `ielts-elapsed-${attemptId}`;

/**
 * Shared start-up logic for every skill runner.
 * Reads ?mode=practice|exam, ?mock=<mock attempt id>, ?attempt=<id to resume> once,
 * loads the content (and the attempt when resuming) and creates the attempt on start().
 */
export function useAttemptBootstrap<C>(kind: Skill, contentId: string) {
  const sp = useSearchParams();
  const router = useRouter();
  const [init] = React.useState(() => {
    const mock = sp.get("mock");
    return {
      attemptId: sp.get("attempt"),
      mockId: mock,
      mode: (sp.get("mode") === "exam" || mock ? "exam" : "practice") as AttemptMode,
    };
  });
  const [mode, setMode] = React.useState<AttemptMode>(init.mode);
  const [mockId, setMockId] = React.useState<string | null>(init.mockId);
  const [content, setContent] = React.useState<C | null>(null);
  const [attempt, setAttempt] = React.useState<Attempt | null>(null);
  const [initialElapsed, setInitialElapsed] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  const [starting, setStarting] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [c, a] = await Promise.all([
          get<C>(`/content/${kind}/${contentId}`),
          init.attemptId ? get<Attempt>(`/attempts/${init.attemptId}`) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (a && (a.kind !== kind || a.content_id !== contentId)) {
          setError("Эта попытка относится к другому заданию.");
          return;
        }
        if (a && a.status !== "in_progress") {
          router.replace(`/results/${a.id}`);
          return;
        }
        setContent(c);
        if (a) {
          setAttempt(a);
          setMode(a.mode);
          if (a.parent_id) setMockId(a.parent_id);
          setInitialElapsed(readStoredElapsed(elapsedKey(a.id)));
        }
        setReady(true);
      } catch (e) {
        if (!cancelled) setError(errorText(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind, contentId, init.attemptId, router]);

  const start = React.useCallback(async () => {
    setStarting(true);
    try {
      const body: Record<string, unknown> = { kind, content_id: contentId, mode: mockId ? "exam" : mode };
      if (mockId) body.parent_id = mockId;
      const a = await post<Attempt>("/attempts", body);
      setAttempt(a);
      setMode(a.mode);
      setInitialElapsed(0);
      const q = new URLSearchParams({ attempt: a.id });
      if (mockId) q.set("mock", mockId);
      window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
      return a;
    } catch (e) {
      toast.error("Не удалось начать попытку", { description: errorText(e) });
      return null;
    } finally {
      setStarting(false);
    }
  }, [kind, contentId, mode, mockId]);

  /** Back to the intro screen for a fresh attempt of the same content. */
  const reset = React.useCallback(() => {
    setAttempt(null);
    setInitialElapsed(0);
    const q = new URLSearchParams({ mode });
    if (mockId) q.set("mock", mockId);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [mode, mockId]);

  const phase: "error" | "loading" | "intro" | "running" = error ? "error" : !ready ? "loading" : attempt ? "running" : "intro";

  return { phase, content, attempt, setAttempt, mode, setMode, mockId, start, reset, starting, error, initialElapsed };
}
