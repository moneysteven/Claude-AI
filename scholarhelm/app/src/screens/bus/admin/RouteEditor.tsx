// Create or edit a bus route (school admin, owner's answer 4, 28 December
// 2026): the name, direction, departure and arrival times, the stops in
// order (each a name and a pin placed on the map), and an optional road line
// drawn by tapping points along the roads. Saved in one go by save_route,
// which checks every rule on the server (stops on Jamaica, the line ending at
// the school, the school's parish unless approved as cross-parish). The
// route checks (R2 to R7) show under the form; R5 points to Add tracker.
// Stops stay private: staff and the families on the route only.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowDown, ArrowUp, Crosshair, MapPin, Save, Trash2, Undo2 } from 'lucide-react';
import { Alert, Button, Card, Chip, Dialog, Loadable, PageHeader, TextField, Toggle } from '../../../design';
import { useAuth } from '../../../auth/AuthProvider';
import { friendlyError, supabase } from '../../../lib/supabase';
import { useRpc, type RpcState } from '../../../lib/useRpc';
import { tap } from '../../../lib/haptics';
import { t, tn } from '../../../lib/i18n';
import type { LL } from '../../../lib/busMath';
import { routeFormProblem, timeBox, withSchoolEnd, type AdminBusList, type AdminRoute, type AdminStop } from './data';
import { PickMap, type PickMapApi, type PickMode } from './PickMap';
import { cleanStopName } from '../../../lib/stopName';
import './busadmin.css';

export default function RouteEditor() {
  const { busId, routeId } = useParams();
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const isNew = routeId === 'new';
  const list = useRpc<AdminBusList>(school ? 'admin_school_bus_list' : null, { p_school: school });
  const route = useRpc<AdminRoute>(!isNew && routeId ? 'admin_route' : null, { p_route_id: routeId });
  const ready = list.data && (isNew || route.data);
  if (!ready) {
    const waiting = !isNew && !route.data ? route : list;
    return (<><PageHeader title={isNew ? t('ba.newRoute') : t('ba.editRoute')} /><Loadable<unknown> state={waiting as RpcState<unknown>} lines={6}>{() => null}</Loadable></>);
  }
  const bus = list.data!.buses.find((b) => b.id === busId) ?? null;
  return <Editor key={routeId} list={list.data!} busId={busId!} busName={bus?.name ?? ''} route={isNew ? null : route.data!} onSaved={() => { list.reload(); route.reload(); }} />;
}

