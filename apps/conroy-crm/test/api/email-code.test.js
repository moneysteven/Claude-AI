// Emailed codes (PHASE-1-BRIEF.md §7.4, §9.2): bound to the session that asked, 10 minutes, stored as an HMAC.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../helpers/app.js';
import { sessionRef } from '../../server/auth/sessions.js';
import { APP_ENV, signUp, verify, codeFor, countTo, nextIp, fromIp, cookieHeader, fixture } from '../helpers/flows.js';

let t, su;
before(async () => {
  t = await startApp({ env: APP_ENV });
  su = await t.db.connect('postgres');
});
after(async () => { await t?.close(); });

test('email_code.limits_and_session_bound', async () => {
  const a = await signUp(t);
  const b = await signUp(t);
  const codeA = await codeFor(t, a.body.email);
  await codeFor(t, b.body.email);

  // Stored as an HMAC bound to the session that asked; the code itself is nowhere in the row.
  const { rows: [rowA] } = await su.query("SELECT c.*, row_to_json(c)::text AS j FROM crm.email_codes c JOIN crm.users u ON u.id = c.user_id WHERE u.email_norm = $1", [a.body.email.toLowerCase()]);
  assert.equal(rowA.session_ref, sessionRef(a.token));
  assert.equal(rowA.code_hmac.length, 32);
  assert.ok(!rowA.j.includes(codeA), 'no plain code');
  const life = (rowA.expires_at - rowA.created_at) / 60_000;
  assert.ok(life > 9.9 && life <= 10.01, `10 minutes (${life})`);

  // Another session cannot use it (and the try counts against that session's own code only).
  const cross = await verify(t, b.token, b.csrf, codeA);
  assert.equal(cross.status, 400);
  const { rows: [after1] } = await su.query('SELECT attempts FROM crm.email_codes WHERE id = $1', [rowA.id]);
  assert.equal(after1.attempts, 0, "A's code was not touched");

  // After 10 minutes the right code no longer works.
  await fixture(su, "UPDATE crm.email_codes SET expires_at = now() - interval '1 second' WHERE id = $1", [rowA.id]);
  const late = await verify(t, a.token, a.csrf, codeA);
  assert.equal(late.status, 400);
  assert.equal(late.json.message, 'Please send a new code.');

  // A new code replaces it, and works in its own session only.
  const before = await countTo(t, a.body.email);
  const resend = await t.request('POST', '/api/signup/resend-code', { json: {}, cookie: cookieHeader(a.token), csrf: a.csrf, headers: fromIp(nextIp()) });
  assert.equal(resend.status, 202);
  const fresh = await codeFor(t, a.body.email, before);
  const { rows } = await su.query('SELECT id FROM crm.email_codes WHERE user_id = $1', [rowA.user_id]);
  assert.equal(rows.length, 1, 'one code at a time');
  if (fresh !== codeA) assert.equal((await verify(t, a.token, a.csrf, codeA)).status, 400, 'the old code stays dead');
  assert.equal((await verify(t, b.token, b.csrf, fresh)).status, 400, 'not in another session');
  assert.equal((await verify(t, a.token, a.csrf, fresh)).status, 200);
});
