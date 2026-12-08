// Parent: today's bus for each child: route, stop, each check-in, and a
// live map of the child's own bus while it is on route.
// - The map shows only the bus and this child's stop: no other children.
// - It asks for the position every 20 seconds while the screen is open.
// - Map pictures come from OpenStreetMap's free tile server, which sees
//   the area being looked at (not who is looking, nor the child). See
//   SECURITY-REVIEW. [Owner to fill in: map tile provider for scale]
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bus, MapPin } from 'lucide-react';
import { Alert, Button, Card, EmptyState, ErrorState, Loadable, PageHeader, Skeleton } from '../../design/v2';
import { loadPrefs } from '../../lib/prefs';
import { distanceM, distanceText, fitView, screenPos, stillFits, tilesFor, type LatLng, type View } from '../../lib/tiles';
import { formatDateLong, formatTime, relativeTime, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { busLine, type Child } from '../home/FamilyHome';
import { EVENT_TEXT } from './Roster';

interface RiderEvent { student_id: string; event: keyof typeof EVENT_TEXT; recorded_at: string }

export interface BusLocation {
  trip_id: string;
  route: string;
  bus: { lat: number; lng: number; accuracy_m: number | null; recorded_at: string } | null;
  stop: { name: string; lat: number | null; lng: number | null };
}

const MAP_H = 240;
const POLL_MS = 20_000;

/** The map itself: OpenStreetMap tiles with two markers. */
function TileMap({ bus, stop, label }: { bus: LatLng; stop: LatLng | null; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [view, setView] = useState<View | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setW(Math.max(200, el.clientWidth));
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  const points = stop ? [bus, stop] : [bus];
  useEffect(() => {
    // Move the map only when the bus nears the edge, so fewer map pictures are downloaded.
    setView((v) => (v && stillFits(points, v, w, MAP_H) ? v : fitView(points, w, MAP_H)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bus.lat, bus.lng, stop?.lat, stop?.lng, w]);

  const busAt = view ? screenPos(bus, view, w, MAP_H) : null;
  const stopAt = view && stop ? screenPos(stop, view, w, MAP_H) : null;
  return (
    <figure className="space-y-1">
      <div ref={ref} role="img" aria-label={label} data-testid="bus-map"
        className="relative w-full overflow-hidden rounded-ctl border border-rule bg-surface-2" style={{ height: MAP_H }}>
        {view && tilesFor(view, w, MAP_H).map((t) => (
          <img key={t.key} src={t.url} alt="" width={256} height={256} loading="lazy" decoding="async" referrerPolicy="origin"
            className="absolute max-w-none select-none" style={{ left: t.left, top: t.top }} draggable={false}
            onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
        ))}
        {stopAt && (
          <span className="absolute -translate-x-1/2 -translate-y-full text-error" style={{ left: stopAt.left, top: stopAt.top }} aria-hidden="true">
            <MapPin className="size-8 drop-shadow" fill="white" />
          </span>
        )}
        {busAt && (
          <span className="absolute flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-ctl border-2 border-white bg-green-700 text-white shadow-float"
            style={{ left: busAt.left, top: busAt.top }} aria-hidden="true">
            <Bus className="size-5" />
          </span>
        )}
      </div>
      <figcaption className="text-sec text-fg-2">
        Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>. Green: the bus. Red: your stop.
      </figcaption>
    </figure>
  );
}

/** Live position of the child's own bus, only while it is on route. */
export function LiveBusMap({ child }: { child: Child }) {
  const [loc, setLoc] = useState<BusLocation | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(() => !loadPrefs().lite);
  const [now, setNow] = useState(Date.now());
  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('family_bus_location', { p_student_id: child.id });
    if (e) return setError(friendlyError(e));
    setError(null);
    setNow(Date.now());
    setLoc((data as BusLocation | null) ?? null);
  }, [child.id]);
  useEffect(() => {
    void load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && void load(), POLL_MS);
    return () => window.clearInterval(t);
  }, [load]);

  if (error) return <Alert tone="warning" title="Live map not available">{error}</Alert>;
  if (loc === undefined) return <Skeleton lines={2} />;
  if (loc === null) return <p className="text-fg-2">The live map shows here while {child.first_name}'s bus is on route.</p>;
  if (!loc.bus) return <p className="text-fg-2">The bus is on route. Its position shows here once the driver shares it.</p>;

  const bus = { lat: Number(loc.bus.lat), lng: Number(loc.bus.lng) };
  const stop = loc.stop.lat != null && loc.stop.lng != null ? { lat: Number(loc.stop.lat), lng: Number(loc.stop.lng) } : null;
  const ageS = Math.max(0, Math.round((now - new Date(loc.bus.recorded_at).getTime()) / 1000));
  const away = stop ? `${distanceText(distanceM(bus, stop))} from ${loc.stop.name}` : 'on route';
  const fresh = ageS < 90 ? `Updated ${ageS < 60 ? `${ageS} seconds` : 'about a minute'} ago.` : `Last position from ${formatTime(loc.bus.recorded_at)}; the driver may have lost signal.`;
  const summary = `The bus is ${away} (in a straight line). ${fresh}`;

  return (
    <div className="space-y-2">
      <p aria-live="polite" className="font-semibold">{summary}</p>
      {shown ? <TileMap bus={bus} stop={stop} label={`Map: ${summary}`} /> : (
        <Button variant="secondary" icon={MapPin} onClick={() => setShown(true)}>Show map (uses about 150 KB)</Button>
      )}
    </div>
  );
}

function ChildBus({ child }: { child: Child }) {
  const [events, setEvents] = useState<RiderEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const since = `${todayJm()}T00:00:00-05:00`;
    const { data, error: e } = await supabase.from('trip_rider_events').select('student_id, event, recorded_at')
      .eq('student_id', child.id).gte('recorded_at', since).order('recorded_at');
    if (e) return setError(friendlyError(e));
    setEvents((data as RiderEvent[]) ?? []);
  }, [child.id]);
  useEffect(() => {
    void load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && void load(), 60_000);
    return () => window.clearInterval(t);
  }, [load]);

  if (!child.bus) {
    return <Card as="article" title={child.first_name}><p className="text-fg-2">{child.first_name} does not ride the school bus.</p></Card>;
  }
  return (
    <Card as="article" title={`${child.first_name} · ${child.bus.route}`}>
      <div className="space-y-4">
        <p className="flex items-center gap-2"><MapPin aria-hidden="true" className="size-5 text-fg-2" /> Stop: {child.bus.stop}</p>
        <p className="text-intro font-semibold">{child.bus.trip_status ? busLine(child.bus) : 'Not on route yet'}</p>
        {child.bus.delay_minutes ? <Alert tone="warning" title={`About ${child.bus.delay_minutes} minutes late`} /> : null}
        <LiveBusMap child={child} />
        {error ? <ErrorState message={error} onRetry={load} /> : !events ? <Skeleton lines={2} /> : events.length === 0 ? (
          <p className="text-fg-2">No check-ins yet today.</p>
        ) : (
          <ol className="divide-y divide-rule" aria-label={`${child.first_name}'s check-ins today`}>
            {events.map((e) => (
              <li key={e.recorded_at} className="flex justify-between py-2">
                <span>{EVENT_TEXT[e.event]}</span>
                <span className="tabular-nums text-fg-2">{formatTime(e.recorded_at)} · {relativeTime(e.recorded_at)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}

export default function FamilyBus() {
  const family = useRpc<{ children: Child[] }>('home_family');
  return (
    <>
      <PageHeader title="Bus" subtitle={formatDateLong(todayJm())} />
      <Loadable state={family}>
        {(d) => d.children.length === 0 ? <EmptyState icon={Bus} title="No children linked yet" /> : (
          <div className="grid gap-4 lg:grid-cols-2">{d.children.map((c) => <ChildBus key={c.id} child={c} />)}</div>
        )}
      </Loadable>
      <p className="mt-4 text-sec text-fg-2">You are told when your child gets on or off, if they were not at the stop, and if the bus is late. The map shows only your child's bus, only while it is on route.</p>
    </>
  );
}
