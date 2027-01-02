// Loads data from one server function, with loading, error and retry.
// After 10 seconds with no answer it gives up and shows an error with
// "Try again" (design guide: skeletons for up to 10 seconds, never a
// spinner-only screen).
import { useCallback, useEffect, useRef, useState } from 'react';
import { friendlyError, supabase } from './supabase';
import { isNetworkError, readCache, writeCache } from './offlineCache';

export interface RpcState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
  /** When the data shown is a saved copy (no signal), the time it was saved. */
  savedAt: number | null;
}

export const TIMEOUT_MS = 10_000;

export function useRpc<T>(fn: string | null, args: Record<string, unknown> = {}): RpcState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(fn));
  const [tick, setTick] = useState(0);
  const [savedAt, setSavedAt] = useState<number | null>(null);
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
    const savedP = readCache<T>(fn, argsKey);
    // Fall back to the saved copy when the signal is gone.
    const offline = (message: string) => {
      setError(message);
      void savedP.then((saved) => {
        if (saved && live.current) {
          setData(saved.data);
          setSavedAt(saved.at);
        }
      });
    };
    const timer = window.setTimeout(() => {
      if (!done && live.current) {
        done = true;
        setLoading(false);
        offline("This is taking too long. Check your signal and try again.");
      }
    }, TIMEOUT_MS);
    supabase
      .rpc(fn, JSON.parse(argsKey) as Record<string, unknown>)
      .then(({ data: d, error: e }) => {
        if (done || !live.current) return;
        done = true;
        window.clearTimeout(timer);
        if (e) {
          if (isNetworkError(e.message)) offline(friendlyError(e));
          else setError(friendlyError(e));
        } else {
          setData(d as T);
          setSavedAt(null);
          void writeCache(fn, argsKey, d);
        }
        setLoading(false);
      }, (err: unknown) => {
        if (done || !live.current) return;
        done = true;
        window.clearTimeout(timer);
        offline(friendlyError(err));
        setLoading(false);
      });
    return () => {
      done = true;
      window.clearTimeout(timer);
    };
  }, [fn, argsKey, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  // Master fix Checkpoint 3: pull to refresh on Home asks every card on the screen to load again.
  useEffect(() => {
    window.addEventListener(REFRESH_EVENT, reload);
    return () => window.removeEventListener(REFRESH_EVENT, reload);
  }, [reload]);
  return { data, error, loading, reload, savedAt };
}

/** The screen-wide refresh (pull to refresh): every loader on the screen fetches again. */
export const REFRESH_EVENT = 'sh-refresh-screen';
export function refreshScreen(): void {
  window.dispatchEvent(new Event(REFRESH_EVENT));
}
