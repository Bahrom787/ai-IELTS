"use client";

import * as React from "react";

import { get } from "@/lib/api";

type State<T> = { key: string | null; data: T | undefined; error: string | null };

/**
 * GET a JSON resource from the backend with loading/error state.
 * Pass `null` as the path to skip. `reload()` refetches (keeps showing old data meanwhile),
 * `mutate()` changes the cached value locally (optimistic updates).
 */
export function useApiData<T>(path: string | null) {
  const [nonce, setNonce] = React.useState(0);
  const [state, setState] = React.useState<State<T>>({ key: null, data: undefined, error: null });
  const key = path ? `${path}#${nonce}` : null;

  React.useEffect(() => {
    if (!path || !key) return;
    let cancelled = false;
    get<T>(path).then(
      (data) => {
        if (!cancelled) setState({ key, data, error: null });
      },
      (e: unknown) => {
        if (!cancelled) setState((s) => ({ key, data: s.data, error: e instanceof Error ? e.message : "Ошибка загрузки" }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const reload = React.useCallback(() => setNonce((n) => n + 1), []);
  const mutate = React.useCallback((updater: T | ((prev: T | undefined) => T)) => {
    setState((s) => ({ ...s, data: typeof updater === "function" ? (updater as (p: T | undefined) => T)(s.data) : updater }));
  }, []);

  const loading = key !== null && state.key !== key;
  return {
    data: state.data,
    error: loading ? null : state.error,
    /** true only for the very first load (no data yet) */
    initialLoading: loading && state.data === undefined,
    loading,
    reload,
    mutate,
  };
}
