// Sign in. Parents and staff use their email; students use their school
// code and student number. Accounts are created by the school only.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { LogIn } from 'lucide-react';
import { Alert, Button, PasswordField, TextField } from '../design';
import { supabase } from '../lib/supabase';
import { isSharedDevice, setSharedDevice } from '../lib/sharedDevice';
import { studentSignInEmail } from '../lib/studentEmail';
import { AuthLayout } from './AuthLayout';
import { SIGNOUT_REASON_KEY, useAuth } from './AuthProvider';
import { useAppStatus } from '../shell/DemoBanner';

type Mode = 'email' | 'student';

const DEMO_LOGINS: { role: string; mode: Mode; email?: string; code?: string; number?: string }[] = [
  { role: 'Parent', mode: 'email', email: 'demo.parent@example.com' },
  { role: 'Teacher', mode: 'email', email: 'demo.teacher@example.com' },
  { role: 'Student', mode: 'student', code: 'DHS', number: 'DHS-0001' },
  { role: 'Driver', mode: 'email', email: 'demo.driver@example.com' },
  { role: 'Admin', mode: 'email', email: 'demo.admin@example.com' },
  { role: 'Ministry', mode: 'email', email: 'demo.ministry@example.com' },
];

function signOutMessage(reason: string | null): string | null {
  switch (reason) {
    case 'idle':
      return 'You were signed out because the app was not used for a while. This protects your information.';
    case 'everywhere':
      return 'You signed out on all your devices.';
    case 'expired':
      return 'Your session ended. Please sign in again.';
    default:
      return null;
  }
}

export function SignIn() {
  const [mode, setMode] = useState<Mode>('email');
  const [email, setEmail] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [shared, setShared] = useState(isSharedDevice);
  const status = useAppStatus();
  const passwordRef = useRef<HTMLInputElement>(null);
  const { session, ready } = useAuth();
  const location = useLocation();

  useEffect(() => {
    try {
      const r = sessionStorage.getItem(SIGNOUT_REASON_KEY);
      sessionStorage.removeItem(SIGNOUT_REASON_KEY);
      setNotice(signOutMessage(r));
    } catch {
      /* ignore */
    }
  }, []);

  // Once signed in, go where the person was heading (only to a page inside this app).
  if (ready && session) {
    const from = (location.state as { from?: string } | null)?.from;
    const safe = from && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/sign-in') ? from : '/today';
    return <Navigate to={safe} replace />;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const errs: Record<string, string> = {};
    let loginEmail: string | null = null;
    if (mode === 'email') {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) errs.email = 'Enter your email address, like name@example.com.';
      else loginEmail = email.trim().toLowerCase();
    } else {
      if (!schoolCode.trim()) errs.code = 'Enter your school code. Your school gave it to you.';
      if (!studentNumber.trim()) errs.number = 'Enter your student number.';
      loginEmail = studentSignInEmail(schoolCode, studentNumber);
      if (!errs.code && !errs.number && !loginEmail) errs.number = 'Check your school code and student number.';
    }
    if (!password) errs.password = 'Enter your password.';
    setFieldError(errs);
    if (Object.keys(errs).length || !loginEmail) return;

    setBusy(true);
    setSharedDevice(shared);
    const { error: err } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
    setBusy(false);
    if (err) {
      if (err.status === 429) setError('Too many sign-in tries from this network. Please wait a few minutes and try again.');
      else if (err.status === 400) setError(mode === 'student'
        ? "That school code, student number and password don't match. Check them, or ask your teacher."
        : "That email and password don't match. Check them and try again, or reset your password.");
      else if (!navigator.onLine) setError("You're offline. Check your signal and try again.");
      else setError('We could not sign you in just now. Please try again.');
      setPassword('');
      passwordRef.current?.focus();
    }
  }

  function fillDemo(d: (typeof DEMO_LOGINS)[number]) {
    setMode(d.mode);
    setEmail(d.email ?? '');
    setSchoolCode(d.code ?? '');
    setStudentNumber(d.number ?? '');
    setPassword('Demo-only-2027');
    setError(null);
    setFieldError({});
  }

  return (
    <AuthLayout title="Sign in" intro="Use the details your school gave you.">
      {notice && (
        <div className="mb-4">
          <Alert tone="info" title="Signed out">
            {notice}
          </Alert>
        </div>
      )}
      <div role="tablist" aria-label="How do you sign in?" className="mb-6 grid grid-cols-2 gap-1 rounded-control bg-page p-1">
        {(['email', 'student'] as Mode[]).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
              setFieldError({});
            }}
            className={`min-h-11 rounded-control px-2 font-semibold ${mode === m ? 'bg-white text-helm shadow-card' : 'text-ink-600'}`}
          >
            {m === 'email' ? 'Parent or staff' : 'Student'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        {mode === 'email' ? (
          <TextField
            label="Email"
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldError.email}
          />
        ) : (
          <>
            <TextField
              label="School code"
              autoComplete="organization"
              autoCapitalize="characters"
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value)}
              help="For example DHS. Your school gave it to you."
              error={fieldError.code}
            />
            <TextField
              label="Student number"
              autoComplete="username"
              autoCapitalize="characters"
              value={studentNumber}
              onChange={(e) => setStudentNumber(e.target.value)}
              error={fieldError.number}
            />
          </>
        )}
        <PasswordField
          ref={passwordRef}
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldError.password}
        />
        <div className="flex items-start gap-3">
          <input id="shared-device" type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)}
            className="mt-1 size-6 shrink-0 accent-helm" aria-describedby="shared-device-help" />
          <div>
            <label htmlFor="shared-device" className="font-semibold">Shared computer, don't save</label>
            <p id="shared-device-help" className="text-caption text-ink-600">
              For a staff room, office or lab computer. Nothing is saved on it, and you are signed out when you close the browser.
            </p>
          </div>
        </div>
        {error && <Alert tone="error" title="Not signed in">{error}</Alert>}
        <Button type="submit" full icon={LogIn} busy={busy}>
          Sign in
        </Button>
      </form>

      <p className="mt-4 text-center">
        {mode === 'email' ? (
          <Link to="/forgot-password">Forgot your password?</Link>
        ) : (
          <span className="text-ink-600">Forgot your password? Ask your form teacher or the school office.</span>
        )}
      </p>
      <p className="mt-2 text-center text-caption text-ink-600">
        No account? Your school sends you an invitation. <Link to="/help">Help</Link>
      </p>

      {status && !status.live_mode && (
        <section className="mt-6 border-t border-line pt-4" aria-labelledby="demo-logins">
          <h2 id="demo-logins" className="font-semibold">
            Try the demo (DEMO accounts, fake data)
          </h2>
          <p className="mb-3 text-caption text-ink-600">Fills in a demo login. Password for all: Demo-only-2027.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DEMO_LOGINS.map((d) => (
              <Button key={d.role} variant="secondary" onClick={() => fillDemo(d)}>
                DEMO {d.role}
              </Button>
            ))}
          </div>
        </section>
      )}
    </AuthLayout>
  );
}
