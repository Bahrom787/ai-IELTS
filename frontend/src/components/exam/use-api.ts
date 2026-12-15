"use client";

import * as React from "react";

import { ApiError, get } from "@/lib/api";

export function errorText(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message || "Неизвестная ошибка";
  return "Неизвестная ошибка";
}

type QueryState<T> = { key: string | null; data?: T; error?: string };

/**
 * Minimal GET hook. `path` null disables the request. Loading is derived from whether the
 * stored result belongs to the current key, so no synchronous setState runs inside effects.
 */
export function useApi<T>(path: string | null) {
  const [nonce, setNonce] = React.useState(0);
  const [state, setState] = React.useState<QueryState<T>>({ key: null });
  const key = path ? `${path}#${nonce}` : null;

  React.useEffect(() => {
    if (!path || !key) return;
    let cancelled = false;
    get<T>(path).then(
      (data) => {
        if (!cancelled) setState({ key, data });
      },
      (e: unknown) => {
        if (!cancelled) setState({ key, error: errorText(e) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const current = state.key === key;
  const reload = React.useCallback(() => setNonce((n) => n + 1), []);
  const mutate = React.useCallback((data: T) => setState((s) => ({ ...s, data })), []);
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: !!path && !current,
    reload,
    mutate,
  };
}
