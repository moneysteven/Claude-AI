// The school admin's Buses (owner's answer 4, 28 December 2026): every bus of
// the school with its GPS tracker status (Live / Last seen N min ago / No
// tracker / Locked), add, edit and retire a bus, and on each bus its tracker
// (Add tracker with the secret shown once, Replace secret, Remove tracker,
// Unlock) and its routes. Every change is made by a server function that
// checks the admin and writes the audit log. No child's name anywhere.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Bus, ChevronRight, Copy, KeyRound, Lock, Plus, Route as RouteIcon, Settings2, Trash2, Unlock as UnlockIcon } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, Dialog, EmptyState, ListRow, Loadable, PageHeader, TextField } from '../../../design';
import { useAuth } from '../../../auth/AuthProvider';
import { friendlyError, supabase } from '../../../lib/supabase';
import { useRpc } from '../../../lib/useRpc';
import { formatDay, relativeTime } from '../../../lib/format';
import { clock12 } from '../../../lib/busMath';
import { tap } from '../../../lib/haptics';
import { t, tn } from '../../../lib/i18n';
import { busStatus, routeSummary, stopsLabel, trackerAddress, type AdminBus, type AdminBusList, type OneTimeSecret } from './data';
import './busadmin.css';

type Note = { ok: boolean; text: string } | null;

export function StatusPill({ bus, list }: { bus: AdminBus; list: Pick<AdminBusList, 'live_minutes' | 'tracking_on'> }) {
  const s = busStatus(bus, list.live_minutes, list.tracking_on);
  return <span className="sh-ba-pill" data-status={s.status} data-bus-status={s.status}>{s.text}</span>;
}

