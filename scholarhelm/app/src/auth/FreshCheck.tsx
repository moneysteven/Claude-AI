// "Confirm it's you" before a sensitive change (docs/PHASES.md, step 3,
// "Fresh code before sensitive actions"): changing a password or email,
// and saving school settings. Staff, and anyone with an authenticator app,
// enter their 6-digit code; families enter their password. A proof under
// 5 minutes old counts, so nobody is asked twice in a row.
// The server checks the same thing in its own functions; this is the app's
// side of it.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Alert, Button, Dialog, PasswordField, TextField } from '../design';
import { t } from '../lib/i18n';
import { isFresh, tokenClaims } from '../lib/reauth';
import { useRobotCheck } from './RobotCheck';
import { passwordSignIn, supabase } from '../lib/supabase';
import { formatTime } from '../lib/format';
import { recordRight, recordWrong, waitLeft, waitWords } from '../lib/tries';
import { useAuth } from './AuthProvider';

/** Asks for a fresh code or password when the last one is over 5 minutes old. */
export function useFreshCheck(): { ensure: () => Promise<boolean>; dialog: ReactNode } {
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [open, setOpen] = useState(false);
  const finish = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpen(false);
  }, []);
  const ensure = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (isFresh(data.session?.access_token)) return true;
    resolver.current?.(false);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setOpen(true);
    });
  }, []);
  useEffect(() => () => resolver.current?.(false), []);
  const dialog = (
    <Dialog open={open} title={t('fresh.title')} onClose={() => finish(false)}
      actions={<Button variant="secondary" onClick={() => finish(false)}>{t('fresh.cancel')}</Button>}>
      {open && <FreshForm onDone={() => finish(true)} />}
    </Dialog>
  );
  return { ensure, dialog };
}

export function FreshForm({ onDone }: { onDone: () => void }) {
  const { hasVerifiedFactor, session } = useAuth();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const email = session?.user.email ?? '';
  // A password check is a password sign-in, so the robot check applies (not to the code).
  const robot = useRobotCheck('confirm');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!navigator.onLine) return setError(t('fresh.offline'));
    if (hasVerifiedFactor) {
      if (code.length !== 6) return setError(t('fresh.errCode'));
      setBusy(true);
      const { data } = await supabase.auth.mfa.listFactors();
      const factorId = data?.totp?.find((f) => f.status === 'verified')?.id;
      const res = factorId ? await supabase.auth.mfa.challengeAndVerify({ factorId, code }) : null;
      setBusy(false);
      if (!res || res.error) {
        setCode('');
        return setError(t('fresh.wrongCode'));
      }
      return onDone();
    }
    const wait = await waitLeft(email);
    if (wait > 0) return setError(t('tries.wait', { time: waitWords(wait) }));
    if (!password) return setError(t('auth.errPassword'));
    setBusy(true);
    const captchaToken = await robot.answer();
    if (robot.on && !captchaToken) {
      setBusy(false);
      return setError(t('captcha.wait'));
    }
    const before = tokenClaims(session?.access_token)?.session_id;
    const r = await passwordSignIn(email, password, captchaToken);
    robot.reset(); // each answer works once
    setBusy(false);
    setPassword('');
    if (!r.ok) {
      if (r.error === 'locked') return setError(r.until ? t('auth.locked', { time: formatTime(r.until) }) : t('auth.lockedSoon'));
      if (r.error === 'captcha') return setError(t('auth.errCaptcha'));
      if (r.error === 'too_many') return setError(t('auth.errTooMany'));
      if (r.error !== 'wrong') return setError(navigator.onLine ? t('auth.errOther') : t('fresh.offline'));
      const next = await recordWrong(email);
      return setError(next > 0 ? t('tries.wait', { time: waitWords(next) }) : t('fresh.wrongPassword'));
    }
    await recordRight(email);
    // The password made a new sign-in; end the one it replaces, so only one is left.
    if (typeof before === 'string') void supabase.rpc('end_my_session', { p_session_id: before }).then(() => undefined, () => undefined);
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4" data-fresh-check="">
      <p>{hasVerifiedFactor ? t('fresh.whyCode') : t('fresh.whyPassword')}</p>
      {hasVerifiedFactor ? (
        <TextField label={t('fresh.code')} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6}
          value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} help={t('fresh.codeHelp')} />
      ) : (
        <PasswordField label={t('auth.password')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      )}
      {!hasVerifiedFactor && robot.element}
      {error && <Alert tone="error" title={t('fresh.title')}>{error}</Alert>}
      <Button type="submit" full icon={ShieldCheck} busy={busy}>{t('fresh.confirm')}</Button>
    </form>
  );
}
