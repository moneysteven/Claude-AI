// "Delete my account" (Checkpoint 7, owner, 28 December 2026: "Add a Delete
// my account flow in Settings (Apple requires it)"). For every role.
//
// The sheet: 1. what is deleted and what the school keeps; 2. confirm it's
// you (password, authenticator code, or a fresh Google or Apple sign-in);
// 3. type DELETE; 4. a last confirm. Then the Edge Function delete-account
// deletes it at once (supabase/functions/delete-account) and the person is
// signed out everywhere. Demo accounts get "Demo account: nothing was
// deleted" (the server decides, not this screen).
// Every failure says so plainly: nothing here fails silently.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Trash2 } from 'lucide-react';
import { Alert, Button, Card, Dialog, HoldButton, TextField } from '../../design';
import { FreshForm } from '../../auth/FreshCheck';
import { useAuth } from '../../auth/AuthProvider';
import { callFunction, supabase } from '../../lib/supabase';
import { isFresh } from '../../lib/reauth';
import { t } from '../../lib/i18n';
import { startOAuth } from '../../auth/oauthStart';

type Step = 'about' | 'reauth' | 'type' | 'final' | 'working' | 'done' | 'demo' | 'pending';
const RESUME_KEY = 'sh-delete-account-resume';

/** Google or Apple, when the person has no password to type (and no authenticator). */
function oauthOnly(providers: unknown): 'Google' | 'Apple' | null {
  const list = Array.isArray(providers) ? providers.map(String) : [];
  if (list.includes('email') || list.includes('phone')) return null;
  if (list.includes('google')) return 'Google';
  if (list.includes('apple')) return 'Apple';
  return null;
}

