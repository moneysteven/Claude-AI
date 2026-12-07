// The one connection to Supabase. Only the project URL and the
// publishable (anon) key are used here; both are designed to be public.
// Every read is limited by the database's read rules, and every change
// goes through a server function that checks the person.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const configured = Boolean(url && key);

export const supabase = createClient(url ?? 'http://127.0.0.1:54321', key ?? 'not-configured', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'scholarhelm-auth',
    flowType: 'pkce',
  },
  global: { headers: { 'x-client-info': 'scholarhelm-app' } },
});

/** A server error turned into plain words. The codes come from private.fail(). */
export function friendlyError(error: unknown): string {
  const e = error as { message?: string; code?: string; hint?: string; details?: string } | null;
  const msg = e?.message ?? '';
  if (!navigator.onLine) return "You're offline. Check your signal and try again.";
  switch (msg) {
    case 'not_signed_in':
      return 'Your session has ended. Please sign in again.';
    case 'not_allowed':
      return e?.details || "You don't have permission to do that.";
    case 'mfa_required':
      return 'Please confirm it is you with your authenticator app first.';
    case 'outside_school_hours':
      return e?.details || 'This is only open during school hours.';
    case 'rate_limited':
      return e?.details || "That's a lot in a short time. Please wait a few minutes and try again.";
    case 'invalid_input':
      return e?.details || 'Please check what you entered.';
    case 'conflict':
      return e?.details || 'Someone else changed this at the same time. Reload to see the latest.';
    case 'not_found':
      return e?.details || 'We could not find that.';
    case 'feature_off':
      return e?.details || 'This is switched off for your school.';
  }
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return "We can't reach the server. Check your signal and try again.";
  return 'Something went wrong on our side. Please try again.';
}
