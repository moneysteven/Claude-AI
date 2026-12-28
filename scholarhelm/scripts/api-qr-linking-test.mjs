// ScholarHelm JA - QR parent linking API tests against the LOCAL Supabase stack
// (Monday 28 December 2026, the owner's "Student Unique QR Code & Instant Parent Linking").
// Over the real HTTP API, as the phone calls it:
//   qr › nobody signed out can link, read a code or a date of birth
//   qr › a wrong code and a wrong date of birth get the very same answer
//   qr › only the student reads their own code; a parent reads no code
//   qr › linking works, shows the child, and puts everything back
//
// Run with:  ./scripts/test-api.sh   (it reads the local keys for you)
// Needs psql on PATH and the demo loaded (demo accounts are fake; nothing real is used).
import { execFileSync } from 'node:child_process';

const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const DB = process.env.DB_URL;
if (!API || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(API) || !DB || !/@(127\.0\.0\.1|localhost):/.test(DB)) {
  console.error('Refusing to run: API tests only run against the local stack.');
  process.exit(2);
}
const PASSWORD = 'Demo-only-2027-JA';
const KAI = { code: 'SH-8K4M-92QX-7P', dob: '2019-03-03' };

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
const sql = (q) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', DB, '-c', q], { encoding: 'utf8' }).trim();
async function signIn(email) {
  const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: PASSWORD } });
  return r.json?.access_token;
}
function putBack() {
  sql(`update public.guardian_links set deleted_at = now(), removed_how = 'school'
        where deleted_at is null and student_id = (select id from public.students where student_number = 'DPS-0002')
          and guardian_user_id = (select id from auth.users where email = 'demo.parent@demohigh.example')`);
  sql(`delete from private.link_tries`);
}

putBack();
try {
  // Signed out.
  let r = await rpc('link_child_by_code', { p_code: KAI.code, p_dob: KAI.dob });
  check(r.status === 401 || r.status === 403, 'qr: signed out, linking is refused', show(r));
  r = await call('/rest/v1/student_link_codes?select=code');
  check(r.status === 401 || r.status === 403 || (Array.isArray(r.json) && r.json.length === 0), 'qr: signed out, no code can be read', show(r));
  r = await rpc('student_parent_code', {});
  check(r.status === 401 || r.status === 403, 'qr: signed out, My Parent Code is refused', show(r));

  const parent = await signIn('demo.parent@demohigh.example');
  const student = await signIn('demo.student@demohigh.example');
  check(!!parent && !!student, 'qr: the demo parent and student sign in');

  // A parent reads no code and no date of birth through the API.
  r = await call('/rest/v1/student_link_codes?select=code', { token: parent });
  check(Array.isArray(r.json) && r.json.length === 0, 'qr: a parent reads no student code (not even their own children\'s)', show(r));
  r = await rpc('student_parent_code', {}, parent);
  check(r.status >= 400, 'qr: My Parent Code is for students only', show(r));
  r = await call('/rest/v1/link_tries?select=*', { token: parent });
  check(r.status >= 400 || (Array.isArray(r.json) && r.json.length === 0), 'qr: the wrong-try counters cannot be read', show(r));

  // The student reads their own code (and only theirs).
  r = await rpc('student_parent_code', {}, student);
  check(r.status === 200 && r.json?.code === 'SH-7KQM-4XR2-9D', 'qr: the student reads their own code', show(r));
  r = await call('/rest/v1/student_link_codes?select=code', { token: student });
  check(Array.isArray(r.json) && r.json.length === 1 && r.json[0].code === 'SH-7KQM-4XR2-9D', 'qr: the student sees one code: their own', show(r));

  // Same answer for a wrong code and a wrong date of birth.
  const wrongCode = await rpc('link_child_by_code', { p_code: 'SH-8K4M-92QX-7Z', p_dob: KAI.dob }, parent);
  const wrongDob = await rpc('link_child_by_code', { p_code: KAI.code, p_dob: '2019-03-04' }, parent);
  const strip = (j) => ({ ...j, tries_left: undefined });
  check(wrongCode.status === 200 && wrongDob.status === 200 && wrongCode.json?.linked === false
    && JSON.stringify(strip(wrongCode.json)) === JSON.stringify(strip(wrongDob.json)),
  'qr: a wrong code and a wrong date of birth get the same answer', `${show(wrongCode)} / ${show(wrongDob)}`);
  check(wrongCode.json?.tries_left === 4 && wrongDob.json?.tries_left === 3, 'qr: each wrong try counts (4, then 3 left)', `${show(wrongCode)} / ${show(wrongDob)}`);
  check(!JSON.stringify(wrongDob.json).includes('Kai'), 'qr: a wrong try never names the child', show(wrongDob));

  // The right code and date of birth: linked at once, and the child shows.
  r = await rpc('link_child_by_code', { p_code: KAI.code.toLowerCase().replace(/-/g, ' '), p_dob: KAI.dob }, parent);
  check(r.status === 200 && r.json?.linked === true && r.json?.first_name === 'Kai', 'qr: the right code (typed any way) and date of birth link the child', show(r));
  r = await rpc('my_children_links', {}, parent);
  check(Array.isArray(r.json) && r.json.some((k) => k.first_name === 'Kai' && k.source === 'qr_code'), 'qr: the child is in My Children at once', show(r));
  r = await call('/rest/v1/parent_student_links?select=student_id,source,status', { token: parent });
  check(Array.isArray(r.json) && r.json.some((l) => l.source === 'qr_code' && l.status === 'active'), 'qr: parent_student_links shows the new link', show(r));
  r = await call('/rest/v1/students?select=first_name&student_number=eq.DPS-0002', { token: parent });
  check(Array.isArray(r.json) && r.json.length === 1, 'qr: the row rules now let the parent see the child', show(r));

  // A student cannot remove a parent; the parent can.
  const kai = sql(`select id from public.students where student_number = 'DPS-0002'`);
  r = await rpc('remove_child', { p_student: kai }, student);
  check(r.status >= 400, 'qr: a student cannot remove a parent', show(r));
  r = await rpc('remove_child', { p_student: kai }, parent);
  check(r.status === 200, 'qr: the parent removes the child', show(r));
  r = await call('/rest/v1/students?select=first_name&student_number=eq.DPS-0002', { token: parent });
  check(Array.isArray(r.json) && r.json.length === 0, 'qr: after Remove child, the child is hidden again', show(r));
} finally {
  putBack();
}
console.log(`\nQR linking API: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
