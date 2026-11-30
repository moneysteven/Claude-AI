// The whole journey over HTTP: checkout, test payment, staff bag and hand over, owner-only pages.
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret-test-secret-test-secret';
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || '4'; // quick hashes for tests
const test = require('node:test');
const assert = require('node:assert/strict');
const baseCfg = require('../lib/config');
const { openDb } = require('../lib/db');
const auth = require('../lib/auth');
const catalog = require('../lib/catalog');
const orders = require('../lib/orders');
const { createApp } = require('../server');

const cfg = { ...baseCfg, paymentProvider: 'test', production: false, mail: { ...baseCfg.mail, host: '' } };

// a tiny browser: keeps cookies, reads the CSRF token from pages
function client(base) {
  let cookie = '';
  const go = async (path, opts = {}) => {
    const res = await fetch(base + path, { redirect: 'manual', ...opts, headers: { ...(opts.headers || {}), cookie } });
    const set = res.headers.getSetCookie();
    if (set.length) {
      const jar = new Map(cookie.split('; ').filter(Boolean).map((c) => c.split(/=(.*)/s).slice(0, 2)));
      for (const c of set) { const [kv] = c.split(';'); const [k, v] = kv.split(/=(.*)/s); jar.set(k, v); }
      cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    return res;
  };
  const csrfFrom = (html) => (html.match(/name="_csrf" value="([^"]+)"/) || [])[1];
  const post = (path, fields) => go(path, { method: 'POST', body: new URLSearchParams(fields), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  // the shop email and this person's own password
  const signIn = async (password, email = 'shop@example.com') => {
    const page = await (await go('/staff/signin')).text();
    return post('/staff/signin', { _csrf: csrfFrom(page), email, password });
  };
  return { go, post, csrfFrom, signIn };
}

test('order online, pay, bag, hand over', async (t) => {
  const db = openDb(':memory:');
  auth.setSetting(db, 'signin_email', 'shop@example.com');
  auth.createUser(db, { username: 'owner', name: 'Owner', role: 'owner', password: 'owner-password-1' });
  auth.createUser(db, { username: 'kerry', name: 'Kerry', role: 'staff', password: 'staff-password-1' });
  catalog.createProduct(db, { name: 'Maths textbook', category: 'School Textbooks', subject: 'Mathematics', level: 'Grades 7–9', price_cents: 250000, qty: 5, active: 1 }, 'test');
  const [maths] = catalog.listProducts(db);
  const app = createApp({ db, cfg });
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  // ---- the website shows live stock with prices and the shop flag
  const parent = client(base);
  const home = await (await parent.go('/')).text();
  assert.match(home, /"shop":true/);
  assert.match(home, /"price":250000/);

  // ---- checkout: no CSRF token -> refused
  assert.equal((await parent.post('/checkout', { id: maths.id, qty: '1', name: 'A', phone: '8765550100' })).status, 403);
  const page = await (await parent.go(`/checkout?items=${maths.id}`)).text();
  const token = parent.csrfFrom(page);
  // asking for more than exists is refused, nothing held
  let r = await parent.post('/checkout', { _csrf: token, id: maths.id, qty: '9', name: 'Tamara Brown', phone: '876 555 0142' });
  assert.equal(r.status, 409);
  assert.match(await r.text(), /only 5 left/);
  assert.equal(catalog.getProduct(db, maths.id).qty, 5);
  // a price sent from the browser is ignored
  r = await parent.post('/checkout', { _csrf: token, id: maths.id, qty: '2', price: '1', name: 'Tamara Brown', phone: '876 555 0142' });
  assert.equal(r.status, 303);
  const payUrl = r.headers.get('location');
  assert.match(payUrl, /^\/pay\/test\//);
  const order = db.prepare('SELECT * FROM orders').get();
  assert.equal(order.total_cents, 500000);
  assert.equal(catalog.getProduct(db, maths.id).qty, 3, 'held while paying');

  // ---- pay (test mode)
  r = await parent.post(payUrl.split('?')[0], { _csrf: token, t: order.token, action: 'pay' });
  assert.equal(r.status, 303);
  const orderPage = await (await parent.go(r.headers.get('location'))).text();
  assert.match(orderPage, new RegExp(order.code));
  assert.match(orderPage, /Payment received/);
  assert.equal((await parent.go(`/order/${order.id}`)).status, 404, 'no token, no order');

  // ---- staff: New -> Preparing -> Ready (every item ticked) -> hand over with the pickup code
  const staff = client(base);
  r = await staff.signIn('wrong-password');
  assert.match(await r.text(), /That password didn’t match\. Please try again\./);
  r = await staff.signIn('staff-password-1');
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/staff/welcome', 'signing in clocks in and says welcome');
  assert.match(await (await staff.go('/staff/welcome')).text(), /Welcome, Kerry[\s\S]*data-to="\/staff\/home"|data-to="\/staff\/home"[\s\S]*Welcome, Kerry/, 'then everyone starts on their own Home');
  const board = await (await staff.go('/staff')).text();
  assert.match(board, /Tamara B\./, 'first name and last initial on the board');
  assert.match(board, /Start preparing/);
  const st = staff.csrfFrom(board);
  r = await staff.post(`/staff/orders/${order.id}/prepare`, { _csrf: st, from: 'board' });
  assert.equal(r.status, 303);
  assert.ok(orders.getOrder(db, order.id).preparing_at, 'now Preparing');
  assert.equal(orders.getOrder(db, order.id).status, 'paid', 'still paid while it is prepared');
  await staff.post(`/staff/orders/${order.id}/ready`, { _csrf: st });
  assert.equal(orders.getOrder(db, order.id).status, 'paid', 'not ready without ticks');
  await staff.post(`/staff/orders/${order.id}/ready`, { _csrf: st, packed: '0' });
  assert.equal(orders.getOrder(db, order.id).status, 'ready');

  // "Check code" says yes or no and changes nothing; the hand-over checks the code again
  assert.equal((await (await staff.go(`/staff/orders/${order.id}/check.json?code=AAA-AAA`)).json()).ok, false);
  assert.equal((await (await staff.go(`/staff/orders/${order.id}/check.json?code=${order.code.toLowerCase()}`)).json()).ok, true);
  assert.equal(orders.getOrder(db, order.id).status, 'ready', 'checking a code hands nothing over');
  await staff.post(`/staff/orders/${order.id}/collect`, { _csrf: st, code: 'AAA-AAA' });
  assert.equal(orders.getOrder(db, order.id).status, 'ready', 'wrong code');
  // the pickup screen finds the order by its code (typed any way) and shows it in place
  r = await staff.go(`/staff/pickup?code=${order.code.replace('-', '').toLowerCase()}`);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Hand over to Tamara/);
  r = await staff.post(`/staff/orders/${order.id}/collect`, { _csrf: st, code: order.code, from: 'pickup' });
  assert.equal(r.headers.get('location'), `/staff/pickup?done=${order.id}`);
  assert.match(await (await staff.go(r.headers.get('location'))).text(), /Handed over at \d/);
  const done = orders.getOrder(db, order.id);
  assert.equal(done.status, 'collected');
  assert.equal(done.collected_by, 'Kerry');
  r = await staff.post(`/staff/orders/${order.id}/collect`, { _csrf: st, code: order.code });
  assert.equal(orders.getOrder(db, order.id).collected_at, done.collected_at, 'never handed over twice');

  // ---- staff can't open owner pages; the owner can, and gets a spreadsheet
  assert.equal((await staff.go('/owner')).status, 403);
  const owner = client(base);
  await owner.signIn('owner-password-1');
  assert.equal((await owner.go('/owner')).headers.get('location'), '/staff/finance'); // the money overview now lives in Finance
  const overview = await (await owner.go('/staff/finance')).text();
  assert.match(overview, /J\$5,000(?![.\d])/);
  assert.equal((await staff.go('/staff/finance')).status, 403);
  const csv = await (await owner.go('/owner/orders?range=30&format=csv')).text();
  assert.match(csv, /Tamara Brown/);
  assert.match(csv, /5000\.00/);
  assert.match(csv, /Kerry/);
});

test('spreadsheet cells can’t smuggle in formulas', async (t) => {
  const db = openDb(':memory:');
  auth.setSetting(db, 'signin_email', 'shop@example.com');
  auth.createUser(db, { username: 'owner', name: 'Owner', role: 'owner', password: 'owner-password-1' });
  catalog.createProduct(db, { name: 'Pen', category: 'Stationery', subject: '', level: 'All levels', price_cents: 5000, qty: 5, active: 1 }, 'test');
  const [pen] = catalog.listProducts(db);
  orders.createOrder(db, cfg, { lines: [{ id: pen.id, qty: 1 }], customer: { name: '=HYPERLINK("x")', phone: '18765550100', email: '' } });
  const app = createApp({ db, cfg });
  const server = app.listen(0);
  t.after(() => server.close());
  const owner = client(`http://127.0.0.1:${server.address().port}`);
  await owner.signIn('owner-password-1');
  const csv = await (await owner.go('/owner/orders?range=all&format=csv')).text();
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
});
