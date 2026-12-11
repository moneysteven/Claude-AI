/**
 * 01 Sign In (mockup 01). One screen for everyone; the account decides the role.
 * Stage 0 builds the look only. Real sign-in (Supabase Auth: phone one-time
 * code, Apple, Google, school ID) arrives in Stage 1, so the buttons here only
 * explain that.
 */
import { useState } from 'preact/hooks';
import { Button, PhoneField } from '../components/ui';
import { Screen } from '../components/layout';
import { IS_DEMO } from '../lib/env';
import { size } from '../design/tokens';
import { useUid } from '../lib/preview';
import appIcon from '../assets/app-icon-mockup-crop.png';

export function SignIn({ showEmail = false, onNotYet }: { showEmail?: boolean; onNotYet?: (what: string) => void }) {
  const [phone, setPhone] = useState('');
  const phoneId = useUid('phone');
  const notYet = (what: string) => onNotYet?.(what);
  return (
    <Screen tabs={false} fill>
      <div class="sh-signin">
        <img class="sh-app-icon" src={appIcon} alt="ScholarHelm JA" width={size.appIcon} height={size.appIcon} />
        <h1 class="t-display sh-signin__title">Sign in to ScholarHelm</h1>
        <p class="t-sub sh-signin__sub">Your child’s school day, the bus and every school notice, in one place.</p>

        <div class="sh-signin__buttons">
          <Button variant="apple" block icon="apple" onClick={() => notYet('Apple sign-in')}>
            Continue with Apple
          </Button>
          <Button variant="google" block icon="google" onClick={() => notYet('Google sign-in')}>
            Continue with Google
          </Button>
        </div>

        <div class="sh-divider" role="separator" aria-label="or use your phone number">
          <span aria-hidden="true">or use your phone number</span>
        </div>

        <form
          class="sh-signin__phone"
          onSubmit={(e) => {
            e.preventDefault();
            notYet('Text codes');
          }}
        >
          <label class="sr-only" for={phoneId}>
            Phone number
          </label>
          <PhoneField id={phoneId} value={phone} onInput={setPhone} />
          {showEmail && (
            <Button variant="text" onClick={() => notYet('Email codes')}>
              Continue with Email
            </Button>
          )}
          <button type="submit" class="sh-btn sh-btn--primary sh-btn--block">
            <span>Text Me a Code</span>
          </button>
        </form>

        <p class="sh-signin__school-id t-sub">
          Student or staff?{' '}
          <a href="#/" class="sh-link" onClick={(e) => (e.preventDefault(), notYet('School ID sign-in'))}>
            Sign in with your school ID
          </a>
        </p>

        <div class="sh-signin__spacer" />
        {IS_DEMO && <p class="t-cap c-ink-3 sh-signin__demo">Demo build · all names and data are invented</p>}
      </div>
    </Screen>
  );
}