export function DeleteAccountCard() {
  const { session, active, hasVerifiedFactor, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('about');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastAdminOf, setLastAdminOf] = useState<string | null>(null);
  const provider = hasVerifiedFactor ? null : oauthOnly(session?.user.app_metadata?.providers);

  // Back from a fresh Google or Apple sign-in: carry on at "Type DELETE".
  useEffect(() => {
    let resume = false;
    try { resume = sessionStorage.getItem(RESUME_KEY) === '1'; sessionStorage.removeItem(RESUME_KEY); } catch { /* ignore */ }
    if (resume && isFresh(session?.access_token)) {
      setStep('type');
      setOpen(true);
    }
  }, [session?.access_token]);

  function start() {
    setStep('about');
    setTyped('');
    setError(null);
    setLastAdminOf(null);
    setOpen(true);
    // The last admin of a school is told before going further (the server checks it again).
    void supabase.rpc('delete_my_account_check').then(({ data }) => {
      const d = data as { last_admin_of?: string | null } | null;
      setLastAdminOf(d?.last_admin_of ?? null);
    }, () => undefined);
  }

  function close() {
    if (step === 'working' || step === 'done') return;
    setOpen(false);
  }

  async function oauthAgain() {
    if (!provider) return;
    try { sessionStorage.setItem(RESUME_KEY, '1'); } catch { /* ignore */ }
    const { error: e } = await startOAuth(provider === 'Google' ? 'google' : 'apple');
    if (e) setError(t('del.errOther'));
  }

  async function remove() {
    setError(null);
    if (!navigator.onLine) return setError(t('del.errOffline'));
    setStep('working');
    const r = await callFunction<{ deleted: boolean; demo?: boolean }>('delete-account', { confirm: 'DELETE' });
    if (r.ok) {
      if (r.data.demo) return setStep('demo');
      setStep('done');
      window.setTimeout(() => void signOut('deleted'), 1200);
      return;
    }
    switch (r.error) {
      case 'reauth_required':
        setStep('reauth');
        return setError(t('del.errReauth'));
      case 'last_admin':
        setStep('about');
        return setError(String(r.body.detail || t('del.errOther')));
      case 'rate_limited':
        setStep('final');
        return setError(t('del.errRate'));
      case 'auth_delete_pending':
        return setStep('pending');
      case 'network':
        setStep('final');
        return setError(t('del.errOffline'));
      default:
        setStep('final');
        return setError(t('del.errOther'));
    }
  }

  const role = active?.role;
  const stepNo = step === 'about' ? 1 : step === 'reauth' ? 2 : step === 'type' ? 3 : 4;
  const actions = (() => {
    switch (step) {
      case 'about':
        return (
          <>
            <Button variant="secondary" onClick={close}>{t('del.cancel')}</Button>
            <Button variant="danger" disabled={Boolean(lastAdminOf)} onClick={() => { setError(null); setStep('reauth'); }}>{t('del.continue')}</Button>
          </>
        );
      case 'reauth':
        return <Button variant="secondary" onClick={close}>{t('del.cancel')}</Button>;
      case 'type':
        return (
          <>
            <Button variant="secondary" onClick={close}>{t('del.cancel')}</Button>
            <Button variant="danger" disabled={typed !== 'DELETE'} onClick={() => { setError(null); setStep('final'); }}>{t('del.continue')}</Button>
          </>
        );
      case 'final':
      case 'working':
        return (
          <>
            <Button variant="secondary" disabled={step === 'working'} onClick={close}>{t('del.cancel')}</Button>
            {/* Master fix Checkpoint 3: hold for 900 ms to confirm. */}
            <HoldButton busy={step === 'working'} onConfirm={() => void remove()}>{t('del.finalButton')}</HoldButton>
          </>
        );
      case 'pending':
        return (
          <>
            <Button variant="secondary" onClick={close}>{t('del.close')}</Button>
            <Button variant="danger" onClick={() => void remove()}>{t('del.tryAgain')}</Button>
          </>
        );
      case 'demo':
        return <Button onClick={() => setOpen(false)}>{t('del.close')}</Button>;
      case 'done':
        return null;
    }
  })();

  return (
    // Stage 1, Checkpoint 4 (1 January 2027): titled "Request account / data deletion" (Apple and the
    // Jamaica Data Protection Act); deleting the sign-in is here, and school-held data is asked for in Privacy.
    <Card title={t('delete.requestRow')}>
      <div className="space-y-4" id="delete-account" data-delete-account="">
        <p className="text-ink-600">{t('del.cardBody')}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="danger" icon={Trash2} onClick={start}>{t('del.open')}</Button>
          <Link to="/privacy" className="inline-flex min-h-11 items-center px-1 font-semibold text-helm underline" data-data-request="">{t('delete.requestData')}</Link>
          <Link to="/privacy-policy" className="inline-flex min-h-11 items-center px-1 font-semibold text-helm underline">{t('policy.link')}</Link>
        </div>
      </div>
      <Dialog open={open} title={step === 'demo' ? t('del.demoTitle') : step === 'done' ? t('del.doneTitle') : t('del.sheetTitle')} onClose={close} actions={actions}>
        <div className="space-y-4" data-delete-step={step}>
          {stepNo <= 4 && !['done', 'demo', 'pending'].includes(step) && <p className="text-caption font-semibold text-ink-600">{t('del.step', { n: stepNo })}</p>}
          {step === 'about' && (
            <>
              {lastAdminOf && <Alert tone="warning" title={t('del.lastAdminTitle')}>{t('del.lastAdmin', { school: lastAdminOf })}</Alert>}
              <div>
                <h3 className="font-semibold">{t('del.goneTitle')}</h3>
                <ul className="mt-1 list-disc space-y-1 pl-6">
                  <li>{t('del.gone1')}</li>
                  <li>{t('del.gone2')}</li>
                  <li>{t('del.gone3')}</li>
                  <li>{t('del.gone4')}</li>
                  {role === 'parent' && <li>{t('del.goneParent')}</li>}
                  {role === 'student' && <li>{t('del.goneStudent')}</li>}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold">{t('del.keptTitle')}</h3>
                <p className="mt-1">{t('del.kept')}</p>
              </div>
              <p>{t('del.signedOut')}</p>
              <Link to="/privacy-policy" className="inline-flex min-h-11 items-center font-semibold text-helm underline">{t('del.policy')}</Link>
            </>
          )}
          {step === 'reauth' && (
            <>
              <h3 className="font-semibold">{t('del.reauthTitle')}</h3>
              {provider ? (
                <>
                  <p>{t('del.reauthOauth', { provider })}</p>
                  <Button full onClick={() => void oauthAgain()}>{t('del.reauthOauthButton', { provider })}</Button>
                </>
              ) : (
                <FreshForm onDone={() => { setError(null); setStep('type'); }} />
              )}
            </>
          )}
          {step === 'type' && (
            <TextField label={t('del.typeLabel')} help={t('del.typeHelp')} value={typed} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              onChange={(e) => setTyped(e.target.value.trim())} />
          )}
          {(step === 'final' || step === 'working') && (
            <>
              <h3 className="font-semibold">{t('del.finalTitle')}</h3>
              <p>{t('del.finalBody')}</p>
              {step === 'working' && <p role="status">{t('del.deleting')}</p>}
            </>
          )}
          {step === 'done' && <p role="status">{t('del.doneBody')}</p>}
          {step === 'demo' && <p role="status">{t('del.demoBody')}</p>}
          {step === 'pending' && <Alert tone="warning" title={t('del.pendingTitle')}>{t('del.pendingBody')}</Alert>}
          {error && <Alert tone="error" title={t('del.errTitle')}>{error}</Alert>}
        </div>
      </Dialog>
    </Card>
  );
}
