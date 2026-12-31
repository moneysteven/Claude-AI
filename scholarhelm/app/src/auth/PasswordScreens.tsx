// Forgot password (Supabase Auth emails a reset link) and set a new
// password (after the link, or from Settings). The reply never says
// whether an email has an account, in words or in time taken, so nobody
// can use this to find out who is registered.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { KeyRound, Lock, Mail } from 'lucide-react';
import { Alert, Button, FloatField, FloatPasswordField, PasswordField, PillSubmit, Skeleton } from '../design';
import { checkPassword, passwordRefusal, quickRefusal, refusalText, type PasswordContext, type Refusal } from '../lib/password';
import { t } from '../lib/i18n';
import { useFreshCheck } from './FreshCheck';
import { requestPasswordReset, supabase } from '../lib/supabase';
import { AuthLayout } from './AuthLayout';
import { CodeForm } from './MfaScreens';
import { useRobotCheck } from './RobotCheck';
import { useAuth } from './AuthProvider';

/** The same answer whatever happened, and never sooner than this, so the time taken does not tell either. */
const SAME_ANSWER_MS = 1500;

export function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const robot = useRobotCheck('reset');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError(t('reset.emailInvalid'));
      return;
    }
    if (!navigator.onLine) {
      setError(t('reset.offline'));
      return;
    }
    setError(null);
    setBusy(true);
    const captchaToken = await robot.answer();
    if (robot.on && !captchaToken) {
      setBusy(false);
      setError(t('captcha.wait'));
      return;
    }
    const started = Date.now();
    // Any answer (sent, unknown email, too many requests, a server error)
    // shows the same message after the same wait: nothing here tells
    // whether an account uses this email.
    await requestPasswordReset(email.trim().toLowerCase(), captchaToken);
    robot.reset();
    const left = SAME_ANSWER_MS - (Date.now() - started);
    if (left > 0) await new Promise((ok) => window.setTimeout(ok, left));
    setBusy(false);
    setSent(true);
  }

  return (
    <AuthLayout glass title={t('reset.title')} intro={t('reset.intro')} onBack={() => navigate('/sign-in')}>
      {sent ? (
        <div className="space-y-4" data-reset-sent="">
          <Alert tone="success" title={t('reset.sentTitle')}>
            {t('reset.sent')} {t('reset.sentMore')}
          </Alert>
          <div className="sh-si-links"><Link to="/sign-in" className="sh-si-link">{t('reset.back')}</Link></div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="sh-si-form">
          {/* The sign-in look: the message clears as soon as the person types again. */}
          <FloatField label={t('reset.email')} icon={Mail} type="email" autoComplete="username" inputMode="email" value={email}
            onChange={(e) => { setEmail(e.currentTarget.value); if (error) setError(null); }} error={error} />
          <PillSubmit busy={busy}>
            {t('reset.send')}
          </PillSubmit>
          {robot.element}
          <p className="text-caption text-ink-600">{t('reset.students')}</p>
          <div className="sh-si-links"><Link to="/sign-in" className="sh-si-link">{t('reset.back')}</Link></div>
        </form>
      )}
    </AuthLayout>
  );
}

