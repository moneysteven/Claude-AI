// People at the school, for the school admin: students, staff and
// parents. Read only for now. Adding or changing people is done by an
// import that comes later (see the Stage 5 notes).
import { useState, type ReactNode } from 'react';
import { GraduationCap, Search, UserRound, Users } from 'lucide-react';
import { Alert, Button, Card, DataTable, Dialog, EmptyState, ListRow, Loadable, PageHeader, TextField, useWide, useWidePage } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { waLink } from '../../lib/whatsapp';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { t } from '../../lib/i18n';
import { LockedAccounts } from './LockedAccounts';

export type PeopleKind = 'students' | 'staff' | 'parents';
interface Person { id: string; name: string; detail: string | null; extra: string | null }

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
  return [p.detail ? `Parent of ${p.detail}` : null, p.extra].filter(Boolean).join(' · ');
}

export default function People() {
  const { active } = useAuth();
  const [kind, setKind] = useState<PeopleKind>('students');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const state = useRpc<Person[]>(active?.school ? 'people_directory' : null,
    { p_school: active?.school?.id, p_kind: kind, p_search: search || null });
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
  const signOutButton = (p: Person) => (
    <Button variant="secondary" onClick={() => setSignOutWho(p)} aria-label={t('devices.adminButtonNamed', { name: p.name })}>
      {t('devices.signOut')}
    </Button>
  );

  return (
    <>
      <PageHeader title="People" subtitle={active?.school?.name} />
      <div className="space-y-4">
        <div role="group" aria-label="Which list" className="flex gap-2">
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
          <Button type="submit" icon={Search} className="min-h-[52px]!">Find</Button>
        </form>
        {done && <Alert tone={done.ok ? 'success' : 'error'} title={done.ok ? t('devices.adminDoneTitle') : t('devices.notDone')}>{done.text}</Alert>}
        {active?.school && <LockedAccounts school={active.school.id} />}
        <Card>
          <Loadable state={state} lines={4}>
            {(rows) => rows.length === 0 ? <EmptyState icon={icon} title={t('people.nobody')} /> : wide ? (
              <>
                <PeopleTable kind={kind} rows={rows} action={kind === 'staff' ? signOutButton : undefined} />
                {rows.length === 200 && <p className="mt-3 text-caption text-ink-600">{t('people.first200')}</p>}
              </>
            ) : (
              <>
                <ul className="divide-y divide-line" aria-label={TABS.find((t) => t.kind === kind)?.label}>
                  {rows.map((p) => (
                    <li key={p.id} className="flex items-center gap-2">
                      <div className="min-w-0 flex-1"><ListRow icon={icon} title={p.name} detail={personDetail(kind, p)} /></div>
                      {kind === 'staff' && signOutButton(p)}
                      {kind === 'parents' && waLink('', p.extra) && (
                        <a href={waLink('', p.extra)!} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center px-2 font-semibold"
                          aria-label={t('people.whatsAppTo', { name: p.name })}>{t('people.colWhatsApp')}</a>
                      )}
                    </li>
                  ))}
                </ul>
                {rows.length === 200 && <p className="mt-3 text-caption text-ink-600">{t('people.first200')}</p>}
              </>
            )}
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
        <Alert tone="info" title="Adding or changing people">
          Not in the app yet. It will come with the school's list import. Until then, ask ScholarHelm support.
        </Alert>
      </div>
    </>
  );
}

/** Computers, 1280 px and wider: one column per fact. */
function PeopleTable({ kind, rows, action }: { kind: PeopleKind; rows: Person[]; action?: (p: Person) => ReactNode }) {
  const label = TABS.find((t) => t.kind === kind)?.label ?? '';
  const columns = kind === 'students'
    ? [{ key: 'name', label: t('people.colName') }, { key: 'detail', label: t('people.colClassNumber') }, { key: 'extra', label: t('people.colParents'), align: 'right' as const }]
    : kind === 'staff'
      ? [{ key: 'name', label: t('people.colName') }, { key: 'detail', label: t('people.colRole') }, { key: 'extra', label: t('people.colDuties') },
        ...(action ? [{ key: 'act', label: t('devices.title'), hiddenLabel: true }] : [])]
      : [{ key: 'name', label: t('people.colName') }, { key: 'detail', label: t('people.colParentOf') }, { key: 'extra', label: t('people.colPhone') }, { key: 'wa', label: t('people.colWhatsApp'), hiddenLabel: true }];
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
