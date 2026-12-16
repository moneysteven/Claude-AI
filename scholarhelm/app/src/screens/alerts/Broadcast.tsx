// Emergency broadcast: the admin picks a ready-made message (or writes
// one), chooses who gets it, confirms, and then watches how many have
// seen it. Delivery is in the app only. Text messages (SMS) are off:
// [Owner to fill in: SMS provider and budget].
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Megaphone, Send, Siren } from 'lucide-react';
import { waLink } from '../../lib/whatsapp';
import { Alert, Button, Card, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, Stat, Toggle } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';

export type BroadcastKind = 'closure' | 'early_dismissal' | 'lockdown' | 'weather' | 'other';
export const BROADCAST_KIND: Record<BroadcastKind, string> = {
  closure: 'School closed', early_dismissal: 'Early dismissal', lockdown: 'Lockdown', weather: 'Weather', other: 'Other',
};
interface Template { id: string; kind: BroadcastKind; title: string; body: string }
interface Sent { id: string; title: string; body: string; kind: BroadcastKind; sent_at: string; to_parents: boolean; to_staff: boolean; to_drivers: boolean }
interface Status { recipients: number; seen: number; not_seen: number }

/** "parents, staff and drivers" */
export function audienceText(parents: boolean, staff: boolean, drivers: boolean): string {
  const parts = [parents && 'parents', staff && 'staff', drivers && 'drivers'].filter(Boolean) as string[];
  if (parts.length <= 1) return parts[0] ?? 'nobody';
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

const inputClass = 'w-full rounded-control border border-ink-500 bg-white p-3';

export function SendBroadcast() {
  const { active } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [kind, setKind] = useState<BroadcastKind>('closure');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [parents, setParents] = useState(true);
  const [staff, setStaff] = useState(true);
  const [drivers, setDrivers] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from('broadcast_templates').select('id, kind, title, body').order('kind')
      .then(({ data }) => setTemplates((data as Template[]) ?? []));
  }, []);

  function use(t: Template) {
    setKind(t.kind);
    setTitle(t.title);
    setBody(t.body);
  }

  async function send() {
    if (!active?.school) return;
    setBusy(true);
    setError(null);
    const { data, error: e } = await supabase.rpc('send_emergency_broadcast', {
      p_school_id: active.school.id, p_kind: kind, p_title: title, p_body: body,
      p_to_parents: parents, p_to_staff: staff, p_to_drivers: drivers,
    });
    setBusy(false);
    setConfirm(false);
    if (e) return setError(friendlyError(e));
    navigate(`/alerts/broadcast/${(data as { broadcast_id: string }).broadcast_id}`);
  }

  const ready = title.trim().length > 0 && body.trim().length > 0 && (parents || staff || drivers);
  return (
    <>
      <PageHeader title={t('admin.emergency')} subtitle="Reaches everyone you choose at once, in the app" />
      <div className="space-y-6">
        <Alert tone="info" title={t('sBroadcast.howItIsDelivered')}>
          {t('sBroadcast.inTheAppAs')}
        </Alert>
        {templates.length > 0 && (
          <Card title={t('sBroadcast.startFromAReady')}>
            <div className="flex flex-wrap gap-2">
              {templates.map((t) => (
                <Button key={t.id} variant="secondary" onClick={() => use(t)}>{t.title}</Button>
              ))}
            </div>
          </Card>
        )}
        <Card title={t('quick.message')}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ready) setConfirm(true); }}>
            <div className="space-y-1">
              <label htmlFor="bc-kind" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sBroadcast.type')}</label>
              <select id="bc-kind" value={kind} onChange={(e) => setKind(e.target.value as BroadcastKind)} className={`${inputClass} min-h-12`}>
                {(Object.keys(BROADCAST_KIND) as BroadcastKind[]).map((k) => <option key={k} value={k}>{BROADCAST_KIND[k]}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="bc-title" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sBroadcast.title')}</label>
              <input id="bc-title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputClass} min-h-12`} />
            </div>
            <div className="space-y-1">
              <label htmlFor="bc-body" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('quick.message')}</label>
              <textarea id="bc-body" required rows={4} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} />
              <p className="text-caption text-ink-600">{body.length} {t('sBroadcast.of1000Characters')}</p>
            </div>
            <fieldset className="space-y-1">
              <legend className="font-semibold">{t('sBroadcast.whoGetsIt')}</legend>
              <Toggle label={t('sBroadcast.parentsAndGuardians')} checked={parents} onChange={setParents} />
              <Toggle label={t('sBroadcast.staff')} checked={staff} onChange={setStaff} />
              <Toggle label={t('sBroadcast.busDrivers')} checked={drivers} onChange={setDrivers} />
            </fieldset>
            {!(parents || staff || drivers) && <Alert tone="warning" title={t('sBroadcast.chooseWhoReceivesIt')} />}
            {error && <Alert tone="error" title={t('messages.notSent')}>{error}</Alert>}
            <Button type="submit" variant="danger" icon={Send} full disabled={!ready}>{t('sBroadcast.sendNow')}</Button>
          </form>
        </Card>
      </div>
      <Dialog open={confirm} title={t('sBroadcast.sendThisNow')} onClose={() => setConfirm(false)}
        actions={<>
          <Button variant="secondary" onClick={() => setConfirm(false)}>{t('messages.cancel')}</Button>
          <Button variant="danger" busy={busy} onClick={send}>{t('sBroadcast.yesSendIt')}</Button>
        </>}>
        <p>“{title}{t('sBroadcast.goesToAll')} {audienceText(parents, staff, drivers)} {t('sBroadcast.straightAwayItCannot')}</p>
      </Dialog>
    </>
  );
}

