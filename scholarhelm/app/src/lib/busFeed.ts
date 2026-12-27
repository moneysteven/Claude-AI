// Live bus positions for the Live Map (Checkpoint 4, 27 December 2026).
//
// The owner: "Stream updates to the app with Supabase Realtime; fall back
// to polling if Realtime is unavailable." Realtime sends a change to the
// bus_positions table only to people that table's read rule allows: the
// bus's own school (owner decision, 27 December 2026: "Own school's buses").
// If the channel does not open within 8 seconds, or drops, the map asks the
// server again every 10 seconds instead. The live-updates library is
// downloaded only when the map opens, so other screens stay small.
import { supabase, supabaseAnon, supabaseBase } from './supabase';

export interface PositionRow {
  bus_id: string;
  school_id: string;
  route_id: string | null;
  lat: number;
  lng: number;
  heading: number | null;
  speed: number | null;
  updated_at: string;
  source: 'tracker' | 'demo';
}

export type FeedMode = 'connecting' | 'live' | 'polling';

export const POLL_MS = 10_000;
const OPEN_WITHIN_MS = 8_000;

/** Start listening. Returns a function that stops everything. */
export function startBusFeed(
  school: string,
  onRow: (row: PositionRow) => void,
  onPoll: () => void,
  onMode: (m: FeedMode) => void,
  opts: { realtime?: boolean } = {},
): () => void {
  let stopped = false;
  let poll: ReturnType<typeof setInterval> | null = null;
  let cleanup: (() => void) | null = null;
  const startPolling = () => {
    if (stopped || poll) return;
    onMode('polling');
    poll = setInterval(onPoll, POLL_MS);
  };
  const stopPolling = () => {
    if (poll) clearInterval(poll);
    poll = null;
  };
  onMode('connecting');
  if (opts.realtime === false || typeof WebSocket === 'undefined') {
    startPolling();
  } else {
    const timer = setTimeout(startPolling, OPEN_WITHIN_MS);
    void (async () => {
      try {
        const [{ RealtimeClient }, { data }] = await Promise.all([import('@supabase/realtime-js'), supabase.auth.getSession()]);
        if (stopped) return;
        const client = new RealtimeClient(`${supabaseBase.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: supabaseAnon } });
        await client.setAuth(data.session?.access_token ?? supabaseAnon);
        const channel = client
          .channel(`bus-positions-${school}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'bus_positions', filter: `school_id=eq.${school}` },
            (payload: { new?: Partial<PositionRow> }) => {
              const r = payload.new;
              // A second check: only this school's buses are ever drawn.
              if (r && r.school_id === school && r.bus_id) onRow({ ...r, lat: Number(r.lat), lng: Number(r.lng) } as PositionRow);
            })
          .subscribe((status: string) => {
            if (stopped) return;
            if (status === 'SUBSCRIBED') {
              clearTimeout(timer);
              stopPolling();
              onMode('live');
              onPoll(); // catch up once
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
              startPolling();
            }
          });
        cleanup = () => {
          void client.removeChannel(channel);
          client.disconnect();
        };
      } catch {
        clearTimeout(timer);
        startPolling();
      }
    })();
  }
  return () => {
    stopped = true;
    stopPolling();
    cleanup?.();
  };
}
