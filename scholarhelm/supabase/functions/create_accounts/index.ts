// ScholarHelm JA - `create_accounts` Edge Function (step 4). Contract:
// docs/API.md, "Creating accounts".
//
//   POST { school_id, source: 'invite' | 'import', people: [...] }   (the admin's token)
//
// 1. people_import_prepare, run AS THE ADMIN, checks everything: school
//    admin with the authenticator code, a sign-in in the last 5 minutes,
//    rate limits, and every column of every row (phone +1 876 or +1 658, names that
//    look like spreadsheet formulas refused). It writes nothing unless
//    every row is right, and makes one set-up code per person (hash kept).
// 2. For each person, Supabase Auth makes an account with no password
//    (service key), and accounts_finish (service key) adds the profile,
//    the membership and the student record or the parent's links.
// 3. The codes go back to the admin once, to hand over or print.
// Step 4c: students are made before parents (a parent may name a child from
// the same file), and the call is all or nothing.
// 27 December 2026: a student signs in with an email like everyone else.
// A student row with no email makes only the school record (no account,
// no code); People shows "No sign-in email yet" until the admin adds one.
import { bearer, env, preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { createUser, deleteUser } from '../_shared/authadmin.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Prepared { setup_id: string; row: number; kind: string; name: string; login: string | null; code: string | null; expires_at: string | null; class: string | null; student_number: string | null; no_email?: boolean }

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

  // Students come first in the list (people_import_prepare orders them), so
  // a parent's child from the same file exists before the parent is linked.
  // All or nothing (step 4c): if one account cannot be made, every account
  // made in this call is undone, and the admin is told nothing was added.
  const accounts = [];
  const made: { setup: string; user: string | null }[] = [];
  const all = prep.data.accounts ?? [];
  for (const a of all) {
    if (!a.login) {
      // The school record only.
      const rec = a.kind === 'student' ? await rpc('accounts_finish', { p_setup: a.setup_id, p_user: null }, 'service') : null;
      if (rec?.ok) {
        made.push({ setup: a.setup_id, user: null });
        accounts.push({ row: a.row, setup_id: a.setup_id, name: a.name, kind: a.kind, ok: true, login: null, code: null, expires_at: null,
                        class: a.class, student_number: a.student_number, no_email: true });
        continue;
      }
    }
    const id = a.login ? await createUser(a.login) : null;
    const fin = id ? await rpc('accounts_finish', { p_setup: a.setup_id, p_user: id }, 'service') : null;
    if (!id || !fin?.ok) {
      if (id) await deleteUser(id);
      await rpc('accounts_cancel', { p_setup: a.setup_id }, 'service');
      for (const m of made.reverse()) {
        await rpc('accounts_undo', { p_setup: m.setup }, 'service');
        if (m.user) await deleteUser(m.user);
      }
      // The codes not reached yet never work either.
      for (const rest of all.slice(all.indexOf(a) + 1)) await rpc('accounts_cancel', { p_setup: rest.setup_id }, 'service');
      return reply(req, 502, { error: 'import_undone', row: a.row });
    }
    made.push({ setup: a.setup_id, user: id });
    accounts.push({ row: a.row, setup_id: a.setup_id, name: a.name, kind: a.kind, ok: true, login: a.login, code: a.code, expires_at: a.expires_at,
                    class: a.class, student_number: a.student_number });
  }
  return reply(req, 200, { accounts });
}

if (env('SUPABASE_URL')) Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