/** The school's bus list. */
export default function Buses() {
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const state = useRpc<AdminBusList>(school ? 'admin_school_bus_list' : null, { p_school: school });
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title={t('ba.listTitle')} subtitle={t('ba.listSubtitle')}
        action={<Button icon={Plus} className="sh-ba-press" onClick={() => { void tap('tab'); setAdding(true); }} data-add-bus="">{t('ba.addBus')}</Button>} />
      <div className="space-y-4" data-bus-admin="">
        <Loadable state={state} lines={4}>
          {(list) => {
            const live = list.buses.filter((b) => b.active);
            const retired = list.buses.filter((b) => !b.active);
            return (
              <>
                {!list.tracking_on && (
                  <Alert tone="warning" title={t('bs.trackingTitle')} action={<ButtonLink to="/bus-settings" variant="secondary">{t('ba.openSettings')}</ButtonLink>}>
                    {t('ba.trackingOffNote')}
                  </Alert>
                )}
                {live.length === 0 ? (
                  <Card><EmptyState icon={Bus} title={t('ba.noBuses')}>{t('ba.noBusesBody')}</EmptyState></Card>
                ) : (
                  <Card flush>
                    <ul className="divide-y divide-line px-4" aria-label={t('ba.listTitle')}>
                      {live.map((b) => (
                        <li key={b.id}>
                          <Link to={`/buses/${b.id}`} className="sh-ba-row sh-row sh-ba-press" aria-label={t('ba.openBus', { bus: b.name })} data-bus-row={b.name}>
                            <span className="sh-ba-bus-icon" aria-hidden="true"><Bus className="size-5" /></span>
                            <span className="sh-ba-row-main">
                              <span className="sh-ba-row-title">{b.name}</span>
                              <span className="sh-ba-row-sub">{routeSummary(b.routes)}</span>
                              <StatusPill bus={b} list={list} />
                            </span>
                            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-500" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
                {retired.length > 0 && (
                  <Card title={t('ba.retiredTitle')}>
                    <ul className="divide-y divide-line">
                      {retired.map((b) => (
                        <li key={b.id} className="sh-ba-row" data-retired-bus={b.name}>
                          <span className="sh-ba-row-main"><span className="sh-ba-row-title">{b.name}</span></span>
                          <StatusPill bus={b} list={list} />
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
              </>
            );
          }}
        </Loadable>
        <Card>
          <div className="divide-y divide-line">
            <ListRow to="/bus-settings" icon={Settings2} title={t('ba.settings')} detail={t('ba.settingsDetail')} />
            <ListRow to="/bus" icon={RouteIcon} title={t('ba.liveMap')} detail={t('ba.liveMapDetail')} />
          </div>
        </Card>
      </div>
      {school && <BusForm open={adding} school={school} bus={null} onClose={() => setAdding(false)}
        onSaved={(id) => { setAdding(false); navigate(`/buses/${id}`); }} />}
    </>
  );
}

/** Add a bus (bus null) or change its name, plate and seats. */
function BusForm({ open, school, bus, onClose, onSaved }: { open: boolean; school: string; bus: AdminBus | null; onClose: () => void; onSaved: (id: string) => void }) {
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [seats, setSeats] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setName(bus?.name ?? '');
    setPlate(bus?.plate_number ?? '');
    setSeats(bus?.capacity != null ? String(bus.capacity) : '');
    setError(null);
  }, [open, bus]);
  async function save() {
    setBusy(true);
    setError(null);
    const { data, error: e } = await supabase.rpc('save_bus', {
      p_school: school, p_bus_id: bus?.id ?? null, p_name: name, p_plate: plate || null, p_capacity: seats ? Number(seats) : null,
    });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    void tap('tab');
    onSaved(data as string);
  }
  return (
    <Dialog open={open} title={bus ? t('ba.editBus') : t('ba.addBusTitle')} onClose={onClose}
      actions={<>
        <Button variant="secondary" onClick={onClose}>{t('ba.cancel')}</Button>
        <Button busy={busy} disabled={!name.trim()} onClick={() => void save()} className="sh-ba-press" data-save-bus="">{t('ba.save')}</Button>
      </>}>
      <div className="space-y-4" data-bus-form="">
        <TextField label={t('ba.busName')} help={t('ba.busNameHelp')} value={name} maxLength={40} onChange={(e) => setName(e.currentTarget.value)} />
        <TextField label={t('ba.plate')} value={plate} maxLength={12} autoCapitalize="characters" onChange={(e) => setPlate(e.currentTarget.value.toUpperCase())} />
        <TextField label={t('ba.seats')} value={seats} inputMode="numeric" maxLength={3} onChange={(e) => setSeats(e.currentTarget.value.replace(/\D/g, ''))} />
        {error && <Alert tone="error" title={t('ba.notDone')}>{error}</Alert>}
      </div>
    </Dialog>
  );
}

/** Copy to the clipboard, with "Copied" for a moment. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('ok');
      void tap('tab');
    } catch {
      setState('fail');
    }
    window.setTimeout(() => setState('idle'), 2000);
  }
  return (
    <>
      <Button variant="secondary" icon={Copy} onClick={() => void copy()} className="sh-ba-press" aria-label={`${t('ba.copy')}: ${label}`}>
        {state === 'ok' ? t('ba.copied') : t('ba.copy')}
      </Button>
      {state === 'fail' && <p className="text-caption text-ink-600" role="status">{t('ba.copyFailed')}</p>}
    </>
  );
}

/** The tracker's ID and secret, once, with the set-up card. Closing forgets the secret. */
export function SecretSheet({ secret, busName, fresh, onClose }: { secret: OneTimeSecret | null; busName: string; fresh: boolean; onClose: () => void }) {
  return (
    <Dialog open={secret !== null} title={fresh ? t('ba.secretTitle') : t('ba.secretNewTitle')} onClose={onClose}
      actions={<Button onClick={onClose} className="sh-ba-press" data-secret-saved="">{t('ba.secretSaved')}</Button>}>
      {secret && (
        <div className="space-y-4" data-one-time-secret="">
          <p className="sh-ba-once" role="alert"><Lock aria-hidden="true" className="size-5 shrink-0" />{t('ba.secretOnce')}</p>
          <div className="space-y-2">
            <p className="text-caption font-semibold text-ink-600">{t('ba.trackerId')}</p>
            <code className="sh-ba-secret" data-tracker-id="">{secret.tracker_id}</code>
            <CopyButton text={secret.tracker_id} label={t('ba.trackerId')} />
          </div>
          <div className="space-y-2">
            <p className="text-caption font-semibold text-ink-600">{t('ba.secret')}</p>
            <code className="sh-ba-secret" data-tracker-secret="">{secret.secret}</code>
            <CopyButton text={secret.secret} label={t('ba.secret')} />
          </div>
          <SetupCard busName={busName} />
        </div>
      )}
    </Dialog>
  );
}

/** Where and what a tracker sends (plain words for whoever sets it up). */
export function SetupCard({ busName }: { busName: string }) {
  return (
    <section className="space-y-2" aria-label={t('ba.setupTitle')} data-setup-card="">
      <h3 className="text-row font-semibold">{t('ba.setupTitle')}</h3>
      <dl className="sh-ba-kv">
        <dt>{t('ba.setupAddress')}</dt><dd className="sh-ba-code" data-tracker-address="">{trackerAddress()}</dd>
        <dt>{t('ba.setupMethod')}</dt><dd className="sh-ba-code">{t('ba.setupMethodValue')}</dd>
        <dt>{t('ba.setupHeader')}</dt><dd className="sh-ba-code">{t('ba.setupHeaderValue')}</dd>
        <dt>{t('ba.setupFields')}</dt><dd>{t('ba.setupFieldsBody')}</dd>
      </dl>
      <p className="text-caption text-ink-600">{t('ba.setupHowOften')}</p>
      <p className="text-caption text-ink-600">{t('ba.setupBusId', { bus: busName })}</p>
      <p className="text-caption text-ink-600">{t('ba.setupGuide')}</p>
    </section>
  );
}

/** One bus: details, its GPS tracker and its routes. */
export function BusDetail() {
  const { busId } = useParams();
  const { active } = useAuth();
  const school = active?.school?.id ?? null;
  const state = useRpc<AdminBusList>(school ? 'admin_school_bus_list' : null, { p_school: school });
  const navigate = useNavigate();
  const [note, setNote] = useState<Note>(null);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<null | 'retire' | 'remove' | 'replace' | 'add'>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<OneTimeSecret | null>(null);
  const [fresh, setFresh] = useState(true);

  const bus = state.data?.buses.find((b) => b.id === busId) ?? null;
  const close = () => { setConfirm(null); setError(null); };

  async function run(fn: string, args: Record<string, unknown>, done: (data: unknown) => void) {
    setBusy(true);
    setError(null);
    const { data, error: e } = await supabase.rpc(fn, args);
    setBusy(false);
    if (e) { setError(friendlyError(e)); return; }
    void tap('tab');
    done(data);
    state.reload();
  }

  if (!state.data || !bus) {
    return (
      <>
        <PageHeader title={t('ba.listTitle')} />
        <Loadable state={state} lines={4}>{() => <Card><EmptyState icon={Bus} title={t('ba.noBuses')}>{t('ba.noBusesBody')}</EmptyState></Card>}</Loadable>
      </>
    );
  }
  const list = state.data;
  const tr = bus.tracker;
  return (
    <>
      <PageHeader title={bus.name} subtitle={[bus.plate_number, bus.capacity ? t('ba.seatsN', { n: bus.capacity }) : null].filter(Boolean).join(' · ') || undefined}
        action={<StatusPill bus={bus} list={list} />} />
      <div className="space-y-4" data-bus-detail={bus.name}>
        {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('ba.done') : t('ba.notDone')}>{note.text}</Alert>}

        <Card title={t('ba.trackerTitle')}>
          {!tr ? (
            <div className="space-y-4" data-tracker-none="">
              <p className="text-ink-600">{t('ba.trackerNone')}</p>
              {bus.active && <Button icon={Plus} className="sh-ba-press" onClick={() => { setLabel(''); setConfirm('add'); }} data-add-tracker="">{t('ba.addTracker')}</Button>}
            </div>
          ) : (
            <div className="space-y-4" data-tracker={tr.label}>
              <div>
                <p className="text-row font-semibold">{tr.label}</p>
                <p className="text-caption text-ink-600">{t('ba.trackerAdded', { date: formatDay(tr.created_at) })}</p>
                <p className="text-caption text-ink-600">{tr.last_report_at ? t('ba.lastReport', { when: relativeTime(tr.last_report_at) }) : t('ba.neverReported')}</p>
              </div>
              {tr.locked && (
                <Alert tone="error" title={t('ba.statusLocked')}
                  action={<Button variant="secondary" icon={UnlockIcon} busy={busy} className="sh-ba-press" data-unlock-tracker=""
                    onClick={() => void run('unlock_bus_tracker', { p_tracker_id: tr.id }, () => setNote({ ok: true, text: t('ba.unlocked') }))}>{t('ba.unlock')}</Button>}>
                  {t('ba.lockedBody')}
                </Alert>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={KeyRound} className="sh-ba-press" onClick={() => setConfirm('replace')} data-replace-secret="">{t('ba.replaceSecret')}</Button>
                <Button variant="ghost" icon={Trash2} className="sh-ba-press" onClick={() => setConfirm('remove')} data-remove-tracker="">{t('ba.removeTracker')}</Button>
              </div>
              <SetupCard busName={bus.name} />
            </div>
          )}
        </Card>

        <Card title={t('ba.routesTitle')} action={bus.active ? <ButtonLink to={`/buses/${bus.id}/routes/new`} variant="secondary" icon={Plus} className="sh-ba-press" data-add-route="">{t('ba.addRoute')}</ButtonLink> : undefined}>
          {bus.routes.length === 0 ? <p className="text-ink-600">{t('ba.noRoutes')}</p> : (
            <div className="divide-y divide-line">
              {bus.routes.map((r) => (
                <ListRow key={r.id} to={`/buses/${bus.id}/routes/${r.id}`} icon={RouteIcon} title={r.name}
                  detail={[
                    r.direction === 'to_school' ? t('ba.toSchool') : t('ba.fromSchool'),
                    r.run_starts ? t('ba.times', { from: clock12(r.run_starts) ?? '', to: clock12(r.run_ends) ?? '' }) : t('ba.noTimes'),
                    stopsLabel(r.stop_count),
                    r.has_path ? t('ba.pathDrawn') : t('ba.pathMissing'),
                  ].join(' · ')} />
              ))}
            </div>
          )}
        </Card>

        {bus.active && (
          <Card title={t('ba.editBus')}>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="sh-ba-press" onClick={() => setEditing(true)} data-edit-bus="">{t('ba.editBus')}</Button>
              <Button variant="ghost" icon={Trash2} className="sh-ba-press" onClick={() => setConfirm('retire')} data-retire-bus="">{t('ba.retireBus')}</Button>
            </div>
          </Card>
        )}
        <p className="px-1 text-caption text-ink-600">{tn('ba.routeCount', bus.routes.length)}</p>
      </div>

      {school && <BusForm open={editing} school={school} bus={bus} onClose={() => setEditing(false)}
        onSaved={() => { setEditing(false); setNote({ ok: true, text: t('ba.saved') }); state.reload(); }} />}

      <Dialog open={confirm === 'add'} title={t('ba.addTrackerTitle', { bus: bus.name })} onClose={close}
        actions={<>
          <Button variant="secondary" onClick={close}>{t('ba.cancel')}</Button>
          <Button busy={busy} disabled={!label.trim()} className="sh-ba-press" data-confirm-add-tracker=""
            onClick={() => void run('register_bus_tracker', { p_bus_id: bus.id, p_label: label }, (d) => { close(); setFresh(true); setSecret(d as OneTimeSecret); })}>
            {t('ba.addTracker')}
          </Button>
        </>}>
        <div className="space-y-4">
          <p className="text-ink-600">{t('ba.addTrackerBody')}</p>
          <TextField label={t('ba.trackerLabel')} help={t('ba.trackerLabelHelp')} value={label} maxLength={60} onChange={(e) => setLabel(e.currentTarget.value)} data-tracker-label="" />
          {error && <Alert tone="error" title={t('ba.notDone')}>{error}</Alert>}
        </div>
      </Dialog>

      <Dialog open={confirm === 'replace'} title={t('ba.replaceTitle')} onClose={close}
        actions={<>
          <Button variant="secondary" onClick={close}>{t('ba.cancel')}</Button>
          <Button variant="danger" busy={busy} className="sh-ba-press" data-confirm-replace=""
            onClick={() => tr && void run('replace_bus_tracker_secret', { p_tracker_id: tr.id }, (d) => { close(); setFresh(false); setSecret(d as OneTimeSecret); })}>
            {t('ba.replaceSecret')}
          </Button>
        </>}>
        <p>{t('ba.replaceBody')}</p>
        {error && <div className="mt-4"><Alert tone="error" title={t('ba.notDone')}>{error}</Alert></div>}
      </Dialog>

      <Dialog open={confirm === 'remove'} title={t('ba.removeTitle')} onClose={close}
        actions={<>
          <Button variant="secondary" onClick={close}>{t('ba.cancel')}</Button>
          <Button variant="danger" busy={busy} className="sh-ba-press" data-confirm-remove=""
            onClick={() => tr && void run('revoke_bus_tracker', { p_tracker_id: tr.id }, () => { close(); setNote({ ok: true, text: t('ba.removed', { bus: bus.name }) }); })}>
            {t('ba.removeTracker')}
          </Button>
        </>}>
        <p>{t('ba.removeBody', { bus: bus.name })}</p>
        {error && <div className="mt-4"><Alert tone="error" title={t('ba.notDone')}>{error}</Alert></div>}
      </Dialog>

      <Dialog open={confirm === 'retire'} title={t('ba.retireBusTitle', { bus: bus.name })} onClose={close}
        actions={<>
          <Button variant="secondary" onClick={close}>{t('ba.cancel')}</Button>
          <Button variant="danger" busy={busy} className="sh-ba-press" data-confirm-retire=""
            onClick={() => void run('retire_bus', { p_bus_id: bus.id }, () => { close(); navigate('/buses'); })}>
            {t('ba.retireBus')}
          </Button>
        </>}>
        <p>{t('ba.retireBusBody', { bus: bus.name })}</p>
        {error && <div className="mt-4"><Alert tone="error" title={t('ba.notDone')}>{error}</Alert></div>}
      </Dialog>

      <SecretSheet secret={secret} busName={bus.name} fresh={fresh} onClose={() => setSecret(null)} />
    </>
  );
}
