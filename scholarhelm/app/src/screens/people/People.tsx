// People at the school, for the school admin: students, staff and
// parents. Step 4: invite a parent, import from a spreadsheet, and give
// someone a new one-time set-up code when they forget their password.
// Owner, 27 December 2026: a student with no sign-in email yet says so,
// with "Add email" (students sign in with an email like everyone else).
import { andListOfLine } from '../../lib/andList';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FileUp, GraduationCap, HeartPulse, KeyRound, MailPlus, Search, UserPlus, UserRound, Users } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, DataTable, Dialog, EmptyState, HowItWorks, ListRow, Loadable, PageHeader, TextField, useWide, useWidePage } from '../../design';
import { useFreshCheck } from '../../auth/FreshCheck';
import { CodeCard, type MadeAccount } from './Codes';
import { useAuth } from '../../auth/AuthProvider';
import { waLink } from '../../lib/whatsapp';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { t } from '../../lib/i18n';
import { LockedAccounts } from './LockedAccounts';
import { GuardiansDialog } from './Guardians';
import { SafetyDialog, SafetyRequests } from '../children/SafetyCard';

export type PeopleKind = 'students' | 'staff' | 'parents';
interface Person { id: string; name: string; detail: string | null; extra: string | null; has_login?: boolean | null }

const PAGE = 100;

const TABS: { kind: PeopleKind; label: string }[] = [
  { kind: 'students', label: 'Students' },
  { kind: 'staff', label: 'Staff' },
  { kind: 'parents', label: 'Parents' },
];

/** The small grey line under each name. */
export function personDetail(kind: PeopleKind, p: Person): string {
  if (kind === 'students') {
    const n = Number(p.extra ?? 0);
    return `${p.detail ?? ''} · ${n === 0 ? 'no parent linked' : n === 1 ? '1 parent linked' : `${n} parents linked`}`;
  }
  if (kind === 'staff') return [p.detail, p.extra].filter(Boolean).join(' · ');
  return [p.detail ? `Parent of ${andListOfLine(p.detail)}` : null, p.extra].filter(Boolean).join(' · ');
}

