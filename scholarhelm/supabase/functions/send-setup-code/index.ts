// ScholarHelm JA - `send-setup-code` Edge Function (step 4c). Contract:
// docs/API.md, "Sending set-up codes".
//
//   POST { action: 'status' }                         (any signed-in person) -> { email: boolean }
//   POST { action: 'email', setup_id, code }          (the school admin's token)
//
// Email goes through Resend and is OFF until the owner sets the Edge
// Function secrets RESEND_API_KEY and SETUP_EMAIL_FROM (and APP_ORIGINS,
// the app's address, for the link in the email). While off, 'status' says
// so and 'email' answers 503 email_off; the app hides the button.
//
// setup_code_for_email, run AS THE ADMIN, checks the admin, a fresh
// sign-in, the rate limit and that the code is right for that set-up, and
// gives back only the address the account signs in with. So the email can
// go to nobody else. The code is never stored or logged here.
import { bearer, env, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { emailInput, emailSettings, sendWithResend, setupEmail } from './rules.ts';

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const token = bearer(req);
  if (!token) return reply(req, 401, { error: 'not_signed_in' });
  const body = await readJson(req, 2048);
  if (!body) return reply(req, 400, { error: 'invalid_input' });
  const settings = emailSettings(env);

  if (body.action === 'status') {
    // Only a signed-in person may ask: Supabase Auth checks the token.
    const who = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, {
      headers: { apikey: env('SUPABASE_ANON_KEY') || env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${token}` },
    });
    await who.body?.cancel();
    if (!who.ok) return reply(req, 401, { error: 'not_signed_in' });
    return reply(req, 200, { email: settings !== null });
  }
  if (body.action !== 'email') return reply(req, 400, { error: 'invalid_input' });
  const input = emailInput(body);
  if (!input) return reply(req, 400, { error: 'invalid_input' });
  if (!settings) return reply(req, 503, { error: 'email_off' });

  const check = await rpc<{ email: string; first_name: string; school: string; expires_at: string }>(
    'setup_code_for_email', { p_setup: input.setup, p_code: input.code }, token);
  if (!check.ok || !check.data) return reply(req, check.status, { error: check.code, detail: check.detail });
  const mail = setupEmail({ firstName: check.data.first_name, school: check.data.school, code: input.code, expiresAt: check.data.expires_at, setUpUrl: settings.setUpUrl });
  const sent = await sendWithResend(fetch, settings, check.data.email, mail);
  return sent ? reply(req, 200, { sent: true }) : reply(req, 502, { error: 'email_not_sent' });
}

if (env('SUPABASE_URL')) Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