export function PasswordStrength({ password, context }: { password: string; context: PasswordContext }) {
  if (!password) return null;
  const c = checkPassword(password, context);
  const bars = Math.max(1, c.score);
  const colour = c.score >= 3 ? 'bg-helm' : c.score === 2 ? 'bg-gold-ink' : 'bg-danger';
  return (
    <div className="space-y-1" aria-live="polite" data-strength={c.score}>
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-2 flex-1 rounded ${i <= bars ? colour : 'bg-line'}`} />
        ))}
      </div>
      <p className="text-caption">
        <span className="font-semibold">{t('sPasswordScreens.strength')} {c.label}.</span> {c.tips[0] ?? 'Good choice.'}
      </p>
    </div>
  );
}

/** The words a person may not use in their password: their own name and email, and their schools' names and codes. */
export function usePasswordContext(): PasswordContext {
  const { session, ctx } = useAuth();
  const schools = (ctx?.memberships ?? []).map((m) => m.school).filter((s): s is NonNullable<typeof s> => s !== null);
  return {
    names: [ctx?.profile?.first_name ?? '', ctx?.profile?.last_name ?? '', session?.user.email?.split('@')[0] ?? ''].filter(Boolean),
    school: schools.flatMap((s) => [s.name, s.short_code]),
  };
}

/** Choose a new password. Used after the reset link and from Settings. */
export function NewPasswordForm({ onDone, glass = false }: { onDone: () => void; glass?: boolean }) {
  const context = usePasswordContext();
  const fresh = useFreshCheck();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    setBusy(true);
    let refusal: Refusal | null;
    try {
      refusal = await passwordRefusal(pw, context);
    } catch {
      // The common list could not be downloaded (no signal): the other rules still apply.
      refusal = quickRefusal(pw, context);
    }
    if (refusal) next.pw = refusalText(refusal);
    if (pw2 !== pw) next.pw2 = "The two passwords don't match.";
    setErrs(next);
    if (Object.keys(next).length) return setBusy(false);
    // Changing a password needs a fresh code or password (docs/PHASES.md, step 3).
    if (!(await fresh.ensure())) return setBusy(false);
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (err) {
      if (/aal2|insufficient_aal/i.test(err.code ?? err.message)) setError('Enter the code from your authenticator app first, then try again.');
      else if (/reauth/i.test(err.code ?? err.message)) setError('Confirm it is you first, then try again.');
      else if (/same_password|different from the old/i.test(err.code ?? err.message)) setError('Choose a password you have not used here before.');
      else if (/weak_password/i.test(err.code ?? '')) setError(refusalText('short'));
      else setError('We could not change your password. Please try again.');
      return;
    }
    onDone();
  }

  if (glass) {
    // The sign-in look (the page the reset email opens): the message under the field it is about.
    return (
      <>
      <form onSubmit={submit} noValidate className="sh-si-form">
        <FloatPasswordField label={t('sPasswordScreens.newPassword')} icon={Lock} autoComplete="new-password" value={pw}
          onChange={(e) => { setPw(e.currentTarget.value); if (errs.pw || error) { setErrs((x) => ({ ...x, pw: '' })); setError(null); } }}
          help={t('password.rule')} error={errs.pw || error} />
        <PasswordStrength password={pw} context={context} />
        <FloatPasswordField label={t('setup.password2')} icon={Lock} autoComplete="new-password" value={pw2}
          onChange={(e) => { setPw2(e.currentTarget.value); if (errs.pw2) setErrs((x) => ({ ...x, pw2: '' })); }} error={errs.pw2} />
        <PillSubmit busy={busy}>
          {t('sPasswordScreens.saveNewPassword')}
        </PillSubmit>
      </form>
      {fresh.dialog}
      </>
    );
  }
  return (
    <>
    <form onSubmit={submit} noValidate className="space-y-4">
      <PasswordField label={t('sPasswordScreens.newPassword')} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)}
        help={t('password.rule')} error={errs.pw} />
      <PasswordStrength password={pw} context={context} />
      <PasswordField label={t('setup.password2')} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errs.pw2} />
      {error && <Alert tone="error" title={t('sPasswordScreens.passwordNotChanged')}>{error}</Alert>}
      <Button type="submit" full icon={KeyRound} busy={busy}>
        {t('sPasswordScreens.saveNewPassword')}
      </Button>
    </form>
    {fresh.dialog}
    </>
  );
}

type ResetStage = { at: 'checking' } | { at: 'bad' } | { at: 'code'; factorId: string } | { at: 'form' } | { at: 'done' };

/** After a sign-in from the reset link: the authenticator code first if the person has one (Supabase Auth requires it). */
async function stageAfterLink(): Promise<ResetStage> {
  const [{ data: aal }, { data: factors }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);
  const factor = factors?.totp?.find((f) => f.status === 'verified');
  return factor && aal?.currentLevel !== 'aal2' ? { at: 'code', factorId: factor.id } : { at: 'form' };
}

/**
 * The page the reset email links to:
 * /reset-password?token_hash=...&type=recovery. The link is checked with
 * Supabase Auth (verifyOtp), which signs the person in for this reset;
 * then "Set a new password"; then every other sign-in is ended.
 */
export function ResetPassword() {
  const { session, clearRecovery } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState<ResetStage>({ at: 'checking' });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get('token_hash');
    const type = params.get('type');
    void (async () => {
      if (tokenHash && type === 'recovery') {
        // The link works once: take it out of the address bar and history.
        window.history.replaceState(window.history.state, '', window.location.pathname);
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
        setStage(error ? { at: 'bad' } : await stageAfterLink());
        return;
      }
      const { data } = await supabase.auth.getSession();
      setStage(data.session ? await stageAfterLink() : { at: 'bad' });
    })();
  }, []);

  async function saved() {
    // Supabase Auth ends the other sign-ins when the password changes; this
    // also forgets their trusted devices and any sign-in made meanwhile.
    await supabase.rpc('sign_out_other_devices').then(() => null, () => null);
    setStage({ at: 'done' });
  }

  if (stage.at === 'checking') {
    return (
      <AuthLayout glass title={t('reset.newTitle')}>
        <Skeleton lines={2} label={t('reset.checking')} />
      </AuthLayout>
    );
  }
  if (stage.at === 'bad' || (!session && stage.at !== 'done')) {
    return (
      <AuthLayout glass title={t('reset.badTitle')}>
        <div className="space-y-4" data-reset-bad="">
          <Alert tone="warning" title={t('reset.bad')}>{t('reset.badMore')}</Alert>
          <Link to="/forgot-password">{t('reset.newLink')}</Link>
        </div>
      </AuthLayout>
    );
  }
  if (stage.at === 'code') {
    return (
      <AuthLayout glass title={t('reset.newTitle')} intro={t('reset.codeIntro')}>
        <CodeForm factorId={stage.factorId} trust={false} submitLabel={t('reset.codeButton')}
          onVerified={async () => setStage({ at: 'form' })} />
        <p className="mt-6 text-caption text-ink-600">{t('reset.codeLost')}</p>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout glass title={t('reset.newTitle')}>
      {stage.at === 'done' ? (
        <div className="space-y-4" data-reset-done="">
          <Alert tone="success" title={t('reset.doneTitle')}>{t('reset.done')}</Alert>
          <Button full onClick={() => { clearRecovery(); navigate('/today', { replace: true }); }}>
            {t('reset.continue')}
          </Button>
        </div>
      ) : (
        <NewPasswordForm glass onDone={() => void saved()} />
      )}
    </AuthLayout>
  );
}
