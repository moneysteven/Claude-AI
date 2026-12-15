// Settings, "Authenticator app" (owner, 15 December 2026, security
// feature 1): set it up (optional for families, required for staff),
// see how many backup codes are left, make new ones, and remove it.
// Removing needs the password and a code showing now; staff cannot
// remove their last one. The server checks all of it
// (supabase/migrations/20261215004000_mfa_backup_codes.sql).
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';
import { Alert, Button, Card, Dialog, PasswordField, TextField } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { makeBackupCodes, MfaSetup } from '../../auth/MfaScreens';
import { t } from '../../lib/i18n';
import { friendlyError, supabase } from '../../lib/supabase';
import { waitWords } from '../../lib/tries';

interface Status { left: number; made_at: string | null; authenticator: boolean; required: boolean; factors: number }

const sixDigits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

/** Type the code showing now; Supabase Auth checks it and marks this sign-in as just confirmed. */
async function confirmCode(code: string): Promise<string | null> {
  const { data } = await supabase.auth.mfa.listFactors();
  const factorId = data?.totp?.find((f) => f.status === 'verified')?.id;
  if (!factorId) return null;
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  return error ? null : factorId;
}

export function AuthenticatorCard() {
  const { hasVerifiedFactor, refresh, showBackupCodes } = useAuth();
  const [status, setStatus] = useState<Status | null>(null);
  const [setting, setSetting] = useState(false);
  const [open, setOpen] = useState<'make' | 'remove' | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('backup_codes_status');
    if (data) setStatus(data as Status);
  }, []);
  useEffect(() => {
    void load();
  }, [load, hasVerifiedFactor]);

  function close() {
    setOpen(null);
    setCode('');
    setPassword('');
    setError(null);
  }

  async function makeNew(e: FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return setError(t('fresh.errCode'));
    setBusy(true);
    setError(null);
    if (!(await confirmCode(code))) {
      setBusy(false);
      setCode('');
      return setError(t('mfa.codeWrong'));
    }
    const codes = await makeBackupCodes();
    setBusy(false);
    if (!codes) return setError(t('auth.errOther'));
    close();
    showBackupCodes(codes);
  }

  async function remove(e: FormEvent) {
    e.preventDefault();
    if (!password) return setError(t('auth.errPassword'));
    if (code.length !== 6) return setError(t('fresh.errCode'));
    setBusy(true);
    setError(null);
    const factorId = await confirmCode(code);
    if (!factorId) {
      setBusy(false);
      setCode('');
      return setError(t('mfa.codeWrong'));
    }
    const { data, error: err } = await supabase.rpc('remove_authenticator', { p_factor: factorId, p_password: password });
    setBusy(false);
    setPassword('');
    const r = data as { ok?: boolean; error?: string; wait_seconds?: number } | null;
    if (err) return setError(friendlyError(err));
    if (!r?.ok) {
      if (r?.error === 'wait') return setError(t('mfa.waitPassword', { time: waitWords((r.wait_seconds ?? 1) * 1000) }));
      return setError(t('mfa.passwordWrong'));
    }
    close();
    setDone(true);
    await refresh();
    await load();
  }

  const required = status?.required ?? false;
  const canRemove = status ? !(required && status.factors <= 1) : false;

  return (
    <Card title={t('mfa.cardTitle')}>
      {done && !hasVerifiedFactor && (
        <div className="mb-3"><Alert tone="success" title={t('mfa.removedTitle')}>{t('mfa.removed')}</Alert></div>
      )}
      {hasVerifiedFactor ? (
        <div className="space-y-3" data-authenticator="on">
          <Alert tone="success" title={t('mfa.onTitle')}>{t('mfa.onBody')}</Alert>
          {status && <p>{status.left > 0 ? t('mfa.left', { n: status.left }) : t('mfa.noneLeft')}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={KeyRound} onClick={() => setOpen('make')}>{t('mfa.makeNew')}</Button>
            {canRemove && <Button variant="danger" icon={ShieldOff} onClick={() => setOpen('remove')}>{t('mfa.remove')}</Button>}
          </div>
          {status && !canRemove && <p className="text-caption text-ink-600">{t('mfa.staffKeeps')}</p>}
        </div>
      ) : setting ? (
        <MfaSetup embedded required={false} onSkip={() => setSetting(false)} />
      ) : (
        <div className="space-y-3" data-authenticator="off">
          <p>{t('mfa.offBody')}</p>
          {status && !status.required && <p className="text-caption text-ink-600">{t('mfa.optional')}</p>}
          <Button icon={ShieldCheck} onClick={() => setSetting(true)}>{t('mfa.setUp')}</Button>
        </div>
      )}

      <Dialog open={open !== null} title={open === 'remove' ? t('mfa.removeTitle') : t('mfa.makeNewTitle')} onClose={close}
        actions={
          <>
            <Button variant="secondary" onClick={close}>{t('mfa.cancel')}</Button>
            <Button variant={open === 'remove' ? 'danger' : 'primary'} busy={busy} type="submit" form="mfa-dialog-form">
              {open === 'remove' ? t('mfa.removeButton') : t('mfa.makeNewButton')}
            </Button>
          </>
        }>
        {open && (
          <form id="mfa-dialog-form" onSubmit={open === 'remove' ? remove : makeNew} noValidate className="space-y-4">
            <p>{open === 'remove' ? t('mfa.removeBody') : t('mfa.makeNewBody')}</p>
            {open === 'remove' && (
              <PasswordField label={t('auth.password')} autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} />
            )}
            <TextField label={t('fresh.code')} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6}
              value={code} onChange={(e) => setCode(sixDigits(e.target.value))} help={t('fresh.codeHelp')} />
            {error && <Alert tone="error" title={t('mfa.notDone')}>{error}</Alert>}
          </form>
        )}
      </Dialog>
    </Card>
  );
}
