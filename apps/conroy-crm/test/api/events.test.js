// events.* (PHASE-1-BRIEF.md §5.2 GET /api/events, §9.2; ARCHITECTURE.md §6.1): live events go only to the business
// they are about, carry ids and versions only, and an ended session loses its stream: at once when it signs out,
// within the once-a-minute check otherwise (this app checks every 400 ms so the test does not wait a minute).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { APP_ENV, signUpVerified, signIn, addPerson, cookieHeader, fixture, tenantOf, nextIp, fromIp, PASSWORD, settle } from '../helpers/flows.js';
import { openStream, putBrand, uploadLogo, fixtureFile } from '../helpers/brand.js';
import { createEventHub, MAX_STREAMS_PER_SESSION } from '../../server/events/sse.js';
import { parseEvent } from '../../server/events/listen.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV, overrides: { events: { recheckMs: 400, heartbeatMs: 1000 } } });
  su = await t.db.connect('postgres');
});
after(async () => { await su?.end(); await t?.close(); });

const one = async (sql, params) => (await su.query(sql, params)).rows[0];

test('events.never_cross_business', async () => {
  const a = await signUpVerified(t, { businessName: 'Amber Coffee' });
  const a2 = await signIn(t, a.email, PASSWORD);   // a second device of the same owner
  const b = await signUpVerified(t, { businessName: 'Indigo Salon' });
  const ta = (await tenantOf(su, a.email)).tenant_id;
  const tb = (await tenantOf(su, b.email)).tenant_id;

  const sa = await openStream(t, a.token);
  const sa2 = await openStream(t, a2.token);
  const sb = await openStream(t, b.token);
  for (const s of [sa, sa2, sb]) {
    assert.equal(s.status, 200);
    assert.equal(s.headers['content-type'], 'text/event-stream; charset=utf-8');
    assert.equal(s.headers['cache-control'], 'no-store');
    assert.equal(s.headers['x-content-type-options'], 'nosniff');
    assert.equal(s.headers['access-control-allow-origin'], undefined);
    assert.equal(s.headers['content-length'], undefined);
  }
  const ha = await sa.next('hello');
  const hb = await sb.next('hello');
  await sa2.next('hello');
  const va = (await one('SELECT brand_version FROM crm.tenants WHERE id = $1', [ta])).brand_version;
  const vb = (await one('SELECT brand_version FROM crm.tenants WHERE id = $1', [tb])).brand_version;
  assert.deepEqual(ha.data, { v: va });
  assert.deepEqual(hb.data, { v: vb });

  // A changes its colour and name: both of A's streams hear it within a moment; B hears nothing.
  const started = Date.now();
  const r = await putBrand(t, a, { name: 'Amber Coffee House', accentColor: '#b45309' });
  assert.equal(r.status, 200, r.text);
  const ea = await sa.next('brand', 2000);
  const ea2 = await sa2.next('brand', 2000);
  assert.ok(ea.at - started < 2000, `delivered in ${ea.at - started} ms`);
  assert.deepEqual(ea.data, { v: va + 1 }, 'a version only: no name, no colour');
  assert.deepEqual(ea2.data, { v: va + 1 });
  // A logo upload too.
  assert.equal((await uploadLogo(t, a, fixtureFile('logo.png'))).status, 200);
  await sa.next('brand', 2000);
  await settle(800);
  assert.deepEqual(sb.events.map((e) => e.event), ['hello'], "B's stream got nothing of A's");

  // B changes: only B hears it.
  assert.equal((await putBrand(t, b, { accentColor: '#6d28d9' })).status, 200);
  const eb = await sb.next('brand', 2000);
  assert.deepEqual(eb.data, { v: vb + 1 });
  await settle(800);
  assert.equal(sa.events.filter((e) => e.event === 'brand').length, 2, "A's stream got nothing of B's");

  // Nothing in any stream names a business, a person, a colour, a link or a logo.
  const secrets = [ta, tb, 'Amber', 'Indigo', '#b45309', '#6d28d9', a.email, b.email, r.json.brand.logoHash].filter(Boolean);
  for (const s of [sa, sa2, sb]) for (const x of secrets) assert.ok(!s.raw().includes(x), `a stream mentions ${x}`);

  // An event the database sends for B is never delivered to A, even when given straight to the hub.
  t.app.deps.events.deliver({ t: tb, e: 'brand', v: 999 });
  t.app.deps.events.deliver({ t: tb, e: 'rules' });
  await sb.next('rules', 1000);
  await settle(300);
  assert.ok(!sa.events.some((e) => e.event === 'rules' || e.data?.v === 999));

  // Payloads that are not the database's shape are dropped by the listener.
  for (const bad of ['', 'nope', '{"t":"x","e":"brand","v":1}', JSON.stringify({ t: ta, e: 'drop_tables' }), JSON.stringify({ t: ta, e: 'brand' }), JSON.stringify({ t: ta, e: 'signed_out', u: ta })]) {
    assert.equal(parseEvent(bad), null, bad);
  }
  assert.deepEqual(parseEvent(JSON.stringify({ t: ta, e: 'brand', v: 3, extra: 'x' })), { t: ta, e: 'brand', v: 3 });

  // Who may open a stream: a full session only, and at most 3 per session.
  assert.equal((await openStream(t, null)).status, 401);
  const late = await openStream(t, a.token);      // sa is the first stream of a.token; late and late2 make three
  const late2 = await openStream(t, a.token);
  assert.equal(late.status, 200);
  assert.equal(late2.status, 200);
  const fourth = await openStream(t, a.token);
  assert.equal(MAX_STREAMS_PER_SESSION, 3);
  assert.equal(fourth.status, 429, 'a fourth stream for one session is refused');
  late.close();
  await settle(200);
  const again = await openStream(t, a.token);
  assert.equal(again.status, 200, 'a closed stream gives back its place');
  for (const s of [sa, sa2, sb, late2, again]) s.close();

  // A session still waiting for its email code gets no stream.
  const fresh = await t.request('POST', '/api/signup', { json: { businessName: 'Waiting Room', ownerName: 'Wes Lee', email: `wes.${Date.now()}@ocean.test`, password: PASSWORD, country: 'JM', currency: 'JMD', timeZone: 'America/Jamaica', acceptTerms: true }, headers: fromIp(nextIp()) });
  const restricted = /__Host-crm_s=([^;]+)/.exec([].concat(fresh.headers['set-cookie']).join(';'))[1];
  assert.equal((await openStream(t, restricted)).status, 403);
});

