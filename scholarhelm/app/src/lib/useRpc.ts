// Loads data from one server function, with loading, error and retry.
// After 10 seconds with no answer it gives up and shows an error with
// "Try again" (design guide: skeletons for up to 10 seconds, never a
// spinner-only screen).
import { useCallback, useEffect, useRef, useState } from 'react';
import { friendlyError, supabase } from './supabase';

export interface RpcState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

export const TIMEOUT_MS = 10_000;

export function useRpc<T>(fn: string | null, args: Record<string, unknown> = {}): RpcState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(fn));
  const [tick, setTick] = useState(0);
  const argsKey = JSON.stringify(args);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  useEffect(() => {
    if (!fn) return;
    let done = false;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      if (!done && live.current) {
        done = true;
        setLoading(false);
        setError("This is taking too long. Check your signal and try again.");
      }
    }, TIMEOUT_MS);
    supabase
      .rpc(fn, JSON.parse(argsKey) as Record<string, unknown>)
      .then(({ data: d, error: e }) => {
        if (done || !live.current) return;
        done = true;
        window.clearTimeout(timer);
        if (e) setError(friendlyError(e));
        else setData(d as T);
        setLoading(false);
      });
    return () => {
      done = true;
      window.clearTimeout(timer);
    };
  }, [fn, argsKey, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}
