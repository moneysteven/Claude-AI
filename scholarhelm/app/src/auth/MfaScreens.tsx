// Two-step sign-in with a free authenticator app (Google Authenticator,
// Microsoft Authenticator, Authy and others). Phone-text codes are not
// used: they need a paid SMS service.
import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { Alert, Button, Skeleton, TextField } from '../design/v2';
import { supabase } from '../lib/supabase';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';

function cleanCode(v: string): string {
  return v.replace(/\D/g, '').slice(0, 6);
}

function CodeForm({ factorId, onVerified, submitLabel }: { factorId: string; onVerified: () => Promise<void>; submitLabel: string }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (code.length !== 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (err) {
      setBusy(false);
      setCode('');
      setError(err.status === 429
        ? 'Too many tries. Please wait a few minutes.'
        : "That code didn't work. Codes change every 30 seconds: enter the one showing now.");
      return;
    }
    await onVerified();
    setBusy(false);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField
        label="6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(cleanCode(e.target.value))}
        error={error}
        className="[&_input]:text-heading [&_input]:tracking-[0.4em]"
      />
      <Button type="submit" full icon={ShieldCheck} busy={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}

export function MfaVerify() {
  const { refresh, signOut, ctx } = useAuth();
  const driver = Boolean(ctx?.memberships.some((m) => m.mfa_rule === 'once_per_phone'));
  const [factorId, setFactorId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => {
      setFactorId(data?.totp?.find((f) => f.status === 'verified')?.id ?? null);
    });
  }, []);
  return (
    <AuthLayout title="Enter your six-digit code" intro="Open your authenticator app and type the code it shows for ScholarHelm JA.">
      {factorId ? <CodeForm factorId={factorId} onVerified={refresh} submitLabel="Confirm" /> : <Skeleton lines={1} />}
      <div className="mt-6 space-y-2 text-sec text-fg-2">
        {driver && <p>Drivers: this phone is then remembered for 30 days, so you will not be asked again at the bus. Not on a shared computer.</p>}
        <p>Lost your phone or changed apps? Ask your school admin to reset your authenticator. Ministry users: ask the platform team.</p>
      </div>
      <div className="mt-4">
        <Button variant="ghost" icon={LogOut} onClick={() => signOut('user')}>
          Sign out
        </Button>
      </div>
    </AuthLayout>
  );
}

interface Enrolment {
  id: string;
  qr: string;
  secret: string;
}

/** Set up the authenticator app. Required for admins, the Ministry and staff with extra powers. */
export function MfaSetup({ required, onSkip, embedded = false }: { required: boolean; onSkip?: () => void; embedded?: boolean }) {
  const { refresh, signOut } = useAuth();
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Remove any half-finished set-up from before, then start a fresh one.
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.all ?? []) {
        if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error: err } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `Authenticator ${new Date().toISOString().slice(0, 16)}`,
        issuer: 'ScholarHelm JA',
      });
      if (cancelled) return;
      if (err || !data) setError('We could not start the set-up. Please try again.');
      else setEnrolment({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const body = (
    <>
      <ol className="mb-6 list-decimal space-y-2 pl-6">
        <li>Install a free authenticator app, such as Google Authenticator or Microsoft Authenticator.</li>
        <li>In the app, tap <strong>Add</strong> and scan this code.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      {error && <Alert tone="error" title="Set-up did not start">{error}</Alert>}
      {!enrolment && !error && <Skeleton lines={1} label="Preparing your code" />}
      {enrolment && (
        <div className="space-y-4">
          <div className="flex justify-center">
            <img src={enrolment.qr} alt="QR code to scan with your authenticator app" className="size-48 rounded-ctl border border-rule bg-surface p-2" />
          </div>
          <div className="text-center">
            <button type="button" className="min-h-12 text-green-700 underline" onClick={() => setShowKey((s) => !s)} aria-expanded={showKey}>
              {showKey ? 'Hide the key' : "Can't scan? Type a key instead"}
            </button>
            {showKey && (
              <p className="mt-2 break-all rounded-ctl bg-surface-2 p-4 font-mono text-body" aria-label="Set-up key">
                {enrolment.secret.match(/.{1,4}/g)?.join(' ')}
              </p>
            )}
          </div>
          <CodeForm factorId={enrolment.id} onVerified={refresh} submitLabel="Finish set-up" />
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        {!required && onSkip && (
          <Button variant="secondary" onClick={onSkip}>
            {embedded ? 'Cancel' : 'Not now'}
          </Button>
        )}
        {!embedded && (
          <Button variant="ghost" icon={LogOut} onClick={() => signOut('user')}>
            Sign out
          </Button>
        )}
      </div>
    </>
  );
  if (embedded) return body;
  return (
    <AuthLayout
      title="Protect your account"
      intro={required
        ? 'Your role can see sensitive information, so the school requires a second step when you sign in.'
        : 'Add a second step when you sign in. It stops anyone who learns your password.'}
    >
      {body}
    </AuthLayout>
  );
}
