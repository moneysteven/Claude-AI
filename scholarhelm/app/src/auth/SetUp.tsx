// The set-up page (step 4), open without signing in: /set-up. A new
// parent, student or staff member enters the one-time code the school
// gave them and chooses their own password. The `set-up` Edge Function
// checks the code (growing waits, and a new code is needed after five
// wrong tries) and sets the password. The code alone, or the link alone,
// is not enough.
// Owner, 27 December 2026: students set up with the email the school has
// for them, like everyone else (no school code and student number).
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { KeyRound, Lock, Mail } from 'lucide-react';
import { Alert, ButtonLink, FloatField, FloatPasswordField, PillSubmit } from '../design';
import { t } from '../lib/i18n';
import { callFunction } from '../lib/supabase';
import { passwordRefusal, quickRefusal, refusalText, type Refusal } from '../lib/password';
import { AuthLayout } from './AuthLayout';
import { PasswordStrength } from './PasswordScreens';

/** "1 minute", "45 seconds". */
function waitText(seconds: number): string {
  if (seconds >= 120) return t('setup.minutes', { n: Math.ceil(seconds / 60) });
  if (seconds >= 60) return t('setup.oneMinute');
  return seconds === 1 ? t('setup.oneSecond') : t('setup.seconds', { n: seconds });
}

export default function SetUp() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) next.email = t('setup.errEmail');
    if (code.toUpperCase().replace(/[^A-Z0-9]/g, '').length !== 10) next.code = t('setup.errCode');
    const ctx = { names: [email.split('@')[0] ?? ''].filter(Boolean) };
    let refusal: Refusal | null;
    setBusy(true);
    try { refusal = await passwordRefusal(pw, ctx); } catch { refusal = quickRefusal(pw, ctx); }
    if (refusal) next.pw = refusalText(refusal);
    if (pw2 !== pw) next.pw2 = t('setup.errMatch');
    setErrs(next);
    setError(null);
    if (Object.keys(next).length) return setBusy(false);
    const r = await callFunction<{ ok: true; login: string }>('set-up', { action: 'claim', email: email.trim(), code, password: pw }, true);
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

  // The sign-in look: a message from the server shows under the field it is about (a weak password under
  // the password, anything else under the set-up code), and clears as soon as the person types again.
  const errorAt = error === t('setup.weak') ? 'pw' : 'code';
  const typed = (field: string) => {
    if (errs[field]) setErrs((x) => ({ ...x, [field]: '' }));
    if (error) setError(null);
  };

  if (done) {
    return (
      <AuthLayout glass title={t('setup.doneTitle')}>
        <div className="space-y-4" data-setup-done="">
          <Alert tone="success" title={t('setup.doneTitle')}>{t('setup.done')}</Alert>
          <ButtonLink to="/sign-in" full>{t('setup.signIn')}</ButtonLink>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout glass title={t('setup.title')} intro={t('setup.intro')} onBack={() => navigate('/sign-in')}>
      <form onSubmit={submit} noValidate className="sh-si-form">
        <FloatField label={t('setup.email')} icon={Mail} type="email" autoComplete="username" inputMode="email" value={email}
          onChange={(e) => { setEmail(e.currentTarget.value); typed('email'); }} help={t('setup.emailHelp')} error={errs.email} />
        <FloatField label={t('setup.code')} icon={KeyRound} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} value={code}
          maxLength={14} onChange={(e) => { setCode(e.currentTarget.value); typed('code'); }} help={t('setup.codeHelp')} error={errs.code || (errorAt === 'code' ? error : null)} />
        <FloatPasswordField label={t('setup.password')} icon={Lock} autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.currentTarget.value); typed('pw'); }}
          help={t('password.rule')} error={errs.pw || (errorAt === 'pw' ? error : null)} />
        <PasswordStrength password={pw} context={{}} />
        <FloatPasswordField label={t('setup.password2')} icon={Lock} autoComplete="new-password" value={pw2} onChange={(e) => { setPw2(e.currentTarget.value); typed('pw2'); }} error={errs.pw2} />
        <PillSubmit busy={busy}>{t('setup.save')}</PillSubmit>
        <div className="sh-si-links"><Link to="/sign-in" className="sh-si-link">{t('setup.back')}</Link></div>
      </form>
    </AuthLayout>
  );
}
