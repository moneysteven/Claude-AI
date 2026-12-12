/**
 * 01 Sign In (mockup 01). One screen for everyone; the account decides the role.
 *
 * Demo build (SIMULATED): every way in (Apple, Google, email, phone, school ID)
 * ends at a one-tap choice of invented accounts. No code is sent and no PIN or
 * password is shown or kept. Real sign-in (Supabase Auth: phone and email
 * one-time codes, Apple, Google, school ID) needs the app's server, in Stage 1.
 */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button, PhoneField } from '../components/ui';
import { Screen, Sheet } from '../components/layout';
import { Field } from '../components/form';
import { IS_DEMO } from '../lib/env';
import { DEMO_ACCOUNTS, signIn, type Account } from '../lib/session';
import { go, notify } from '../lib/notify';
import { backdrop, motion, radius, size } from '../design/tokens';
import { useInPreview, useUid } from '../lib/preview';
import { spring } from '../lib/spring';
import appIcon from '../assets/app-icon-mockup-crop.png';

/** The intro plays once each time the app opens. */
let introPlayed = false;

/** auto: play when the app opens (never inside the design page); play: always (the design page's button); off: never. */
export type IntroMode = 'auto' | 'play' | 'off';

/**
 * The logo as the Sign In background (owner's request, 11 December 2026): the same
 * image file as the app icon, unchanged, whole, as big as fits the screen and faded,
 * its edges melting into a blurred copy of itself that fills the rest of the screen. Decorative, so hidden from screen
 * readers. Plain page colour when the phone asks for less transparency or more contrast.
 */
function LogoBackdrop({ intro }: { intro: IntroMode }) {
  const ref = useRef<HTMLDivElement>(null);
  useIntro(ref, intro);
  return (
    <div class="sh-backdrop" aria-hidden="true" ref={ref}>
      <img class="sh-backdrop__wash" src={appIcon} alt="" />
      <div class="sh-backdrop__logo">
        <img src={appIcon} alt="" />
      </div>
    </div>
  );
}

/**
 * The intro when the app opens, animated the way Apple animates (springs, a short beat,
 * content settling in piece by piece):
 *  1. the logo arrives in the middle as an app icon, a little small and soft, and springs
 *     to size with a slight overshoot;
 *  2. a short beat;
 *  3. it grows into the background like an app opening: corners square off, its edges
 *     soften into the fill, it fades to its background strength, and the blurred fill
 *     of its colours comes up around it;
 *  4. the sign-in content rises, sharpens and fades in, one piece after another.
 * Timings use each spring's response (Apple's "perceived duration"); each spring then
 * settles on its own. A tap or key press skips to the end. The content cannot be tapped
 * until it has appeared. Phones that ask for less motion get a short fade instead.
 */
