// Two-step sign-in with a free authenticator app (Google Authenticator,
// Microsoft Authenticator, Authy and others). Phone-text codes are not
// used: they need a paid SMS service.
import { useEffect, useState, type FormEvent } from 'react';
import { Copy, Download, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { Alert, Button, Skeleton, TextField } from '../design';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { waitWords } from '../lib/tries';
import { trustThisDevice } from '../lib/trustedDevice';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';

/**
 * The QR picture Supabase Auth returns for a new authenticator: an SVG,
 * which auth-js gives as a data address. It is shown with <img> only
 * (a picture in <img> can never run script), and only if it really is an
 * SVG picture; it is re-encoded so the address is always well formed.
 * The security policy allows data: pictures; Trusted Types is not
 * involved, because no text becomes HTML.
 */
export function safeQr(qr: string | null | undefined): string | null {
  if (!qr) return null;
  const svg = qr.replace(/^data:image\/svg\+xml;(utf-8|charset=utf-8),/i, '');
  if (svg === qr && !qr.trimStart().startsWith('<')) return null;
  const text = svg.trim();
  if (!/^(<\?xml[^>]*\?>\s*)?(<!--[^]*?-->\s*)?<svg[\s>]/i.test(text) || !/<\/svg>$/i.test(text)) return null;
  if (/<script|<foreignObject|\son\w+\s*=|javascript:/i.test(text)) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
}

/** Backup codes, as typed: letters and digits only, any case. */
export function cleanBackupCode(v: string): string {
  return v.replace(/[^A-Za-z0-9-\s]/g, '').slice(0, 20);
}

/** Make 10 new backup codes (the server needs a code typed in the last 5 minutes). */
export async function makeBackupCodes(): Promise<string[] | null> {
  const { data, error } = await supabase.rpc('make_backup_codes');
  const codes = (data as { codes?: string[] } | null)?.codes;
  return error || !Array.isArray(codes) || codes.length !== 10 ? null : codes;
}

function cleanCode(v: string): string {
  return v.replace(/\D/g, '').slice(0, 6);
}

export function CodeForm({ factorId, onVerified, submitLabel, trust = true }: { factorId: string; onVerified: () => Promise<void>; submitLabel: string; trust?: boolean }) {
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
    // The code was right: this device is trusted, so the next sign-in here needs no code.
    if (trust) await trustThisDevice().catch(() => false);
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
        className="[&_input]:text-title [&_input]:tracking-[0.4em]"
      />
      <Button type="submit" full icon={ShieldCheck} busy={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}

/** A backup code instead of the authenticator code, on this sign-in only. The server decides. */
function BackupCodeForm({ onDone }: { onDone: (left: number) => Promise<void> }) {
  const { signOut } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!code.replace(/[^A-Za-z0-9]/g, '')) return setError(t('mfa.backupEmpty'));
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('use_backup_code', { p_code: code });
    const r = data as { ok?: boolean; error?: string; wait_seconds?: number; codes_left?: number } | null;
    if (err || !r) {
      setBusy(false);
      return setError(t('mfa.backupWrong'));
    }
    if (r.ok) {
      await onDone(r.codes_left ?? 0);
      setBusy(false);
      return;
    }
    setBusy(false);
    setCode('');
    if (r.error === 'signed_out') {
      await signOut('user');
      return;
    }
    if (r.error === 'no_authenticator') return setError(t('mfa.backupNone'));
    if (r.error === 'wait') return setError(t('mfa.backupWait', { time: waitWords((r.wait_seconds ?? 1) * 1000) }));
    setError(`${t('mfa.backupWrong')}${r.wait_seconds ? ` ${t('mfa.backupWait', { time: waitWords(r.wait_seconds * 1000) })}` : ''}`);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4" data-backup-code-form="">
      <TextField
        label={t('mfa.backupLabel')}
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        value={code}
        onChange={(e) => setCode(cleanBackupCode(e.target.value))}
        help={t('mfa.backupHelp')}
        error={error}
        className="[&_input]:font-mono"
      />
      <Button type="submit" full icon={KeyRound} busy={busy}>
        {t('mfa.backupButton')}
      </Button>
    </form>
  );
}

