// Change password; set up or see the authenticator code.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Fingerprint, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { biometricName, canUseBiometric, capital, wasCancelled } from '../../auth/biometric';
import type { PasskeyListItem } from '@supabase/auth-js';
import { Alert, Button, Card, PageHeader, TextField } from '../../design';
import { useFreshCheck } from '../../auth/FreshCheck';
import { isComputer } from '../../lib/device';
import { t } from '../../lib/i18n';
import { easyPin, pinDeviceId, removePinHere, setPin as setPhonePin } from '../../lib/pin';
import { AUTH_KEY, authStorage } from '../../lib/sharedDevice';
import { useAuth } from '../../auth/AuthProvider';
import { MfaSetup } from '../../auth/MfaScreens';
import { NewPasswordForm } from '../../auth/PasswordScreens';
import { clearPhoneSecret } from '../../lib/rememberedPhone';
import { friendlyError, passkeysOnServer, supabase } from '../../lib/supabase';

/** Face ID / fingerprint: turn it on for this phone, see and remove phones. */
function BiometricCard() {
  const word = biometricName();
  const [ok, setOk] = useState<boolean | null>(null);
  const [list, setList] = useState<PasskeyListItem[] | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [server, setServer] = useState<boolean | null>(null);
  const load = useCallback(async () => {
    const on = await passkeysOnServer();
    setServer(on);
    if (!on) return setList([]);
    const { data, error } = await supabase.auth.passkey.list();
    setList(error ? [] : (data ?? []));
  }, []);
  useEffect(() => {
    void canUseBiometric().then(setOk);
    void load();
  }, [load]);
  async function turnOn() {
    setMsg(null);
    setBusy(true);
    const { error } = await supabase.auth.registerPasskey();
    setBusy(false);
    if (error) {
      if (!wasCancelled(error)) setMsg({ tone: 'error', text: `${capital(word)} could not be turned on. Check that your phone has a screen lock with a face or finger set up, then try again.` });
      return;
    }
    setMsg({ tone: 'success', text: `Done. Next time, tap "Sign in with ${word}" on the sign-in screen.` });
    await load();
  }
  async function remove(id: string) {
    const { error } = await supabase.auth.passkey.delete({ passkeyId: id });
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) });
    setMsg({ tone: 'success', text: 'Removed. That phone now needs your password.' });
    await load();
  }
  return (
    <Card title={capital(word)}>
      <div className="space-y-3">
        <p>Sign in with your face or finger instead of typing your password. Your phone checks it; the school never sees your face or fingerprint.</p>
        {msg && <Alert tone={msg.tone} title={msg.tone === 'success' ? 'Saved' : 'Not turned on'}>{msg.text}</Alert>}
        {server === false ? (
          <p className="text-ink-600">This is not switched on for the app yet. The school's administrator can ask Steven Scale Solutions to turn it on.</p>
        ) : ok === false ? (
          <p className="text-ink-600">This phone or browser cannot do it. Set up a screen lock with Face ID, Touch ID or a fingerprint, or try another phone.</p>
        ) : (
          <Button icon={Fingerprint} onClick={() => void turnOn()} disabled={busy || ok === null || server === null}>
            {busy ? 'Waiting for your phone…' : `Turn on ${word} for this phone`}
          </Button>
        )}
        {list && list.length > 0 && (
          <ul className="divide-y divide-line" aria-label="Phones that can sign in this way">
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block">{p.friendly_name || 'Phone'}</span>
                  <span className="block text-caption text-ink-600">Added {new Date(p.created_at).toLocaleDateString('en-JM', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </span>
                <Button variant="secondary" onClick={() => void remove(p.id)}>Remove</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}


/** Change the sign-in email (not for students). Needs a fresh code or password first (step 3). */
function EmailCard() {
  const { session } = useAuth();
  const fresh = useFreshCheck();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    const next = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(next)) return setMsg({ tone: 'error', text: t('auth.errEmail') });
    setBusy(true);
    if (!(await fresh.ensure())) return setBusy(false);
    const { error } = await supabase.auth.updateUser({ email: next });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: /reauth/i.test(error.code ?? error.message) ? t('fresh.title') : t('email.failed') });
    setEmail('');
    setMsg({ tone: 'success', text: t('email.sent', { email: next }) });
  }
  return (
    <Card title={t('email.title')}>
      <form onSubmit={save} noValidate className="space-y-3">
        <p>{t('email.now', { email: session?.user.email ?? '' })}</p>
        {msg && <Alert tone={msg.tone} title={msg.tone === 'success' ? t('email.checkTitle') : t('email.notChanged')}>{msg.text}</Alert>}
        <TextField label={t('email.new')} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button type="submit" variant="secondary" busy={busy}>{t('email.change')}</Button>
      </form>
      {fresh.dialog}
    </Card>
  );
}

