// Sign in, laid out as in the original demo. The first time, the screen only
// asks "Who are you?" (owner, 10 December 2026); after a role is picked it
// shows: logo, "Sign In", the role this phone remembers, Apple / Google / Email buttons, then the phone number.
// Parents and staff sign in with their email; students with their school
// code and student number. Accounts are created by the school only.
// The remembered role only changes the wording on this screen: what a
// person can see is decided by the server from their account, never by this.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { Building2, Bus, ChevronRight, Fingerprint, GraduationCap, Landmark, LogIn, Mail, ScanFace, School, Users } from 'lucide-react';
import { Alert, Button, PasswordField, TextField } from '../design';
import { supabase } from '../lib/supabase';
import { isSharedDevice, setSharedDevice } from '../lib/sharedDevice';
import { studentSignInEmail } from '../lib/studentEmail';
import { AuthLayout } from './AuthLayout';
import { biometricName, canUseBiometric, capital, wasCancelled } from './biometric';
import { SIGNOUT_REASON_KEY, useAuth } from './AuthProvider';
import { useAppStatus } from '../shell/DemoBanner';

type Mode = 'email' | 'student';

/** The roles a person can say they are, for the wording on this screen only. */
const ROLES = [
  { key: 'parent', label: 'Parent', plural: 'Parents', detail: 'Attendance, grades, the bus and messages', icon: Users, tint: 'bg-helm' },
  { key: 'student', label: 'Student', plural: 'Students', detail: 'Your timetable, homework, grades and bus', icon: GraduationCap, tint: 'bg-[#5856d6]' },
  { key: 'teacher', label: 'Teacher', plural: 'Teachers', detail: 'Register, marks and messages', icon: School, tint: 'bg-[#248a3d]' },
  { key: 'driver', label: 'Bus driver', plural: 'Bus Drivers', detail: 'Start your route and check children on', icon: Bus, tint: 'bg-[#c93400]' },
  { key: 'admin', label: 'School staff', plural: 'School Staff', detail: 'Principal and office: the whole school', icon: Building2, tint: 'bg-helm-dark' },
  { key: 'ministry', label: 'Ministry', plural: 'the Ministry', detail: 'Attendance reports across schools', icon: Landmark, tint: 'bg-ink-600' },
] as const;
type RoleKey = (typeof ROLES)[number]['key'];
const ROLE_KEY = 'sh-signin-role';

/** The role this phone remembers, or null the first time (then the screen asks "Who are you?"). */
function rememberedRole(): RoleKey | null {
  try {
    const r = localStorage.getItem(ROLE_KEY);
    if (r && ROLES.some((x) => x.key === r)) return r as RoleKey;
  } catch {
    /* private mode: no memory */
  }
  return null;
}

/** The Apple logo, drawn in code (no download). */
function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="currentColor">
      <path d="M16.37 12.5c-.02-2.3 1.88-3.4 1.97-3.46-1.07-1.57-2.74-1.78-3.33-1.8-1.42-.14-2.77.84-3.49.84-.72 0-1.83-.82-3.01-.8-1.55.02-2.98.9-3.78 2.29-1.61 2.8-.41 6.94 1.16 9.21.77 1.11 1.68 2.36 2.88 2.31 1.16-.05 1.6-.75 3-.75 1.4 0 1.79.75 3.02.72 1.25-.02 2.04-1.13 2.8-2.25.88-1.29 1.25-2.54 1.27-2.6-.03-.01-2.43-.93-2.45-3.71zM14.07 5.73c.64-.78 1.07-1.85.95-2.92-.92.04-2.03.61-2.69 1.38-.59.68-1.1 1.77-.97 2.82 1.03.08 2.07-.52 2.71-1.28z" />
    </svg>
  );
}

/** The Google "G", drawn in code (no download). */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z" />
      <path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

// Apple and Google sign-in go through Supabase Auth only. The buttons are
// always shown (owner's sign-in design); until the owner switches each one
// on (see .env.example), tapping it explains that it is not set up yet.
// Google is free but needs a Google Cloud sign-in key; Apple needs a paid
// Apple Developer account.
const GOOGLE_ON = import.meta.env.VITE_GOOGLE_SIGN_IN === 'on';
const APPLE_ON = import.meta.env.VITE_APPLE_SIGN_IN === 'on';

