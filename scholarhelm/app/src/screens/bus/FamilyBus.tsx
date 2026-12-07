// Parent: today's bus for each child: route, stop, and each check-in.
// No map: it saves data and shares no location with outside map services.
import { useCallback, useEffect, useState } from 'react';
import { Bus, MapPin } from 'lucide-react';
import { Alert, Card, EmptyState, ErrorState, Loadable, PageHeader, Skeleton } from '../../design';
import { formatTime, relativeTime, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { busLine, type Child } from '../home/FamilyHome';
import { EVENT_TEXT } from './Roster';

interface RiderEvent { student_id: string; event: keyof typeof EVENT_TEXT; recorded_at: string }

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
    return <Card as="article" title={child.first_name}><p className="text-ink-600">{child.first_name} does not ride the school bus.</p></Card>;
  }
  return (
    <Card as="article" title={`${child.first_name} · ${child.bus.route}`}>
      <div className="space-y-3">
        <p className="flex items-center gap-2"><MapPin aria-hidden="true" className="size-5 text-helm" /> Stop: {child.bus.stop}</p>
        <p className="text-lead font-semibold">{busLine(child.bus)}</p>
        {child.bus.delay_minutes ? <Alert tone="warning" title={`About ${child.bus.delay_minutes} minutes late`} /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : !events ? <Skeleton lines={2} /> : events.length === 0 ? (
          <p className="text-ink-600">No check-ins yet today.</p>
        ) : (
          <ol className="divide-y divide-line" aria-label={`${child.first_name}'s check-ins today`}>
            {events.map((e) => (
              <li key={e.recorded_at} className="flex justify-between py-2">
                <span>{EVENT_TEXT[e.event]}</span>
                <span className="tabular-nums text-ink-600">{formatTime(e.recorded_at)} · {relativeTime(e.recorded_at)}</span>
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
      <PageHeader title="Bus" subtitle="Today" />
      <Loadable state={family}>
        {(d) => d.children.length === 0 ? <EmptyState icon={Bus} title="No children linked yet" /> : (
          <div className="grid gap-4 lg:grid-cols-2">{d.children.map((c) => <ChildBus key={c.id} child={c} />)}</div>
        )}
      </Loadable>
      <p className="mt-4 text-caption text-ink-600">You are told when your child gets on or off, if they were not at the stop, and if the bus is late.</p>
    </>
  );
}