function useIntro(ref: { current: HTMLDivElement | null }, mode: IntroMode) {
  const preview = useInPreview();
  useLayoutEffect(() => {
    const bd = ref.current;
    const scroll = bd?.parentElement;
    const logo = bd?.querySelector<HTMLElement>('.sh-backdrop__logo');
    const logoImg = logo?.querySelector<HTMLElement>('img');
    const wash = bd?.querySelector<HTMLElement>('.sh-backdrop__wash');
    const screen = scroll?.querySelector<HTMLElement>(':scope > .sh-screen');
    if (!bd || !scroll || !logo || !logoImg || !wash || !screen || typeof logo.animate !== 'function') return;
    if (mode === 'off' || (mode === 'auto' && (preview || introPlayed))) return;
    if (mode === 'auto') introPlayed = true;

    const anims: Animation[] = [];
    let ready = 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      anims.push(screen.animate([{ opacity: 0 }, { opacity: 1 }], { duration: motion.reduced, easing: motion.ease, fill: 'backwards' }));
      ready = motion.reduced;
    } else {
      const t = backdrop.intro;
      const ms = (seconds: number) => seconds * 1000;
      // The same springs without the bounce, for fades and blurs (a fade cannot overshoot).
      const appearMove = spring(t.appear);
      const appearFade = spring({ response: t.appear.response, damping: 1 });
      const grow = spring(t.grow);
      const contentMove = spring(t.content);
      const contentFade = spring({ response: t.content.response, damping: 1 });
      const growAt = ms(t.appear.response) + t.hold;
      const contentAt = growAt + ms(t.grow.response) * t.content.startAt;

      // The logo's final size is the background; as an icon it is logoSize points wide.
      const s = t.logoSize / logo.getBoundingClientRect().width;
      // Corners in the same proportion as the app icon's, before the scale.
      const r = `${(radius.appIcon * t.logoSize) / size.appIcon / s}px`;
      const logoTo = getComputedStyle(logo).opacity;
      const featherTo = getComputedStyle(logo).getPropertyValue('--backdrop-feather').trim() || '0%';
      const blurTo = getComputedStyle(logoImg).filter;
      const washTo = getComputedStyle(wash).opacity;

      anims.push(
        // 1. Arrive: size (the scale property, so it adds to the grow below), fade and sharpen.
        logo.animate([{ scale: `${t.appear.fromScale}` }, { scale: '1' }], { ...appearMove, fill: 'backwards' }),
        logoImg.animate([{ opacity: 0, filter: `blur(${t.appear.fromBlur / s}px)` }, { opacity: 1, filter: blurTo }], { ...appearFade, fill: 'backwards' }),
        // 3. Grow into the background (waits at icon size through the beat).
        logo.animate(
          [
            { transform: `scale(${s})`, borderRadius: r, opacity: 1, '--backdrop-feather': '0%' },
            { transform: 'scale(1)', borderRadius: '0px', opacity: logoTo, '--backdrop-feather': featherTo },
          ],
          { ...grow, delay: growAt, fill: 'backwards' },
        ),
        wash.animate([{ opacity: 0 }, { opacity: washTo }], { ...grow, delay: growAt, fill: 'backwards' }),
      );

      // 4. The content, top to bottom.
      const parts = Array.from(screen.querySelectorAll<HTMLElement>('.sh-signin > :not(.sh-signin__spacer)'));
      parts.forEach((el, i) => {
        const delay = contentAt + i * t.content.stagger;
        const cs = getComputedStyle(el);
        anims.push(
          el.animate([{ transform: `translateY(${t.content.shift}px)` }, { transform: cs.transform }], { ...contentMove, delay, fill: 'backwards' }),
          el.animate([{ opacity: 0, filter: `blur(${t.content.fromBlur}px)` }, { opacity: cs.opacity, filter: cs.filter }], { ...contentFade, delay, fill: 'backwards' }),
        );
      });
      ready = contentAt + ms(t.content.response);
    }

    // The content cannot be tapped until it has appeared; a tap or key press skips ahead.
    screen.inert = true;
    const skip = () => anims.forEach((a) => a.finish());
    scroll.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip);
    const release = () => {
      screen.inert = false;
      scroll.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
    const timer = setTimeout(release, ready);
    Promise.all(anims.map((a) => a.finished)).then(release, release);
    return () => {
      clearTimeout(timer);
      anims.forEach((a) => a.cancel());
      release();
    };
  }, [mode]);
}

type Way = 'apple' | 'google' | 'email' | 'phone' | 'school-id';

const WAY_LINE: Record<Way, string> = {
  apple: 'Apple sign-in needs the app’s server, which comes in Stage 1. In this demo, choose an invented account to look around.',
  google: 'Google sign-in needs the app’s server, which comes in Stage 1. In this demo, choose an invented account to look around.',
  email: 'In the demo no email is sent. Choose an invented account to look around.',
  phone: 'In the demo no code is sent to your phone. Choose an invented account to look around.',
  'school-id': 'Students sign in with the ID the school gives them. In the demo, this opens Kemar’s invented student account.',
};

/** Seven digits after +1 876, spaces and dashes allowed. */
export function phoneError(v: string): string | null {
  const digits = v.replace(/[\s-]/g, '');
  if (!digits) return 'Enter your phone number.';
  if (!/^\d{7}$/.test(digits)) return 'Enter the 7 digits after +1 876.';
  return null;
}

export function emailError(v: string): string | null {
  const t = v.trim();
  if (!t) return 'Enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return 'Enter an email address like name@school.example.';
  return null;
}

/** What earlier accounts did in this visit is kept, so the next person sees it (a teacher's register reaches the parent). */
function enter(a: Account) {
  signIn(a.id);
  go(a.home);
  notify(`Signed in as ${a.name}. Demo account.`);
}

