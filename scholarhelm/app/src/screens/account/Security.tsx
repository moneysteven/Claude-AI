// Change password; set up or see the authenticator code.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Fingerprint, Smartphone } from 'lucide-react';
import { biometricName, canUseBiometric, capital, wasCancelled } from '../../auth/biometric';
import type { PasskeyListItem } from '@supabase/auth-js';
import { Alert, Button, Card, PageHeader, TextField } from '../../design';
import { useFreshCheck } from '../../auth/FreshCheck';
import { t } from '../../lib/i18n';
import { useAuth } from '../../auth/AuthProvider';
import { AuthenticatorCard } from './Authenticator';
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
        <p>{t('sSecurity.signInWithYour')}</p>
        {msg && <Alert tone={msg.tone} title={msg.tone === 'success' ? 'Saved' : 'Not turned on'}>{msg.text}</Alert>}
        {server === false ? (
          <p className="text-ink-600">{t('sSecurity.thisIsNotSwitched')}</p>
        ) : ok === false ? (
          <p className="text-ink-600">{t('sSecurity.thisPhoneOrBrowser')}</p>
        ) : (
          <Button icon={Fingerprint} onClick={() => void turnOn()} disabled={busy || ok === null || server === null}>
            {busy ? 'Waiting for your phone…' : `Turn on ${word} for this phone`}
          </Button>
        )}
        {list && list.length > 0 && (
          <ul className="divide-y divide-line" aria-label={t('sSecurity.phonesThatCanSign')}>
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block">{p.friendly_name || 'Phone'}</span>
                  <span className="block text-caption text-ink-600">{t('sSecurity.added')} {new Date(p.created_at).toLocaleDateString('en-JM', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </span>
                <Button variant="secondary" onClick={() => void remove(p.id)}>{t('mfa.removeButton')}</Button>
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
    <Card title={t('sSecurity.rememberedPhones')}>
      <div className="space-y-3">
        <p>{t('sSecurity.phonesRememberedByThe')}</p>
        {phones && phones.length > 0 && (
          <ul className="list-disc pl-5">
            {phones.map((p, i) => <li key={i}>{p.label || 'Phone'}{t('sSecurity.rememberedUntil')} {new Date(p.expires_at).toLocaleDateString('en-JM', { day: 'numeric', month: 'long' })}</li>)}
          </ul>
        )}
        {phones?.length === 0 && !done && <p className="text-ink-600">{t('sSecurity.noPhoneIsRemembered')}</p>}
        {done && <Alert tone="success" title={t('sSecurity.phonesForgotten')}>{t('sSecurity.everyPhoneWillAsk')}</Alert>}
        {error && <Alert tone="error" title={t('sSecurity.somethingWentWrong')}>{error}</Alert>}
        {phones && phones.length > 0 && <Button variant="secondary" icon={Smartphone} onClick={forget}>{t('sSecurity.forgetRememberedPhones')}</Button>}
      </div>
    </Card>
  );
}

export default function Security() {
  const { active, session } = useAuth();
  const [changed, setChanged] = useState(false);
  const student = active?.role === 'student';
  return (
    <>
      <PageHeader title={t('sSecurity.passwordAndSignIn')} />
      <div className="space-y-4">
        <Card title={t('sSecurity.changeYourPassword')}>
          {student ? (
            <p>{t('sSecurity.askYourFormTeacher')}</p>
          ) : changed ? (
            <Alert tone="success" title={t('reset.doneTitle')}>{t('sSecurity.useTheNewPassword')}</Alert>
          ) : (
            <NewPasswordForm onDone={() => setChanged(true)} />
          )}
        </Card>
        {!student && <EmailCard />}
        <BiometricCard />
        <AuthenticatorCard />
        {active?.role === 'driver' && session?.user.id && <RememberedPhones uid={session.user.id} />}
      </div>
    </>
  );
}
