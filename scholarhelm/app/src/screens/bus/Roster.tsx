// Driver roster: stops in order, each child with very large On / Off
// buttons. Works with no signal (taps wait in the outbox).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { Clock, CloudOff, MapPin, Phone, UserCheck, UserMinus, UserX, Users } from 'lucide-react';
import { Alert, Button, ButtonLink, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge, Toggle, savedCopyText } from '../../design/v2';
import { useAuth } from '../../auth/AuthProvider';
import { formatDateLong, formatTime, todayJm } from '../../lib/format';
import { flushOutbox, readOutbox, send, subscribeOutbox, type OutboxItem } from '../../lib/outbox';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { isNetworkError, readCache, writeCache } from '../../lib/offlineCache';

type Event = 'boarded' | 'dropped_off' | 'absent' | 'not_at_stop';
interface Rider { student_id: string; first_name: string; stop_seq: number; stop_name: string; emergency_phone: string | null; last_event: Event | null }
interface Stop { id: string; seq: number; name: string; planned_time: string | null }

export const EVENT_TEXT: Record<Event, string> = { boarded: 'On the bus', dropped_off: 'Off the bus', absent: 'Absent today', not_at_stop: 'Not at stop' };

/** Groups riders by stop number. */
export function groupByStop(riders: Rider[]): Map<number, Rider[]> {
  const m = new Map<number, Rider[]>();
  for (const r of riders) m.set(r.stop_seq, [...(m.get(r.stop_seq) ?? []), r]);
  return m;
}

/** /roster: picks today's running trip. */
export function RosterHome() {
  const { active } = useAuth();
  const state = useRpc<{ routes: { id: string; name: string; trip: { id: string; status: string } | null }[] }>(
    active?.school ? 'home_driver' : null, { p_school: active?.school?.id });
  const running = (state.data?.routes ?? []).filter((r) => r.trip?.status === 'active');
  return (
    <>
      <PageHeader title="Roster" />
      {state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : !state.data ? <Skeleton /> : running.length === 0 ? (
        <EmptyState icon={Users} title="No route running" action={<ButtonLink to="/today" size="driver">Go to Route</ButtonLink>}>
          Start your route first. The roster opens when the route is running.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {running.map((r) => <ButtonLink key={r.id} to={`/roster/${r.trip!.id}`} size="driver" full icon={Users}>{r.name}</ButtonLink>)}
        </div>
      )}
    </>
  );
}

