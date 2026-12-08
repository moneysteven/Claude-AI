// Forgot password (sends a reset link) and set a new password (after the
// link, or from Settings). The reply never says whether an email has an
// account, so nobody can use this to find out who is registered.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { KeyRound, Send } from 'lucide-react';
import { Alert, Button, PasswordField, TextField } from '../design/v2';
import { checkPassword } from '../lib/password';
import { supabase } from '../lib/supabase';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Enter your email address, like name@example.com.');
      return;
    }
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (err && err.status === 429) {
      setError('Too many requests. Please wait a few minutes and try again.');
      return;
    }
    setSent(true); // same message whether or not the email has an account
  }

  return (
    <AuthLayout title="Reset your password" intro="We'll email you a link to choose a new password.">
      {sent ? (
        <div className="space-y-4">
          <Alert tone="success" title="Check your email">
            If an account uses {email.trim()}, a link is on its way. It works once and expires within an hour. Check your spam folder too.
          </Alert>
          <Link to="/sign-in">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <TextField label="Email" type="email" autoComplete="username" inputMode="email" value={email}
            onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" full icon={Send} busy={busy}>
            Send reset link
          </Button>
          <p className="text-sec text-fg-2">
            Students: ask your form teacher or the school office to reset your password.
          </p>
          <Link to="/sign-in">Back to sign in</Link>
        </form>
      )}
    </AuthLayout>
  );
}

export function PasswordStrength({ password, context }: { password: string; context: string[] }) {
  if (!password) return null;
  const c = checkPassword(password, context);
  const bars = Math.max(1, c.score);
  const colour = c.score >= 3 ? 'bg-green-700' : c.score === 2 ? 'bg-gold-ink' : 'bg-error';
  return (
    <div className="space-y-1" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-2 flex-1 rounded-ctl ${i <= bars ? colour : 'bg-line'}`} />
        ))}
      </div>
      <p className="text-sec">
        <span className="font-semibold">Strength: {c.label}.</span> {c.tips[0] ?? 'Good choice.'}
      </p>
    </div>
  );
}

/** Choose a new password. Used after the reset link and from Settings. */
export function NewPasswordForm({ onDone }: { onDone: () => void }) {
  const { session, ctx } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const context = [ctx?.profile?.first_name ?? '', ctx?.profile?.last_name ?? '', session?.user.email?.split('@')[0] ?? ''];

  async function submit(e: FormEvent) {
    e.preventDefault();
    const check = checkPassword(pw, context);
    const next: Record<string, string> = {};
    if (!check.ok) next.pw = check.tips[0] ?? 'Choose a stronger password.';
    if (pw2 !== pw) next.pw2 = "The two passwords don't match.";
    setErrs(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (err) {
      if (/aal2|insufficient_aal/i.test(err.code ?? err.message)) setError('Enter the code from your authenticator app first, then try again.');
      else if (/same_password|different from the old/i.test(err.code ?? err.message)) setError('Choose a password you have not used here before.');
      else if (/weak_password/i.test(err.code ?? '')) setError('That password is too weak. Use at least 10 characters with letters and numbers.');
      else setError('We could not change your password. Please try again.');
      return;
    }
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <PasswordField label="New password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)}
        help="At least 10 characters, with letters and numbers." error={errs.pw} />
      <PasswordStrength password={pw} context={context} />
      <PasswordField label="Type it again" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errs.pw2} />
      {error && <Alert tone="error" title="Password not changed">{error}</Alert>}
      <Button type="submit" full icon={KeyRound} busy={busy}>
        Save new password
      </Button>
    </form>
  );
}

export function ResetPassword() {
  const { session, clearRecovery } = useAuth();
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  if (!session) {
    return (
      <AuthLayout title="Link not valid">
        <div className="space-y-4">
          <Alert tone="warning" title="This reset link has expired or was already used">
            Ask for a new link. Each link works once.
          </Alert>
          <Link to="/forgot-password">Send a new link</Link>
        </div>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Choose a new password">
      {done ? (
        <div className="space-y-4">
          <Alert tone="success" title="Password changed">You can now use your new password.</Alert>
          <Button full onClick={() => { clearRecovery(); navigate('/today', { replace: true }); }}>
            Continue
          </Button>
        </div>
      ) : (
        <NewPasswordForm onDone={() => setDone(true)} />
      )}
    </AuthLayout>
  );
}