export function MfaVerify() {
  const { refresh, signOut } = useAuth();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [backup, setBackup] = useState(false);
  const [used, setUsed] = useState<number | null>(null);
  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => {
      setFactorId(data?.totp?.find((f) => f.status === 'verified')?.id ?? null);
    });
  }, []);
  return (
    <AuthLayout title="Confirm it's you" intro="Open your authenticator app and enter the code for ScholarHelm JA.">
      {used !== null ? (
        <div className="space-y-4">
          <Alert tone="success" title={t('mfa.backupButton')}>{t('mfa.backupUsed', { n: used })}</Alert>
          <Button full onClick={() => void refresh()}>{t('fresh.confirm')}</Button>
        </div>
      ) : backup ? (
        <BackupCodeForm onDone={async (left) => setUsed(left)} />
      ) : factorId ? (
        <CodeForm factorId={factorId} onVerified={refresh} submitLabel="Confirm" />
      ) : (
        <Skeleton lines={1} />
      )}
      {used === null && (
        <div className="mt-4 text-center">
          <button type="button" className="min-h-11 text-helm underline" onClick={() => setBackup((b) => !b)}>
            {backup ? t('mfa.useCode') : t('mfa.useBackup')}
          </button>
        </div>
      )}
      <div className="mt-6 space-y-2 text-caption text-ink-600">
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
  const { refresh, signOut, showBackupCodes } = useAuth();
  // After the first code: 10 backup codes, shown once on their own screen (the Gate shows it).
  async function finished() {
    const codes = await makeBackupCodes();
    if (codes) showBackupCodes(codes);
    await refresh();
  }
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
      else setEnrolment({ id: data.id, qr: safeQr(data.totp.qr_code) ?? '', secret: data.totp.secret });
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
            {enrolment.qr ? (
              <img src={enrolment.qr} alt={t('mfa.qrAlt')} data-mfa-qr="" className="size-48 rounded-control border border-line bg-white p-2" />
            ) : (
              <Alert tone="warning" title={t('mfa.qrAlt')}>{t('mfa.qrBroken')}</Alert>
            )}
          </div>
          <div className="text-center">
            <button type="button" className="min-h-11 text-helm underline" onClick={() => setShowKey((s) => !s)} aria-expanded={showKey}>
              {showKey ? 'Hide the key' : "Can't scan? Type a key instead"}
            </button>
            {showKey && (
              <p className="mt-2 break-all rounded-control bg-page p-3 font-mono text-body" aria-label="Set-up key">
                {enrolment.secret.match(/.{1,4}/g)?.join(' ')}
              </p>
            )}
          </div>
          <CodeForm factorId={enrolment.id} onVerified={finished} submitLabel="Finish set-up" />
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

/** The 10 backup codes, shown once. */
export function BackupCodesScreen({ codes }: { codes: string[] }) {
  const { showBackupCodes, refresh } = useAuth();
  const [note, setNote] = useState<string | null>(null);
  const text = [t('mfa.fileHeading'), '', ...codes, '', t('mfa.fileNote'), ''].join('\n');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNote(t('mfa.copied'));
    } catch {
      setNote(t('mfa.copyFailed'));
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scholarhelm-backup-codes.txt';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <AuthLayout title={t('mfa.saveTitle')} intro={t('mfa.saveIntro')}>
      <div className="space-y-4 text-left" data-backup-codes="">
        <ol aria-label={t('mfa.codesLabel')} className="grid grid-cols-2 gap-x-2 gap-y-2.5 rounded-control bg-page px-2 py-3 font-mono text-subhead">
          {codes.map((c) => <li key={c} className="whitespace-nowrap text-center">{c}</li>)}
        </ol>
        <p className="text-caption text-ink-600">{t('mfa.saveWhere')}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" icon={Copy} onClick={() => void copy()}>{t('mfa.copy')}</Button>
          <Button variant="secondary" icon={Download} onClick={download}>{t('mfa.download')}</Button>
        </div>
        {note && <p role="status" className="text-caption text-ink-600">{note}</p>}
        <Button full icon={ShieldCheck} onClick={() => { showBackupCodes(null); void refresh(); }}>{t('mfa.saved')}</Button>
      </div>
    </AuthLayout>
  );
}