/** After sending: the message, and how many have seen it (refreshes every 15 seconds). */
export function BroadcastStatus() {
  const { id = '' } = useParams();
  const { active } = useAuth();
  const [sent, setSent] = useState<Sent | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    supabase.from('broadcasts').select('id, title, body, kind, sent_at, to_parents, to_staff, to_drivers').eq('id', id).maybeSingle()
      .then(({ data, error: e }) => (e ? setError(friendlyError(e)) : setSent(data as Sent | null)));
  }, [id, tick]);
  useEffect(() => {
    const load = () => supabase.rpc('broadcast_status', { p_broadcast_id: id })
      .then(({ data, error: e }) => (e ? setError(friendlyError(e)) : setStatus(data as Status)));
    void load();
    const t = window.setInterval(load, 15_000);
    return () => window.clearInterval(t);
  }, [id, tick]);

  // Every state has the page title, so the screen reader and the check script know where they are.
  if (error) return <><PageHeader title={t('sBroadcast.broadcastSent')} /><ErrorState message={error} onRetry={() => { setError(null); setTick((t) => t + 1); }} /></>;
  if (!sent || !status) return <><PageHeader title={t('sBroadcast.broadcastSent')} /><Skeleton lines={3} /></>;
  return (
    <>
      <PageHeader title={t('sBroadcast.broadcastSent')} subtitle={`${formatDay(sent.sent_at)}, ${formatTime(sent.sent_at)}`} />
      <div className="space-y-6">
        <Card title={sent.title}>
          <p>{sent.body}</p>
          <p className="mt-2 text-caption text-ink-600">
            {BROADCAST_KIND[sent.kind]} {t('sBroadcast.to')} {audienceText(sent.to_parents, sent.to_staff, sent.to_drivers)}
          </p>
        </Card>
        <div className="grid grid-cols-3 gap-3">
          <Stat label={t('sBroadcast.sentTo')} value={status.recipients} />
          <Stat label={t('sBroadcast.seen')} value={status.seen} tone="ok" />
          <Stat label={t('sBroadcast.notYetSeen')} value={status.not_seen} tone={status.not_seen > 0 ? 'warn' : undefined} />
        </div>
        <p className="text-caption text-ink-600" aria-live="polite">{t('sBroadcast.updatesEvery15Seconds')}</p>
        <Card title={t('sBroadcast.alsoShareOnWhatsapp')}>
          <p className="mb-3 text-ink-600">{t('sBroadcast.opensWhatsappOnThis')}</p>
          <a className="font-semibold" href={waLink(`${sent.title}\n\n${sent.body}\n\n- ${active?.school?.name ?? 'The school'}`)!} target="_blank" rel="noreferrer">{t('sBroadcast.shareOnWhatsapp')}</a>
        </Card>
      </div>
    </>
  );
}

/** What a parent, teacher or driver sees when they open a broadcast. Opening it counts as seen. */
export function BroadcastView() {
  const { id = '' } = useParams();
  const [sent, setSent] = useState<Sent | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from('broadcasts').select('id, title, body, kind, sent_at, to_parents, to_staff, to_drivers').eq('id', id).maybeSingle()
      .then(({ data, error: e }) => {
        if (e) return setError(friendlyError(e));
        setSent(data as Sent | null);
        if (data) void supabase.rpc('mark_broadcast_seen', { p_broadcast_id: id }).then(() => undefined); // .then() sends it
      });
  }, [id]);

  if (error) return <><PageHeader title={t('sBroadcast.urgentMessageFromThe')} /><ErrorState message={error} /></>;
  if (sent === undefined) return <><PageHeader title={t('sBroadcast.urgentMessageFromThe')} /><Skeleton lines={2} /></>;
  if (sent === null) return <><PageHeader title={t('sBroadcast.urgentMessageFromThe')} /><EmptyState icon={Megaphone} title={t('sBroadcast.thisMessageIsNot')} /></>;
  return (
    <>
      <PageHeader title={t('sBroadcast.urgentMessageFromThe')} />
      <div role="alert" className="space-y-3 rounded-card border-2 border-danger bg-danger-50 p-5">
        <p className="flex items-center gap-2 text-title-sm font-semibold text-danger">
          <Siren aria-hidden="true" className="size-6" /> {sent.title}
        </p>
        <p className="text-lead">{sent.body}</p>
        <p className="text-caption text-ink-600">{t('sBroadcast.sent')} {formatDay(sent.sent_at)}, {formatTime(sent.sent_at)}</p>
      </div>
    </>
  );
}
