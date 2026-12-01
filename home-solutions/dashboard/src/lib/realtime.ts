import { useEffect, useRef } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type ChangeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

let channelSeq = 0;

/**
 * Subscribe to Postgres changes on one table (Supabase Realtime; RLS applies to what arrives).
 *
 *   useRealtime("quotes", { filter: branchRealtimeFilter(scope) }, (p) => qc.invalidateQueries({ queryKey: ["quotes"] }));
 *
 * - `filter` uses Realtime syntax: "column=eq.value" (one filter per subscription).
 * - Pass `enabled: false` to pause. The channel is removed on unmount / when table or filter change.
 * - onChange may change every render; the latest one is always called (no resubscribe).
 */
export function useRealtime<T extends Record<string, unknown> = Record<string, unknown>>(
  table: string,
  opts: { filter?: string; event?: ChangeEvent; schema?: string; enabled?: boolean } = {},
  onChange: (payload: RealtimePostgresChangesPayload<T>) => void
) {
  const { filter, event = "*", schema = "public", enabled = true } = opts;
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; });

  useEffect(() => {
    if (!enabled) return;
    const name = `rt:${schema}:${table}:${filter ?? "all"}:${++channelSeq}`;
    const channel = supabase
      .channel(name)
      .on(
        "postgres_changes" as never,
        { event, schema, table, ...(filter ? { filter } : {}) },
        (payload: RealtimePostgresChangesPayload<T>) => cb.current(payload)
      )
      .subscribe();
    // removeChannel() in realtime-js 2.11 can drop every channel; unsubscribe() removes only this topic.
    return () => { void channel.unsubscribe(); };
  }, [table, filter, event, schema, enabled]);
}
