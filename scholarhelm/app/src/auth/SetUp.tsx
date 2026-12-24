// The set-up page (step 4), open without signing in: /set-up. A new
// parent, student or staff member enters the one-time code the school
// gave them and chooses their own password. The `set-up` Edge Function
// checks the code (growing waits, and a new code is needed after five
// wrong tries) and sets the password. The code alone, or the link alone,
// is not enough.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { KeyRound, MapPin } from 'lucide-react';
import { Alert, Button, ButtonLink, PasswordField, TextField } from '../design';
import { t } from '../lib/i18n';
import { callFunction } from '../lib/supabase';
import { passwordRefusal, quickRefusal, refusalText, type Refusal } from '../lib/password';
import { AuthLayout } from './AuthLayout';
import { PasswordStrength } from './PasswordScreens';
import { SchoolPicker } from './SchoolPicker';

type Mode = 'email' | 'student';

/** "1 minute", "45 seconds". */
function waitText(seconds: number): string {
  if (seconds >= 120) return t('setup.minutes', { n: Math.ceil(seconds / 60) });
  if (seconds >= 60) return t('setup.oneMinute');
  return seconds === 1 ? t('setup.oneSecond') : t('setup.seconds', { n: seconds });
}

export default function SetUp() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('email');
  const [email, setEmail] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [number, setNumber] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [picking, setPicking] = useState(false);
  const [schoolName, setSchoolName] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (mode === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) next.email = t('setup.errEmail');
    if (mode === 'student') {
      if (!schoolCode.trim()) next.school = t('auth.errCode');
      if (!number.trim()) next.number = t('auth.errNumber');
    }
    if (code.toUpperCase().replace(/[^A-Z0-9]/g, '').length !== 10) next.code = t('setup.errCode');
    const ctx = { names: [email.split('@')[0] ?? ''].filter(Boolean), school: [schoolCode, schoolName ?? ''].filter(Boolean) };
    let refusal: Refusal | null;
    setBusy(true);
    try { refusal = await passwordRefusal(pw, ctx); } catch { refusal = quickRefusal(pw, ctx); }
    if (refusal) next.pw = refusalText(refusal);
    if (pw2 !== pw) next.pw2 = t('setup.errMatch');
    setErrs(next);
    setError(null);
    if (Object.keys(next).length) return setBusy(false);
    const who = mode === 'email' ? { email: email.trim() } : { school_code: schoolCode.trim(), student_number: number.trim() };
    const r = await callFunction<{ ok: true; login: string }>('set-up', { action: 'claim', ...who, code, password: pw }, true);
    setBusy(false);
    if (r.ok) { setDone(true); return; }
    if (r.error === 'wrong_code') {
      const w = Number(r.body.wait_seconds ?? 0);
      setError(w > 0 ? t('setup.wait', { wait: waitText(w) }) : t('setup.wrongCode'));
    } else if (r.error === 'new_code_needed') setError(t('setup.newCode'));
    else if (r.error === 'weak_password') setError(t('setup.weak'));
    else if (r.error === 'invalid_input') setError(t('setup.wrongCode'));
    else setError(t('setup.failed'));
  }

  if (done) {
    return (
      <AuthLayout title={t('setup.doneTitle')}>
        <div className="space-y-4" data-setup-done="">
          <Alert tone="success" title={t('setup.doneTitle')}>{t('setup.done')}</Alert>
          <ButtonLink to="/sign-in" full>{t('setup.signIn')}</ButtonLink>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('setup.title')} intro={t('setup.intro')} onBack={() => navigate('/sign-in')}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div role="group" aria-label={t('setup.which')} className="grid grid-cols-2 gap-2">
          {(['email', 'student'] as Mode[]).map((m) => (
            <Button key={m} type="button" variant={mode === m ? 'primary' : 'secondary'} aria-pressed={mode === m} onClick={() => { setMode(m); setErrs({}); }}>
              {m === 'email' ? t('setup.modeEmail') : t('setup.modeStudent')}
            </Button>
          ))}
        </div>
        {mode === 'email' ? (
          <TextField label={t('setup.email')} type="email" autoComplete="username" inputMode="email" value={email}
            onChange={(e) => setEmail(e.target.value)} error={errs.email} />
        ) : (
          <>
            <TextField label={t('auth.schoolCode')} autoComplete="organization" autoCapitalize="characters" value={schoolCode}
              onChange={(e) => { setSchoolCode(e.target.value); setSchoolName(null); }} help={schoolName ?? t('auth.schoolCodeHelp')} error={errs.school} />
            <Button type="button" variant="secondary" icon={MapPin} onClick={() => setPicking(true)}>{t('picker.open')}</Button>
            <TextField label={t('auth.studentNumber')} autoComplete="username" autoCapitalize="characters" value={number}
              onChange={(e) => setNumber(e.target.value)} error={errs.number} />
          </>
        )}
        <TextField label={t('setup.code')} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} value={code}
          maxLength={14} onChange={(e) => setCode(e.target.value)} help={t('setup.codeHelp')} error={errs.code} />
        <PasswordField label={t('setup.password')} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)}
          help={t('password.rule')} error={errs.pw} />
        <PasswordStrength password={pw} context={{}} />
        <PasswordField label={t('setup.password2')} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errs.pw2} />
        {error && <Alert tone="error" title={t('setup.notDone')}>{error}</Alert>}
        <Button type="submit" full icon={KeyRound} busy={busy}>{t('setup.save')}</Button>
        <Link to="/sign-in">{t('setup.back')}</Link>
      </form>
      <SchoolPicker open={picking} onClose={() => setPicking(false)} onPick={(c, n) => { setSchoolCode(c); setSchoolName(n); }} />
    </AuthLayout>
  );
}
