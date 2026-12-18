import { useCallback, useEffect, useState } from 'react';

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string; /** Runs the task again. */ retry: () => void }
  | { status: 'ready'; data: T };

/** Runs `task` on mount (and again on `retry()`); the result drives loading, error and ready UI. */
export function useAsync<T>(task: () => Promise<T>): AsyncState<T> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ attempt: number; value: Exclude<AsyncState<T>, { status: 'loading' }> } | null>(null);
  const retry = useCallback(() => {
    setState(null);
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    let alive = true;
    task().then(
      (data) => alive && setState({ attempt, value: { status: 'ready', data } }),
      (error: unknown) =>
        alive && setState({ attempt, value: { status: 'error', error: error instanceof Error ? error.message : String(error), retry } }),
    );
    return () => {
      alive = false;
    };
    // the task is meant to run once per attempt; callers pass a fresh function on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  return state && state.attempt === attempt ? state.value : { status: 'loading' };
}