/** Phone PIN (step 3): phones only. Setting it needs a fresh code or password. */
function PinCard() {
  const fresh = useFreshCheck();
  const [hasPin, setHasPin] = useState(() => Boolean(pinDeviceId()));
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (isComputer()) return null;
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!/^\d{6}$/.test(pin)) return setMsg({ tone: 'error', text: t('pin.sixDigits') });
    if (easyPin(pin)) return setMsg({ tone: 'error', text: t('pin.easy') });
    if (pin2 !== pin) return setMsg({ tone: 'error', text: t('pin.mismatch') });
    setBusy(true);
    if (!(await fresh.ensure())) return setBusy(false);
    const { data } = await supabase.auth.getSession();
    const r = await setPhonePin(pin, data.session?.access_token ?? '');
    if (!r.ok) {
      setBusy(false);
      return setMsg({ tone: 'error', text: r.error === 'unavailable' ? t('lock.pinNotReady') : r.error === 'offline' ? t('lock.needsSignal') : r.error === 'easy_pin' ? t('pin.easy') : t('lock.pinFailed') });
    }
    // From now on the sign-in on this phone is kept only locked with the PIN.
    const { data: now } = await supabase.auth.getSession();
    if (now.session) await authStorage.setItem(AUTH_KEY, JSON.stringify(now.session));
    setBusy(false);
    setPin('');
    setPin2('');
    setHasPin(true);
    setMsg({ tone: 'success', text: t('pin.saved') });
  }

  async function remove() {
    const { data } = await supabase.auth.getSession();
    await removePinHere(data.session?.access_token);
    if (data.session) await authStorage.setItem(AUTH_KEY, JSON.stringify(data.session));
    setHasPin(false);
    setMsg({ tone: 'success', text: t('pin.removed') });
  }

  return (
    <Card title={t('pin.title')}>
      <div className="space-y-3">
        <p>{t('pin.body')}</p>
        {msg && <Alert tone={msg.tone} title={msg.tone === 'success' ? 'Saved' : 'Not saved'}>{msg.text}</Alert>}
        {hasPin ? (
          <>
            <p className="font-semibold">{t('pin.isSet')}</p>
            <Button variant="secondary" onClick={() => void remove()}>{t('pin.remove')}</Button>
          </>
        ) : (
          <form onSubmit={save} noValidate className="space-y-3">
            <TextField label={t('pin.new')} type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={6} value={pin} onChange={(e) => setPin(digits(e.target.value))} />
            <TextField label={t('pin.again')} type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={6} value={pin2} onChange={(e) => setPin2(digits(e.target.value))} />
            <Button type="submit" icon={KeyRound} busy={busy}>{t('pin.set')}</Button>
          </form>
        )}
      </div>
      {fresh.dialog}
    </Card>
  );
}

interface Phone { label: string | null; created_at: string; expires_at: string }

/** Drivers: phones that skip the code for 30 days. */
function RememberedPhones({ uid }: { uid: string }) {
  const [phones, setPhones] = useState<Phone[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('my_remembered_phones');
    if (e) return setError(friendlyError(e));
    setPhones((data as Phone[]) ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function forget() {
    const { error: e } = await supabase.rpc('forget_my_phones');
    if (e) return setError(friendlyError(e));
    clearPhoneSecret(uid);
    setDone(true);
    await load();
  }
  return (
    <Card title="Remembered phones">
      <div className="space-y-3">
        <p>Phones remembered by the old driver set-up. The app no longer remembers phones: you type the code at every sign-in. Forget these to remove them from the server too.</p>
        {phones && phones.length > 0 && (
          <ul className="list-disc pl-5">
            {phones.map((p, i) => <li key={i}>{p.label || 'Phone'}: remembered until {new Date(p.expires_at).toLocaleDateString('en-JM', { day: 'numeric', month: 'long' })}</li>)}
          </ul>
        )}
        {phones?.length === 0 && !done && <p className="text-ink-600">No phone is remembered right now.</p>}
        {done && <Alert tone="success" title="Phones forgotten">Every phone will ask for the code at the next sign-in.</Alert>}
        {error && <Alert tone="error" title="Something went wrong">{error}</Alert>}
        {phones && phones.length > 0 && <Button variant="secondary" icon={Smartphone} onClick={forget}>Forget remembered phones</Button>}
      </div>
    </Card>
  );
}

export default function Security() {
  const { hasVerifiedFactor, active, session } = useAuth();
  const [changed, setChanged] = useState(false);
  const [setting, setSetting] = useState(false);
  const student = active?.role === 'student';
  return (
    <>
      <PageHeader title="Password and sign-in code" />
      <div className="space-y-4">
        <Card title="Change your password">
          {student ? (
            <p>Ask your form teacher or the school office to change your password.</p>
          ) : changed ? (
            <Alert tone="success" title="Password changed">Use the new password next time you sign in.</Alert>
          ) : (
            <NewPasswordForm onDone={() => setChanged(true)} />
          )}
        </Card>
        {!student && <EmailCard />}
        <BiometricCard />
        <PinCard />
        <Card title="Authenticator app code">
          {hasVerifiedFactor ? (
            <Alert tone="success" title="Switched on">
              Each time you sign in, you also type the 6-digit code from your authenticator app. Lost your phone? Contact the school office.
            </Alert>
          ) : setting ? (
            <MfaSetup embedded required={false} onSkip={() => setSetting(false)} />
          ) : (
            <div className="space-y-3">
              <p>Adds a 6-digit code from a free app such as Google Authenticator or Microsoft Authenticator. Even if someone learns your password, they cannot get in.</p>
              <Button icon={ShieldCheck} onClick={() => setSetting(true)}>Set it up</Button>
            </div>
          )}
        </Card>
        {active?.role === 'driver' && session?.user.id && <RememberedPhones uid={session.user.id} />}
      </div>
    </>
  );
}
