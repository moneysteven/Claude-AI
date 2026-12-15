// The phone lock (docs/PHASES.md, step 3, "Stolen phone and session
// length"; owner question Q31, default). On phones only: after 5 minutes
// away from the app, it asks for Face ID, the PIN or the password before
// showing anything again. Computers have no extra lock (decision 22).
// The PIN screen needs signal: offline opening is off (Q37).
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Fingerprint, KeyRound, LogOut, ScanFace, WifiOff } from 'lucide-react';
import { Alert, Button, PasswordField, TextField } from '../design';
import { Crest } from '../design/bold';
import { t, tn } from '../lib/i18n';
import { isComputer } from '../lib/device';
import { awayAtStart, markActivity } from '../lib/idle';
import { forgetWrappingKey, keyAfterSignIn, pinDeviceId, removePinHere, unlockWithPin, type PinError } from '../lib/pin';
import { lastProofAt } from '../lib/reauth';
import { AUTH_KEY, authStorage, isSharedDevice } from '../lib/sharedDevice';
import { passkeysOnServer, supabase } from '../lib/supabase';
import { recordRight, recordWrong, waitLeft, waitWords } from '../lib/tries';
import { biometricName, canUseBiometric, wasCancelled } from './biometric';
import { useAuth } from './AuthProvider';

export const AWAY_MS = 5 * 60 * 1000;

/** True while the phone lock should cover the app. */
export function usePhoneLock(): { locked: boolean; open: () => void } {
  const { session } = useAuth();
  const applies = !isComputer() && !isSharedDevice() && Boolean(session);
  const [locked, setLocked] = useState(() => applies && awayAtStart(AWAY_MS, lastProofAt(session?.access_token)));
  useEffect(() => {
    if (!applies) return;
    let hiddenAt: number | null = null;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null && Date.now() - hiddenAt >= AWAY_MS) {
        forgetWrappingKey();
        setLocked(true);
        hiddenAt = null;
      } else {
        hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [applies]);
  useEffect(() => {
    if (locked) forgetWrappingKey();
  }, [locked]);
  const open = useCallback(() => {
    markActivity();
    setLocked(false);
  }, []);
  return { locked: applies && locked, open };
}

function pinMessage(e: PinError, triesLeft?: number): string {
  switch (e) {
    case 'wrong_pin': return triesLeft != null ? tn('lock.wrongPin', triesLeft) : t('lock.wrongPinPlain');
    case 'offline': return t('lock.needsSignal');
    case 'signed_out': return t('lock.pinEnded');
    case 'unavailable': return t('lock.pinNotReady');
    case 'easy_pin': return t('pin.easy');
    default: return t('lock.pinFailed');
  }
}

/**
 * The lock screen. `cold`: the app was opened and the saved sign-in is
 * sealed (a PIN is set); otherwise the app is open and only covered.
 */
export function LockScreen({ cold, onOpen }: { cold: boolean; onOpen: () => void }) {
  const { session, active, signOut, openSealed } = useAuth();
  const hasPin = Boolean(pinDeviceId());
  const [bio, setBio] = useState(false);
  const [mode, setMode] = useState<'choose' | 'password'>('choose');
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const email = session?.user.email ?? '';
  const word = biometricName();

  useEffect(() => {
    void Promise.all([canUseBiometric(), passkeysOnServer()]).then(([a, b]) => setBio(a && b));
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);

  /** After Face ID or the password made a new sign-in, a phone with a PIN gets its key back. */
  async function afterNewSignIn() {
    if (!pinDeviceId()) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token && (await keyAfterSignIn(token))) {
      await authStorage.setItem(AUTH_KEY, JSON.stringify(data.session));
      return;
    }
    // The key could not be fetched: the PIN is removed, and the sign-in is kept as on a phone without one.
    await removePinHere(token);
    if (data.session) await authStorage.setItem(AUTH_KEY, JSON.stringify(data.session));
  }

  async function withFace() {
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPasskey();
    setBusy(false);
    if (err) {
      if (!wasCancelled(err)) setError(t('auth.bioFailed', { method: word }));
      return;
    }
    await afterNewSignIn();
    onOpen();
  }

  async function withPin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(pin)) return setError(t('pin.sixDigits'));
    setBusy(true);
    const r = await unlockWithPin(pin);
    setPin('');
    if (!r.ok) {
      setBusy(false);
      return setError(pinMessage(r.error, r.triesLeft));
    }
    if (cold && !(await openSealed())) {
      setBusy(false);
      return setError(t('lock.pinEnded'));
    }
    setBusy(false);
    onOpen();
  }

  async function withPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const wait = await waitLeft(email);
    if (wait > 0) return setError(t('tries.wait', { time: waitWords(wait) }));
    if (!password) return setError(t('auth.errPassword'));
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setPassword('');
    if (err) {
      setBusy(false);
      const next = await recordWrong(email);
      return setError(next > 0 ? t('tries.wait', { time: waitWords(next) }) : t('fresh.wrongPassword'));
    }
    await recordRight(email);
    await afterNewSignIn();
    setBusy(false);
    onOpen();
  }

  /** Cold start without the PIN: start again from the sign-in screen. */
  async function usePasswordCold() {
    await removePinHere();
    authStorage.removeItem(AUTH_KEY);
    window.location.assign('/sign-in');
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-page px-5 py-10" data-phone-lock="" role="dialog" aria-modal="true" aria-labelledby="lock-title">
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 text-center">
        <Crest school={active?.school} size={44} />
        <h1 id="lock-title" className="sh-display text-title">{t('lock.title')}</h1>
        <p className="text-ink-600">{t('lock.body')}</p>
        {!online && hasPin && (
          <Alert tone="warning" title={t('lock.noSignalTitle')}>
            <span className="inline-flex items-center gap-1.5"><WifiOff aria-hidden="true" className="size-4" />{t('lock.needsSignal')}</span>
          </Alert>
        )}
        {error && <div className="w-full text-left"><Alert tone="error" title={t('lock.notOpened')}>{error}</Alert></div>}

        {mode === 'choose' ? (
          <div className="w-full space-y-3 text-left">
            {bio && (
              <Button full icon={/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? ScanFace : Fingerprint} busy={busy} onClick={() => void withFace()}>
                {t('auth.bio', { method: word })}
              </Button>
            )}
            {hasPin && (
              <form onSubmit={withPin} noValidate className="space-y-3">
                <TextField label={t('lock.pin')} type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={6}
                  value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="[&_input]:text-center [&_input]:text-title [&_input]:tracking-[0.5em]" />
                <Button type="submit" full variant={bio ? 'secondary' : 'primary'} icon={KeyRound} busy={busy} disabled={!online}>{t('lock.openWithPin')}</Button>
              </form>
            )}
            <Button full variant="secondary" onClick={() => (cold ? void usePasswordCold() : setMode('password'))}>{t('lock.usePassword')}</Button>
          </div>
        ) : (
          <form onSubmit={withPassword} noValidate className="w-full space-y-3 text-left">
            <PasswordField label={t('auth.password')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button type="submit" full icon={KeyRound} busy={busy}>{t('lock.open')}</Button>
            <Button full variant="secondary" onClick={() => setMode('choose')}>{t('lock.back')}</Button>
          </form>
        )}
        <Button variant="ghost" icon={LogOut} onClick={() => (cold ? void usePasswordCold() : void signOut('user'))}>{t('shell.signOut')}</Button>
      </div>
    </div>
  );
}
