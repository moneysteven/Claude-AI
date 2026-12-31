// Cloudflare Turnstile, the free "are you a person?" check (security v3,
// feature 3). Shown on the sign-in, forgot-password and password-confirm
// forms when the build has a site key (VITE_TURNSTILE_SITE_KEY, set in
// the hosting's build settings; the site key is public, the secret key
// lives only in the Supabase dashboard). With no site key nothing is shown
// and no answer is sent, which is how the local stack runs by default.
//
// Supabase Auth checks the answer (captchaToken) with Cloudflare. Each
// answer works once, so the form calls reset() after every try.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { ROBOT_CHECK_SCRIPT } from '../lib/trustedTypes';

const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || undefined;

/** The one script address the security policy and Trusted Types allow for it. */
export const TURNSTILE_SCRIPT = ROBOT_CHECK_SCRIPT;

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((ok, fail) => {
    const s = document.createElement('script');
    // Goes through the Trusted Types default policy (lib/trustedTypes.ts),
    // which lets only this exact address through.
    s.src = TURNSTILE_SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? ok(window.turnstile) : fail(new Error('turnstile_missing')));
    s.onerror = () => {
      loading = null;
      s.remove();
      fail(new Error('turnstile_blocked'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export interface RobotCheck {
  /** True when this build has a site key, so Supabase Auth expects an answer. */
  on: boolean;
  /** The answer: at once if there is one, else waits for it (up to 15 s). Undefined when the check is off or never answered. */
  answer: () => Promise<string | undefined>;
  /** Ask for a new answer (each one works once). */
  reset: () => void;
  /** The widget, to place in the form. Nothing when the check is off. */
  element: ReactNode;
}

export function useRobotCheck(action: 'sign_in' | 'reset' | 'confirm'): RobotCheck {
  const token = useRef<string | undefined>(undefined);
  const waiting = useRef<((answer: string) => void)[]>([]);
  const [failed, setFailed] = useState(false);
  const setToken = useCallback((answer: string | undefined) => {
    token.current = answer;
    if (answer) for (const done of waiting.current.splice(0)) done(answer);
  }, []);
  // The box can appear later than the form (the sign-in page shows the form after a role is chosen).
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const id = useRef<string | null>(null);

  useEffect(() => {
    if (!SITE_KEY || !box) return;
    let gone = false;
    loadTurnstile()
      .then((ts) => {
        if (gone) return;
        id.current = ts.render(box, {
          sitekey: SITE_KEY,
          action,
          theme: 'auto', // follows Day and Night, like the app
          size: 'flexible',
          language: 'en',
          'refresh-expired': 'auto',
          callback: (answer: string) => {
            setFailed(false);
            setToken(answer);
          },
          'expired-callback': () => setToken(undefined),
          'error-callback': () => {
            setToken(undefined);
            setFailed(true);
          },
        });
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      if (id.current) window.turnstile?.remove(id.current);
      id.current = null;
    };
  }, [action, box, setToken]);

  const reset = useCallback(() => {
    setToken(undefined);
    if (id.current) window.turnstile?.reset(id.current);
  }, [setToken]);

  const answer = useCallback(async (): Promise<string | undefined> => {
    if (!SITE_KEY) return undefined;
    if (token.current) return token.current;
    // The check is still working (it takes a second or two): wait for it.
    return new Promise<string | undefined>((ok) => {
      const timer = window.setTimeout(() => {
        waiting.current = waiting.current.filter((w) => w !== got);
        ok(token.current);
      }, 15_000);
      const got = (a: string) => {
        window.clearTimeout(timer);
        ok(a);
      };
      waiting.current.push(got);
    });
  }, []);

  const element = SITE_KEY ? (
    <div data-turnstile="" className="sh-turnstile space-y-1">
      <div ref={setBox} className="min-h-[65px]" aria-label={t('captcha.label')} role="group" />
      {failed && <p className="text-caption text-danger" role="alert">{t('captcha.failed')}</p>}
    </div>
  ) : null;

  return { on: Boolean(SITE_KEY), answer, reset, element };
}