function AccountList({ accounts }: { accounts: Account[] }) {
  return (
    <div class="sh-accounts" role="list" aria-label="Demo accounts">
      {accounts.map((a) => (
        <div role="listitem">
          <button type="button" class="sh-card sh-row sh-row--action sh-account" onClick={() => enter(a)}>
            <span class="sh-row__main">
              <span class="sh-row__title t-strong">{a.name}</span>
              <span class="sh-row__sub">{a.sub}</span>
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}

function EmailStep({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      class="sh-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const err = emailError(email);
        setError(err);
        if (!err) onDone();
      }}
    >
      <Field spec={{ id: 'email', label: 'Email address', type: 'email', placeholder: 'name@school.example' }} value={email} error={error} onInput={setEmail} />
      <button type="submit" class="sh-btn sh-btn--primary sh-btn--block">
        <span>Email Me a Code</span>
      </button>
    </form>
  );
}

export function SignIn({ intro = 'auto' }: { intro?: IntroMode; onNotYet?: (what: string) => void }) {
  const [phone, setPhone] = useState('');
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [way, setWay] = useState<Way | null>(null);
  const [emailDone, setEmailDone] = useState(false);
  const phoneId = useUid('phone');
  const preview = useInPreview();
  const open = (w: Way) => {
    if (preview) return;
    setEmailDone(false);
    setWay(w);
  };
  const accounts = way === 'school-id' ? DEMO_ACCOUNTS.filter((a) => a.role === 'student') : DEMO_ACCOUNTS;
  return (
    <>
      <Screen tabs={false} fill backdrop={<LogoBackdrop intro={intro} />}>
        <div class="sh-signin">
          <h1 class="t-display sh-signin__title">Sign in to ScholarHelm</h1>
          <p class="t-sub sh-signin__sub">Your child’s school day, the bus and every school notice, in one place.</p>

          <div class="sh-signin__buttons">
            <Button variant="apple" block icon="apple" onClick={() => open('apple')}>
              Continue with Apple
            </Button>
            <Button variant="google" block icon="google" onClick={() => open('google')}>
              Continue with Google
            </Button>
            {/* Owner's decisions, 11 December 2026: email is a sign-in option, placed under Google. */}
            <Button variant="secondary" block icon="email" onClick={() => open('email')}>
              Continue with Email
            </Button>
          </div>

          <div class="sh-divider" role="separator" aria-label="or use your phone number">
            <span aria-hidden="true">or use your phone number</span>
          </div>

          <form
            class="sh-signin__phone"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const err = phoneError(phone);
              setPhoneErr(err);
              if (!err) open('phone');
            }}
          >
            <label class="sr-only" for={phoneId}>
              Phone number
            </label>
            <div class={phoneErr ? 'sh-form__field--error' : undefined}>
              <PhoneField id={phoneId} value={phone} onInput={(v) => (setPhone(v), phoneErr && setPhoneErr(null))} describedBy={phoneErr ? `${phoneId}-err` : undefined} />
            </div>
            {phoneErr && (
              <p class="t-cap c-danger sh-form__error" id={`${phoneId}-err`} role="alert">
                {phoneErr}
              </p>
            )}
            <button type="submit" class="sh-btn sh-btn--primary sh-btn--block">
              <span>Text Me a Code</span>
            </button>
          </form>

          <p class="sh-signin__school-id t-sub">
            Student or staff?{' '}
            <a href="#/" class="sh-link" onClick={(e) => (e.preventDefault(), open('school-id'))}>
              Sign in with your school ID
            </a>
          </p>

          <div class="sh-signin__spacer" />
          {IS_DEMO && <p class="t-cap c-ink-3 sh-signin__demo">Demo build · all names and data are invented</p>}
        </div>
      </Screen>
      <Sheet open={way !== null} onClose={() => setWay(null)} title={way === 'email' && !emailDone ? 'Continue with Email' : 'Choose a demo account'}>
        {way === 'email' && !emailDone ? (
          <>
            <p class="t-sub sh-sheet__intro">In the full app, a one-time code goes to this address and no password is needed. In this demo no email is sent: next you choose an invented account.</p>
            <EmailStep onDone={() => setEmailDone(true)} />
          </>
        ) : (
          way && (
            <>
              <p class="t-sub sh-sheet__intro">{WAY_LINE[way]}</p>
              <AccountList accounts={accounts} />
            </>
          )
        )}
      </Sheet>
    </>
  );
}
