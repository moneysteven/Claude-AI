// ScholarHelm JA - `sign-in` Edge Function: password sign-in with our own
// account lockout (security v3, feature 4). Contract: docs/API.md,
// "Password sign-in with lockout (Edge Function sign-in)".
//
//   POST { email, password, captcha_token? }   (no token; the public key in `apikey`)
//
// 1. sign_in_check: is this address locked? Then the same "locked" answer
//    whether or not it has an account.
// 2. Supabase Auth's own password sign-in (with the Turnstile answer, if
//    any, and the person's internet address for Supabase's own limits).
// 3. sign_in_record: a right password clears the count; the fifth wrong
//    one in 15 minutes locks the address for 15 minutes.
// 4. The sign-in goes back to the app, which keeps it (setSession).
//
// Every answer but a sign-in takes at least the same time, so the time
// taken does not tell whether an account exists either.
import { env, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { decide, MIN_ANSWER_MS, validInput, type AuthAnswer } from './rules.ts';

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const started = Date.now();
  const answer = async (status: number, body: unknown) => {
    const left = MIN_ANSWER_MS - (Date.now() - started);
    if (left > 0) await new Promise((ok) => setTimeout(ok, left));
    return reply(req, status, body);
  };

  const body = await readJson(req, 4096);
  const input = body ? validInput(body) : null;
  if (!input) return answer(400, { error: 'invalid_input' });

  const check = await rpc<{ locked: boolean; until: string | null }>('sign_in_check', { p_email: input.email }, 'service');
  if (!check.ok || !check.data) return answer(503, { error: 'unavailable' });
  if (check.data.locked) return answer(429, { error: 'locked', until: check.data.until });

  // The person's own address, so Supabase Auth's per-address limits count them, not this function.
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const ua = (req.headers.get('user-agent') ?? '').slice(0, 512);
  const anon = env('SUPABASE_ANON_KEY');
  const res = await fetch(`${env('SUPABASE_URL')}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anon,
      Authorization: `Bearer ${anon}`,
      'Content-Type': 'application/json',
      'x-client-info': 'scholarhelm-sign-in',
      ...(ip ? { 'X-Forwarded-For': ip } : {}),
      // The person's own browser name, so "Devices signed in" names the phone, not this function.
      ...(ua ? { 'User-Agent': ua } : {}),
    },
    body: JSON.stringify({
      email: input.email,
      password: input.password,
      ...(input.captchaToken ? { gotrue_meta_security: { captcha_token: input.captchaToken } } : {}),
    }),
  }).catch(() => null);
  if (!res) return answer(503, { error: 'unavailable' });
  let json: Record<string, unknown> = {};
  try { json = await res.json(); } catch { /* not JSON */ }
  const auth: AuthAnswer = { status: res.status, code: String(json.error_code ?? json.error ?? ''), message: String(json.msg ?? json.message ?? json.error_description ?? '') };

  const outcome = decide(auth);
  if (outcome === 'signed_in') {
    await rpc('sign_in_record', { p_email: input.email, p_ok: true }, 'service');
    // The sign-in itself, exactly as Supabase Auth gave it.
    return reply(req, 200, json);
  }
  if (outcome === 'wrong') {
    const rec = await rpc<{ locked: boolean; until?: string }>('sign_in_record', { p_email: input.email, p_ok: false }, 'service');
    if (rec.ok && rec.data?.locked) return answer(429, { error: 'locked', until: rec.data.until });
    return answer(400, { error: 'invalid_credentials' });
  }
  if (outcome === 'locked') {
    // The hook refused a right password during a lock (it can only happen in a race).
    const again = await rpc<{ locked: boolean; until: string | null }>('sign_in_check', { p_email: input.email }, 'service');
    return answer(429, { error: 'locked', until: again.data?.until ?? null });
  }
  if (outcome === 'captcha') return answer(400, { error: 'captcha_failed' });
  if (outcome === 'too_many') return answer(429, { error: 'too_many' });
  return answer(502, { error: 'unavailable' });
}

Deno.serve(handle);
