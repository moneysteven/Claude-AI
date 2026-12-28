// ScholarHelm JA - "Delete my account" API tests against the LOCAL Supabase stack
// (Checkpoint 7, owner, Monday 28 December 2026: "Add a Delete my account flow in
// Settings (Apple requires it)"). Over the real HTTP API and the served Edge Function
// delete-account, as the phone calls it:
//   delete › no token, or a word other than DELETE: refused, nothing deleted
//   delete › a seeded demo account: "nothing was deleted", and it still signs in
//   delete › a throwaway account (made here, never a seeded demo login): the sign-in is
//            deleted in Supabase Auth, every sign-in ends, it cannot sign in again, and
//            the school's records stay
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs psql on PATH, the demo loaded and the Edge Functions served.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const DB = process.env.DB_URL;
if (!API || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(API) || !DB || !/@(127\.0\.0\.1|localhost):/.test(DB)) {
  console.error('Refusing to run: API tests only run against the local stack.');
  process.exit(2);
}
const PASSWORD = 'Demo-only-2027-JA';

let passed = 0, failed = 0;
function check(ok, name, detail = '') {
  if (ok) { passed++; console.log(`ok - ${name}`); }
  else { failed++; console.log(`not ok - ${name}${detail ? `\n    # ${detail}` : ''}`); }
}
const show = (r) => `got ${r.status} ${typeof r.json === 'string' ? r.json.slice(0, 200) : JSON.stringify(r.json)?.slice(0, 300)}`;
async function call(path, { method = 'GET', token, body } = {}) {
  const headers = { apikey: ANON, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}
const rpc = (name, body, token) => call(`/rest/v1/rpc/${name}`, { method: 'POST', token, body: body ?? {} });
const del = (token, body = { confirm: 'DELETE' }) => call('/functions/v1/delete-account', { method: 'POST', token, body });
const sql = (q) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', DB, '-c', q], { encoding: 'utf8' }).trim();
const signIn = (email) => call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: PASSWORD } });

// A throwaway parent of the demo high school, linked to one demo pupil. Not a demo account
// (is_demo false), so it can really be deleted. Its id is new every run.
const email = `ck7.delete.${randomBytes(4).toString('hex')}@throwaway.example`;
const uid = sql(`select gen_random_uuid()`);
const pupil = sql(`select st.id from public.students st join public.schools s on s.id = st.school_id
                    where s.is_demo and s.short_code = 'DHS' and st.deleted_at is null order by st.student_number limit 1`);
const school = sql(`select school_id from public.students where id = '${pupil}'`);
const marksBefore = sql(`select count(*) from public.marks where student_id = '${pupil}'`);
const noteMark = sql(`select coalesce(max(created_at), now())::text from public.notifications`);

function makeThrowaway() {
  sql(`
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', '${uid}', 'authenticated', 'authenticated', '${email}',
            extensions.crypt('${PASSWORD}', extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
    values ('${uid}', '${uid}', jsonb_build_object('sub', '${uid}', 'email', '${email}', 'email_verified', true), 'email', now(), now());
    insert into public.profiles (id, first_name, last_name, email, is_demo) values ('${uid}', 'Throwaway', 'Parent', '${email}', false);
    insert into public.memberships (user_id, school_id, role) values ('${uid}', '${school}', 'parent');
    insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship, verified_at)
    values ('${school}', '${pupil}', '${uid}', 'guardian', now());`);
}
function putBack() {
  sql(`delete from auth.users where id = '${uid}'`);
  sql(`delete from public.guardian_links where guardian_user_id = '${uid}'`);
  sql(`delete from public.memberships where user_id = '${uid}'`);
  sql(`delete from public.profiles where id = '${uid}'`);
  sql(`delete from private.account_deletions where user_id = '${uid}'`);
  sql(`delete from public.notifications where kind = 'account_deleted' and created_at > '${noteMark}'`);
  sql(`delete from public.rate_limit_counters where bucket = 'account_delete'`);
}

