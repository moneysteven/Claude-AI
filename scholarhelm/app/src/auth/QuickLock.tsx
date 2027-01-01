// The shared-phone quick lock screen and its Settings card (Stage 1, Checkpoint 3, item 4).
// How the PIN is kept and checked: src/lib/appLock.ts.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { LockKeyhole } from 'lucide-react';
import { Alert, Button, Card, TextField } from '../design';
import { t } from '../lib/i18n';
import { AWAY_MS, checkQuickLock, clearQuickLock, pinProblem, quickLockOn, setQuickLock, waitSeconds } from '../lib/appLock';
import { useAuth } from './AuthProvider';

/** Shows the lock screen instead of the app while the quick lock is on and not yet opened. */
export function QuickLockGate({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(quickLockOn);
  const away = useRef<number | null>(null);
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) { away.current = Date.now(); return; }
      if (away.current !== null && Date.now() - away.current >= AWAY_MS && quickLockOn()) setLocked(true);
      away.current = null;
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  if (!locked) return <>{children}</>;
  return <LockScreen onOpen={() => setLocked(false)} />;
}

function LockScreen({ onOpen }: { onOpen: () => void }) {
  const { signOut } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(waitSeconds);
  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setInterval(() => setWait(waitSeconds()), 1000);
    return () => window.clearInterval(id);
  }, [wait]);
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (busy || wait > 0) return;
    setBusy(true);
    const r = await checkQuickLock(pin);
    setBusy(false);
    setPin('');
    if (r.ok) return onOpen();
    if (r.wait > 0) { setWait(r.wait); setError(null); } else setError(t('lock.wrong', { n: r.left }));
  }
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-sm flex-col items-center justify-center gap-6 p-6 text-center" data-quick-lock="">
      <span className="sh-lock-icon" aria-hidden="true"><LockKeyhole className="size-8" /></span>
      <div className="space-y-2">
        <h1 className="text-title font-bold" id="page-title" tabIndex={-1}>{t('lock.enter')}</h1>
        <p className="text-ink-600">{t('lock.enterHelp')}</p>
      </div>
      <form onSubmit={submit} className="w-full space-y-4">
        <TextField label={t('lock.enter')} type="password" inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4}
          value={pin} autoFocus disabled={wait > 0}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setPin(v); setError(null); }} data-quick-lock-pin="" />
        {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
        {wait > 0 && <p role="status" className="font-semibold">{t('lock.wait', { n: wait })}</p>}
        <Button type="submit" full busy={busy} disabled={pin.length !== 4 || wait > 0} data-quick-lock-open="">{t('lock.unlock')}</Button>
      </form>
      <Button variant="ghost" onClick={() => { clearQuickLock(); void signOut(); }}>{t('lock.forgot')}</Button>
    </main>
  );
}

/** Settings: turn the quick lock on (with a PIN typed twice) or off. */
export function QuickLockCard() {
  const [on, setOn] = useState(quickLockOn);
  const [open, setOpen] = useState(false);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4);
  async function save(e?: FormEvent) {
    e?.preventDefault();
    const p = pinProblem(a);
    if (p) return setError(t('lock.weak'));
    if (a !== b) return setError(t('lock.mismatch'));
    await setQuickLock(a);
    setOn(true); setOpen(false); setA(''); setB(''); setError(null); setDone(t('lock.saved'));
  }
  return (
    <Card title={t('lock.title')}>
      <div className="space-y-4" data-quick-lock-card="">
        <p className="text-ink-600">{t('lock.help')}</p>
        <p className="font-semibold" data-quick-lock-state={on ? 'on' : 'off'}>{on ? t('lock.on') : t('lock.off')}</p>
        {done && <Alert tone="success" title={done} />}
        {open ? (
          <form onSubmit={save} className="space-y-4">
            <TextField label={t('lock.newPin')} type="password" inputMode="numeric" autoComplete="new-password" maxLength={4}
              value={a} onChange={(e) => { setA(digits(e.target.value)); setError(null); }} data-lock-new="" />
            <TextField label={t('lock.confirmPin')} type="password" inputMode="numeric" autoComplete="new-password" maxLength={4}
              value={b} onChange={(e) => { setB(digits(e.target.value)); setError(null); }} data-lock-confirm="" />
            {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={a.length !== 4 || b.length !== 4} data-lock-save="">{t('lock.save')}</Button>
              <Button variant="secondary" onClick={() => { setOpen(false); setA(''); setB(''); setError(null); }}>{t('qr.cancel')}</Button>
            </div>
          </form>
        ) : on ? (
          <Button variant="secondary" onClick={() => { clearQuickLock(); setOn(false); setDone(t('lock.removed')); }} data-lock-off="">{t('lock.turnOff')}</Button>
        ) : (
          <Button variant="secondary" icon={LockKeyhole} onClick={() => { setOpen(true); setDone(null); }} data-lock-on="">{t('lock.turnOn')}</Button>
        )}
        <p className="text-caption text-ink-600">{t('lock.faceId')}</p>
      </div>
    </Card>
  );
}
