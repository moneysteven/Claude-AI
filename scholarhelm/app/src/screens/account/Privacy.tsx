// Privacy: the notice, consent for each child, and asking to see,
// correct or delete a child's information.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { Alert, Badge, Button, Card, Dialog, Loadable, PageHeader, Skeleton } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { PrivacyNoticeText } from '../../auth/FirstRun';
import { formatDay } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import type { Child } from '../home/FamilyHome';
import { t } from '../../lib/i18n';

interface Notice { id: string; version: string; body_md: string; published_at: string; attorney_reviewed: boolean }
interface Consent { id: string; student_id: string; purposes: string[]; given_at: string; withdrawn_at: string | null }
interface DataRequest { id: string; student_id: string; kind: 'access' | 'correction' | 'deletion'; status: string; created_at: string; due_on: string | null }

// Owner decision: keep this wording for now. Attorney to confirm.
export const PURPOSES: { key: string; label: string; help: string }[] = [
  { key: 'school_records', label: 'School records', help: 'Attendance, marks, homework and reports kept by the school.' },
  { key: 'attendance_alerts', label: 'Attendance alerts', help: 'Tell me when my child is absent or late.' },
  { key: 'bus_tracking', label: 'School bus check-ins', help: 'Record when my child boards and gets off the school bus.' },
];

const KIND_TEXT = { access: 'See a copy', correction: 'Correct something', deletion: 'Delete' } as const;
const STATUS_TEXT: Record<string, string> = { received: 'Received', in_progress: 'Being worked on', completed: 'Done', refused: 'Refused', withdrawn: 'Withdrawn' };

function ConsentCard({ child, notice, consent, onChange }: { child: Child; notice: Notice; consent: Consent | undefined; onChange: () => void }) {
  const [chosen, setChosen] = useState<string[]>(consent?.purposes ?? PURPOSES.map((p) => p.key));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  async function give() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc('give_consent', { p_student_id: child.id, p_notice_id: notice.id, p_purposes: chosen });
    setBusy(false);
    if (e) setError(friendlyError(e));
    else onChange();
  }
  async function withdraw() {
    if (!consent) return;
    setBusy(true);
    const { error: e } = await supabase.rpc('withdraw_consent', { p_consent_id: consent.id, p_reason: null });
    setBusy(false);
    setConfirmWithdraw(false);
    if (e) setError(friendlyError(e));
    else onChange();
  }

  return (
    <Card as="article" title={`${child.first_name} ${child.last_name}`}
      action={consent ? <Badge kind="approved">{t('sPrivacy.consentGiven')}</Badge> : <Badge kind="warning">{t('sPrivacy.decisionNeeded')}</Badge>}>
      {consent ? (
        <div className="space-y-3">
          <p>{t('sPrivacy.given')} {formatDay(consent.given_at)} {t('sPrivacy.for')}</p>
          <ul className="list-disc pl-6">
            {consent.purposes.map((k) => <li key={k}>{PURPOSES.find((p) => p.key === k)?.label ?? k}</li>)}
          </ul>
          <Button variant="secondary" icon={ShieldOff} onClick={() => setConfirmWithdraw(true)}>{t('sPrivacy.withdrawConsent')}</Button>
        </div>
      ) : (
        <fieldset className="space-y-3">
          <legend className="mb-2">{t('sPrivacy.chooseWhatYouAgree')}</legend>
          {PURPOSES.map((p) => (
            <label key={p.key} className="flex min-h-12 cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 size-5 accent-helm" checked={chosen.includes(p.key)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, p.key] : chosen.filter((x) => x !== p.key))} />
              <span><span className="font-semibold">{p.label}</span><br /><span className="text-ink-600">{p.help}</span></span>
            </label>
          ))}
          <p className="text-caption text-ink-600">{t('sPrivacy.wordingAttorneyToConfirm')}</p>
          <Button icon={ShieldCheck} busy={busy} disabled={chosen.length === 0} onClick={give}>{t('sPrivacy.saveMyDecision')}</Button>
        </fieldset>
      )}
      {error && <div className="mt-3"><Alert tone="error" title={t('study.notSaved')}>{error}</Alert></div>}
      <Dialog open={confirmWithdraw} title={`Withdraw consent for ${child.first_name}?`} onClose={() => setConfirmWithdraw(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmWithdraw(false)}>{t('sPrivacy.keepIt')}</Button>
            <Button variant="danger" busy={busy} onClick={withdraw}>{t('sPrivacy.withdraw')}</Button>
          </>
        }>
        <p>{t('sPrivacy.theSchoolWillBe')}</p>
      </Dialog>
    </Card>
  );
}

