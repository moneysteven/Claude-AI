// Sign in, laid out as in the original demo. The first time, the screen only
// asks "Who are you?" (owner, 10 December 2026); after a role is picked it
// shows: logo, "Sign In", the role this phone remembers, Apple / Google / Email buttons, then the phone number.
// Owner, 27 December 2026: every role (parents, students, teachers and
// school admins) gets the same choices: Google, Apple (App Store rule 4.8
// asks for it wherever Google is offered) and email with a password, plus
// Face ID or fingerprint for a returning person. Students no longer sign
// in with a school code and student number. Accounts are created by the
// school only: Google and Apple work only for an email the school has put
// on an account (new sign-ups are off, and the sign-in hook refuses an
// account with no school profile).
// The remembered role only changes the wording on this screen: what a
// person can see is decided by the server from their account, never by this.
// The sign-in look (owner, Thursday 31 December 2026): only the look and the
// animation changed. "Welcome back" on the ambient light, one Liquid Glass
// card (Face ID / Passkey first when this device has it, Apple and Google,
// "or use email", the fields with their labels inside), errors under the
// field they belong to, a calm lockout banner with a countdown ring, the
// emerald pill with a spinner and a tick, and the card zooming gently into
// the app. Every check, call, wait, lock and message is as before.
import { tap } from '../lib/haptics';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { Building2, ChevronRight, CircleAlert, Fingerprint, GraduationCap, Lock, Mail, ScanFace, School, Users } from 'lucide-react';
import { Alert, Button, FloatField, FloatPasswordField, GlassSwitchRow, LockCountdown, PillSubmit, TextField } from '../design';
import { prefersReducedMotion } from '../lib/prefs';
import { useRobotCheck } from './RobotCheck';
import { passwordSignIn, supabase } from '../lib/supabase';
import { formatTime } from '../lib/format';
import { isSharedDevice, setSharedDevice } from '../lib/sharedDevice';
import { AuthLayout } from './AuthLayout';
import { biometricName, canUseBiometric, capital, wasCancelled } from './biometric';
import { SIGNOUT_REASON_KEY, useAuth } from './AuthProvider';
import { useAppStatus } from '../shell/DemoBanner';
import { createZoomNav, type ZoomNav } from '../shell/zoomNav';
import { t, type StringKey } from '../lib/i18n';
import { isComputer } from '../lib/device';
import { recordRight, recordWrong, waitLeft, waitWords } from '../lib/tries';
import { oauthReturnError } from './oauthReturn';
import { startOAuth } from './oauthStart';
import { isLive } from '../lib/demoMode';

/** The roles a person can say they are, for the wording on this screen only.
 *  Owner, 14 December 2026: only parents, students, teachers and school admins. */