export default function People() {
  const { active } = useAuth();
  const [kind, setKind] = useState<PeopleKind>('students');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  // Scale audit (28 December 2026): 100 at a time, with "Show more", so a
  // big school's whole list can be seen (it used to stop at 200).
  const state = useRpc<Person[]>(active?.school ? 'people_directory' : null,
    { p_school: active?.school?.id, p_kind: kind, p_search: search || null, p_limit: PAGE, p_offset: 0 });
  const [more, setMore] = useState<{ key: string; rows: Person[]; last: number }>({ key: '', rows: [], last: PAGE });
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const listKey = `${kind}|${search}|${state.data?.length ?? 0}`;
  const extra = more.key === listKey ? more : { key: listKey, rows: [], last: state.data?.length ?? 0 };
  async function showMore(have: number) {
    setMoreBusy(true);
    setMoreError(null);
    const { data, error } = await supabase.rpc('people_directory',
      { p_school: active?.school?.id, p_kind: kind, p_search: search || null, p_limit: PAGE, p_offset: have });
    setMoreBusy(false);
    if (error) { setMoreError(friendlyError(error)); return; }
    const page = (data as Person[]) ?? [];
    setMore({ key: listKey, rows: [...extra.rows, ...page], last: page.length });
  }
  const moreButton = (have: number) => extra.last === PAGE ? (
    <div className="mt-4 space-y-2">
      {moreError && <p role="alert" className="text-caption text-danger">{moreError}</p>}
      <Button variant="secondary" busy={moreBusy} onClick={() => void showMore(have)} data-show-more="">{t('list.more')}</Button>
    </div>
  ) : null;
  const icon = kind === 'students' ? GraduationCap : kind === 'staff' ? UserRound : Users;
  const wide = useWide();
  useWidePage(wide);
  // A lost or stolen staff phone: the admin signs that person out of all devices.
  const [signOutWho, setSignOutWho] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null);
  async function signStaffOut(p: Person) {
    setBusy(true);
    const { error } = await supabase.rpc('admin_sign_out_staff', { p_membership: p.id });
    setBusy(false);
    setSignOutWho(null);
    setDone(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('devices.adminDone', { name: p.name }) });
  }
  // Step 4: a new set-up code, shown once (until an email service exists).
  const fresh = useFreshCheck();
  const [codeFor, setCodeFor] = useState<Person | null>(null);
  const [newCode, setNewCode] = useState<MadeAccount | null>(null);
  async function makeNewCode(p: Person) {
    setBusy(true);
    if (!(await fresh.ensure())) { setBusy(false); return; }
    const { data, error } = await supabase.rpc('people_new_setup_code', { p_school: active?.school?.id, p_user: p.id });
    setBusy(false);
    setCodeFor(null);
    if (error) { setDone({ ok: false, text: friendlyError(error) }); return; }
    const r = data as { setup_id: string; name: string; login: string; code: string; expires_at: string };
    setNewCode({ ...r, kind: kind === 'students' ? 'student' : 'parent', ok: true,
      student_number: kind === 'students' ? (p.detail ?? '').split(' · ').pop() ?? null : null });
  }
  const navigate = useNavigate();
  // 28 December 2026: a student's parents and guardians, with the emergency unlink.
  const [guardiansOf, setGuardiansOf] = useState<Person | null>(null);
  // Checkpoint 3 (1 January 2027): the student's Medical & Safety card, edited by the admin only.
  const [safetyOf, setSafetyOf] = useState<Person | null>(null);
  const safetyButton = (p: Person) => (
    <Button variant="ghost" icon={HeartPulse} onClick={() => setSafetyOf(p)} aria-label={t('safety.editTitle', { name: p.name })} data-safety-button="">
      <span className="sr-only">{t('safety.title')}</span>
    </Button>
  );
  const guardiansButton = (p: Person) => (
    <Button variant="ghost" icon={Users} onClick={() => setGuardiansOf(p)} aria-label={t('guard.buttonLabel', { name: p.name })} data-guardians-button="">
      <span className="sr-only">{t('guard.button')}</span>
    </Button>
  );
  /** "Smith, Ana" and "7A · DHS-0002" back into the Add a student form. */
  function addEmail(p: Person) {
    const [lastName = '', firstName = ''] = p.name.split(', ');
    const [className = '', number = ''] = (p.detail ?? '').split(' · ');
    navigate('/people/add-student', { state: { student: { first: firstName, last: lastName, number, className: className === 'No class' ? '' : className } } });
  }
  const codeButton = (p: Person) => kind === 'students' && p.has_login === false ? (
    <span className="flex items-center gap-2" data-no-email="">
      <span className="text-caption text-ink-600">{t('people.noEmailYet')}</span>
      <Button variant="secondary" icon={MailPlus} onClick={() => addEmail(p)} aria-label={t('people.addEmailLabel', { name: p.name })}>
        {t('people.addEmail')}
      </Button>
    </span>
  ) : (
    <Button variant="ghost" icon={KeyRound} onClick={() => setCodeFor(p)} aria-label={t('people.newCodeLabel', { name: p.name })}>
      <span className="sr-only">{t('people.newCode')}</span>
    </Button>
  );
  const signOutButton = (p: Person) => (
    <Button variant="secondary" onClick={() => setSignOutWho(p)} aria-label={t('devices.adminButtonNamed', { name: p.name })}>
      {t('devices.signOut')}
    </Button>
  );

  return (
    <>
      <PageHeader title={t('sPeople.people')} subtitle={active?.school?.name} />
      <div className="space-y-4">
        <div role="group" aria-label={t('sPeople.whichList')} className="flex gap-2">
          {TABS.map((t) => (
            <Button key={t.kind} variant={kind === t.kind ? 'primary' : 'secondary'} aria-pressed={kind === t.kind}
              onClick={() => { setKind(t.kind); setQuery(''); setSearch(''); }}>
              {t.label}
            </Button>
          ))}
        </div>
        <form role="search" className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(query.trim()); }}>
          <TextField className="flex-1" label={kind === 'students' ? 'Find a student by name or number' : kind === 'staff' ? 'Find a staff member by name' : 'Find a parent by name'}
            value={query} maxLength={60} onChange={(e) => setQuery(e.target.value)} />
          <Button type="submit" icon={Search} className="min-h-12!">{t('invite.find')}</Button>
        </form>
        <Card title={t('people.add')}>
          {/* Stage 2, Checkpoint 2: one short sentence, with the rest under "How this works". */}
          <div className="mb-4"><HowItWorks summary={t('ppl2.summary')}><p>{t('people.addIntro')}</p></HowItWorks></div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/people/invite" icon={UserPlus}>{t('people.invite')}</ButtonLink>
            <ButtonLink to="/people/add-student" variant="secondary" icon={GraduationCap}>{t('people.addStudent')}</ButtonLink>
            <ButtonLink to="/people/import" variant="secondary" icon={FileUp}>{t('people.import')}</ButtonLink>
          </div>
        </Card>
        {newCode && <CodeCard a={newCode} schoolCode={active?.school?.short_code ?? ''} />}
        {done && <Alert tone={done.ok ? 'success' : 'error'} title={done.ok ? t('devices.adminDoneTitle') : t('devices.notDone')}>{done.text}</Alert>}
        {active?.school && <LockedAccounts school={active.school.id} />}
        {active?.school && <SafetyRequests schoolId={active.school.id} />}
        <Card>
          <Loadable state={state} lines={4}>
            {(first) => { const rows = [...first, ...extra.rows]; return rows.length === 0 ? <EmptyState icon={icon} title={t('people.nobody')} /> : wide ? (
              <>
                <PeopleTable kind={kind} rows={rows} action={(p) => <span className="flex justify-end gap-1">{kind === 'students' && safetyButton(p)}{kind === 'students' && guardiansButton(p)}{codeButton(p)}{kind === 'staff' && signOutButton(p)}</span>} />
                {moreButton(rows.length)}
              </>
            ) : (
              <>
                <ul className="divide-y divide-line" aria-label={TABS.find((t) => t.kind === kind)?.label}>
                  {rows.map((p) => (
                    <li key={p.id} className="flex items-center gap-2">
                      <div className="min-w-0 flex-1"><ListRow icon={icon} title={p.name} detail={personDetail(kind, p)} /></div>
                      {kind === 'students' && safetyButton(p)}
                      {kind === 'students' && guardiansButton(p)}
                      {codeButton(p)}
                      {kind === 'staff' && signOutButton(p)}
                      {kind === 'parents' && waLink('', p.extra) && (
                        <a href={waLink('', p.extra)!} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center px-2 font-semibold"
                          aria-label={t('people.whatsAppTo', { name: p.name })}>{t('people.colWhatsApp')}</a>
                      )}
                    </li>
                  ))}
                </ul>
                {moreButton(rows.length)}
              </>
            ); }}
          </Loadable>
        </Card>
        <Dialog open={signOutWho !== null} title={t('devices.adminConfirmTitle', { name: signOutWho?.name ?? '' })} onClose={() => setSignOutWho(null)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setSignOutWho(null)}>{t('session.cancel')}</Button>
              <Button variant="danger" busy={busy} onClick={() => signOutWho && void signStaffOut(signOutWho)}>{t('devices.signOutAll')}</Button>
            </>
          }>
          <p>{t('devices.adminConfirm', { name: signOutWho?.name ?? '' })}</p>
        </Dialog>
        <Dialog open={codeFor !== null} title={t('people.newCode')} onClose={() => setCodeFor(null)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setCodeFor(null)}>{t('session.cancel')}</Button>
              <Button busy={busy} onClick={() => codeFor && void makeNewCode(codeFor)}>{t('people.newCodeYes')}</Button>
            </>
          }>
          <p>{t('people.newCodeConfirm', { name: codeFor?.name ?? '' })}</p>
        </Dialog>
        {fresh.dialog}
        <GuardiansDialog student={guardiansOf} onClose={() => setGuardiansOf(null)} />
        <SafetyDialog student={safetyOf ? { id: safetyOf.id, name: safetyOf.name } : null} onClose={() => setSafetyOf(null)} />
      </div>
    </>
  );
}

