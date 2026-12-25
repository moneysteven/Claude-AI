// The school admin's Alerts tab: everything waiting for a decision.
// Bus SOS, reported messages, data requests and incidents, plus the
// last emergency broadcasts. Every action goes through a server
// function that checks the person is this school's admin.
import { useState } from 'react';
import {
  ClipboardList, Flag, Megaphone, MapPin, ShieldQuestion, Siren, CheckCircle2,
} from 'lucide-react';
import { Alert, Badge, Button, ButtonLink, Card, Dialog, EmptyState, ListRow, Loadable, PageHeader, Toggle } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay, formatTime, relativeTime } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { useSchoolKind } from '../../lib/schoolKind';
import { t } from '../../lib/i18n';

export interface Sos {
  id: string; raised_at: string; acknowledged_at: string | null; note: string | null;
  lat: number | null; lng: number | null; route: string; driver: string;
}
export interface ReportedMessage {
  report_id: string; message_id: string; reason: string; reported_at: string; reported_by: string;
  sender: string; body: string; sent_at: string; hidden: boolean; subject: string;
}
export type DataRequestKind = 'access' | 'correction' | 'deletion';
export type DataRequestStatus = 'received' | 'in_progress' | 'completed' | 'refused' | 'withdrawn';
export interface DataRequest {
  id: string; kind: DataRequestKind; details: string; status: DataRequestStatus; due_on: string | null;
  created_at: string; student: string; requested_by: string;
}
export type IncidentStatus = 'open' | 'under_review' | 'closed';
export interface Incident {
  id: string; occurred_at: string; category: string; description: string; action_taken: string | null;
  status: IncidentStatus; student: string; class: string | null; reported_by: string;
}
export interface BroadcastRow { id: string; title: string; kind: string; sent_at: string; recipients: number; seen: number }
export interface AdminAlerts {
  sos: Sos[]; reports: ReportedMessage[]; data_requests: DataRequest[]; incidents: Incident[]; broadcasts: BroadcastRow[];
}

export const REQUEST_KIND: Record<DataRequestKind, string> = {
  access: 'See the data', correction: 'Correct the data', deletion: 'Delete the data',
};
export const REQUEST_STATUS: Record<DataRequestStatus, string> = {
  received: 'Received', in_progress: 'Being worked on', completed: 'Completed', refused: 'Refused', withdrawn: 'Withdrawn',
};
export const INCIDENT_STATUS: Record<IncidentStatus, string> = {
  open: 'Open', under_review: 'Being reviewed', closed: 'Closed',
};

/** A plain map link for an SOS location (OpenStreetMap, free, opened only when tapped). */
export function mapLink(lat: number | null, lng: number | null): string | null {
  if (lat === null || lng === null) return null;
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="mb-1 block px-1 text-caption font-semibold text-ink-600">{label}</label>
      {children}
    </div>
  );
}
const inputClass = 'w-full rounded-control border border-ink-500 bg-white p-3';

function SosItem({ s, onDone }: { s: Sos; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const link = mapLink(s.lat, s.lng);

  async function act(acknowledgeOnly: boolean) {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc('resolve_sos', { p_sos_id: s.id, p_acknowledge_only: acknowledgeOnly, p_note: acknowledgeOnly ? null : note });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setOpen(false);
    onDone();
  }

  return (
    <li className="space-y-2 py-3">
      <p className="font-semibold">{s.route}{t('sAlerts.sosFrom')} {s.driver}</p>
      <p className="text-ink-600">{formatDay(s.raised_at)}, {formatTime(s.raised_at)} ({relativeTime(s.raised_at)})</p>
      {s.note && <p>“{s.note}”</p>}
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-2 font-semibold">
          <MapPin aria-hidden="true" className="size-5" /> {t('sAlerts.openTheLocationIn')}
        </a>
      ) : <p className="text-ink-600">{t('sAlerts.noLocationWasShared')}</p>}
      <p>{s.acknowledged_at ? <Badge kind="pending">{t('sAlerts.seen')} {relativeTime(s.acknowledged_at)}</Badge> : <Badge kind="absent">{t('sAlerts.notYetSeen')}</Badge>}</p>
      {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        {!s.acknowledged_at && <Button variant="danger" busy={busy && !open} onClick={() => act(true)}>{t('sAlerts.iMDealingWith')}</Button>}
        <Button variant="secondary" onClick={() => setOpen(true)}>{t('sAlerts.markResolved')}</Button>
      </div>
      <Dialog open={open} title={t('sAlerts.markTheSosResolved')} onClose={() => setOpen(false)}
        actions={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('messages.cancel')}</Button>
          <Button busy={busy} disabled={note.trim().length < 3} onClick={() => act(false)}>{t('sAlerts.markResolved')}</Button>
        </>}>
        <Field id={`sos-${s.id}`} label={t('sAlerts.whatHappenedKeptOn')}>
          <textarea id={`sos-${s.id}`} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </Field>
      </Dialog>
    </li>
  );
}