function Editor({ list, busId, busName, route, onSaved }: { list: AdminBusList; busId: string; busName: string; route: AdminRoute | null; onSaved: () => void }) {
  const navigate = useNavigate();
  const schoolLL = useMemo<LL>(() => [Number(list.school.lat ?? 18.0127), Number(list.school.lng ?? -76.7969)], [list.school.lat, list.school.lng]);
  const [name, setName] = useState(route?.name ?? '');
  const [direction, setDirection] = useState<'to_school' | 'from_school'>(route?.direction ?? 'to_school');
  const [starts, setStarts] = useState(timeBox(route?.run_starts));
  const [ends, setEnds] = useState(timeBox(route?.run_ends));
  const [stops, setStops] = useState<AdminStop[]>(() => (route?.stops ?? []).map((s) => ({ ...s, lat: Number(s.lat), lng: Number(s.lng), planned_time: timeBox(s.planned_time) || null })));
  const [path, setPath] = useState<LL[]>(() => (route?.path ?? []).map((p) => [Number(p[0]), Number(p[1])] as LL));
  const [cross, setCross] = useState(route?.cross_parish ?? false);
  const [mode, setMode] = useState<PickMode>('stops');
  const [busy, setBusy] = useState(false);
  const location = useLocation();
  // A new route, once saved, opens at its own address with "Route saved." still showing.
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(
    (location.state as { saved?: boolean } | null)?.saved ? { ok: true, text: t('ba.routeSaved') } : null);
  const [retiring, setRetiring] = useState(false);
  const api = useRef<PickMapApi | null>(null);

  function addPoint(ll: LL) {
    void tap('tab');
    if (mode === 'stops') setStops((s) => [...s, { name: t('ba.newStopName', { n: s.length + 1 }), lat: ll[0], lng: ll[1], planned_time: null }]);
    else if (mode === 'path') setPath((p) => [...p, ll]);
  }
  const setStop = (i: number, patch: Partial<AdminStop>) => setStops((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const moveStop = (i: number, d: -1 | 1) => setStops((s) => {
    const j = i + d;
    if (j < 0 || j >= s.length) return s;
    const c = [...s];
    [c[i], c[j]] = [c[j]!, c[i]!];
    return c;
  });

  const problem = routeFormProblem({ name, stops, run_starts: starts, run_ends: ends });

  async function save() {
    if (problem) { setNote({ ok: false, text: problem }); return; }
    setBusy(true);
    setNote(null);
    const line = withSchoolEnd(path, schoolLL, direction);
    const { data, error } = await supabase.rpc('save_route', {
      p_school: list.school.id, p_route_id: route?.id ?? null, p_bus_id: busId, p_name: name, p_direction: direction,
      p_run_starts: starts || null, p_run_ends: ends || null,
      // Checkpoint 6: stop names are tidied (no house numbers, no "(3)", capitals) before they are saved.
      p_stops: stops.map((s) => ({ id: s.id ?? null, name: cleanStopName(s.name), lat: Number(s.lat.toFixed(6)), lng: Number(s.lng.toFixed(6)), planned_time: s.planned_time || null })),
      p_path: line.length >= 2 ? line.map((p) => [Number(p[0].toFixed(5)), Number(p[1].toFixed(5))]) : null,
    });
    if (!error && (route?.cross_parish ?? false) !== cross) {
      const r2 = await supabase.rpc('set_route_cross_parish', { p_route_id: data as string, p_cross_parish: cross });
      if (r2.error) { setBusy(false); setNote({ ok: false, text: friendlyError(r2.error) }); return; }
    }
    setBusy(false);
    if (error) { setNote({ ok: false, text: friendlyError(error) }); return; }
    void tap('tab');
    // The saved stops come back with their ids, so the next save changes them instead of adding them again.
    const fresh = await supabase.rpc('admin_route', { p_route_id: data as string });
    const r = fresh.data as AdminRoute | null;
    if (r) setStops(r.stops.map((x) => ({ ...x, lat: Number(x.lat), lng: Number(x.lng), planned_time: timeBox(x.planned_time) || null })));
    setNote({ ok: true, text: t('ba.routeSaved') });
    onSaved();
    if (!route) navigate(`/buses/${busId}/routes/${data as string}`, { replace: true, state: { saved: true } });
  }

  async function retire() {
    if (!route) return;
    setBusy(true);
    const { error } = await supabase.rpc('retire_route', { p_route_id: route.id });
    setBusy(false);
    setRetiring(false);
    if (error) { setNote({ ok: false, text: friendlyError(error) }); return; }
    navigate(`/buses/${busId}`);
  }

  // A message after saving scrolls into view.
  const noteRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (note) noteRef.current?.scrollIntoView({ block: 'nearest' }); }, [note]);

  return (
    <>
      <PageHeader title={route ? t('ba.editRoute') : t('ba.newRoute')} subtitle={<Link to={`/buses/${busId}`} className="inline-flex min-h-11 items-center">{t('ba.routeFor', { bus: busName })}</Link>} />
      <div className="space-y-4" data-route-editor="">
        <Card>
          <div className="space-y-4">
            <TextField label={t('ba.routeName')} help={t('ba.routeNameHelp')} value={name} maxLength={60} onChange={(e) => setName(e.currentTarget.value)} data-route-name="" />
            <div role="group" aria-label={t('ba.direction')} className="space-y-2">
              <p className="px-1 text-caption font-semibold text-ink-600">{t('ba.direction')}</p>
              <div className="sh-ba-seg">
                <Chip selected={direction === 'to_school'} onClick={() => setDirection('to_school')}>{t('ba.toSchool')}</Chip>
                <Chip selected={direction === 'from_school'} onClick={() => setDirection('from_school')}>{t('ba.fromSchool')}</Chip>
              </div>
            </div>
            <div className="sh-ba-two">
              <label className="space-y-1">
                <span className="block px-1 text-caption font-semibold text-ink-600">{t('ba.departs')}</span>
                <input type="time" className="sh-ba-time" value={starts} onChange={(e) => setStarts(e.currentTarget.value)} data-route-departs="" />
              </label>
              <label className="space-y-1">
                <span className="block px-1 text-caption font-semibold text-ink-600">{t('ba.arrives')}</span>
                <input type="time" className="sh-ba-time" value={ends} onChange={(e) => setEnds(e.currentTarget.value)} data-route-arrives="" />
              </label>
            </div>
            <p className="px-1 text-caption text-ink-600">{t('ba.timesHelp')}</p>
          </div>
        </Card>

        <Card title={t('ba.mapTitle')}>
          <div className="space-y-4">
            <div className="sh-ba-seg" role="group" aria-label={t('ba.mapTitle')}>
              <Chip selected={mode === 'stops'} onClick={() => setMode('stops')} data-mode-stops="">{t('ba.modeStops')}</Chip>
              <Chip selected={mode === 'path'} onClick={() => setMode('path')} data-mode-path="">{t('ba.modePath')}</Chip>
              <Chip selected={mode === 'look'} onClick={() => setMode('look')}>{t('ba.modeLook')}</Chip>
            </div>
            <p className="px-1 text-caption text-ink-600" aria-live="polite">
              {mode === 'stops' ? t('ba.modeStopsHelp') : mode === 'path' ? t('ba.modePathHelp') : t('ba.modeLookHelp')}
            </p>
            <PickMap school={schoolLL} schoolName={list.school.name} parish={list.school.parish} stops={stops} path={path} mode={mode}
              onTap={addPoint} onMoveStop={(i, ll) => setStop(i, { lat: ll[0], lng: ll[1] })} onApi={(a) => { api.current = a; }} />
            <div className="flex flex-wrap gap-2">
              {mode !== 'look' && (
                <Button variant="secondary" icon={Crosshair} className="sh-ba-press" data-pin-here=""
                  onClick={() => { const c = api.current?.centre(); if (c) addPoint(c); }}>{t('ba.pinHere')}</Button>
              )}
              {mode === 'path' && (
                <>
                  <Button variant="secondary" icon={Undo2} className="sh-ba-press" disabled={path.length === 0} onClick={() => setPath((p) => p.slice(0, -1))}>{t('ba.undoPoint')}</Button>
                  <Button variant="ghost" icon={Trash2} className="sh-ba-press" disabled={path.length === 0} onClick={() => setPath([])}>{t('ba.clearPath')}</Button>
                </>
              )}
            </div>
            <p className="px-1 text-caption text-ink-600" data-path-count={path.length}>{path.length ? tn('ba.pathPoints', path.length) : t('ba.noPath')}</p>
          </div>
        </Card>

        <Card title={t('ba.stopsTitle')}>
          {stops.length === 0 ? <p className="text-ink-600">{t('ba.stopsNone')}</p> : (
            <ol className="divide-y divide-line" data-stop-list="">
              {stops.map((s, i) => (
                <li key={s.id ?? `new-${i}`} className="sh-ba-stop-row" data-stop-row={i + 1}>
                  <span className="sh-ba-stop-num" aria-hidden="true">{i + 1}</span>
                  <div className="sh-ba-stop-fields">
                    <TextField label={t('ba.stopName', { n: i + 1 })} help={i === 0 ? t('ba.stopNameHelp') : undefined} value={s.name} maxLength={80}
                      onChange={(e) => setStop(i, { name: e.currentTarget.value })} />
                    <label className="space-y-1">
                      <span className="block px-1 text-caption font-semibold text-ink-600">{t('ba.stopTime', { n: i + 1 })}</span>
                      <input type="time" className="sh-ba-time" value={s.planned_time ?? ''} onChange={(e) => setStop(i, { planned_time: e.currentTarget.value || null })} />
                    </label>
                    <div className="sh-ba-stop-tools">
                      <button type="button" className="sh-ba-icon-btn sh-ba-press" aria-label={t('ba.stopUp', { n: i + 1 })} disabled={i === 0} onClick={() => moveStop(i, -1)}><ArrowUp aria-hidden="true" className="size-5" /></button>
                      <button type="button" className="sh-ba-icon-btn sh-ba-press" aria-label={t('ba.stopDown', { n: i + 1 })} disabled={i === stops.length - 1} onClick={() => moveStop(i, 1)}><ArrowDown aria-hidden="true" className="size-5" /></button>
                      <button type="button" className="sh-ba-icon-btn sh-ba-press" aria-label={t('ba.stopMove', { n: i + 1 })}
                        onClick={() => { const c = api.current?.centre(); if (c) setStop(i, { lat: c[0], lng: c[1] }); }}><MapPin aria-hidden="true" className="size-5" /></button>
                      <button type="button" className="sh-ba-icon-btn sh-ba-press" aria-label={t('ba.stopRemove', { n: i + 1 })} disabled={s.in_use}
                        onClick={() => setStops((x) => x.filter((_, j) => j !== i))} data-remove-stop={i + 1}><Trash2 aria-hidden="true" className="size-5" /></button>
                    </div>
                    {s.in_use && <p className="text-caption text-ink-600">{t('ba.stopInUse')}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 text-caption text-ink-600">{t('ba.privacy')}</p>
        </Card>

        <Card>
          <Toggle label={t('ba.crossParish')} help={t('ba.crossParishHelp')} checked={cross} onChange={setCross} />
        </Card>

        <div ref={noteRef}>{note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('ba.done') : t('ba.notDone')}>{note.text}</Alert>}</div>
        <Button full icon={Save} busy={busy} onClick={() => void save()} className="sh-ba-press" data-save-route="">{t('ba.saveRoute')}</Button>

        {route && (
          <Card title={t('ba.checksTitle')}>
            {route.readiness.ready ? <p className="font-semibold" data-route-ready="">{t('ba.ready')}</p> : (
              <ul className="space-y-2" data-route-problems="">
                {route.readiness.problems.map((p, i) => (
                  <li key={i} className="text-ink">
                    {p.message}
                    {p.rule === 'R5' && <> <Link to={`/buses/${busId}`} className="font-semibold">{t('bs.addTrackerFor')}</Link></>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {route && <Button variant="ghost" full icon={Trash2} className="sh-ba-press" onClick={() => setRetiring(true)} data-retire-route="">{t('ba.retireRoute')}</Button>}
      </div>

      <Dialog open={retiring} title={t('ba.retireRouteTitle', { route: route?.name ?? '' })} onClose={() => setRetiring(false)}
        actions={<>
          <Button variant="secondary" onClick={() => setRetiring(false)}>{t('ba.cancel')}</Button>
          <Button variant="danger" busy={busy} onClick={() => void retire()} data-confirm-retire-route="">{t('ba.retireRoute')}</Button>
        </>}>
        <p>{t('ba.retireRouteBody')}</p>
      </Dialog>
    </>
  );
}
