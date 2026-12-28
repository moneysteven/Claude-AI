// The one connection to Supabase. Only the project URL and the
// publishable (anon) key are used here; both are designed to be public.
// Every read is limited by the database's read rules, and every change
// goes through a server function that checks the person.
import { AuthClient } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import { authStorage } from './sharedDevice';
import { shrinkImage } from './imageShrink';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '');
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const configured = Boolean(url && key);

const base = url ?? 'http://127.0.0.1:54321';
const anon = key ?? 'not-configured';

// Only the two parts of Supabase the app uses: sign-in (auth) and the
// database API. The full library also ships live updates, file storage
// and edge functions, which the app does not use; leaving them out makes
// the first download about 27 KB smaller.
const auth = new AuthClient({
  url: `${base}/auth/v1`,
  headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'x-client-info': 'scholarhelm-app' },
  storageKey: 'scholarhelm-auth',
  // On a shared computer the sign-in is kept for this tab only (see sharedDevice.ts).
  storage: authStorage,
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: true,
  flowType: 'pkce',
});

/** Every database call carries the signed-in person's token (or the public key when signed out). */
async function fetchWithAuth(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const { data } = await auth.getSession();
  const headers = new Headers(init?.headers);
  if (!headers.has('apikey')) headers.set('apikey', anon);
  if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${data.session?.access_token ?? anon}`);
  headers.set('x-client-info', 'scholarhelm-app');
  return fetch(input, { ...init, headers });
}

const rest = new PostgrestClient(`${base}/rest/v1`, { fetch: fetchWithAuth });

/** For the live bus positions (lib/busFeed.ts): the project address and the public key. */
export const supabaseBase = base;
export const supabaseAnon = anon;

export const supabase = {
  auth,
  from: rest.from.bind(rest),
  rpc: rest.rpc.bind(rest),
};

let passkeyCheck: Promise<boolean> | null = null;
/**
 * Is Face ID / fingerprint sign-in (passkeys) switched on in this Supabase
 * project? It is set by hand in the dashboard, so the app asks the sign-in
 * server's public settings once instead of calling a feature that is off.
 */
export function passkeysOnServer(): Promise<boolean> {
  passkeyCheck ??= fetch(`${base}/auth/v1/settings`, { headers: { apikey: anon } })
    .then((r) => (r.ok ? r.json() : null))
    .then((s: { passkeys_enabled?: boolean } | null) => s?.passkeys_enabled === true)
    .catch(() => {
      passkeyCheck = null; // offline: ask again next time
      return false;
    });
  return passkeyCheck;
}

export type PasswordSignIn =
  | { ok: true }
  | { ok: false; error: 'wrong' | 'captcha' | 'too_many' | 'offline' | 'other' }
  | { ok: false; error: 'locked'; until: string | null };

/**
 * Sign in with a password through the `sign-in` Edge Function (security
 * v3, feature 4), which counts wrong passwords and locks the address for
 * 15 minutes after the fifth in 15 minutes. On success the function hands
 * back Supabase Auth's sign-in, which is kept here as usual.
 */
export async function passwordSignIn(email: string, password: string, captchaToken?: string): Promise<PasswordSignIn> {
  let res: Response;
  try {
    res = await fetch(`${base}/functions/v1/sign-in`, {
      method: 'POST',
      headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'content-type': 'application/json', 'x-client-info': 'scholarhelm-app' },
      body: JSON.stringify({ email, password, ...(captchaToken ? { captcha_token: captchaToken } : {}) }),
    });
  } catch {
    return { ok: false, error: navigator.onLine ? 'other' : 'offline' };
  }
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error?: string; until?: string | null };
  if (res.ok && body.access_token && body.refresh_token) {
    const { error } = await auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
    return error ? { ok: false, error: 'other' } : { ok: true };
  }
  switch (body.error) {
    case 'locked': return { ok: false, error: 'locked', until: body.until ?? null };
    case 'invalid_credentials': return { ok: false, error: 'wrong' };
    case 'captcha_failed': return { ok: false, error: 'captcha' };
    case 'too_many': return { ok: false, error: 'too_many' };
    default: return { ok: false, error: 'other' };
  }
}

/**
 * Ask Supabase Auth to email a password-reset link. Sent without the
 * sign-in library's PKCE step on purpose: the emailed link then works on
 * any phone or computer, not only in the browser that asked for it (a
 * PKCE link needs a secret kept in that one browser). The link is
 * checked on /reset-password with verifyOtp({ token_hash, type: 'recovery' }).
 * The answer is never shown: the screen says the same thing whatever happened.
 */
export async function requestPasswordReset(email: string, captchaToken?: string): Promise<void> {
  await fetch(`${base}/auth/v1/recover`, {
    method: 'POST',
    headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'content-type': 'application/json', 'x-client-info': 'scholarhelm-app' },
    body: JSON.stringify({ email, ...(captchaToken ? { gotrue_meta_security: { captcha_token: captchaToken } } : {}) }),
  }).catch(() => null);
}

/** File storage, without the storage library: upload one file, or open one as a private link on this phone. */
export const storage = {
  async upload(bucket: string, path: string, file: Blob): Promise<void> {
    const res = await fetchWithAuth(`${base}/storage/v1/object/${bucket}/${path}`, {
      method: 'POST', body: file, headers: { 'content-type': file.type || 'application/octet-stream', 'x-upsert': 'false' },
    });
    if (!res.ok) throw new Error(res.status === 403 || res.status === 400 ? 'not_allowed' : `Upload failed (${res.status})`);
  },
  /**
   * Step 3: files go into the private inbox first; the `upload` Edge
   * Function checks the bytes, re-encodes pictures and copies the file to
   * the real bucket. Returns the stored path.
   * purpose: 'absence_note' (ref = the child), 'homework' (ref = the homework), 'crest' (no ref),
   * 'handin' (step 4b: a student's own work, ref = the homework).
   */
  async checked(purpose: 'absence_note' | 'homework' | 'crest' | 'handin', school: string, ref: string | null, file: Blob): Promise<string> {
    const { data } = await auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) throw new Error('not_signed_in');
    const inboxPath = `${school}/${uid}/${crypto.randomUUID()}.bin`;
    // Photos are shrunk to 2 megapixels here first; the server still checks and re-encodes.
    await storage.upload('inbox', inboxPath, await shrinkImage(file));
    const res = await fetchWithAuth(`${base}/functions/v1/upload`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ purpose, school_id: school, ref_id: ref, inbox_path: inboxPath }),
    });
    const body = (await res.json().catch(() => ({}))) as { path?: string; error?: string; detail?: string };
    if (!res.ok || !body.path) {
      const err = new Error(body.error ?? `Upload failed (${res.status})`) as Error & { details?: string };
      if (body.detail) err.details = body.detail;
      throw err;
    }
    return body.path;
  },
  /** Downloads with the person's own token; the link works only in this tab and only until it is closed. */
  async openUrl(bucket: string, path: string): Promise<string> {
    const res = await fetchWithAuth(`${base}/storage/v1/object/authenticated/${bucket}/${path}`);
    if (!res.ok) throw new Error(res.status === 404 || res.status === 400 ? 'not_found' : `Could not open the file (${res.status})`);
    return URL.createObjectURL(await res.blob());
  },
};

/**
 * Calls one of our Edge Functions (POST, JSON). Signed in: with the
 * person's token. `signedOut`: with the public key only (the set-up page).
 */
export async function callFunction<T>(name: 'create_accounts' | 'set-up' | 'send-setup-code' | 'delete-account', body: unknown, signedOut = false):
  Promise<{ ok: true; data: T } | { ok: false; status: number; error: string; body: Record<string, unknown> }> {
  let res: Response;
  try {
    const init: RequestInit = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
    res = signedOut
      ? await fetch(`${base}/functions/v1/${name}`, { ...init, headers: { 'content-type': 'application/json', apikey: anon, Authorization: `Bearer ${anon}` } })
      : await fetchWithAuth(`${base}/functions/v1/${name}`, init);
  } catch {
    return { ok: false, status: 0, error: 'network', body: {} };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) return { ok: false, status: res.status, error: String(data.error ?? 'error'), body: data };
  return { ok: true, data: data as T };
}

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
    case 'reauth_required':
      return "For your safety, confirm it's you first, then try again.";
    case 'wait':
      return e?.details || 'Please wait a little, then try again.';
    case 'svg_refused':
    case 'wrong_type':
      return 'That kind of file cannot be sent. Use a photo (PNG or JPEG) or a PDF.';
    case 'too_large':
      return 'That file is too big. Use one under 5 MB.';
    case 'pdf_active_content':
      return 'That PDF has parts that could run code, so it was not sent. Save it again as a plain PDF.';
    case 'unreadable':
      return 'That picture could not be read. Take or choose it again.';
  }
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return "We can't reach the server. Check your signal and try again.";
  return 'Something went wrong on our side. Please try again.';
}
