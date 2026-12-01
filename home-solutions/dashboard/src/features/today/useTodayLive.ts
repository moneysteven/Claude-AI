import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { branchRealtimeFilter, type BranchScope } from "@/lib/branches";
import { todayKeys } from "./api";

/** Tables in the supabase_realtime publication that change a Today number or the feed. */
const TABLES = ["quotes", "site_visit_requests", "site_visits", "jobs", "payments", "sales"] as const;

export type LiveStatus = "connecting" | "live" | "offline";

let seq = 0;

/**
 * One Realtime channel for the whole Today screen (RLS applies to what arrives), scoped to the
 * branch switcher with the same filter as branchRealtimeFilter(). Any change refetches the summary
 * and the feed (debounced, because one website quote emits a quote + line + subtotal event in a burst).
 * Returns the connection status for the "Live" pill.
 */
export function useTodayLive(scope: BranchScope, enabled: boolean): LiveStatus {
  const qc = useQueryClient();
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    setStatus("connecting");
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
      if (s === "SUBSCRIBED") {
        setStatus("live");
        refresh(); // catch anything that arrived while (re)connecting
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") setStatus("offline");
    });
    return () => {
      window.clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [scope, enabled, qc]);

  return status;
}
