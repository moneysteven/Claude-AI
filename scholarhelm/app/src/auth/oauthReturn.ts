// Owner, 27 December 2026: everyone can continue with Google or Apple, but
// only with an email the school has put on an account. New sign-ups are
// off in Supabase Auth, and the sign-in hook refuses an account with no
// school profile, so an unknown Google account comes back to /sign-in with
// an error in the address. This turns it into plain words.
import { t } from '../lib/i18n';

/** What Supabase Auth said when it sent the person back from Google or
 *  Apple without signing them in, in plain words; null when all is well. */
export function oauthReturnError(search: string, hash: string, provider: string | null): string | null {
  const params = new URLSearchParams(search);
  new URLSearchParams(hash.replace(/^#/, '')).forEach((v, k) => { if (!params.has(k)) params.set(k, v); });
  if (!params.has('error') && !params.has('error_code')) return null;
  const words = `${params.get('error_code') ?? ''} ${params.get('error_description') ?? ''}`.toLowerCase();
  if (/students now sign in/.test(words)) return t('auth.errOldStudent');
  // New sign-ups are off, so an address the school has not added is refused.
  if (/signup|sign-up|sign up|not linked|not allowed|user not found/.test(words)) {
    return provider === 'apple' ? t('auth.notLinkedApple') : t('auth.notLinkedGoogle');
  }
  return t('auth.oauthFailed');
}
