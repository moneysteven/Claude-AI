// ScholarHelm JA - `create_accounts` Edge Function (step 4). Contract:
// docs/API.md, "Creating accounts".
//
//   POST { school_id, source: 'invite' | 'import', people: [...] }   (the admin's token)
//
// 1. people_import_prepare, run AS THE ADMIN, checks everything: school
//    admin with the authenticator code, a sign-in in the last 5 minutes,
//    rate limits, and every column of every row (phone +1876, names that
//    look like spreadsheet formulas refused). It writes nothing unless
//    every row is right, and makes one set-up code per person (hash kept).
// 2. For each person, Supabase Auth makes an account with no password
//    (service key), and accounts_finish (service key) adds the profile,
//    the membership and the student record or the parent's links.
// 3. The codes go back to the admin once, to hand over or print.
import { bearer, env, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { createUser, deleteUser } from '../_shared/authadmin.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Prepared { setup_id: string; row: number; kind: string; name: string; login: string; code: string; expires_at: string; class: string | null; student_number: string | null }

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const token = bearer(req);
  if (!token) return reply(req, 401, { error: 'not_signed_in' });
  // 300 rows of short text: 128 KB is plenty.
  const body = await readJson(req, 131_072);
  if (!body || !UUID.test(String(body.school_id ?? '')) || !Array.isArray(body.people)) return reply(req, 400, { error: 'invalid_input' });
  const source = body.source === 'invite' ? 'invite' : 'import';

  const prep = await rpc<{ ok: boolean; errors?: unknown[]; accounts?: Prepared[] }>(
    'people_import_prepare', { p_school: body.school_id, p_people: body.people, p_source: source }, token);
  if (!prep.ok || !prep.data) return reply(req, prep.status, { error: prep.code, detail: prep.detail });
  if (!prep.data.ok) return reply(req, 422, { error: 'rows_refused', errors: prep.data.errors ?? [] });

  const accounts = [];
  for (const a of prep.data.accounts ?? []) {
    const id = await createUser(a.login);
    if (!id) {
      await rpc('accounts_cancel', { p_setup: a.setup_id }, 'service');
      accounts.push({ row: a.row, name: a.name, kind: a.kind, ok: false, error: 'account_not_made' });
      continue;
    }
    const fin = await rpc('accounts_finish', { p_setup: a.setup_id, p_user: id }, 'service');
    if (!fin.ok) {
      await deleteUser(id);
      await rpc('accounts_cancel', { p_setup: a.setup_id }, 'service');
      accounts.push({ row: a.row, name: a.name, kind: a.kind, ok: false, error: 'account_not_made' });
      continue;
    }
    accounts.push({ row: a.row, name: a.name, kind: a.kind, ok: true, login: a.login, code: a.code, expires_at: a.expires_at,
                    class: a.class, student_number: a.student_number });
  }
  return reply(req, 200, { accounts });
}

if (env('SUPABASE_URL')) Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