test('events.stream_closes_on_signed_out', async () => {
  const a = await signUpVerified(t, { businessName: 'Coral Tours' });
  const ta = (await tenantOf(su, a.email)).tenant_id;
  const other = await signIn(t, a.email, PASSWORD);
  const mine = await openStream(t, a.token);
  const theirs = await openStream(t, other.token);
  await mine.next('hello');
  await theirs.next('hello');

  // 1. Signing out: that session's stream gets "signed_out" and closes at once; the other device's stays open.
  const started = Date.now();
  const out = await t.request('POST', '/api/auth/sign-out', { json: {}, cookie: cookieHeader(a.token), csrf: a.csrf });
  assert.equal(out.status, 204, out.text);
  const ev = await mine.next('signed_out', 2000);
  const closedAt = await mine.closed;
  assert.ok(closedAt - started < 2000, `closed in ${closedAt - started} ms`);
  assert.deepEqual(ev.data, {});
  await settle(500);
  assert.ok(!theirs.events.some((e) => e.event === 'signed_out'), 'the other session keeps its stream');

  // 2. The idle limit: the database ends the session at the next check (here every 400 ms; 60 s in production).
  await fixture(su, "UPDATE crm.sessions SET last_activity_at = now() - interval '2 hours' WHERE tenant_id = $1", [ta]);
  const idle = await theirs.next('signed_out', 5000);
  assert.ok(idle);
  await theirs.closed;
  const left = (await one('SELECT count(*)::int AS n FROM crm.sessions WHERE tenant_id = $1', [ta])).n;
  assert.equal(left, 0, 'the database ended it');

  // 3. A paused person (not the owner, who can never be paused): their streams close too (the page then shows "paused").
  const b = await signUpVerified(t, { businessName: 'Lime Cay Kayaks' });
  const tb = (await tenantOf(su, b.email)).tenant_id;
  const sam = await addPerson(t, tb, { fullName: 'Sam Brown' });
  const samIn = await signIn(t, sam.email, sam.password);
  const s3 = await openStream(t, samIn.token);
  const ownerStream = await openStream(t, b.token);
  await s3.next('hello');
  await ownerStream.next('hello');
  await fixture(su, "UPDATE crm.memberships SET status = 'paused', paused_at = now(), paused_reason = 'owner', paused_by = $2 WHERE tenant_id = $1 AND user_id = $3",
    [tb, (await tenantOf(su, b.email)).user_id, sam.userId]);
  const p = await Promise.race([s3.next('paused', 5000), s3.next('signed_out', 5000)]);
  assert.ok(['paused', 'signed_out'].includes(p.event));
  await s3.closed;
  await settle(500);
  assert.ok(!ownerStream.events.some((e) => e.event === 'paused' || e.event === 'signed_out'), "the owner's stream stays open");
  ownerStream.close();
  // And a stream for a cookie that no longer works is refused.
  assert.equal((await openStream(t, a.token)).status, 401);

  // The production check interval is once a minute (the brief's "within 60 s").
  const hub = createEventHub({ tx: t.app.deps.tx });
  assert.equal(hub.count(), 0);
  const src = (await import('node:fs')).readFileSync(new URL('../../server/events/sse.js', import.meta.url), 'utf8');
  assert.match(src, /recheckMs = 60_000/);
});