export function TripRoster() {
  const { tripId = '' } = useParams();
  const [riders, setRiders] = useState<Rider[] | null>(null);
  const [stops, setStops] = useState<Stop[]>([]);
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<OutboxItem[]>(readOutbox());
  const [delayOpen, setDelayOpen] = useState(false);
  const [delayDone, setDelayDone] = useState<string | null>(null);
  const [share, setShare] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    type Saved = { riders: Rider[]; stops: Stop[]; visited: string[] };
    const [r, t] = await Promise.all([
      supabase.rpc('driver_roster', { p_trip_id: tripId }),
      supabase.from('bus_trips').select('route_id').eq('id', tripId).maybeSingle(),
    ]);
    let list: Rider[];
    if (r.error || t.error) {
      // No signal: use the roster saved on this phone, so the driver can keep checking children on and off.
      const err = r.error ?? t.error;
      const saved = isNetworkError(err?.message) ? await readCache<Saved>('trip_roster', tripId) : null;
      if (!saved) return setError(friendlyError(err));
      setStops(saved.data.stops);
      setVisited(new Set(saved.data.visited));
      setSavedAt(saved.at);
      list = saved.data.riders;
    } else {
      list = (r.data as Rider[]) ?? [];
      const routeId = (t.data as { route_id: string } | null)?.route_id;
      let stopList: Stop[] = [];
      let visitedList: string[] = [];
      if (routeId) {
        const [s, v] = await Promise.all([
          supabase.from('route_stops').select('id, seq, name, planned_time').eq('route_id', routeId).order('seq'),
          supabase.from('trip_stop_visits').select('stop_id').eq('trip_id', tripId),
        ]);
        stopList = (s.data as Stop[]) ?? [];
        visitedList = ((v.data as { stop_id: string }[]) ?? []).map((x) => x.stop_id);
      }
      setStops(stopList);
      setVisited(new Set(visitedList));
      setSavedAt(null);
      void writeCache<Saved>('trip_roster', tripId, { riders: list, stops: stopList, visited: visitedList });
    }
    // Show taps still waiting to send as already done.
    const pending = readOutbox().filter((i) => i.fn === 'record_rider_event' && i.args.p_trip_id === tripId);
    setRiders(list.map((x) => {
      const p = [...pending].reverse().find((i) => i.args.p_student_id === x.student_id);
      return p ? { ...x, last_event: p.args.p_event as Event } : x;
    }));
  }, [tripId]);

  useEffect(() => {
    void load();
    const off = subscribeOutbox(setWaiting);
    void flushOutbox();
    return () => {
      off();
    };
  }, [load]);

  // Optional: share the bus's position every 20 seconds while this screen is open.
  // Parents of children on this route see it on a map while the route is running.
  useEffect(() => {
    if (!share || !('geolocation' in navigator)) return;
    // .then() is needed: the database client only sends a request once its result is used.
    const push = () => navigator.geolocation.getCurrentPosition(
      (p) => void supabase.rpc('push_bus_position', { p_trip_id: tripId, p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_accuracy_m: p.coords.accuracy, p_heading_deg: p.coords.heading }).then(() => undefined),
      () => setShare(false), { timeout: 10_000, maximumAge: 15_000 });
    push();
    const t = window.setInterval(push, 20_000);
    return () => window.clearInterval(t);
  }, [share, tripId]);

  async function tap(r: Rider, event: Event) {
    setActionError(null);
    const id = crypto.randomUUID();
    setRiders((list) => list?.map((x) => (x.student_id === r.student_id ? { ...x, last_event: event } : x)) ?? null);
    const res = await send({ id, fn: 'record_rider_event', label: `${r.first_name}: ${EVENT_TEXT[event]}`,
      args: { p_trip_id: tripId, p_student_id: r.student_id, p_event: event, p_at: new Date().toISOString(), p_client_event_id: id } });
    if (res.error) {
      setActionError(res.error);
      void load();
    }
  }

  async function reached(s: Stop) {
    const id = crypto.randomUUID();
    setVisited((v) => new Set(v).add(s.id));
    await send({ id, fn: 'mark_stop_reached', label: `Reached ${s.name}`,
      args: { p_trip_id: tripId, p_stop_id: s.id, p_at: new Date().toISOString(), p_client_event_id: id } });
  }

  async function delay(minutes: number) {
    setDelayOpen(false);
    const { error: e } = await supabase.rpc('report_delay', { p_trip_id: tripId, p_minutes: minutes, p_reason: null });
    setDelayDone(e ? friendlyError(e) : `Parents told: about ${minutes} minutes late.`);
  }

  const groups = useMemo(() => groupByStop(riders ?? []), [riders]);
  const onBus = (riders ?? []).filter((r) => r.last_event === 'boarded').length;
  if (error) return <><PageHeader title="Roster" /><ErrorState message={error} onRetry={load} /></>;
  if (!riders) return <><PageHeader title="Roster" /><Skeleton lines={8} /></>;

  return (
    <>
      <PageHeader title="Roster" subtitle={`${formatDateLong(todayJm())} · ${onBus} on the bus now`} />
      <div className="space-y-4">
        {waiting.length > 0 && (
          <Alert tone="warning" title={`${waiting.length} waiting to send`}>
            <span className="inline-flex items-center gap-2"><CloudOff aria-hidden="true" className="size-4" /> Saved on this phone. They send by themselves when the signal is back.</span>
          </Alert>
        )}
        {savedAt && <Alert tone="warning" title="No signal">{savedCopyText(savedAt)} Taps are kept and sent later.</Alert>}
        {actionError && <Alert tone="error" title="Not saved">{actionError}</Alert>}
        {delayDone && <Alert tone="info" title="Delay">{delayDone}</Alert>}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button size="driver" variant="secondary" full icon={Clock} onClick={() => setDelayOpen(true)}>Running late</Button>
          <ButtonLink to="/today" size="driver" variant="secondary" full>Route</ButtonLink>
        </div>
        <Toggle label="Share bus location with parents" help="Every 20 seconds, only while this screen is open and the route is running. Parents see only their own child’s bus." checked={share} onChange={setShare} />
        {stops.map((s) => {
          const kids = groups.get(s.seq) ?? [];
          return (
            <section key={s.id} aria-labelledby={`stop-${s.id}`} className="border-t border-rule pt-4">
              <div className="mb-2 flex min-h-12 items-center justify-between gap-4">
                <h2 id={`stop-${s.id}`} className="flex items-center gap-2 text-section font-semibold text-ink-900">
                  <MapPin aria-hidden="true" className="size-5 shrink-0 text-fg-2" />{s.seq}. {s.name}
                </h2>
                {s.planned_time && <span className="shrink-0 text-sec text-fg-2">{formatTime(s.planned_time)}</span>}
              </div>
              <div className="space-y-4">
                {visited.has(s.id) ? <StatusBadge kind="released">Stop reached</StatusBadge> : (
                  <Button variant="secondary" full onClick={() => reached(s)}>Reached this stop</Button>
                )}
                {kids.length === 0 && <p className="text-fg-2">No children at this stop.</p>}
                {kids.length > 0 && (
                  <div className="divide-y divide-rule rounded-box border border-rule bg-surface">
                    {kids.map((r) => (
                      <div key={r.student_id} className="p-4">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-intro font-semibold text-fg">{r.first_name}</p>
                          {r.last_event === 'boarded' ? <StatusBadge kind="present">{EVENT_TEXT.boarded}</StatusBadge>
                            : r.last_event ? <StatusBadge kind="neutral">{EVENT_TEXT[r.last_event]}</StatusBadge>
                            : <span className="text-sec text-fg-2">Not checked yet</span>}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Button size="driver" icon={UserCheck} variant={r.last_event === 'boarded' ? 'primary' : 'secondary'}
                            aria-label={`${r.first_name} got on`} onClick={() => tap(r, 'boarded')}>On</Button>
                          <Button size="driver" icon={UserMinus} variant={r.last_event === 'dropped_off' ? 'primary' : 'secondary'}
                            aria-label={`${r.first_name} got off`} onClick={() => tap(r, 'dropped_off')}>Off</Button>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <Button variant="text" icon={UserX} aria-label={`${r.first_name} was not at the stop`} onClick={() => tap(r, 'not_at_stop')}>Not at stop</Button>
                          {r.emergency_phone && (
                            <a href={`tel:${r.emergency_phone}`} className="inline-flex min-h-12 items-center gap-2 font-semibold">
                              <Phone aria-hidden="true" className="size-5" /> Emergency contact
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <Dialog open={delayOpen} title="How late?" onClose={() => setDelayOpen(false)}
        actions={<Button variant="secondary" size="driver" onClick={() => setDelayOpen(false)}>Cancel</Button>}>
        <p className="mb-4">Parents of every child on this route will be told.</p>
        <div className="grid grid-cols-2 gap-2">
          {[5, 10, 15, 30].map((m) => <Button key={m} size="driver" onClick={() => delay(m)}>{m} min</Button>)}
        </div>
      </Dialog>
    </>
  );
}
