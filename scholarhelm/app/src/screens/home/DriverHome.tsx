// Bus driver: very large buttons, one route at a time.
import { useState } from 'react';
import { MapPin, Play, Siren, Square, Users } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, Dialog, EmptyState, Loadable, PageHeader } from '../../design';
import { formatDay, formatTime } from '../../lib/format';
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
    <Card as="article" title={route.name} action={route.bus ? <span className="text-caption text-ink-600">{route.bus}</span> : undefined}>
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-lead">
          <MapPin aria-hidden="true" className="size-6 text-helm" />
          {route.first_stop ? `First stop: ${route.first_stop.name}${route.first_stop.planned_time ? `, ${formatTime(route.first_stop.planned_time)}` : ''}` : 'No stops set'}
        </p>
        <p className="text-ink-600">{route.stops} stops · {route.riders} children</p>
        {running && <p className="flex items-center gap-2 font-semibold text-good"><span aria-hidden="true" className="size-2 rounded-full bg-dot-green" />Route running{trip?.started_at ? ` since ${formatTime(trip.started_at)}` : ''}</p>}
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
          <section aria-labelledby={`sos-${route.id}`} className="mt-2 border-t border-line pt-4">
            <h3 id={`sos-${route.id}`} className="mb-2 px-1 text-caption font-semibold text-ink-600">Emergency only</h3>
            <Button size="driver" variant="danger" full icon={Siren} onClick={() => setConfirmSos(true)}>SOS</Button>
          </section>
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
    </Card>
  );
}

export function DriverHome({ school }: { school: string | null }) {
  const state = useRpc<DriverToday>(school ? 'home_driver' : null, { p_school: school });
  return (
    <>
      <PageHeader title="Your route" subtitle={state.data ? formatDay(state.data.today) : undefined} />
      <Loadable state={state}>
        {(d) =>
          d.routes.length === 0 ? (
            <EmptyState icon={MapPin} title="No route today">The school has not given you a route. Contact the school office.</EmptyState>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {d.routes.map((r) => <RouteCard key={r.id} route={r} onChange={state.reload} />)}
            </div>
          )
        }
      </Loadable>
    </>
  );
}