const ssoBtn = 'sh-control relative inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-control px-4 text-body font-semibold select-none';

const DEMO_LOGINS: { role: string; mode: Mode; email?: string; code?: string; number?: string }[] = [
  { role: 'Parent', mode: 'email', email: 'demo.parent@demohigh.example' },
  { role: 'Teacher', mode: 'email', email: 'demo.teacher@demohigh.example' },
  { role: 'Student', mode: 'student', code: 'DHS', number: 'DHS-0001' },
  { role: 'Driver', mode: 'email', email: 'demo.driver@demohigh.example' },
  { role: 'Admin', mode: 'email', email: 'demo.admin@demohigh.example' },
  { role: 'Ministry', mode: 'email', email: 'demo.ministry@ministry-demo.example' },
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
  const [role, setRole] = useState<RoleKey | null>(rememberedRole);
  const [emailOpen, setEmailOpen] = useState(false);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const mode: Mode = role === 'student' ? 'student' : 'email';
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
  const roleInfo = ROLES.find((r) => r.key === role) ?? ROLES[0];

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

  function chooseRole(r: RoleKey) {
    setRole(r);
    setError(null);
    setFieldError({});
    setUnavailable(null);
    try {
      if (!isSharedDevice()) localStorage.setItem(ROLE_KEY, r);
    } catch {
      /* ignore */
    }
    window.scrollTo(0, 0);
  }

  /** "Change role": back to "Who are you?". */
  function changeRole() {
    setRole(null);
    setError(null);
    setFieldError({});
    setUnavailable(null);
    setEmailOpen(false);
    try {
      localStorage.removeItem(ROLE_KEY);
    } catch {
      /* ignore */
    }
    window.scrollTo(0, 0);
  }

  // Face ID / fingerprint: only offered when this phone can do it.
  const [bioOk, setBioOk] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  useEffect(() => {
    void canUseBiometric().then(setBioOk);
  }, []);
  const bioWord = biometricName();
  async function biometric() {
    setError(null);
    setBioBusy(true);
    setSharedDevice(false);
    const { error: err } = await supabase.auth.signInWithPasskey();
    setBioBusy(false);
    if (err && !wasCancelled(err)) {
      setError(`${capital(bioWord)} did not work on this phone. Sign in with your password once, then turn it on in Settings, Security.`);
    }
  }
  const bioButton = bioOk ? (
    <button type="button" className={`${ssoBtn} border border-line bg-white text-ink`} onClick={() => void biometric()} disabled={bioBusy}>
      {/iPhone|iPad|Macintosh/.test(navigator.userAgent)
        ? <ScanFace aria-hidden="true" className="size-5" />
        : <Fingerprint aria-hidden="true" className="size-5" />}
      {bioBusy ? 'Checking…' : `Sign in with ${bioWord}`}
    </button>
  ) : null;

  async function oauth(provider: 'google' | 'apple') {
    setError(null);
    const { error: err } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/today` } });
    if (err) setError('That sign-in did not work. Use email for now.');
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
    const key: RoleKey = d.role === 'Admin' ? 'admin' : d.role === 'Driver' ? 'driver' : (d.role.toLowerCase() as RoleKey);
    chooseRole(key);
    setEmailOpen(true);
    setEmail(d.email ?? '');
    setSchoolCode(d.code ?? '');
    setStudentNumber(d.number ?? '');
    setPassword('Demo-only-2027');
    setError(null);
    setFieldError({});
  }

  const form = (
    <form onSubmit={submit} noValidate className="space-y-4 text-left">
      {mode === 'email' ? (
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          inputMode="email"
          placeholder="name@example.com"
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
      <div className="flex items-start gap-3 px-1">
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
      <Button type="submit" full icon={LogIn} busy={busy} className="min-h-[52px]">
        Sign in
      </Button>
      <p className="text-center text-caption">
        {mode === 'email' ? (
          <Link to="/forgot-password">Forgot your password?</Link>
        ) : (
          <span className="text-ink-600">Forgot your password? Ask your form teacher or the school office.</span>
        )}
      </p>
    </form>
  );

  if (!role) {
    return (
      <AuthLayout bare title="ScholarHelm JA" intro="Learn · Track · Achieve">
        {notice && (
          <div className="mb-4 text-left">
            <Alert tone="info" title="Signed out">
              {notice}
            </Alert>
          </div>
        )}
        <section aria-labelledby="who-are-you" className="text-left">
          <h2 id="who-are-you" className="mb-2 px-1 text-title-sm font-bold">Who are you?</h2>
          <ul className="sh-card overflow-hidden rounded-sheet border border-transparent bg-white shadow-card">
            {ROLES.map((r) => (
              <li key={r.key} className="border-b border-line/70 last:border-b-0">
                <button type="button" onClick={() => chooseRole(r.key)}
                  className="sh-control flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-[12px] text-white ${r.tint}`} aria-hidden="true">
                    <r.icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.label}</span>
                    <span className="block text-caption text-ink-600">{r.detail}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-600" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 px-1 text-center text-caption text-ink-600">
            Pick once. This phone remembers, and opens straight to your sign-in next time.
          </p>
        </section>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout bare title="Sign In" intro={`to ScholarHelm JA for ${roleInfo.plural}`}>
      {notice && (
        <div className="mb-4 text-left">
          <Alert tone="info" title="Signed out">
            {notice}
          </Alert>
        </div>
      )}

      <p className="text-center text-caption text-ink-600">
        Signing in as <strong className="text-ink">{roleInfo.label}</strong>. This phone remembers.{' '}
        <button type="button" className="font-semibold text-helm" onClick={changeRole}>
          Change role
        </button>
      </p>

      <div className="mt-5 space-y-3">
        {mode === 'student' ? (
          <>
            {form}
            {bioButton}
          </>
        ) : (
          <>
            <button type="button" className={`${ssoBtn} bg-black text-white`}
              onClick={() => (APPLE_ON ? void oauth('apple') : setUnavailable('apple'))}>
              <AppleLogo /> Continue with Apple
            </button>
            {unavailable === 'apple' && (
              <Alert tone="info" title="Apple sign-in is not set up yet">
                It needs an Apple Developer account, which has a yearly fee. Use email for now.
                {' '}[Owner to fill in: whether to offer Apple sign-in]
              </Alert>
            )}
            <button type="button" className={`${ssoBtn} border border-line bg-white text-ink`}
              onClick={() => (GOOGLE_ON ? void oauth('google') : setUnavailable('google'))}>
              <GoogleG /> Continue with Google
            </button>
            {unavailable === 'google' && (
              <Alert tone="info" title="Google sign-in is not set up yet">
                It can be switched on for free once the owner creates a Google sign-in key in Google Cloud and adds it to Supabase. Use email for now.
              </Alert>
            )}
            <button type="button" className={`${ssoBtn} border border-line bg-white text-ink`} aria-expanded={emailOpen}
              onClick={() => setEmailOpen((o) => !o)}>
              <Mail aria-hidden="true" className="size-5" /> Continue with Email
            </button>
            {emailOpen && <div className="sh-card rounded-sheet border border-transparent bg-white p-4 shadow-card">{form}</div>}
            {bioButton}

            <div className="flex items-center gap-3 py-2 text-caption text-ink-600" aria-hidden="true">
              <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
            </div>
            <div className="text-left">
              <TextField label="Or sign in with your phone number" type="tel" inputMode="tel" autoComplete="tel"
                placeholder="876-555-0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <Button full className="min-h-[52px]" onClick={() => setUnavailable('sms')}>
              Text Me a Code
            </Button>
            {unavailable === 'sms' && (
              <Alert tone="info" title="Text message codes are switched off">
                Sending text messages costs money, so this is off until a provider is chosen. Use email for now.
                {' '}[Owner to fill in: SMS provider and budget]
              </Alert>
            )}
          </>
        )}
      </div>

      <p className="mt-5 text-center text-caption text-ink-600">
        No account? Your school sends you an invitation. <Link to="/help">Help</Link>
      </p>

      {status && !status.live_mode && (
        <section className="sh-card mt-6 rounded-sheet border border-transparent bg-white/80 p-4 text-left shadow-card" aria-labelledby="demo-logins">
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
