#!/usr/bin/env node
// ScholarHelm JA - checks a deployed copy of the app from the outside, the
// way a stranger on the internet would see it. Read-only, except one step
// that tries to create an account (it must be refused; see step 6).
//
// Usage (from the scholarhelm folder):
//   node scripts/check-deployment.mjs https://your-app.pages.dev
//
// It needs no keys and no passwords: it finds the Supabase address in the
// site's security policy and the public (publishable) key in the site's
// own code, exactly as any visitor's browser does.
// Exit code 0 when every check passes, 1 otherwise.

const site = (process.argv[2] ?? '').replace(/\/+$/, '');
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(site);
if (!/^https:\/\/[^/]+$/.test(site) && !LOCAL) {
  console.error('Give the site address, for example: node scripts/check-deployment.mjs https://scholarhelm.pages.dev');
  process.exit(2);
}

let passed = 0;
let failed = 0;
const ok = (name) => { passed++; console.log(`ok     ${name}`); };
const bad = (name, why) => { failed++; console.log(`FAIL   ${name}\n         ${why}`); };
const check = (cond, name, why) => (cond ? ok(name) : bad(name, why));
const get = (url, init) => fetch(url, { redirect: 'manual', ...init });

// 1. The page and its security headers
const home = await get(`${site}/`);
const html = await home.text();
check(home.status === 200 && html.includes('id="root"'), 'the app page opens', `status ${home.status}`);
const h = (n) => home.headers.get(n) ?? '';
const csp = h('content-security-policy');
check(/frame-ancestors 'none'/.test(csp) && /script-src 'self'(;|$)/.test(csp) && /object-src 'none'/.test(csp),
  'security policy: own scripts only, cannot be framed', `Content-Security-Policy is "${csp || 'missing'}". Is the _headers file being served?`);
check(h('x-content-type-options') === 'nosniff', 'header: X-Content-Type-Options', 'missing');
check(h('referrer-policy') === 'no-referrer', 'header: Referrer-Policy', `"${h('referrer-policy') || 'missing'}"`);
check(/max-age=\d{7,}/.test(h('strict-transport-security')), 'header: HTTPS only (Strict-Transport-Security)', 'missing');
if (!LOCAL) {
  const plain = await get(site.replace('https://', 'http://') + '/').catch(() => null);
  check(!plain || (plain.status >= 300 && plain.status < 400 && (plain.headers.get('location') ?? '').startsWith('https://')),
    'plain http:// is sent to https://', `status ${plain?.status}`);
}

// 2. Links straight to a screen open the app (not a "not found" page)
const deep = await get(`${site}/attendance`);
check(deep.status === 200 && (await deep.text()).includes('id="root"'), 'a link to a screen opens the app', `status ${deep.status}`);

// 3. Nothing secret in the app's code
const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g), ...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
const code = [];
const seen = new Set();
const queue = [...scripts];
while (queue.length && seen.size < 80) {
  const p = queue.shift();
  if (seen.has(p)) continue;
  seen.add(p);
  const r = await get(new URL(p, `${site}/`).href);
  if (!r.ok) continue;
  const t = await r.text();
  code.push(t);
  for (const m of t.matchAll(/["'`](\/?assets\/[\w.-]+\.js)["'`]/g)) queue.push(m[1].startsWith('/') ? m[1] : `/${m[1]}`);
}
const all = code.join('\n');
check(code.length > 0, 'the app code downloads', 'no script files found');
check(!/sb_secret_|service_role/.test(all), 'no secret key in the app code', 'a secret key (or its name) is inside the app. Remove it and rotate the key in Supabase at once.');
const jwts = [...all.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)].map((m) => {
  try { return JSON.parse(Buffer.from(m[1], 'base64url').toString()); } catch { return {}; }
});
check(!jwts.some((j) => j.role && j.role !== 'anon'), 'every key in the app code is the public one', 'a key with more than public rights is inside the app.');

// 4. Find the Supabase project and its public key, as a browser would
const supa = (csp.match(/connect-src [^;]*?(https?:\/\/[^\s;]+)/) ?? [])[1];
const key = (all.match(/sb_publishable_[\w-]+/) ?? [])[0] ?? (all.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? []).find((t) => {
  try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).role === 'anon'; } catch { return false; }
});
if (!supa || !key) {
  bad('found the Supabase address and public key', 'could not find them; the remaining checks were skipped');
} else {
  ok(`found the Supabase project (${new URL(supa).host})`);
  const hdr = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  if (!LOCAL) check(supa.startsWith('https://'), 'Supabase is reached over https', supa);

  // 5. A stranger reads nothing
  for (const t of ['students', 'profiles', 'guardian_links', 'attendance_marks', 'marks', 'messages', 'payments', 'audit_log', 'incidents', 'counsellor_notes', 'push_subscriptions']) {
    const r = await get(`${supa}/rest/v1/${t}?select=*&limit=1`, { headers: hdr });
    const body = await r.text();
    // An empty list or a refusal both pass; "table not found" means the
    // database is not set up as expected, so it fails.
    check((r.ok && body.trim() === '[]') || r.status === 401 || r.status === 403, `a stranger reads nothing from ${t}`, `status ${r.status}, answer ${body.slice(0, 80)}`);
  }
  // ... and changes nothing
  const sos = await get(`${supa}/rest/v1/rpc/tracker_report`, { method: 'POST', headers: hdr, body: '{}' });
  check(sos.status >= 400, 'a stranger cannot call a server function', `status ${sos.status}`);

  // 6. New accounts come only from school invitations. This tries to sign
  // up a made-up address; it must be refused. If it is NOT refused, an
  // account was created: delete it in Supabase > Authentication > Users.
  const signup = await get(`${supa}/auth/v1/signup`, {
    method: 'POST', headers: hdr,
    body: JSON.stringify({ email: `deployment-check-${Date.now()}@example.com`, password: `Check-${Date.now()}-x9` }),
  });
  const sj = await signup.json().catch(() => ({}));
  check(signup.status >= 400, 'public sign-up is switched off',
    `status ${signup.status}. Switch off "Allow new users to sign up" (Authentication > Sign In / Providers), and delete the account ${sj.user?.email ?? sj.email ?? ''} in Authentication > Users.`);
}

console.log(`\nDeployment checks: ${passed} passed, ${failed} failed.`);
console.log('These checks look from the outside only. They are not a security review.');
process.exit(failed ? 1 : 0);
