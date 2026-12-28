// Add a student (school admin). Owner, 27 December 2026: students sign in
// with Google, Apple or email like everyone else, so the admin gives the
// student's email (their own, or a Gmail a parent gives for them) instead
// of a student-number login. The email is optional: with none, only the
// school record is made, and People shows "No sign-in email yet" until the
// admin adds one here (same student number, now with an email).
// The student number stays: it is the school's own record (report cards,
// fees, SBA, exports), never a way to sign in.
import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router';
import { UserPlus } from 'lucide-react';
import { Alert, Button, Card, PageHeader, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { useFreshCheck } from '../../auth/FreshCheck';
import { t } from '../../lib/i18n';
import { callFunction, supabase } from '../../lib/supabase';
import { SelectField } from '../academics/shared';
import { CodeCard, type MadeAccount } from './Codes';
import { accountError } from './Invite';

interface ClassRow { id: string; name: string }
/** What People passes when the admin taps "Add email" on a student with none. */
export interface AddStudentPrefill { first?: string; last?: string; number?: string; className?: string }

export default function AddStudent() {
  const { active } = useAuth();
  const school = active?.school;
  const fresh = useFreshCheck();
  const prefill = ((useLocation().state as { student?: AddStudentPrefill } | null)?.student) ?? {};
  const [first, setFirst] = useState(prefill.first ?? '');
  const [last, setLast] = useState(prefill.last ?? '');
  const [number, setNumber] = useState(prefill.number ?? '');
  const [className, setClassName] = useState(prefill.className ?? '');
  const [email, setEmail] = useState('');
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<MadeAccount | null>(null);

  useEffect(() => {
    if (!school) return;
    void supabase.from('classes').select('id, name').eq('school_id', school.id).is('deleted_at', null).order('grade_level').order('name')
      .then(({ data }) => setClasses((data as ClassRow[] | null) ?? []));
  }, [school]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!school) return;
    if (!first.trim() || !last.trim() || !number.trim() || !className) { setError(t('student.errRequired')); return; }
    if (email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setError(t('student.errEmail')); return; }
    setError(null);
    setBusy(true);
    if (!(await fresh.ensure())) { setBusy(false); return; }
    const person = { kind: 'student', first_name: first, last_name: last, student_number: number, class: className,
      email: email.trim() || undefined };
    const r = await callFunction<{ accounts: MadeAccount[] }>('create_accounts', { school_id: school.id, source: 'invite', people: [person] });
    setBusy(false);
    if (!r.ok) { setError(accountError(r.error, r.body)); return; }
    const a = r.data.accounts[0];
    if (!a?.ok) { setError(t('import.failedOne', { name: `${first} ${last}` })); return; }
    setMade(a);
  }

  function again() {
    setMade(null); setFirst(''); setLast(''); setNumber(''); setClassName(''); setEmail(''); setError(null);
  }

  return (
    <>
      <PageHeader title={t('student.title')} subtitle={school?.name} />
      <div className="space-y-4">
        {made ? (
          <>
            {made.no_email ? (
              <Alert tone="info" title={t('student.savedTitle')}>
                <span data-no-email="">{t('student.savedNoEmail', { name: made.name })}</span>
              </Alert>
            ) : (
              <CodeCard a={made} schoolCode={school?.short_code ?? ''} />
            )}
            <Button variant="secondary" icon={UserPlus} onClick={again}>{t('student.another')}</Button>
          </>
        ) : (
          <Card>
            <p className="mb-4 text-ink-600">{t('student.intro')}</p>
            <form onSubmit={submit} noValidate className="space-y-4">
              <TextField label={t('invite.first')} autoComplete="off" value={first} maxLength={60} onChange={(e) => setFirst(e.target.value)} />
              <TextField label={t('invite.last')} autoComplete="off" value={last} maxLength={60} onChange={(e) => setLast(e.target.value)} />
              <TextField label={t('student.number')} autoComplete="off" autoCapitalize="characters" value={number} maxLength={20}
                help={t('student.numberHelp')} onChange={(e) => setNumber(e.target.value)} />
              <SelectField label={t('student.class')} value={className} onChange={setClassName}>
                <option value="">{t('student.classPick')}</option>
                {classes.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </SelectField>
              <TextField label={t('student.email')} type="email" inputMode="email" autoComplete="off" value={email} maxLength={254}
                help={t('student.emailHelp')} onChange={(e) => setEmail(e.target.value)} />
              {error && <Alert tone="error" title={t('student.notDone')}>{error}</Alert>}
              <Button type="submit" full icon={UserPlus} busy={busy}>{t('student.save')}</Button>
            </form>
          </Card>
        )}
      </div>
      {fresh.dialog}
    </>
  );
}