/** Computers, 1280 px and wider: one column per fact. */
function PeopleTable({ kind, rows, action }: { kind: PeopleKind; rows: Person[]; action?: (p: Person) => ReactNode }) {
  const label = TABS.find((t) => t.kind === kind)?.label ?? '';
  const columns = kind === 'students'
    ? [{ key: 'name', label: t('people.colName') }, { key: 'detail', label: t('people.colClassNumber') }, { key: 'extra', label: t('people.colParents'), align: 'right' as const },
      ...(action ? [{ key: 'act', label: t('people.newCode'), hiddenLabel: true }] : [])]
    : kind === 'staff'
      ? [{ key: 'name', label: t('people.colName') }, { key: 'detail', label: t('people.colRole') }, { key: 'extra', label: t('people.colDuties') },
        ...(action ? [{ key: 'act', label: t('devices.title'), hiddenLabel: true }] : [])]
      : [{ key: 'name', label: t('people.colName') }, { key: 'detail', label: t('people.colParentOf') }, { key: 'extra', label: t('people.colPhone') }, { key: 'wa', label: t('people.colWhatsApp'), hiddenLabel: true },
        ...(action ? [{ key: 'act', label: t('people.newCode'), hiddenLabel: true }] : [])];
  return (
    <DataTable caption={label} bare columns={columns} rows={rows.map((p) => ({
      key: p.id,
      cells: {
        name: p.name,
        detail: p.detail ?? '',
        extra: kind === 'students' ? String(Number(p.extra ?? 0)) : p.extra ?? '',
        act: action ? action(p) : '',
        wa: kind === 'parents' && waLink('', p.extra)
          ? <a href={waLink('', p.extra)!} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold" aria-label={t('people.whatsAppTo', { name: p.name })}>{t('people.colWhatsApp')}</a>
          : '',
      },
    }))} />
  );
}
