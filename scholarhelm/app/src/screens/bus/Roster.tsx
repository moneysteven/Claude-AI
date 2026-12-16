// Driver roster: stops in order, each child with very large On / Off
// buttons. Works with no signal (taps wait in the outbox).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { CircleCheck, Clock, CloudOff, MapPin, Phone, Route as RouteIcon, UserCheck, UserMinus, UserX, Users } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, Toggle } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, todayJm } from '../../lib/format';
import { flushOutbox, readOutbox, send, subscribeOutbox, type OutboxItem } from '../../lib/outbox';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { isNetworkError, readCache, writeCache } from '../../lib/offlineCache';
import { savedCopyText } from '../../design/states';
import { t } from '../../lib/i18n';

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
      <PageHeader title={t('sRoster.roster')} />
      {state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : !state.data ? <Skeleton /> : running.length === 0 ? (
        <EmptyState icon={Users} title={t('sRoster.noRouteRunning')} action={<ButtonLink to="/today" size="driver">{t('sRoster.goToRoute')}</ButtonLink>}>
          {t('sRoster.startYourRouteFirst')}
        </EmptyState>
      ) : (
        <div className="space-y-3">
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
    // All at once: the riders, the route's stops (through the trip) and the stops already reached.
    const [r, t, v] = await Promise.all([
      supabase.rpc('driver_roster', { p_trip_id: tripId }),
      supabase.from('bus_trips').select('route_id, bus_routes(route_stops(id, seq, name, planned_time))').eq('id', tripId).maybeSingle(),
      supabase.from('trip_stop_visits').select('stop_id').eq('trip_id', tripId),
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
      const trip = t.data as { route_id: string; bus_routes: { route_stops: Stop[] } | null } | null;
      const stopList: Stop[] = [...(trip?.bus_routes?.route_stops ?? [])].sort((a, b) => a.seq - b.seq);
      const visitedList: string[] = ((v.data as { stop_id: string }[]) ?? []).map((x) => x.stop_id);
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
  if (error) return <><PageHeader title={t('sRoster.roster')} /><ErrorState message={error} onRetry={load} /></>;
  if (!riders) return <><PageHeader title={t('sRoster.roster')} /><Skeleton lines={8} /></>;

  return (
    <>
      <PageHeader title={t('sRoster.roster')} subtitle={`${onBus} on the bus now · ${formatDay(todayJm())}`} />
      <div className="space-y-4">
        {waiting.length > 0 && (
          <Alert tone="warning" title={`${waiting.length} waiting to send`}>
            <span className="inline-flex items-center gap-2"><CloudOff aria-hidden="true" className="size-4" /> {t('sRoster.savedOnThisPhone')}</span>
          </Alert>
        )}
        {savedAt && <Alert tone="warning" title={t('unlock.offlineTitle')}>{savedCopyText(savedAt)} {t('sRoster.tapsAreKeptAnd')}</Alert>}
        {actionError && <Alert tone="error" title={t('study.notSaved')}>{actionError}</Alert>}
        {delayDone && <Alert tone="info" title={t('sRoster.delay')}>{delayDone}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <Button size="driver" variant="secondary" icon={Clock} className="gap-1.5! px-2! whitespace-nowrap" onClick={() => setDelayOpen(true)}>{t('sRoster.runningLate')}</Button>
          <ButtonLink to="/today" size="driver" variant="secondary" icon={RouteIcon} className="px-3!">{t('sRoster.route')}</ButtonLink>
        </div>
        <Toggle label={t('sRoster.shareBusLocationWith')} help="Every 20 seconds, only while this screen is open and the route is running. Parents see only their own child’s bus." checked={share} onChange={setShare} />
        {stops.map((s) => {
          const kids = groups.get(s.seq) ?? [];
          return (
            <Card key={s.id} as="article" title={<span className="flex items-center gap-2"><MapPin aria-hidden="true" className="size-6 text-helm" />{s.seq}. {s.name}</span>}
              action={s.planned_time ? <span className="text-caption text-ink-600">{formatTime(s.planned_time)}</span> : undefined}>
              <div className="space-y-4">
                {visited.has(s.id) ? <p className="flex min-h-12 items-center gap-2 font-semibold text-good"><CircleCheck aria-hidden="true" className="size-5" />{t('sRoster.stopReached')}</p> : (
                  <Button variant="secondary" full onClick={() => reached(s)}>{t('sRoster.reachedThisStop')}</Button>
                )}
                {kids.length === 0 && <p className="text-ink-600">{t('sRoster.noChildrenAtThis')}</p>}
                {kids.map((r) => (
                  <div key={r.student_id} className="border-t border-line pt-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-lead font-bold">{r.first_name}</p>
                      <p className={`flex items-center gap-2 text-caption font-semibold ${r.last_event === 'boarded' ? 'text-good' : 'text-ink-600'}`}>
                        <span aria-hidden="true" className={`size-2 rounded-full ${r.last_event === 'boarded' ? 'bg-dot-green' : r.last_event ? 'bg-dot-orange' : 'bg-ink-500'}`} />
                        {r.last_event ? EVENT_TEXT[r.last_event] : 'Not checked yet'}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button size="driver" icon={UserCheck} variant={r.last_event === 'boarded' ? 'primary' : 'secondary'}
                        aria-label={`${r.first_name} got on`} onClick={() => tap(r, 'boarded')}>{t('sRoster.on')}</Button>
                      <Button size="driver" icon={UserMinus} variant={r.last_event === 'dropped_off' ? 'primary' : 'secondary'}
                        aria-label={`${r.first_name} got off`} onClick={() => tap(r, 'dropped_off')}>{t('sRoster.off')}</Button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <Button variant="ghost" icon={UserX} aria-label={`${r.first_name} was not at the stop`} onClick={() => tap(r, 'not_at_stop')}>{t('sRoster.notAtStop')}</Button>
                      {r.emergency_phone && (
                        <a href={`tel:${r.emergency_phone}`} className="inline-flex min-h-12 items-center gap-2 font-semibold text-helm no-underline">
                          <Phone aria-hidden="true" className="size-5" /> {t('sRoster.emergencyContact')}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
      <Dialog open={delayOpen} title={t('sRoster.howLate')} onClose={() => setDelayOpen(false)}
        actions={<Button variant="secondary" size="driver" onClick={() => setDelayOpen(false)}>{t('messages.cancel')}</Button>}>
        <p className="mb-4">{t('sRoster.parentsOfEveryChild')}</p>
        <div className="grid grid-cols-2 gap-3">
          {[5, 10, 15, 30].map((m) => <Button key={m} size="driver" onClick={() => delay(m)}>{m} {t('sRoster.min')}</Button>)}
        </div>
      </Dialog>
    </>
  );
}