const ROLES = [
  { key: 'parent', label: 'Parent', plural: 'Parents', detail: 'Attendance, grades, the bus and messages', icon: Users, area: 'messages' },
  { key: 'student', label: 'Student', plural: 'Students', detail: 'Your timetable, homework, grades and bus', icon: GraduationCap, area: 'learning' },
  { key: 'teacher', label: 'Teacher', plural: 'Teachers', detail: 'Register, marks and messages', icon: School, area: 'marks' },
  { key: 'admin', label: 'School admin', plural: 'School Admins', detail: 'Principal and office: the whole school', icon: Building2, area: 'attendance' },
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
      <path fill="var(--color-google-red)" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z" />
      <path fill="var(--color-google-blue)" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z" />
      <path fill="var(--color-google-yellow)" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z" />
      <path fill="var(--color-google-green)" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

// Apple and Google sign-in go through Supabase Auth only. Owner, 27 December
// 2026: both show for every role. A build can still hide one with "off"
// (see .env.example). "Text me a code" stays hidden until it is switched
// on (no text message provider is chosen).
// Google is free but needs a Google Cloud sign-in key in Supabase; Apple
// needs the Apple Developer account the App Store needs anyway.
const GOOGLE_ON = import.meta.env.VITE_GOOGLE_SIGN_IN !== 'off';
const APPLE_ON = import.meta.env.VITE_APPLE_SIGN_IN !== 'off';
const OAUTH_KEY = 'sh-oauth-provider';
const SMS_ON = import.meta.env.VITE_SMS_SIGN_IN === 'on';

const ssoBtn = 'sh-control relative inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control px-4 text-body font-semibold select-none';

// DEMO accounts only (fake data). Every role signs in with an email.
const DEMO_LOGINS: { role: string; email: string }[] = [
  { role: 'Parent', email: 'demo.parent@demohigh.example' },
  { role: 'Teacher', email: 'demo.teacher@demohigh.example' },
  { role: 'Student', email: 'demo.student@demohigh.example' },
  { role: 'Admin', email: 'demo.admin@demohigh.example' },
];

function signOutMessage(reason: string | null): string | null {
  switch (reason) {
    case 'everywhere':
      return t('auth.outEverywhere');
    case 'expired':
      return t('auth.outExpired');
    case 'deleted':
      return t('auth.outDeleted');
    default:
      return null;
  }
}

export function SignIn() {
  const [role, setRole] = useState<RoleKey | null>(rememberedRole);
  // Step 3: on a computer the password comes first; on a phone, Face ID or fingerprint.
  const [computer] = useState(isComputer);
  const [emailOpen, setEmailOpen] = useState(computer);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null); // the account is locked: when to try again
  const [fieldError, setFieldError] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [shared, setShared] = useState(isSharedDevice);
  // The sign-in look: where a message shows, the lock's end for the countdown ring, the tick, autofill.
  const [errorAt, setErrorAt] = useState<'form' | 'passkey' | 'sso'>('form');
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [left, setLeft] = useState(false);
  const [autofilled, setAutofilled] = useState<{ email?: boolean; password?: boolean }>({});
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
    // Back from Google or Apple without a sign-in: say why, then tidy the address.
    let provider: string | null = null;
    try { provider = sessionStorage.getItem(OAUTH_KEY); sessionStorage.removeItem(OAUTH_KEY); } catch { /* ignore */ }
    const why = oauthReturnError(window.location.search, window.location.hash, provider);
    if (why) {
      setErrorAt('sso');
      setError(why);
      setEmailOpen(true);
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, []);

  // V20: the role card you tap grows into the sign-in step; "Change role" shrinks it back into the card.
  const zoom = useRef<ZoomNav | null>(null);
  useLayoutEffect(() => {
    const z = createZoomNav({
      page: () => document.getElementById('main'),
      layerParent: () => document.getElementById('main')?.parentElement ?? null,
    }, `role:${role ?? ''}`);
    zoom.current = z;
    const onTap = (e: Event) => z.onTap(e);
    document.addEventListener('click', onTap, true);
    return () => { document.removeEventListener('click', onTap, true); z.dispose(); zoom.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { zoom.current?.changed(`role:${role ?? ''}`, !role); }, [role]);

  // Once signed in, go where the person was heading (only to a page inside this app). The sign-in
  // look waits for the tick and the gentle zoom (600 ms at most) after a password sign-in.
  if (ready && session && !busy && (!done || left)) {
    const from = (location.state as { from?: string } | null)?.from;
    const safe = from && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/sign-in') ? from : '/today';
    return <Navigate to={safe} replace />;
  }

  function chooseRole(r: RoleKey) {
    setRole(r);
    setError(null);
    setFieldError({});
    try {
      if (!isSharedDevice()) localStorage.setItem(ROLE_KEY, r);
    } catch {
      /* ignore */
    }
    window.scrollTo(0, 0);
  }

  /** "Change role": back to "Who are you?". */
  function changeRole() {
    zoom.current?.leaving();
    setRole(null);
    setError(null);
    setFieldError({});
    setEmailOpen(computer);
    try {
      localStorage.removeItem(ROLE_KEY);
    } catch {
      /* ignore */
    }
    window.scrollTo(0, 0);
  }

  // Cloudflare Turnstile, when this build has a site key (security v3).
  const robot = useRobotCheck('sign_in');

  // Face ID / fingerprint: only offered when this phone can do it.
  const [bioOk, setBioOk] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  useEffect(() => {
    void canUseBiometric().then(setBioOk);
  }, []);
  const bioWord = biometricName();
  async function biometric() {
    setErrorAt('passkey');
    setError(null);
    setBioBusy(true);
    setSharedDevice(false);
    const { error: err } = await supabase.auth.signInWithPasskey();
    setBioBusy(false);
    if (!err) void tap('signed-in');
    if (err && !wasCancelled(err)) {
      setError(t('auth.bioFailed', { method: capital(bioWord) }));
    }
  }
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  void bioWord;
  const placedError = (where: 'passkey' | 'sso') => (error && errorAt === where ? (
    <p className="sh-float-error" role="alert" data-field-error="">
      <CircleAlert aria-hidden="true" className="sh-float-error-icon" />
      <span>{error}</span>
    </p>
  ) : null);
  const bioButton = bioOk ? (
    <div>
      <button type="button" className="sh-si-passkey" onClick={() => void biometric()} disabled={bioBusy} data-passkey="">
        {apple
          ? <ScanFace aria-hidden="true" className="size-6" />
          : <Fingerprint aria-hidden="true" className="size-6" />}
        {bioBusy ? t('auth.checking') : t(apple ? 'auth.passkeyFace' : 'auth.passkeyFinger')}
      </button>
      {placedError('passkey')}
    </div>
  ) : null;

  async function oauth(provider: 'google' | 'apple') {
    setErrorAt('sso');
    setError(null);
    setSharedDevice(false);
    try { sessionStorage.setItem(OAUTH_KEY, provider); } catch { /* ignore */ }
    // Back to this page: a refusal (an address the school has not added) is explained here.
    const { error: err } = await startOAuth(provider);
    if (err) { setError(t('auth.oauthFailed')); setEmailOpen(true); }
  }
  const ssoButtons = (
    <>
      {APPLE_ON && (
        <button type="button" className={`${ssoBtn} sh-si-sso bg-ink text-page`} onClick={() => void oauth('apple')} data-sso="apple">
          <AppleLogo /> {t('auth.apple')}
        </button>
      )}
      {GOOGLE_ON && (
        <button type="button" className={`${ssoBtn} sh-si-sso sh-si-sso-light text-ink`} onClick={() => void oauth('google')} data-sso="google">
          <GoogleG /> {t('auth.google')}
        </button>
      )}
      {placedError('sso')}
    </>
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErrorAt('form');
    setError(null);
    setLocked(null);
    setLockUntil(null);
    const errs: Record<string, string> = {};
    let loginEmail: string | null = null;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) errs.email = t('auth.errEmail');
    else loginEmail = email.trim().toLowerCase();
    if (!password) errs.password = t('auth.errPassword');
    setFieldError(errs);
    if (Object.keys(errs).length || !loginEmail) return;

    // Growing delays after wrong passwords (docs/PHASES.md, step 3).
    const wait = await waitLeft(loginEmail);
    if (wait > 0) {
      setError(t('tries.wait', { time: waitWords(wait) }));
      return;
    }
    setBusy(true);
    const captchaToken = await robot.answer();
    if (robot.on && !captchaToken) {
      setBusy(false);
      setError(t('captcha.wait'));
      return;
    }
    setSharedDevice(shared);
    const r = await passwordSignIn(loginEmail, password, captchaToken);
    robot.reset(); // each answer works once
    setBusy(false);
    if (r.ok) {
      void tap('signed-in'); // Checkpoint 2: a light haptic on sign-in success
      void recordRight(loginEmail);
      // The sign-in look: the spinner becomes a tick, then the card zooms gently into the app.
      setDone(true);
      window.setTimeout(() => setLeft(true), prefersReducedMotion() ? 250 : 600);
    }
    else {
      const next = r.error === 'wrong' ? await recordWrong(loginEmail) : 0;
      setLocked(null);
      if (r.error === 'locked') {
        setLocked(r.until ? t('auth.locked', { time: formatTime(r.until) }) : t('auth.lockedSoon'));
        const end = r.until ? Date.parse(r.until) : NaN;
        setLockUntil(Number.isFinite(end) ? end : null);
      } else if (r.error === 'too_many') setError(t('auth.errTooMany'));
      else if (r.error === 'wrong') setError(`${t('auth.errWrong')}${next > 0 ? ` ${t('tries.wait', { time: waitWords(next) })}` : ''}`);
      else if (r.error === 'captcha') setError(t('auth.errCaptcha'));
      else if (r.error === 'offline' || !navigator.onLine) setError(t('auth.errOffline'));
      else setError(t('auth.errOther'));
      setPassword('');
      passwordRef.current?.focus();
    }
  }

  function fillDemo(d: (typeof DEMO_LOGINS)[number]) {
    const key: RoleKey = d.role === 'Admin' ? 'admin' : (d.role.toLowerCase() as RoleKey);
    chooseRole(key);
    setEmailOpen(true);
    setEmail(d.email);
    setPassword('Demo-only-2027-JA');
    setError(null);
    setFieldError({});
  }

  // An error clears as soon as the person types again (the lockout banner stays until the next try).
  const typed = (field: 'email' | 'password') => {
    if (fieldError[field]) setFieldError((f) => { const n = { ...f }; delete n[field]; return n; });
    if (error && errorAt === 'form') setError(null);
  };
  const filled = (email.trim() !== '' || autofilled.email) && (password !== '' || autofilled.password);

  const form = (
    <form onSubmit={submit} noValidate className="sh-si-form text-left" data-si-form="">
      <FloatField
        label={t('auth.emailLabel')}
        icon={Mail}
        type="email"
        autoComplete="username"
        inputMode="email"
        placeholder={t('auth.emailPlaceholder')}
        value={email}
        onChange={(e) => { setEmail(e.currentTarget.value); typed('email'); }}
        onAutofill={() => setAutofilled((a) => ({ ...a, email: true }))}
        error={fieldError.email}
      />
      <FloatPasswordField
        ref={passwordRef}
        label={t('auth.password')}
        icon={Lock}
        autoComplete="current-password"
        value={password}
        onChange={(e) => { setPassword(e.currentTarget.value); typed('password'); }}
        onAutofill={() => setAutofilled((a) => ({ ...a, password: true }))}
        error={fieldError.password ?? (errorAt === 'form' ? error : null)}
      />
      <GlassSwitchRow id="shared-device" label={t('auth.sharedSwitch')} srName={t('auth.shared')}
        info={t('auth.sharedInfo')} infoLabel={t('auth.sharedInfoLabel')} checked={shared} onChange={setShared} />
      {locked && (
        <div className="sh-lock-banner" data-lock-banner="">
          {lockUntil && <LockCountdown until={lockUntil} />}
          <div role="status" className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{t('auth.lockedTitle')}</p>
            <p className="mt-1 text-caption text-ink-600"><span data-locked="">{locked}</span> {t('auth.lockedHelp')}</p>
          </div>
        </div>
      )}
      <PillSubmit busy={busy} done={done} disabled={!filled}>
        {t('auth.signInButton')}
      </PillSubmit>
      {done && <p role="status" className="sr-only">{t('auth.signedInNow')}</p>}
      {robot.element}
      <div className="sh-si-links">
        <Link to="/forgot-password" className="sh-si-link">{t('auth.forgot')}</Link>
        <Link to="/set-up" className="sh-si-link">{t('auth.setUpLink')}</Link>
      </div>
    </form>
  );

  if (!role) {
    return (
      <AuthLayout bare glass title={t('auth.appName')} intro={t('auth.tagline')}>
        {notice && (
          <div className="mb-4 text-left">
            <Alert tone="info" title={t('auth.signedOut')}>
              {notice}
            </Alert>
          </div>
        )}
        <section aria-labelledby="who-are-you" className="text-left">
          <h2 id="who-are-you" className="sh-display mb-4 px-1 text-title-sm">{t('auth.whoAreYou')}</h2>
          <ul className="space-y-4">
            {ROLES.map((r) => (
              <li key={r.key}>
                <button type="button" onClick={() => chooseRole(r.key)} data-role-card={r.key}
                  className="sh-chunky flex min-h-20 w-full items-center gap-4 px-4 py-4 text-left">
                  <span data-area={r.area} className="sh-solid-chip grid size-11 shrink-0 place-items-center rounded-[14px]" aria-hidden="true">
                    <r.icon className="size-[22px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="sh-display block text-row">{t(`auth.role.${r.key}` as StringKey)}</span>{' '}
                    <span className="block text-meta text-ink-600">{t(`auth.roleDetail.${r.key}` as StringKey)}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-500" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 px-1 text-center text-caption text-ink-600">{t('auth.pickOnce')}</p>
        </section>
      </AuthLayout>
    );
  }

  const roleName = t(`auth.role.${roleInfo.key}` as StringKey);
  const divider = (words: string) => (
    <div className="sh-si-or" role="separator" aria-label={words}><span aria-hidden="true">{words}</span></div>
  );
  return (
    <AuthLayout bare glass leaving={done} title={t('auth.welcomeBack')} intro={t('auth.welcomeSub')} onBack={changeRole}>
      {notice && (
        <div className="mb-4 text-left">
          <Alert tone="info" title={t('auth.signedOut')}>
            {notice}
          </Alert>
        </div>
      )}

      <div className="flex items-center justify-center gap-2 text-center text-caption text-ink-600">
        <span>{t('auth.signingInAs')} <strong className="text-ink">{roleName}</strong></span>
        <button type="button" className="inline-flex min-h-11 items-center rounded-full px-2 font-semibold text-ink underline underline-offset-2" onClick={changeRole} data-page-back="">
          {t('auth.changeRole')}
        </button>
      </div>

      {/* The sign-in look: everything in one Liquid Glass card. Face ID / Passkey first when this device has it. */}
      <div className="sh-si-card mt-4 space-y-4" data-si-card="">
        {computer ? (
          <>
            {/* Computer: the email and password open at once (step 3), then Google and Apple below them. */}
            {bioButton}
            {bioButton && divider(t('auth.orEmail'))}
            <div data-first="password">{form}</div>
            {divider(t('auth.or'))}
            {ssoButtons}
          </>
        ) : (
          <>
            {/* Phone: Face ID or fingerprint first, then Apple, Google and email, the same for every role. Text-message codes stay hidden until switched on (docs/PHASES.md, step 2b). */}
            {bioButton}
            {ssoButtons}
            {divider(t('auth.orEmail'))}
            <button type="button" className={`${ssoBtn} sh-si-sso sh-si-sso-light text-ink`} aria-expanded={emailOpen}
              onClick={() => setEmailOpen((o) => !o)}>
              <Mail aria-hidden="true" className="size-5" /> {t('auth.email')}
            </button>
            {emailOpen && form}
            {SMS_ON && (
              <>
                <div className="text-left">
                  <TextField label={t('auth.phoneLabel')} type="tel" inputMode="tel" autoComplete="tel"
                    placeholder="876-555-0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <Button full variant="secondary" onClick={() => setError(t('auth.smsOff'))}>{t('auth.textCode')}</Button>
              </>
            )}
          </>
        )}
      </div>

      <p className="mt-6 text-center text-caption text-ink-600">
        {t('auth.noAccount')} <Link to="/help" className="inline-flex min-h-11 items-center">{t('auth.help')}</Link>
      </p>

      {status && !isLive(status) && (
        <section className="sh-card mt-4 rounded-card border border-transparent bg-white p-4 text-left" aria-labelledby="demo-logins">
          <h2 id="demo-logins" className="sh-display text-row">{t('auth.demoTitle')}</h2>
          <p className="mb-4 text-caption text-ink-600">{t('auth.demoBody')}</p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_LOGINS.map((d) => (
              <Button key={d.role} variant="secondary" onClick={() => fillDemo(d)}>
                {t('auth.demoAs', { role: d.role })}
              </Button>
            ))}
          </div>
        </section>
      )}
    </AuthLayout>
  );
}
