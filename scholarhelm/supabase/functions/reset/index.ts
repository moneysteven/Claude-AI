// ScholarHelm JA - `reset` Edge Function: finish a password reset with the
// 6-digit code from the reset email (step 3). Contract: docs/API.md.
//
// The app first asks Supabase Auth to send the code
// (resetPasswordForEmail, with the Turnstile answer when CAPTCHA is on).
// Then it sends { email, code, password } here. This function counts wrong
// codes per account: growing waits (1, 2, 4, 8 s ... up to 15 min), and
// after five wrong codes the code stops working and a new one is needed.
// On success the new password is set (Supabase Auth checks the 15-character
// minimum) and every sign-in of the account is ended.
//
// Email: only the local mail catcher until the owner chooses an email
// service (Owner question Q33); on the hosted project this stays unused.
import { env, preflight, readJson, reply, rpc, sha256Hex } from '../_shared/http.ts';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,20}$/;

async function auth(path: string, init: RequestInit & { token?: string }): Promise<Response> {
  const anon = env('SUPABASE_ANON_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');
  return fetch(`${env('SUPABASE_URL')}/auth/v1${path}`, {
    ...init,
    headers: { apikey: anon, Authorization: `Bearer ${init.token ?? anon}`, 'Content-Type': 'application/json' },
  });
}

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const body = await readJson(req, 4096);
  if (!body) return reply(req, 400, { error: 'invalid_input' });
  const email = String(body.email ?? '').trim().toLowerCase();
  const code = String(body.code ?? '');
  const password = String(body.password ?? '');
  if (!EMAIL.test(email) || !/^[0-9]{6}$/.test(code)) return reply(req, 400, { error: 'invalid_input' });
  // Checked before the code is used up, so a short password does not waste it.
  if (password.length < 15 || password.length > 128) return reply(req, 400, { error: 'weak_password' });

  const subject = await sha256Hex(email);
  const wait = await rpc<number>('code_try_check', { p_kind: 'reset', p_subject: subject }, 'service');
  if (!wait.ok) return reply(req, 500, { error: 'error' });
  if ((wait.data ?? 0) > 0) return reply(req, 429, { error: 'wait', wait_seconds: wait.data });

  const verify = await auth('/verify', { method: 'POST', body: JSON.stringify({ type: 'recovery', email, token: code }) });
  if (!verify.ok) {
    await verify.body?.cancel();
    const tried = await rpc<{ wait_seconds: number; new_code_needed: boolean }>(
      'code_try_record', { p_kind: 'reset', p_subject: subject, p_ok: false }, 'service');
    if (tried.data?.new_code_needed) {
      await rpc('reset_code_cancel', { p_email: email }, 'service');
      return reply(req, 400, { error: 'new_code_needed' });
    }
    return reply(req, 400, { error: 'code_wrong', wait_seconds: tried.data?.wait_seconds ?? 1 });
  }
  const session = await verify.json() as { access_token?: string };
  if (!session.access_token) return reply(req, 500, { error: 'error' });
  await rpc('code_try_record', { p_kind: 'reset', p_subject: subject, p_ok: true }, 'service');

  const set = await auth('/user', { method: 'PUT', token: session.access_token, body: JSON.stringify({ password }) });
  if (!set.ok) {
    const e = await set.json().catch(() => ({})) as { error_code?: string; code?: string };
    await auth('/logout?scope=global', { method: 'POST', token: session.access_token });
    return reply(req, 400, { error: e.error_code === 'weak_password' || e.code === 'weak_password' ? 'weak_password' : 'error' });
  }
  await set.body?.cancel();
  // Every sign-in of the account ends (a thief's too); the person signs in with the new password.
  await auth('/logout?scope=global', { method: 'POST', token: session.access_token });
  return reply(req, 200, { ok: true });
}

Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
