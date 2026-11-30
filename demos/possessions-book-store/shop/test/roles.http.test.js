// Over HTTP: each role lands on its own tool, can't open other departments' pages, and the
// counter sale and return flows work end to end with the CSRF check in place.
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

const cfg = { ...baseCfg, paymentProvider: 'test', production: false, storePaymentMethods: ['Cash', 'Card'], mail: { ...baseCfg.mail, host: '' } };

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
  // everyone signs in with the shop email and their own password
  const login = async (username) => {
    const page = await (await go('/staff/signin')).text();
    return post('/staff/signin', { _csrf: csrfFrom(page), email: 'shop@example.com', password: pw(username) });
  };
  return { go, post, csrfFrom, login };
}

const JOBS = ['manager', 'cashier', 'inventory', 'purchasing', 'service', 'fulfillment', 'finance', 'hr'];
const uname = (j) => (j === 'hr' ? 'hrdesk' : j); // usernames are at least 3 characters
const pw = (username) => `pass-word-${username}`; // passwords are unique: the password says who it is

async function setup(t) {
  const db = openDb(':memory:');
  auth.setSetting(db, 'signin_email', 'shop@example.com');
  auth.createUser(db, { username: 'owner', name: 'Owner', role: 'owner', password: pw('owner') });
  for (const j of JOBS) {
    auth.createUser(db, { username: uname(j), name: j.toUpperCase(), role: 'staff', password: pw(uname(j)) });
    db.prepare('UPDATE users SET duty = ? WHERE username = ?').run(j, uname(j));
  }
  catalog.createProduct(db, { name: 'Sunsong 1', category: 'Literature & Set Texts', subject: 'English', level: 'Grades 7–9', isbn: '9780175664114', price_cents: 150000, qty: 6, active: 1 }, 'test');
  const app = createApp({ db, cfg });
  const server = app.listen(0);
  t.after(() => server.close());
  return { db, base: `http://127.0.0.1:${server.address().port}` };
}

test('each role starts on its own tool and is kept out of other departments', async (t) => {
  const { base } = await setup(t);
  const landing = { owner: '/staff/home', manager: '/staff/home', cashier: '/staff/home', fulfillment: '/staff/home', inventory: '/staff/home', purchasing: '/staff/home', service: '/staff/home', finance: '/staff/home', hr: '/staff/home' };
  // [page, roles allowed in] (the owner is allowed everywhere)
  const pages = [
    ['/staff/checkout', ['manager', 'cashier', 'fulfillment']],
    ['/staff', ['manager', 'cashier', 'fulfillment']],
    ['/staff/inventory/reorder', ['manager', 'inventory', 'purchasing']],
    ['/staff/team', ['manager', 'hr']],
    ['/staff/inventory/adjust', ['manager', 'inventory']],
    ['/staff/purchasing', ['manager', 'purchasing']],
    ['/staff/inquiries', ['manager', 'service', 'cashier', 'fulfillment']],
    ['/staff/finance', ['finance']],
    ['/staff/people', ['manager', 'hr']],
    ['/owner/staff', []],
    ['/owner/products', []],
  ];
  for (const who of ['owner', ...JOBS]) {
    const c = client(base);
    const r = await c.login(uname(who));
    assert.match(r.headers.get('location'), /^\/staff\/welcome/, `${who} is welcomed`);
    assert.match(await (await c.go(r.headers.get('location'))).text(), new RegExp(`data-to="${landing[who]}"`), `${who} then lands on ${landing[who]}`);
    for (const [page, ok] of pages) {
      const st = (await c.go(page)).status;
      assert.equal(st, who === 'owner' || ok.includes(who) ? 200 : 403, `${who} → ${page}`);
    }
    // everyone has their own Home, shift page, More, Look up and the search
    for (const own of ['/staff/home', '/staff/shift', '/staff/more', '/staff/lookup?q=sun', '/staff/search?q=sun', '/staff/search.json?q=sun']) assert.equal((await c.go(own)).status, 200, `${who} → ${own}`);
  }
  // signed out: sent to Sign in
  const anon = client(base);
  for (const page of ['/staff/checkout', '/staff/finance', '/staff/inventory/search.json?q=a', '/staff/checkout/customers.json?q=a']) {
    assert.match((await anon.go(page)).headers.get('location') || '', /^\/staff\/signin\?next=/, page);
  }
});

test('a counter sale and a return over HTTP', async (t) => {
  const { db, base } = await setup(t);
  const [book] = catalog.listProducts(db);
  const cashier = client(base);
  await cashier.login('cashier');
  const page = await (await cashier.go('/staff/checkout')).text();
  const token = cashier.csrfFrom(page);
  // no token, no sale
  assert.equal((await cashier.post('/staff/checkout', { cart: JSON.stringify([{ id: book.id, qty: 1 }]), method: 'Cash' })).status, 403);
  // a price sent by the browser is ignored; the database price is used
  let r = await cashier.post('/staff/checkout', { _csrf: token, cart: JSON.stringify([{ id: book.id, qty: 2, price: 1 }]), method: 'Cash', tendered: '5000' });
  assert.equal(r.status, 303);
  const id = new URL(r.headers.get('location'), base).searchParams.get('done');
  const sale = orders.getOrder(db, id);
  assert.equal(sale.total_cents, 300000);
  assert.equal(sale.tendered_cents, 500000);
  assert.equal(catalog.getProduct(db, book.id).qty, 4);
  assert.match(await (await cashier.go(`/staff/checkout?done=${id}`)).text(), /Give <b class="num">J\$2,000<\/b> change/);
  assert.match(await (await cashier.go(`/staff/orders/${id}/receipt`)).text(), /Change/);
  // the cashier can't refund on their own: the return waits for the manager
  r = await cashier.post('/staff/returns', { _csrf: token, order_id: id, line: '0', qty: '1', restock: '1', reason: 'Wrong grade', method: 'Cash' });
  assert.equal(r.status, 303);
  const ret = db.prepare('SELECT * FROM returns ORDER BY id DESC LIMIT 1').get();
  assert.equal(ret.status, 'requested');
  assert.equal(catalog.getProduct(db, book.id).qty, 4);
  assert.equal((await cashier.post(`/staff/returns/${ret.id}/decide`, { _csrf: token, decision: 'approve' })).status, 403);
  const mgr = client(base);
  await mgr.login('manager');
  const mtoken = mgr.csrfFrom(await (await mgr.go(`/staff/returns/${ret.id}`)).text());
  r = await mgr.post(`/staff/returns/${ret.id}/decide`, { _csrf: mtoken, decision: 'approve' });
  assert.equal(r.status, 303);
  assert.equal(db.prepare('SELECT status FROM returns WHERE id = ?').get(ret.id).status, 'done');
  assert.equal(catalog.getProduct(db, book.id).qty, 5);
  // the scanned ISBN finds the book for the checkout
  const found = await (await cashier.go('/staff/inventory/search.json?q=978-0-17-566411-4')).json();
  assert.equal(found[0].id, book.id);
  assert.equal(found[0].exact, true);
});