function DataRequestForm({ children, onSent }: { children: Child[]; onSent: () => void }) {
  const [student, setStudent] = useState(children[0]?.id ?? '');
  const [kind, setKind] = useState<'access' | 'correction' | 'deletion'>('access');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('submit_data_request', { p_student_id: student, p_kind: kind, p_details: details });
    setBusy(false);
    if (err) setError(friendlyError(err));
    else {
      setSent(true);
      setDetails('');
      onSent();
    }
  }

  if (sent) return <Alert tone="success" title={t('sPrivacy.requestSent')}>{t('sPrivacy.theSchoolHasBeen')}</Alert>;
  return (
    <form onSubmit={send} className="space-y-4">
      <div>
        <label htmlFor="dr-child" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('marks.child')}</label>
        <select id="dr-child" value={student} onChange={(e) => setStudent(e.target.value)} className="min-h-[52px] w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm">
          {children.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
        </select>
      </div>
      <fieldset>
        <legend className="mb-1 font-semibold">{t('sPrivacy.whatDoYouWant')}</legend>
        {(Object.keys(KIND_TEXT) as (keyof typeof KIND_TEXT)[]).map((k) => (
          <label key={k} className="flex min-h-12 items-center gap-3">
            <input type="radio" name="dr-kind" className="size-5 accent-helm" checked={kind === k} onChange={() => setKind(k)} /> {KIND_TEXT[k]}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="dr-details" className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sPrivacy.tellTheSchoolA')}</label>
        <textarea id="dr-details" required minLength={3} maxLength={2000} rows={3} value={details} onChange={(e) => setDetails(e.target.value)}
          className="w-full rounded-control border border-ink-500 bg-white p-3 focus:border-2 focus:border-helm" />
      </div>
      {error && <Alert tone="error" title={t('messages.notSent')}>{error}</Alert>}
      <Button type="submit" busy={busy}>{t('sPrivacy.sendRequest')}</Button>
    </form>
  );
}

export default function Privacy() {
  const { active, session } = useAuth();
  const isParent = active?.role === 'parent';
  const notice = useRpc<Notice>('current_privacy_notice', { p_school: null });
  const family = useRpc<{ children: Child[] }>(isParent ? 'home_family' : null);
  const [consents, setConsents] = useState<Consent[] | null>(null);
  const [requests, setRequests] = useState<DataRequest[]>([]);
  const [tick, setTick] = useState(0);
  const uid = session?.user.id;

  useEffect(() => {
    if (!isParent || !uid) return;
    supabase.from('consents').select('id, student_id, purposes, given_at, withdrawn_at').eq('guardian_user_id', uid).is('withdrawn_at', null).limit(100)
      .then(({ data }) => setConsents((data as Consent[]) ?? []));
    supabase.from('data_requests').select('id, student_id, kind, status, created_at, due_on').eq('requested_by', uid).order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => setRequests((data as DataRequest[]) ?? []));
  }, [isParent, uid, tick]);

  const reload = () => {
    setTick((t) => t + 1);
    family.reload();
  };
  const school = active?.school;

  return (
    <>
      <PageHeader title={t('sPrivacy.privacy')} />
      <div className="space-y-4">
        <Card title={t('sPrivacy.howWeUseYour')}>
          <Loadable state={notice}>{(n) => <PrivacyNoticeText notice={n} />}</Loadable>
        </Card>
        {isParent && notice.data && (
          <section aria-labelledby="consent-h" className="space-y-4">
            <h2 id="consent-h" className="text-title-sm font-semibold">{t('sPrivacy.consentForEachChild')}</h2>
            {!family.data || consents === null ? <Skeleton lines={2} /> : family.data.children.map((c) => (
              <ConsentCard key={c.id} child={c} notice={notice.data!} onChange={reload}
                consent={consents.find((x) => x.student_id === c.id)} />
            ))}
          </section>
        )}
        {isParent && family.data && family.data.children.length > 0 && (
          <Card title={t('sPrivacy.askToSeeCorrect')}>
            <DataRequestForm children={family.data.children} onSent={reload} />
            <p className="mt-3 text-caption text-ink-600">{t('sPrivacy.howLongTheSchool')}</p>
            {requests.length > 0 && (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {requests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span>{KIND_TEXT[r.kind]} · {family.data!.children.find((c) => c.id === r.student_id)?.first_name} · {formatDay(r.created_at)}</span>
                    <Badge kind={r.status === 'completed' ? 'approved' : r.status === 'refused' ? 'absent' : 'pending'}>{STATUS_TEXT[r.status] ?? r.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        <Card title={t('sPrivacy.dataProtectionContact')}>
          {school?.dpo_name || school?.dpo_email ? (
            <div className="space-y-1 [overflow-wrap:anywhere]">
              {school.dpo_name && <p className="font-semibold">{school.dpo_name}</p>}
              {school.dpo_email && <p><a href={`mailto:${school.dpo_email}`} className="inline-flex min-h-11 items-center break-all">{school.dpo_email}</a></p>}
              {school.dpo_phone && <p>{school.dpo_phone}</p>}
            </div>
          ) : (
            <p>{t('sPrivacy.ownerToFillIn')}</p>
          )}
          <p className="mt-2 text-caption text-ink-600">{t('sPrivacy.designedToSupportCompliance')}</p>
        </Card>
        {/* Checkpoint 7: the full Privacy Policy, and where to delete the account. */}
        <Card title={t('policy.link')}>
          <div className="flex flex-col items-start gap-1">
            <Link to="/privacy-policy" className="inline-flex min-h-11 items-center font-semibold text-helm underline">{t('policy.read')}</Link>
            <Link to="/settings#delete-account" className="inline-flex min-h-11 items-center font-semibold text-helm underline">{t('policy.deleteWhere')}</Link>
          </div>
        </Card>
      </div>
    </>
  );
}