makeThrowaway();
try {
  // Refusals.
  let r = await del(null);
  check(r.status === 401, 'delete: no token, refused', show(r));
  const first = await signIn(email);
  const token = first.json?.access_token;
  const refresh = first.json?.refresh_token;
  check(Boolean(token), 'delete: the throwaway account signs in', show(first));
  r = await del(token, { confirm: 'delete' });
  check(r.status === 400, 'delete: a word other than DELETE is refused', show(r));
  r = await del(token, {});
  check(r.status === 400, 'delete: no word is refused', show(r));
  check(sql(`select count(*) from auth.users where id = '${uid}'`) === '1', 'delete: after the refusals, the sign-in is still there');

  // A seeded demo account: nothing is deleted.
  const demo = await signIn('demo.parent@demohigh.example');
  r = await del(demo.json?.access_token);
  check(r.status === 200 && r.json?.demo === true && r.json?.deleted === false, 'delete › demo: a demo account gets "nothing was deleted"', show(r));
  check((await signIn('demo.parent@demohigh.example')).status === 200, 'delete: the demo parent still signs in');

  // The throwaway account.
  r = await del(token);
  check(r.status === 200 && r.json?.deleted === true, 'delete › throwaway: the account is deleted', show(r));
  check(sql(`select count(*) from auth.users where id = '${uid}'`) === '0', 'delete: the sign-in is gone from Supabase Auth');
  check(sql(`select count(*) from auth.sessions where user_id = '${uid}'`) === '0', 'delete: every session ended');
  check(sql(`select count(*) from auth.identities where user_id = '${uid}'`) === '0', 'delete: the email sign-in method is gone');
  r = await signIn(email);
  check(r.status === 400 || r.status === 401, 'delete: the account cannot sign in again', show(r));
  r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refresh } });
  check(r.status === 400 || r.status === 401 || r.status === 404, 'delete: the old sign-in cannot be renewed', show(r));
  r = await rpc('delete_my_account_check', {}, token);
  check(r.status === 401 || r.status === 403, 'delete: the old token gets nothing more', show(r));
  check(sql(`select first_name || ' ' || last_name || coalesce(email, '') from public.profiles where id = '${uid}'`) === 'Deleted account',
    "delete: the profile kept for the school's records has no name or email");
  check(sql(`select count(*) from public.guardian_links where guardian_user_id = '${uid}' and deleted_at is null`) === '0', 'delete: the link to the child is removed');
  check(sql(`select count(*) from public.students where id = '${pupil}' and deleted_at is null`) === '1', "delete › kept: the child's school record is kept");
  check(sql(`select count(*) from public.marks where student_id = '${pupil}'`) === marksBefore, "delete: the child's marks are kept");
  check(sql(`select count(*) from public.notifications where kind = 'account_deleted' and created_at > '${noteMark}'
              and user_id in (select user_id from public.memberships where school_id = '${school}' and role = 'school_admin')`) !== '0',
    'delete: the school admin is told');
  const audit = sql(`select coalesce(string_agg(coalesce(new_data::text, '') || coalesce(note, ''), ' '), '') from public.audit_log
                      where table_name = 'accounts' and row_id = '${uid}'`);
  check(audit.includes('Account deleted by its owner') && !audit.includes(email) && !audit.includes('Throwaway'), 'delete: the audit row has no name or email', audit.slice(0, 200));
  const audits = sql(`select count(*) from public.audit_log where table_name = 'accounts' and row_id = '${uid}'`);
  r = await del(token);
  check(r.status === 200 && r.json?.deleted === true, 'delete: asking again with the old token only says it is deleted', show(r));
  check(sql(`select count(*) from public.audit_log where table_name = 'accounts' and row_id = '${uid}'`) === audits, 'delete: and nothing is deleted or logged twice');
  r = await rpc('link_child_by_code', { p_code: 'SH-0000-0000-00', p_dob: '2010-01-01' }, token);
  check(r.status === 401 || r.status === 403, 'delete: the old token cannot link a child again', show(r));
  check(sql(`select count(*) from public.memberships where user_id = '${uid}' and deleted_at is null`) === '0', 'delete: and gets no role back');
} finally {
  putBack();
}
console.log(`\n# ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
