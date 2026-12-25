"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AsyncState<T> =
  | { status: "loading"; data: undefined; error: undefined; isFetching: true }
  | { status: "success"; data: T; error: undefined; isFetching: boolean }
  | { status: "error"; data: undefined; error: unknown; isFetching: false };

/**
 * Loads data when `deps` change and aborts the previous request, so a slow
 * response can never overwrite a newer one. Existing data stays visible while
 * a refetch is running (isFetching) to avoid layout jumps while filtering.
 */
export function useAsyncData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({
    status: "loading",
    data: undefined,
    error: undefined,
    isFetching: true,
  });
  const [nonce, setNonce] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const controller = new AbortController();

    setState((previous) =>
      previous.status === "success"
        ? { ...previous, isFetching: true }
        : { status: "loading", data: undefined, error: undefined, isFetching: true },
    );

    loadRef
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ status: "success", data, error: undefined, isFetching: false });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", data: undefined, error, isFetching: false });
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { ...state, reload } as AsyncState<T> & { reload: () => void };
}
