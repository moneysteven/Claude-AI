// Bus settings (owner's answer 4, 28 December 2026: "add the Bus settings
// page so nothing points to a missing screen"). The route check R5 says "The
// school admin registers one in Bus settings": this is that page.
//
// School admin: the school's Bus tracking switch (feature_bus, which nothing
// read before; off refuses tracker reports and hides every bus), how long a
// bus shows as Live (2, 3, 5 or 10 minutes; Checkpoint 4 fixed 3), the route
// checks with Add a tracker next to R5, Buses, trackers and routes, and the
// web address trackers send to.
// Parents and students: their own switch, "School Bus Tracking & Zone
// Alerts", is in Settings, so this address takes them there.
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { Bus, Map as MapIcon } from 'lucide-react';
import { Alert, Button, Card, Chip, ListRow, Loadable, PageHeader, Toggle } from '../../../design';
import { useAuth } from '../../../auth/AuthProvider';
import { friendlyError, supabase } from '../../../lib/supabase';
import { useRpc } from '../../../lib/useRpc';
import { tap } from '../../../lib/haptics';
import { t } from '../../../lib/i18n';
import { trackerAddress, type AdminBusList, type RouteProblem } from './data';
import './busadmin.css';

interface Readiness { route_id: string; name: string; ready: boolean; status: string; problems: RouteProblem[] }

export default function BusSettings() {
  const { active } = useAuth();
  if (active && active.role !== 'school_admin') return <Navigate to="/settings#bus" replace />;
  return <AdminBusSettings />;
}

function AdminBusSettings() {
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const list = useRpc<AdminBusList>(school ? 'admin_school_bus_list' : null, { p_school: school });
  const checks = useRpc<Readiness[]>(school ? 'school_route_readiness' : null, { p_school: school });
  const [on, setOn] = useState(true);
  const [minutes, setMinutes] = useState(3);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!list.data) return;
    setOn(list.data.tracking_on);
    setMinutes(list.data.live_minutes);
  }, [list.data]);

  async function save() {
    setBusy(true);
    setNote(null);
    const { error } = await supabase.rpc('set_school_bus_settings', { p_school: school, p_tracking_on: on, p_live_minutes: minutes });
    setBusy(false);
    if (error) { setNote({ ok: false, text: friendlyError(error) }); return; }
    void tap('tab');
    setNote({ ok: true, text: t('bs.saved') });
    list.reload();
  }

  // Which bus each route belongs to (for "Add a tracker" next to R5).
  const busOfRoute = new Map<string, string>();
  for (const b of list.data?.buses ?? []) for (const r of b.routes) busOfRoute.set(r.id, b.id);
  const changed = list.data && (list.data.tracking_on !== on || list.data.live_minutes !== minutes);

  return (
    <>
      <PageHeader title={t('bs.title')} subtitle={t('bs.subtitle')} />
      <div className="space-y-4" data-bus-settings="">
        <Loadable state={list} lines={3}>
          {() => (
            <>
              <Card>
                <div className="space-y-4">
                  <div data-school-tracking="">
                    <Toggle label={t('bs.trackingTitle')} help={t('bs.trackingHelp')} checked={on} onChange={setOn} />
                  </div>
                  <div role="group" aria-label={t('bs.liveTitle')} className="space-y-2">
                    <p className="text-row font-semibold">{t('bs.liveTitle')}</p>
                    <div className="sh-ba-seg">
                      {[2, 3, 5, 10].map((n) => (
                        <Chip key={n} selected={minutes === n} onClick={() => setMinutes(n)} data-live-minutes={n}>{t('bs.minutes', { n })}</Chip>
                      ))}
                    </div>
                    <p className="text-caption text-ink-600">{t('bs.liveHelp')}</p>
                  </div>
                  {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('ba.done') : t('ba.notDone')}>{note.text}</Alert>}
                  <Button busy={busy} disabled={!changed} onClick={() => void save()} className="sh-ba-press" data-save-bus-settings="">{t('ba.save')}</Button>
                </div>
              </Card>
              <Card>
                <div className="divide-y divide-line">
                  <ListRow to="/buses" icon={Bus} title={t('ba.buses')} detail={t('ba.busesDetail')} />
                  <ListRow to="/bus" icon={MapIcon} title={t('ba.liveMap')} detail={t('ba.liveMapDetail')} />
                </div>
              </Card>
            </>
          )}
        </Loadable>

        <Card title={t('ba.checksTitle')}>
          <p className="mb-4 text-caption text-ink-600">{t('bs.checksHelp')}</p>
          <Loadable state={checks} lines={3}>
            {(rows) => rows.length === 0 ? <p className="text-ink-600">{t('bs.noChecks')}</p> : (
              <ul className="divide-y divide-line" data-route-checks="">
                {rows.map((r) => {
                  const bus = busOfRoute.get(r.route_id);
                  const r5 = r.problems.some((p) => p.rule === 'R5') && r.problems[0]?.rule === 'R5';
                  return (
                    <li key={r.route_id} className="py-3" data-route-check={r.name}>
                      <p className="text-row font-semibold">{r.name}</p>
                      <p className={r.ready ? 'text-caption font-semibold text-good' : 'text-caption text-ink'}>{r.ready ? t('ba.ready') : r.status}</p>
                      {bus && (
                        <ListRow to={r5 ? `/buses/${bus}` : `/buses/${bus}/routes/${r.route_id}`} title={r5 ? t('bs.addTrackerFor') : t('bs.openRoute')} />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Loadable>
        </Card>

        <Card title={t('bs.installTitle')}>
          <p className="text-ink-600">{t('bs.installBody')}</p>
          <p className="sh-ba-code mt-2 break-all" data-tracker-address="">{trackerAddress()}</p>
          <p className="mt-2 text-caption text-ink-600">{t('ba.setupGuide')}</p>
        </Card>
        <p className="px-1 text-caption text-ink-600">{t('bs.familyNote')}</p>
      </div>
    </>
  );
}