// Finding T2: one business could open every stream the process allows (10,000), and every other business then got
// 429 and no live changes. Now a business and an address each have a cap, and when the process is full a business
// asking for its first streams gets room from the business holding the most. (Small caps here; the real ones are
// MAX_STREAMS_PER_TENANT, MAX_STREAMS_PER_ADDRESS and 10,000.)
test('events.fair_share_streams', async () => {
  const small = await startApp({ env: APP_ENV, overrides: { events: { maxStreams: 8, maxPerTenant: 5, maxPerAddress: 3, heartbeatMs: 1000 } } });
  const opened = [];
  try {
    const open = async (who, headers = {}) => { const s = await openStream(small, who.token, { headers }); opened.push(s); if (s.status === 200) await s.next('hello'); return s; };
    const a1 = await signUpVerified(small, { businessName: 'Amber Coffee' });
    const a2 = await signIn(small, a1.email, PASSWORD);
    const b1 = await signUpVerified(small, { businessName: 'Indigo Salon' });
    const b2 = await signIn(small, b1.email, PASSWORD);
    const c1 = await signUpVerified(small, { businessName: 'Coral Books' });
    const d1 = await signUpVerified(small, { businessName: 'Delta Tyres' });
    const d2 = await signIn(small, d1.email, PASSWORD);

    // One address: 3 streams, then 429, whichever session asks; another address still gets one.
    const X = fromIp('10.123.0.9');
    const fromX = [await open(d1, X), await open(d1, X), await open(d1, X)];
    assert.deepEqual(fromX.map((s) => s.status), [200, 200, 200]);
    assert.equal((await open(d2, X)).status, 429, 'the 4th stream from one address');
    const dOther = await open(d2);
    assert.equal(dOther.status, 200);
    for (const s of [...fromX, dOther]) s.close();
    await settle(500);

    // One business: 5 streams across its sessions, then 429.
    const aStreams = [await open(a1), await open(a1), await open(a1), await open(a2), await open(a2)];
    assert.ok(aStreams.every((s) => s.status === 200));
    assert.equal((await open(a2)).status, 429, 'the 6th stream of one business');
    // Another business fills the process (8).
    const bStreams = [await open(b1), await open(b1), await open(b1)];
    assert.ok(bStreams.every((s) => s.status === 200));
    // Full: a business with no streams still gets one, by closing one of the business holding the most (A).
    const cFirst = await open(c1);
    assert.equal(cFirst.status, 200, 'room for a business that had none');
    const cSecond = await open(c1);
    assert.equal(cSecond.status, 200);
    await settle(300);
    const aClosed = (await Promise.all(aStreams.map((s) => Promise.race([s.closed.then(() => 1), settle(50).then(() => 0)])))).reduce((x, y) => x + y, 0);
    assert.equal(aClosed, 2, "two of A's streams made the room");
    // Now A 3, B 3, C 2: nobody gets more by taking from an equal share.
    assert.equal((await open(c1)).status, 429, 'C would hold as many as the most');
    assert.equal((await open(b2)).status, 429, 'B already holds as many as the most');
    assert.ok(bStreams.every((s) => s.events.every((e) => e.event !== 'signed_out')), "B's streams were left alone");
  } finally {
    for (const s of opened) s.close();
    await small.close();
  }
});
