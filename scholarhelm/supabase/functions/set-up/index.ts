// ScholarHelm JA - `set-up` Edge Function (step 4), for people who are
// not signed in yet. Contract: docs/API.md, "Creating accounts".
//
//   POST { action: 'schools', parish }            the schools in a parish (the picker)
//   POST { action: 'parishes' }                   how many schools each parish has
//   POST { action: 'search', q }                  up to 20 schools whose name has q (2 to 60 letters), any parish
//   POST { action: 'claim', email, code, password }   (students too, since 27 December 2026)
//
// claim: setup_code_check (service key) compares the code with the stored
// hash, with growing waits per address; the fifth wrong code in a row voids
// it. The same answer for an unknown address and a wrong code, after the
// same minimum time. Then Supabase Auth sets the password (15 characters
// or more) and the code is marked used. The app then signs in as usual.
import { env, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { setPassword } from '../_shared/authadmin.ts';
import { claimInput, PARISHES, searchInput } from './rules.ts';

const MIN_ANSWER_MS = 400;

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const started = Date.now();
  const answer = async (status: number, b: unknown) => {
    const left = MIN_ANSWER_MS - (Date.now() - started);
    if (left > 0) await new Promise((ok) => setTimeout(ok, left));
    return reply(req, status, b);
  };
  const body = await readJson(req, 4096);
  if (!body) return reply(req, 400, { error: 'invalid_input' });

  if (body.action === 'parishes') {
    const r = await rpc<Record<string, number>>('parish_school_counts', {}, 'service');
    return r.ok ? reply(req, 200, { counts: r.data }) : reply(req, 503, { error: 'unavailable' });
  }
  if (body.action === 'schools') {
    const parish = String(body.parish ?? '');
    if (!PARISHES.includes(parish)) return reply(req, 400, { error: 'invalid_input' });
    const r = await rpc<unknown[]>('school_directory', { p_parish: parish }, 'service');
    return r.ok ? reply(req, 200, { schools: r.data }) : reply(req, 503, { error: 'unavailable' });
  }
  if (body.action === 'search') {
    const q = searchInput(body);
    if (!q) return reply(req, 400, { error: 'invalid_input' });
    const r = await rpc<unknown[]>('school_search', { p_q: q }, 'service');
    return r.ok ? reply(req, 200, { schools: r.data }) : reply(req, 503, { error: 'unavailable' });
  }
  if (body.action !== 'claim') return reply(req, 400, { error: 'invalid_input' });

  const input = claimInput(body);
  if (!input) return answer(400, { error: 'invalid_input' });
  if (input.password.length < 15) return answer(400, { error: 'weak_password' });
  const check = await rpc<{ ok: boolean; setup_id?: string; user_id?: string; wait_seconds?: number; new_code_needed?: boolean }>(
    'setup_code_check', { p_login: input.login, p_code: input.code }, 'service');
  if (!check.ok || !check.data) return answer(503, { error: 'unavailable' });
  if (!check.data.ok) {
    if (check.data.new_code_needed) return answer(400, { error: 'new_code_needed' });
    return answer(check.data.wait_seconds && check.data.wait_seconds > 1 ? 429 : 400,
                  { error: 'wrong_code', wait_seconds: check.data.wait_seconds ?? 0 });
  }
  const set = await setPassword(check.data.user_id!, input.password);
  if (set === 'weak') return answer(400, { error: 'weak_password' });
  if (set !== 'ok') return answer(503, { error: 'unavailable' });
  const used = await rpc('setup_code_used', { p_setup: check.data.setup_id }, 'service');
  if (!used.ok) return answer(503, { error: 'unavailable' });
  return reply(req, 200, { ok: true, login: input.login });
}

if (env('SUPABASE_URL')) Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
