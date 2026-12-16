// Invite a parent (step 4, school admin). The admin fills in the parent's
// name and email and picks the child; `create_accounts` makes the account
// with no password and a one-time set-up code, shown here once.
import { useState, type FormEvent } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Alert, Button, Card, PageHeader, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { useFreshCheck } from '../../auth/FreshCheck';
import { t, type StringKey } from '../../lib/i18n';
import { callFunction, friendlyError, supabase } from '../../lib/supabase';
import { SelectField } from '../academics/shared';
import { CodeCard, type MadeAccount } from './Codes';

const RELATIONSHIPS = ['mother', 'father', 'guardian', 'grandparent', 'other_relative', 'other'] as const;
interface Pupil { id: string; name: string; detail: string | null }

/** "7A · DHS-0001" gives "DHS-0001". */
export function numberFrom(detail: string | null): string {
  return (detail ?? '').split(' · ').pop() ?? '';
}

/** The server's refusal codes, in words. */
export function accountError(error: string, body: Record<string, unknown>): string {
  if (error === 'rows_refused') {
    const errs = (body.errors as { message: string }[] | undefined) ?? [];
    return errs.map((e) => e.message).join(' ') || t('invite.errRequired');
  }
  if (error === 'import_undone') return t('import.undone');
  return friendlyError({ message: error, details: typeof body.detail === 'string' ? body.detail : undefined });
}

export default function Invite() {
  const { active } = useAuth();
  const school = active?.school;
  const fresh = useFreshCheck();
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [rel, setRel] = useState<string>('guardian');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Pupil[] | null>(null);
  const [child, setChild] = useState<Pupil | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<MadeAccount | null>(null);

  async function find(e: FormEvent) {
    e.preventDefault();
    if (!school || !q.trim()) return;
    const { data, error: err } = await supabase.rpc('people_directory', { p_school: school.id, p_kind: 'students', p_search: q.trim() });
    if (err) { setError(friendlyError(err)); return; }
    setFound(((data as Pupil[]) ?? []).slice(0, 20));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!school) return;
    if (!first.trim() || !last.trim() || !email.trim() || !child) { setError(t('invite.errRequired')); return; }
    setError(null);
    setBusy(true);
    if (!(await fresh.ensure())) { setBusy(false); return; }
    const person = { kind: 'parent', first_name: first, last_name: last, email, phone: phone.trim() || undefined,
      children: [numberFrom(child.detail)], relationship: rel };
    const r = await callFunction<{ accounts: MadeAccount[] }>('create_accounts', { school_id: school.id, source: 'invite', people: [person] });
    setBusy(false);
    if (!r.ok) { setError(accountError(r.error, r.body)); return; }
    const a = r.data.accounts[0];
    if (!a?.ok) { setError(t('import.failedOne', { name: `${first} ${last}` })); return; }
    setMade({ ...a, phone: phone.trim() || null });
  }

  function again() {
    setMade(null); setFirst(''); setLast(''); setEmail(''); setPhone(''); setChild(null); setFound(null); setQ(''); setRel('guardian');
  }

  return (
    <>
      <PageHeader title={t('invite.title')} subtitle={school?.name} />
      <div className="space-y-4">
        {made ? (
          <>
            <CodeCard a={made} schoolCode={school?.short_code ?? ''} />
            <Button variant="secondary" icon={UserPlus} onClick={again}>{t('invite.another')}</Button>
          </>
        ) : (
          <Card>
            <p className="mb-4 text-ink-600">{t('invite.intro')}</p>
            <form role="search" className="mb-4 flex items-end gap-2" onSubmit={find}>
              <TextField className="flex-1" label={t('invite.child')} help={child ? `${child.name} · ${child.detail ?? ''}` : t('invite.childPick')}
                value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} />
              <Button type="submit" icon={Search} className="min-h-[52px]!">{t('invite.find')}</Button>
            </form>
            {found && !child && (
              <ul className="mb-4 divide-y divide-line" aria-label={t('invite.childPick')}>
                {found.length === 0 && <li className="py-2 text-ink-600">{t('people.nobody')}</li>}
                {found.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setChild(p)} className="flex min-h-12 w-full flex-col justify-center px-1 text-left focus-visible:outline-2">
                      <span className="font-semibold">{p.name}</span>
                      <span className="text-caption text-ink-600">{p.detail}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {child && <Button variant="ghost" className="mb-4" onClick={() => { setChild(null); }}>{t('invite.childChange', { name: child.name })}</Button>}
            <form onSubmit={submit} noValidate className="space-y-4">
              <TextField label={t('invite.first')} autoComplete="off" value={first} maxLength={60} onChange={(e) => setFirst(e.target.value)} />
              <TextField label={t('invite.last')} autoComplete="off" value={last} maxLength={60} onChange={(e) => setLast(e.target.value)} />
              <TextField label={t('invite.email')} type="email" inputMode="email" autoComplete="off" value={email} maxLength={254}
                help={t('invite.emailHelp')} onChange={(e) => setEmail(e.target.value)} />
              <TextField label={t('invite.phone')} type="tel" inputMode="tel" autoComplete="off" value={phone} maxLength={20}
                help={t('invite.phoneHelp')} onChange={(e) => setPhone(e.target.value)} />
              <SelectField label={t('invite.relationship')} value={rel} onChange={setRel}>
                {RELATIONSHIPS.map((r) => <option key={r} value={r}>{t(`invite.rel.${r}` as StringKey)}</option>)}
              </SelectField>
              {error && <Alert tone="error" title={t('invite.notDone')}>{error}</Alert>}
              <Button type="submit" full icon={UserPlus} busy={busy}>{t('invite.send')}</Button>
            </form>
          </Card>
        )}
      </div>
      {fresh.dialog}
    </>
  );
}
