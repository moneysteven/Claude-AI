// Bus driver: very large buttons, one route at a time.
import { useState } from 'react';
import { MapPin, Play, Siren, Square, Users } from 'lucide-react';
import { Alert, Button, ButtonLink, Dialog, EmptyState, Loadable, PageHeader } from '../../design/v2';
import { formatDateLong, formatTime } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';

interface DriverRoute {
  id: string;
  name: string;
  bus: string | null;
  direction: 'to_school' | 'from_school';
  stops: number;
  riders: number;
  first_stop: { name: string; planned_time: string | null } | null;
  trip: { id: string; status: 'scheduled' | 'active' | 'completed' | 'cancelled'; started_at: string | null; ended_at: string | null; open_sos: boolean } | null;
}

interface DriverToday {
  today: string;
  routes: DriverRoute[];
}

/** Location for SOS: asked only when SOS is pressed, never tracked in the background here. */
function currentPosition(): Promise<{ lat: number | null; lng: number | null }> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve({ lat: null, lng: null });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: Number(p.coords.latitude.toFixed(5)), lng: Number(p.coords.longitude.toFixed(5)) }),
      () => resolve({ lat: null, lng: null }),
      { timeout: 5000, maximumAge: 60000 },
    );
  });
}

function RouteCard({ route, onChange }: { route: DriverRoute; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmSos, setConfirmSos] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const trip = route.trip;
  const running = trip?.status === 'active';

  async function run(name: string, fn: () => PromiseLike<{ error: unknown }>) {
    setBusy(name);
    setError(null);
    const { error: e } = await fn();
    setBusy(null);
    if (e) setError(friendlyError(e));
    else onChange();
  }

  return (
    <section aria-labelledby={`route-${route.id}`} className="border-t border-rule pt-4 first:border-t-0 first:pt-0">
      <div className="mb-4 flex min-h-12 flex-wrap items-center justify-between gap-2">
        <h2 id={`route-${route.id}`} className="text-section font-semibold text-ink-900">{route.name}</h2>
        {route.bus && <span className="text-sec text-fg-2">{route.bus}</span>}
      </div>
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-intro text-fg">
          <MapPin aria-hidden="true" className="size-5 shrink-0 text-fg-2" />
          {route.first_stop ? `First stop: ${route.first_stop.name}${route.first_stop.planned_time ? `, ${formatTime(route.first_stop.planned_time)}` : ''}` : 'No stops set'}
        </p>
        <p className="text-fg-2 tabular-nums">{route.stops} stops · {route.riders} children</p>
        {trip?.open_sos && <Alert tone="error" title="SOS sent">The school has been alerted. Stay with the children.</Alert>}
        {error && <Alert tone="error" title="That did not work">{error}</Alert>}
        {!trip || trip.status === 'scheduled' ? (
          <Button size="driver" full icon={Play} busy={busy === 'start'}
            onClick={() => run('start', () => supabase.rpc('start_trip', { p_route_id: route.id, p_client_event_id: crypto.randomUUID() }))}>
            Start route
          </Button>
        ) : running ? (
          <>
            <ButtonLink to={`/roster/${trip.id}`} size="driver" full icon={Users}>Check children on and off</ButtonLink>
            <Button size="driver" variant="secondary" full icon={Square} onClick={() => setConfirmEnd(true)}>End route</Button>
          </>
        ) : (
          <Alert tone="success" title={trip.status === 'completed' ? 'Route finished' : 'Route cancelled'}>
            {trip.ended_at ? `Ended at ${formatTime(trip.ended_at)}.` : null}
          </Alert>
        )}
        {running && (
          <div className="mt-8 border-t border-rule pt-6">
            <p className="mb-2 text-sec text-fg-2">Emergency only. You will be asked to confirm.</p>
            <Button size="driver" variant="danger" full icon={Siren} onClick={() => setConfirmSos(true)}>SOS</Button>
          </div>
        )}
      </div>
      <Dialog open={confirmSos} title="Send SOS?" onClose={() => setConfirmSos(false)}
        actions={
          <>
            <Button variant="secondary" size="driver" onClick={() => setConfirmSos(false)}>Cancel</Button>
            <Button variant="danger" size="driver" busy={busy === 'sos'} onClick={async () => {
              const pos = await currentPosition();
              await run('sos', () => supabase.rpc('raise_sos', { p_trip_id: trip?.id, p_lat: pos.lat, p_lng: pos.lng, p_note: null, p_client_event_id: crypto.randomUUID() }));
              setConfirmSos(false);
            }}>Send SOS</Button>
          </>
        }>
        <p>The school and the parents of the children on this bus will be alerted at once, with your location if your phone allows it.</p>
      </Dialog>
      <Dialog open={confirmEnd} title="End this route?" onClose={() => setConfirmEnd(false)}
        actions={
          <>
            <Button variant="secondary" size="driver" onClick={() => setConfirmEnd(false)}>Not yet</Button>
            <Button size="driver" busy={busy === 'end'} onClick={async () => {
              await run('end', () => supabase.rpc('end_trip', { p_trip_id: trip?.id }));
              setConfirmEnd(false);
            }}>End route</Button>
          </>
        }>
        <p>Only end the route when every child is off the bus.</p>
      </Dialog>
    </section>
  );
}

export function DriverHome({ school }: { school: string | null }) {
  const state = useRpc<DriverToday>(school ? 'home_driver' : null, { p_school: school });
  return (
    <>
      <PageHeader title="Your route" subtitle={state.data ? formatDateLong(state.data.today) : undefined} />
      <Loadable state={state}>
        {(d) =>
          d.routes.length === 0 ? (
            <EmptyState icon={MapPin} title="No route today">The school has not given you a route. Contact the school office.</EmptyState>
          ) : (
            <div className="space-y-8">
              {d.routes.map((r) => <RouteCard key={r.id} route={r} onChange={state.reload} />)}
            </div>
          )
        }
      </Loadable>
    </>
  );
}
