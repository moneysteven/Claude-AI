import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { branchRealtimeFilter, type BranchScope } from "@/lib/branches";
import { todayKeys } from "./api";

/** Tables in the supabase_realtime publication that change a Today number or the feed. */
const TABLES = ["quotes", "site_visit_requests", "site_visits", "jobs", "payments", "sales"] as const;

/** connecting: first join · live: joined · reconnecting: lost and retrying · offline: the device has no network. */
export type LiveStatus = "connecting" | "live" | "reconnecting" | "offline";

const BACKOFF_MS = [500, 1000, 2000, 5000, 10000];
const WATCHDOG_MS = 1500;
let seq = 0;

const isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

/**
 * One Realtime channel for the whole Today screen (RLS applies to what arrives), scoped to the
 * branch switcher with the same filter as branchRealtimeFilter(). Any change refetches the summary
 * and the feed (debounced, because one website quote emits a quote + line + subtotal event in a burst).
 *
 * Self-healing: the channel is rebuilt (with backoff) when it errors, times out or closes, when the
 * socket was disconnected underneath it (e.g. by another screen's supabase.removeChannel(), which in
 * realtime-js 2.11 drops every channel and disconnects), and when the browser comes back online.
 * Cleanup uses channel.unsubscribe() (removes only this topic), never supabase.removeChannel().
 * Returns the status for the "Live" pill.
 */
export function useTodayLive(scope: BranchScope, enabled: boolean): LiveStatus {
  const qc = useQueryClient();
  const [status, setStatus] = useState<LiveStatus>(() => (isOnline() ? "connecting" : "offline"));
  const [attempt, setAttempt] = useState(0);
  const failures = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  // A new scope is a fresh start, not a retry.
  useEffect(() => { failures.current = 0; }, [scope]);

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let retryTimer: number | undefined;

    const lost = () => setStatus(isOnline() ? "reconnecting" : "offline");
    const retry = (delay?: number) => {
      if (disposed) return;
      window.clearTimeout(retryTimer);
      const wait = delay ?? BACKOFF_MS[Math.min(failures.current, BACKOFF_MS.length - 1)];
      failures.current += 1;
      retryTimer = window.setTimeout(() => { if (!disposed) setAttempt((a) => a + 1); }, wait);
    };

    if (!isOnline()) setStatus("offline");
    else setStatus(attempt === 0 || failures.current === 0 ? "connecting" : "reconnecting");

    const filter = branchRealtimeFilter(scope);
    const refresh = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        void qc.invalidateQueries({ queryKey: todayKeys.all });
        void qc.invalidateQueries({ queryKey: todayKeys.allActivity });
      }, 80);
    };
    let channel = supabase.channel(`today:${scope}:${++seq}`);
    for (const table of TABLES) {
      channel = channel.on("postgres_changes" as never, { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, refresh);
    }
    channel.subscribe((s) => {
      if (disposed) return; // our own unsubscribe() fires CLOSED: ignore it
      if (s === "SUBSCRIBED") {
        failures.current = 0;
        setStatus("live");
        refresh(); // catch anything that arrived while (re)connecting
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
        lost();
        if (isOnline()) retry();
      }
    });

    // The socket can be torn down silently (disconnect() calls channel.teardown(), which fires no
    // callback; another screen's supabase.removeChannel() does exactly that), so check that this
    // channel is joined on a live socket. Two unhealthy checks in a row (so a normal first join is
    // never interrupted) rebuild the channel.
    let unhealthy = 0;
    const watchdog = window.setInterval(() => {
      if (disposed) return;
      if (!isOnline()) { setStatus("offline"); return; }
      const healthy = supabase.realtime.isConnected() && String(channel.state) === "joined";
      unhealthy = healthy ? 0 : unhealthy + 1;
      if (unhealthy >= 2) { unhealthy = 0; lost(); retry(0); }
    }, WATCHDOG_MS);

    const onOffline = () => { if (!disposed) setStatus("offline"); };
    const onOnline = () => { if (!disposed) { setStatus("reconnecting"); failures.current = 0; retry(0); } };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    return () => {
      disposed = true;
      window.clearTimeout(timer.current);
      window.clearTimeout(retryTimer);
      window.clearInterval(watchdog);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      void channel.unsubscribe();
    };
  }, [scope, enabled, qc, attempt]);

  return status;
}
