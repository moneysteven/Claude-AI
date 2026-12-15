// Face ID, Touch ID, fingerprint or the phone's screen lock to open the
// app (owner, 15 December 2026). See lib/unlock.ts for how it works.
//   UnlockScreen  the app opened with unlock on: the phone checks the person
//   UnlockOffer   asked once after the first sign-in: "Turn on" / "Not now"
//   UnlockSwitch  the switch in Settings
import { useEffect, useRef, useState } from 'react';
import { Fingerprint, KeyRound, LockKeyhole, ScanFace } from 'lucide-react';
import { Alert, Button, Card, Dialog, Toggle } from '../design';
import { AUTH_KEY, authStorage, isSharedDevice } from '../lib/sharedDevice';
import { deviceName } from '../lib/deviceName';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import {
  forgetUnlockHere, setNotNow, turnOffUnlock, turnOnUnlock, unlockAvailable, unlockIsOn, unlockKind, unlockNow, unlockPref, unlockWord,
  type UnlockError,
} from '../lib/unlock';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const iconFor = () => (unlockKind() === 'face' ? ScanFace : unlockKind() === 'fingerprint' ? Fingerprint : LockKeyhole);

/** After this many failed or cancelled tries, offer the passcode or the password. */
export const UNLOCK_TRIES = 3;

/** The app opened with a saved sign-in and unlock on. Nothing opens until the phone has checked the person. */
export function UnlockScreen() {
  const { openUnlocked, signOutLocked } = useAuth();
  const word = unlockWord();
  const Icon = iconFor();
  const [fails, setFails] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<UnlockError | null>(null);
  const started = useRef(false);

  async function attempt() {
    setBusy(true);
    setProblem(null);
    const r = await unlockNow();
    if (r.ok && (await openUnlocked())) return;
    setBusy(false);
    const why: UnlockError = r.ok ? 'off' : r.error;
    // Turned off on the server (signed out from another device): only the password is left.
    if (why === 'off') return void signOutLocked();
    setProblem(why);
    if (why === 'cancelled' || why === 'failed') setFails((n) => n + 1);
  }

  // The phone asks straight away when the app opens.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void attempt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tooMany = fails >= UNLOCK_TRIES;
  return (
    <AuthLayout title={t('unlock.lockTitle')} intro={t('unlock.lockBody', { method: word })}>
      <div className="space-y-3" data-unlock-screen="">
        {problem === 'offline' && <Alert tone="warning" title={t('unlock.offlineTitle')}>{t('unlock.offline')}</Alert>}
        {(problem === 'unavailable') && <Alert tone="error" title={t('unlock.notOpened')}>{t('unlock.notReady')}</Alert>}
        {tooMany ? (
          <>
            <Alert tone="info" title={t('unlock.tooManyTitle')}>{t('unlock.tooMany', { method: capital(word) })}</Alert>
            <Button full icon={KeyRound} busy={busy} onClick={() => void attempt()}>{t('unlock.usePasscode')}</Button>
            <Button full variant="secondary" onClick={() => void signOutLocked()}>{t('unlock.signInPassword')}</Button>
          </>
        ) : (
          <>
            {fails > 0 && problem !== 'offline' && <p className="text-center text-ink-600" role="status">{t('unlock.notOpenedTry')}</p>}
            <Button full icon={Icon} busy={busy} onClick={() => void attempt()}>{t('unlock.open', { method: word })}</Button>
            <Button full variant="ghost" onClick={() => void signOutLocked()}>{t('unlock.signInPassword')}</Button>
          </>
        )}
      </div>
    </AuthLayout>
  );
}

/** Turns unlock on for the sign-in that is open now, keeping the saved sign-in encrypted from then on. */
async function switchOn(): Promise<{ ok: boolean; error?: UnlockError }> {
  const { data } = await supabase.auth.getSession();
  const s = data.session;
  if (!s) return { ok: false, error: 'failed' };
  const plain = await authStorage.getItem(AUTH_KEY);
  const r = await turnOnUnlock(s.access_token, s.user.id, deviceName(navigator.userAgent));
  if (!r.ok) return r;
  if (plain) await authStorage.setItem(AUTH_KEY, plain); // written again, now encrypted
  return { ok: true };
}

async function switchOff(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const s = data.session;
  const plain = await authStorage.getItem(AUTH_KEY);
  if (s) await turnOffUnlock(s.access_token, s.user.id);
  else forgetUnlockHere();
  forgetUnlockHere();
  if (plain) await authStorage.setItem(AUTH_KEY, plain); // written again in the clear
}

/** Asked once, after the first sign-in on a phone that can do it. "Not now" is remembered. */
export function UnlockOffer() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const word = unlockWord();

  useEffect(() => {
    if (!uid || isSharedDevice() || unlockIsOn(uid)) return;
    const pref = unlockPref(uid);
    if (pref?.state === 'not-now' || pref?.state === 'off') return;
    let live = true;
    void unlockAvailable().then(async (ok) => {
      if (!ok || !live) return;
      // Chosen before on this phone (signed out and in again): turn it back on without asking.
      if (pref?.state === 'on' && pref.credential_id) {
        await switchOn();
        return;
      }
      setOpen(true);
    });
    return () => {
      live = false;
    };
  }, [uid]);

  if (!uid) return null;
  return (
    <Dialog open={open} title={t('unlock.offerTitle', { method: word })} onClose={() => { setNotNow(uid); setOpen(false); }}
      actions={
        <>
          <Button variant="secondary" onClick={() => { setNotNow(uid); setOpen(false); }}>{t('unlock.notNow')}</Button>
          <Button busy={busy} icon={iconFor()} onClick={async () => {
            setBusy(true);
            setError(null);
            const r = await switchOn();
            setBusy(false);
            if (r.ok) setOpen(false);
            else if (r.error !== 'cancelled') setError(r.error === 'offline' ? t('unlock.offline') : t('unlock.couldNot'));
          }}>{t('unlock.turnOn')}</Button>
        </>
      }>
      <p>{t('unlock.offerBody')}</p>
      {error && <div className="mt-3"><Alert tone="error" title={t('unlock.notOpened')}>{error}</Alert></div>}
    </Dialog>
  );
}

/** The switch in Settings. Hidden when the phone cannot check the person itself. */
export function UnlockSwitch() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [available, setAvailable] = useState<boolean | null>(null);
  const [on, setOn] = useState(() => unlockIsOn(uid));
  const [error, setError] = useState<string | null>(null);
  const word = unlockWord();

  useEffect(() => {
    void unlockAvailable().then(setAvailable);
  }, []);
  if (!available || !uid || isSharedDevice()) return null;
  return (
    <Card title={t('unlock.settingsTitle')}>
      <Toggle label={t('unlock.switch', { method: word })} help={t('unlock.switchHelp')} checked={on}
        onChange={async (v) => {
          setError(null);
          if (v) {
            const r = await switchOn();
            if (r.ok) setOn(true);
            else if (r.error !== 'cancelled') setError(r.error === 'offline' ? t('unlock.offline') : t('unlock.couldNot'));
          } else {
            await switchOff();
            setOn(false);
          }
        }} />
      {error && <div className="mt-3"><Alert tone="error" title={t('unlock.notOpened')}>{error}</Alert></div>}
    </Card>
  );
}
