// Sign in with the shop email and your own password; one-time setup codes; My profile; Switch person.
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret-test-secret-test-secret';
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || '4'; // quick hashes for tests
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const baseCfg = require('../lib/config');
const { openDb } = require('../lib/db');
const auth = require('../lib/auth');
const staff = require('../lib/staff');
const { createApp } = require('../server');

const cfg = { ...baseCfg, paymentProvider: 'test', production: false, mail: { ...baseCfg.mail, host: '' } };
const EMAIL = 'shop@example.com';

// a tiny browser per device: its own cookies (so its own pbs_dev device id)
function client(base) {
  let cookie = '';
  const go = async (path, opts = {}) => {
    const res = await fetch(base + path, { redirect: 'manual', ...opts, headers: { ...(opts.headers || {}), cookie } });
    const set = res.headers.getSetCookie();
    if (set.length) {
      const jar = new Map(cookie.split('; ').filter(Boolean).map((c) => c.split(/=(.*)/s).slice(0, 2)));
      for (const c of set) { const [kv] = c.split(';'); const [k, v] = kv.split(/=(.*)/s); if (/expires=Thu, 01 Jan 1970/i.test(c)) jar.delete(k); else jar.set(k, v); }
      cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    return res;
  };
  const csrfFrom = (html) => (html.match(/name="_csrf" value="([^"]+)"/) || [])[1];
  const post = (path, fields) => go(path, { method: 'POST', body: new URLSearchParams(fields), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  const signIn = async (password, email = EMAIL, extra = {}) => {
    const page = await (await go('/staff/signin')).text();
    return post('/staff/signin', { _csrf: csrfFrom(page), email, password, ...extra });
  };
  const form = async (path, action, fields) => post(action, { _csrf: csrfFrom(await (await go(path)).text()), ...fields });
  return { go, post, csrfFrom, signIn, form, cookies: () => cookie };
}

function setup(t) {
  const db = openDb(':memory:');
  auth.setSetting(db, 'signin_email', EMAIL);
  const owner = auth.createUser(db, { username: 'owner', name: 'Owner', role: 'owner', password: 'owner-demo' });
  const keisha = auth.createUser(db, { name: 'Keisha (demo)', role: 'staff', duty: 'cashier', password: 'keisha-demo' });
  const andre = auth.createUser(db, { name: 'Andre (demo)', role: 'staff', duty: 'fulfillment', password: 'andre-demo' });
  const app = createApp({ db, cfg });
  const server = app.listen(0);
  t.after(() => server.close());
  return { db, owner, keisha, andre, base: `http://127.0.0.1:${server.address().port}` };
}

test('the password says who it is: right, wrong, empty, the shop email, and the welcome', async (t) => {
  const { db, keisha, base } = setup(t);
  const c = client(base);
  // empty fields: the message, and no lookup at all
  const real = auth.findByPassword;
  let lookups = 0;
  auth.findByPassword = async (...a) => { lookups++; return real(...a); };
  t.after(() => { auth.findByPassword = real; });
  let html = await (await c.signIn('')).text();
  assert.match(html, /Enter the shop email and your password\./);
  html = await (await c.signIn('keisha-demo', '')).text();
  assert.match(html, /Enter the shop email and your password\./);
  assert.equal(lookups, 0, 'no lookup with an empty field');
  // the wrong email, then the wrong password
  assert.match(await (await c.signIn('keisha-demo', 'someone@example.com')).text(), /That isn’t the shop email/);
  assert.match(await (await c.signIn('not-my-password')).text(), /That password didn’t match\. Please try again\./);
  // the right one: signed in as Keisha, clocked in, welcomed by her display name without "(demo)"
  const r = await c.signIn('keisha-demo', ' SHOP@example.com ');
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/staff/welcome');
  const welcome = await (await c.go('/staff/welcome')).text();
  assert.match(welcome, /Welcome, Keisha</);
  assert.match(welcome, /Clocked in \d/);
  assert.ok(staff.openShift(db, keisha.id), 'signing in clocked her in');
  const ev = db.prepare("SELECT * FROM events WHERE type = 'user.login'").get();
  assert.equal(ev.user_id, keisha.id, 'the action is recorded under her stable id');
  assert.match(ev.at, /^\d{4}-\d\d-\d\dT/, 'with an ISO time');
  // the password is never written into the page
  assert.doesNotMatch(await (await c.go('/staff/home')).text(), /keisha-demo/);
});

test('every active hash is tested; two matches sign nobody in', async (t) => {
  const { db, base, andre } = setup(t);
  // make Andre's hash match Keisha's password (uniqueness normally prevents this)
  db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(auth.hashPassword('keisha-demo'), andre.id);
  const hits = await auth.findByPassword(db, 'keisha-demo');
  assert.equal(hits.length, 2);
  const c = client(base);
  const html = await (await c.signIn('keisha-demo')).text();
  assert.match(html, /Please ask the owner to reset your sign-in\./);
  assert.equal((await c.go('/staff/home')).status, 302, 'nobody is signed in');
  // a deactivated person's password no longer signs in (and isn't a match)
  auth.setActive(db, andre.id, false, 'Owner');
  assert.equal((await auth.findByPassword(db, 'keisha-demo')).length, 1);
});

test('5 wrong tries on a device lock it for 5 minutes; other devices are not locked', async (t) => {
  const { base } = setup(t);
  const tablet = client(base);
  for (let i = 0; i < 4; i++) assert.match(await (await tablet.signIn('wrong-' + i)).text(), /didn’t match/);
  let html = await (await tablet.signIn('wrong-5')).text();
  assert.match(html, /Too many tries\. Please wait 5 minutes\./);
  assert.match(html, /data-wait="(29\d|300)"/, 'the Sign-in button waits about 5 minutes');
  assert.match(html, /data-signin-btn disabled/);
  // even the right password waits
  html = await (await tablet.signIn('keisha-demo')).text();
  assert.match(html, /Too many tries\. Please wait 5 minutes\./);
  // another device can still sign in
  const other = client(base);
  assert.equal((await other.signIn('keisha-demo')).status, 303);
});

test('first-time setup: a one-time code, my own name and password, used once', async (t) => {
  const { db, base, owner } = setup(t);
  const boss = client(base);
  await boss.signIn('owner-demo');
  // the owner adds a person by name and role only, and sees the code once
  let html = await (await boss.form('/owner/staff', '/owner/staff', { name: 'Shanice (demo)', job: 'cashier' })).text();
  const code = (html.match(/class="setup-code num"[^>]*>([A-Z2-9]{4}-[A-Z2-9]{4})</) || [])[1];
  const link = (html.match(/value="(http[^"]+\/staff\/setup\/[\w-]+)"/) || [])[1];
  assert.ok(code && link, 'a code and a link');
  const person = db.prepare("SELECT * FROM users WHERE name = 'Shanice (demo)'").get();
  assert.equal(person.pass_hash, '', 'no password until they choose one');
  const row = db.prepare('SELECT * FROM setup_codes WHERE user_id = ?').get(person.id);
  assert.notEqual(row.code_hash, code, 'only a hash of the code is stored');
  assert.ok(!JSON.stringify(row).includes(code.replace('-', '')) && !JSON.stringify(row).includes(link.split('/').pop()), 'neither the code nor the link token is stored');
  assert.ok(Math.abs(Date.parse(row.expires_at) - Date.now() - 48 * 3600000) < 60000, 'expires in 48 hours');

  // the new person on the counter tablet: enters the code (any case, any spacing)
  const tablet = client(base);
  let r = await tablet.form('/staff/setup', '/staff/setup/code', { code: code.toLowerCase().replace('-', ' ') });
  assert.equal(r.headers.get('location'), '/staff/setup');
  html = await (await tablet.go('/staff/setup')).text();
  assert.match(html, /Set up your sign-in/);
  assert.match(html, /value="Shanice \(demo\)"/, 'prefilled with the owner’s entry');
  const csrf = tablet.csrfFrom(html);
  const save = (fields) => tablet.post('/staff/setup', { _csrf: csrf, ...fields });
  assert.match(await (await save({ name: 'Shan', password: 'short', password2: 'short' })).text(), /Use at least 8 characters\./);
  assert.match(await (await save({ name: 'Shan', password: 'shan-pass-1', password2: 'shan-pass-2' })).text(), /Those passwords didn’t match\. Please try again\./);
  html = await (await save({ name: 'Shan', password: 'keisha-demo', password2: 'keisha-demo' })).text();
  assert.match(html, /Please choose a different password\./, 'in use: a neutral message');
  assert.doesNotMatch(html, /Keisha/, 'never says whose it is');
  r = await save({ name: 'Shan', password: 'shan-own-pass', password2: 'shan-own-pass' });
  assert.equal(r.headers.get('location'), '/staff/welcome');
  assert.match(await (await tablet.go('/staff/welcome')).text(), /Welcome, Shan</);
  const done = auth.getUser(db, person.id);
  assert.equal(done.name, 'Shan', 'the display name they chose');
  assert.equal(done.id, person.id, 'the same staff id');
  assert.match(done.pass_hash, /^\$2[aby]\$/, 'a bcrypt hash');
  // used once: the code and the link now say it has expired
  const late = client(base);
  assert.match(await (await late.form('/staff/setup', '/staff/setup/code', { code })).text(), /This setup link has expired\. Please ask the owner for a new one\./);
  assert.match(await (await late.go(link.replace(/^https?:\/\/[^/]+/, ''))).text(), /This setup link has expired\. Please ask the owner for a new one\./);
  // a code past 48 hours has expired too
  const s2 = auth.issueSetup(db, person.id, owner.name);
  db.prepare('UPDATE setup_codes SET expires_at = ? WHERE id = (SELECT MAX(id) FROM setup_codes)').run(new Date(Date.now() - 1000).toISOString());
  assert.match(await (await late.form('/staff/setup', '/staff/setup/code', { code: s2.code })).text(), /This setup link has expired/);
  // a new code replaces the old one
  const a1 = auth.issueSetup(db, person.id, owner.name), a2 = auth.issueSetup(db, person.id, owner.name);
  assert.ok(auth.findSetup(db, { code: a1.code }).expired);
  assert.ok(auth.findSetup(db, { code: a2.code }).row);
});

test('reset and deactivate from More › Staff; the owner never sees a password', async (t) => {
  const { db, base, keisha } = setup(t);
  const boss = client(base);
  await boss.signIn('owner-demo');
  const staffPage = await (await boss.go('/owner/staff')).text();
  assert.doesNotMatch(staffPage, /type="password"/, 'no password field for the owner to fill');
  assert.match(staffPage, /\[Owner to fill in: bookstore email, real staff names and roles\]/);
  const k = client(base);
  await k.signIn('keisha-demo');
  assert.equal((await k.go('/staff/home')).status, 200);
  // reset: her old password stops working at once and her session ends; a new code is issued
  const html = await (await boss.form('/owner/staff', `/owner/staff/${keisha.id}/reset`, {})).text();
  assert.match(html, /Their old password no longer works/);
  assert.match(html, /[A-Z2-9]{4}-[A-Z2-9]{4}/);
  assert.equal(auth.getUser(db, keisha.id).pass_hash, '');
  assert.equal((await k.go('/staff/home')).status, 302, 'signed out everywhere');
  assert.match(await (await client(base).signIn('keisha-demo')).text(), /didn’t match/);
  // deactivate: the password no longer signs in; the log keeps her history
  await boss.form('/owner/staff', `/owner/staff/${keisha.id}/active`, { active: '0' });
  assert.equal(auth.getUser(db, keisha.id).active, 0);
  assert.ok(db.prepare('SELECT COUNT(*) AS n FROM events WHERE user_id = ?').get(keisha.id).n > 0, 'her past actions stay');
  assert.ok(db.prepare('SELECT COUNT(*) AS n FROM shifts WHERE user_id = ?').get(keisha.id).n > 0, 'her clock-ins stay');
  // the retired screens lead to Sign in
  assert.match((await client(base).go('/staff/clock')).headers.get('location'), /^\/staff\/signin/);
  assert.match((await client(base).go('/staff/login?next=/staff/stock')).headers.get('location'), /^\/staff\/signin\?next=%2Fstaff%2Fstock/);
  assert.equal((await client(base).go('/staff/account')).status, 302);
  // the owner can change the sign-in email
  await boss.form('/owner/staff', '/owner/staff/email', { email: 'Counter@Example.com' });
  assert.equal(auth.signinEmail(db), 'counter@example.com');
});

test('My profile: change my name (the greeting follows) and my own password', async (t) => {
  const { db, base, keisha } = setup(t);
  const c = client(base);
  await c.signIn('keisha-demo');
  let r = await c.form('/staff/profile', '/staff/profile', { name: 'Keisha B', current: '', password: '', password2: '' });
  assert.equal(r.status, 303);
  assert.match(await (await c.go('/staff/home')).text(), /Good (morning|afternoon|evening), Keisha B</);
  assert.equal(auth.getUser(db, keisha.id).id, keisha.id);
  // the password rules: current, 8 characters, match, not in use (neutral)
  assert.match(await (await c.form('/staff/profile', '/staff/profile', { name: 'Keisha B', current: 'nope-nope', password: 'new-pass-1', password2: 'new-pass-1' })).text(), /current password didn’t match/);
  assert.match(await (await c.form('/staff/profile', '/staff/profile', { name: 'Keisha B', current: 'keisha-demo', password: 'short', password2: 'short' })).text(), /Use at least 8 characters\./);
  assert.match(await (await c.form('/staff/profile', '/staff/profile', { name: 'Keisha B', current: 'keisha-demo', password: 'new-pass-1', password2: 'new-pass-2' })).text(), /Those passwords didn’t match/);
  assert.match(await (await c.form('/staff/profile', '/staff/profile', { name: 'Keisha B', current: 'keisha-demo', password: 'andre-demo', password2: 'andre-demo' })).text(), /Please choose a different password\./);
  r = await c.form('/staff/profile', '/staff/profile', { name: 'Keisha B', current: 'keisha-demo', password: 'keisha-new-pass', password2: 'keisha-new-pass' });
  assert.equal(r.status, 303);
  assert.equal((await c.go('/staff/home')).status, 200, 'still signed in here');
  assert.equal((await client(base).signIn('keisha-new-pass')).status, 303);
  assert.match(await (await client(base).signIn('keisha-demo')).text(), /didn’t match/);
});

test('Switch person signs out without clocking out; signing back in says Welcome back', async (t) => {
  const { db, base, keisha } = setup(t);
  const c = client(base);
  await c.signIn('keisha-demo');
  const shift = staff.openShift(db, keisha.id);
  const r = await c.form('/staff/shift', '/staff/switch', {});
  assert.equal(r.headers.get('location'), '/staff/signin?switched=1', 'back to Sign in (a quiet 150ms fade, no Welcome)');
  assert.match(await (await c.go('/staff/signin?switched=1')).text(), /class="kiosk__panel signin is-quiet"/);
  assert.equal((await c.go('/staff/home')).status, 302, 'signed out of this device');
  assert.equal(staff.openShift(db, keisha.id).id, shift.id, 'still on shift');
  assert.equal((await c.signIn('keisha-demo')).headers.get('location'), '/staff/welcome?back=1');
  assert.match(await (await c.go('/staff/welcome?back=1')).text(), /Welcome back, Keisha[\s\S]*On shift since/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM shifts WHERE user_id = ?').get(keisha.id).n, 1, 'no second clock-in');
  // the counter person's device became the shared counter tablet: Switch person sits in the top bar
  assert.match(c.cookies(), /pbs_shared=1/);
  assert.match(await (await c.go('/staff/home')).text(), /class="switchbtn"/);
  assert.match(await (await c.go('/staff/home')).text(), /<body class="g" data-shared>/);
  // the owner on a device marked personal: no Switch person in the top bar, no auto sign-out
  const o = client(base);
  await o.signIn('owner-demo');
  await o.form('/staff/profile', '/staff/profile', { name: 'Owner' }); // leaves "shared counter tablet" unticked
  assert.match(o.cookies(), /pbs_shared=0/);
  assert.doesNotMatch(await (await o.go('/staff/home')).text(), /class="switchbtn"/);
});

test('older hashes still work once and become bcrypt; nothing is stored as plain text', async (t) => {
  const { db, base, keisha } = setup(t);
  // a scrypt hash from before this change
  const salt = crypto.randomBytes(16);
  const legacy = `scrypt$16384$8$1$${salt.toString('base64')}$${crypto.scryptSync('old-scrypt-pass', salt, 32, { N: 16384, r: 8, p: 1 }).toString('base64')}`;
  db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(legacy, keisha.id);
  const c = client(base);
  assert.equal((await c.signIn('old-scrypt-pass')).status, 303);
  assert.match(auth.getUser(db, keisha.id).pass_hash, /^\$2[aby]\$/, 'upgraded to bcrypt');
  // look through every table for any password or code in plain text
  const secrets = ['owner-demo', 'keisha-demo', 'andre-demo', 'old-scrypt-pass'];
  const s = auth.issueSetup(db, keisha.id, 'Owner');
  secrets.push(s.code, s.code.replace('-', ''), s.token);
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()) {
    const dump = JSON.stringify(db.prepare(`SELECT * FROM "${name}"`).all());
    for (const sec of secrets) assert.ok(!dump.includes(sec), `${name} holds no "${sec}"`);
  }
});