function ReportItem({ r, onDone }: { r: ReportedMessage; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'hide' | 'keep' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(hide: boolean) {
    setBusy(hide ? 'hide' : 'keep');
    setError(null);
    const { error: e } = await supabase.rpc('moderate_message', { p_message_id: r.message_id, p_hide: hide, p_reason: reason });
    setBusy(null);
    if (e) return setError(friendlyError(e));
    onDone();
  }

  const id = `rep-${r.report_id}`;
  return (
    <li className="space-y-2 py-3">
      <p className="font-semibold">“{r.subject}{t('sAlerts.messageFrom')} {r.sender}</p>
      <blockquote className="rounded-control border-l-4 border-warn bg-page p-3">{r.body}</blockquote>
      <p className="text-ink-600">{t('sAlerts.reportedBy')} {r.reported_by}, {relativeTime(r.reported_at)}: {r.reason}</p>
      <Field id={id} label={t('sAlerts.yourReasonKeptOn')}>
        <input id={id} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className={`${inputClass} min-h-12`} />
      </Field>
      {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" busy={busy === 'hide'} disabled={busy !== null || reason.trim().length < 3} onClick={() => act(true)}>{t('sAlerts.hideTheMessage')}</Button>
        <Button variant="secondary" busy={busy === 'keep'} disabled={busy !== null || reason.trim().length < 3} onClick={() => act(false)}>{t('sAlerts.keepIt')}</Button>
      </div>
      <p className="text-caption text-ink-600">{t('sAlerts.hiddenMessagesShowHidden')}</p>
    </li>
  );
}

function DataRequestItem({ d, onDone }: { d: DataRequest; onDone: () => void }) {
  const [status, setStatus] = useState<DataRequestStatus>(d.status === 'received' ? 'in_progress' : d.status);
  const [outcome, setOutcome] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closing = status === 'completed' || status === 'refused';

  async function save() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc('update_data_request', { p_request_id: d.id, p_status: status, p_outcome: outcome || null });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    onDone();
  }

  return (
    <li className="space-y-2 py-3">
      <p className="font-semibold">{REQUEST_KIND[d.kind]}: {d.student}</p>
      <p className="text-ink-600">
        {t('sAlerts.from')} {d.requested_by}, {formatDay(d.created_at)}. {d.due_on ? `Reply by ${formatDay(d.due_on)}.` : 'Reply deadline: attorney to confirm.'}
      </p>
      <p>{d.details}</p>
      <p><Badge kind="pending">{REQUEST_STATUS[d.status]}</Badge></p>
      <Field id={`dr-s-${d.id}`} label={t('sAlerts.changeTheStatusTo')}>
        <select id={`dr-s-${d.id}`} value={status} onChange={(e) => setStatus(e.target.value as DataRequestStatus)} className={`${inputClass} min-h-12`}>
          <option value="in_progress">{REQUEST_STATUS.in_progress}</option>
          <option value="completed">{REQUEST_STATUS.completed}</option>
          <option value="refused">{REQUEST_STATUS.refused}</option>
        </select>
      </Field>
      <Field id={`dr-o-${d.id}`} label={closing ? 'What was done (the parent sees the status)' : 'Notes (optional)'}>
        <textarea id={`dr-o-${d.id}`} rows={3} maxLength={2000} value={outcome} onChange={(e) => setOutcome(e.target.value)} className={inputClass} />
      </Field>
      {status === 'refused' && <Alert tone="warning" title={t('sAlerts.refusingARequest')}>{t('sAlerts.checkTheReasonWith')}</Alert>}
      {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
      <Button busy={busy} disabled={closing && outcome.trim().length === 0} onClick={save}>{t('sAlerts.save')}</Button>
    </li>
  );
}

function IncidentItem({ i, onDone }: { i: Incident; onDone: () => void }) {
  const [status, setStatus] = useState<IncidentStatus>(i.status === 'open' ? 'under_review' : i.status);
  const [share, setShare] = useState(false);
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc('review_incident', {
      p_incident_id: i.id, p_status: status, p_share_with_parent: share, p_parent_summary: share ? summary : null,
    });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    onDone();
  }

  return (
    <li className="space-y-2 py-3">
      <p className="font-semibold">{i.category}: {i.student}{i.class ? ` (${i.class})` : ''}</p>
      <p className="text-ink-600">{formatDay(i.occurred_at)}, {formatTime(i.occurred_at)}{t('sAlerts.reportedBy2')} {i.reported_by}.</p>
      <p>{i.description}</p>
      {i.action_taken && <p className="text-ink-600">{t('sAlerts.actionTaken')} {i.action_taken}</p>}
      <p><Badge kind="pending">{INCIDENT_STATUS[i.status]}</Badge></p>
      <Field id={`in-s-${i.id}`} label={t('sAlerts.status')}>
        <select id={`in-s-${i.id}`} value={status} onChange={(e) => setStatus(e.target.value as IncidentStatus)} className={`${inputClass} min-h-12`}>
          <option value="under_review">{INCIDENT_STATUS.under_review}</option>
          <option value="closed">{INCIDENT_STATUS.closed}</option>
        </select>
      </Field>
      <Toggle label={t('sAlerts.shareASummaryWith')} help="Parents see only the summary you write, never the full report." checked={share} onChange={setShare} />
      {share && (
        <Field id={`in-p-${i.id}`} label={t('sAlerts.summaryForTheParents')}>
          <textarea id={`in-p-${i.id}`} rows={3} maxLength={1000} value={summary} onChange={(e) => setSummary(e.target.value)} className={inputClass} />
        </Field>
      )}
      {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
      <Button busy={busy} disabled={share && summary.trim().length === 0} onClick={save}>{t('sAlerts.save')}</Button>
    </li>
  );
}

function Section<T>({ title, icon, items, empty, render }:
  { title: string; icon: typeof Siren; items: T[]; empty: string; render: (item: T) => React.ReactNode }) {
  return (
    <Card title={`${title} (${items.length})`}>
      {items.length === 0 ? <EmptyState icon={icon} title={empty} /> : <ul className="divide-y divide-line">{items.map(render)}</ul>}
    </Card>
  );
}

export default function AlertsHome() {
  const { active } = useAuth();
  const state = useRpc<AdminAlerts>(active?.school ? 'admin_alerts' : null, { p_school: active?.school?.id });
  // Primary schools have no school bus, so no Bus SOS section (decision 118).
  const noBus = useSchoolKind(active?.school?.id) === 'primary';
  return (
    <>
      <PageHeader title={t('shell.alerts')} subtitle="Everything waiting for you"
        action={<ButtonLink to="/alerts/broadcast" variant="danger" icon={Megaphone}>{t('admin.emergency')}</ButtonLink>} />
      <Loadable state={state} lines={4}>
        {(d) => (
          <div className="space-y-6">
            {!noBus && d.sos.length > 0 && (
              <Alert tone="error" title={`Bus SOS: ${d.sos.length} open`}>{t('sAlerts.dealWithTheseFirst')}</Alert>
            )}
            {!noBus && (
              <Section title={t('sAlerts.busSos')} icon={Siren} items={d.sos} empty="No SOS open"
                render={(s) => <SosItem key={s.id} s={s} onDone={state.reload} />} />
            )}
            <Section title={t('sAlerts.reportedMessages')} icon={Flag} items={d.reports} empty="No reported messages"
              render={(r) => <ReportItem key={r.report_id} r={r} onDone={state.reload} />} />
            <Section title={t('sAlerts.dataRequests')} icon={ShieldQuestion} items={d.data_requests} empty="No open data requests"
              render={(r) => <DataRequestItem key={r.id} d={r} onDone={state.reload} />} />
            <Section title={t('sAlerts.incidentsToReview')} icon={ClipboardList} items={d.incidents} empty="No incidents to review"
              render={(i) => <IncidentItem key={i.id} i={i} onDone={state.reload} />} />
            <Card title={t('sAlerts.recentEmergencyBroadcasts')}>
              {d.broadcasts.length === 0 ? <EmptyState icon={CheckCircle2} title={t('sAlerts.noneSentYet')} /> : (
                <div className="divide-y divide-line">
                  {d.broadcasts.map((b) => (
                    <ListRow key={b.id} to={`/alerts/broadcast/${b.id}`} icon={Megaphone} title={b.title}
                      detail={`${relativeTime(b.sent_at)} · seen by ${b.seen} of ${b.recipients}`} />
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </Loadable>
    </>
  );
}
