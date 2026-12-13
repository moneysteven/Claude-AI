// db/assert.js and crm_log.check_assertion agree byte for byte (PHASE-1-BRIEF.md §9.1).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { testDatabase } from '../helpers/cluster.js';
import { createAssert, sign, assertionMessage, unixMinute, PURPOSES } from '../../server/db/assert.js';

let db, auth;
before(async () => {
  db = await testDatabase();
  auth = await db.connect('postgres');   // check_assertion is for crm_auth only; the test calls it as that role
});
after(async () => { await db?.close(); });

test('assert.format_matches_database', async () => {
  const key = db.key;
  assert.equal(assertionMessage('signup', 'x|y', 123, 456), 'signup|x|y|123|456');
  assert.deepEqual(sign(key, 'signup', 'p', 1, 2), createHmac('sha256', key).update('signup|p|1|2').digest());
  const assertion = createAssert(key);
  await auth.query('BEGIN');
  await auth.query('SET LOCAL ROLE crm_auth');
  const check = async (purpose, payload, minute, mac) =>
    (await auth.query('SELECT crm_log.check_assertion($1, $2, $3, $4) AS ok', [purpose, payload, minute, mac])).rows[0].ok;
  for (const purpose of PURPOSES) {
    for (const payload of ['11111111-1111-4111-8111-111111111111', 'a|b|c', 'ünïcödé|é', '-|-|-']) {
      const [minute, mac] = assertion(auth, purpose, payload);
      assert.equal(await check(purpose, payload, minute, mac), true, `${purpose} ${payload}`);
      assert.equal(await check(purpose, `${payload}x`, minute, mac), false, 'another payload');
      if (purpose !== 'job') assert.equal(await check('job', payload, minute, mac), false, 'another purpose');
    }
  }
  const [m, mac] = assertion(auth, 'signin', 'ann@ocean.test');
  // The window is 2 minutes either way; these offsets stay on their side even if a minute ticks over mid-test.
  const at = (min) => check('signin', 'ann@ocean.test', min, sign(key, 'signin', 'ann@ocean.test', auth.processID, min));
  assert.equal(await at(m - 1), true, 'a minute old is fine');
  assert.equal(await at(m + 1), true, 'a minute ahead is fine');
  assert.equal(await at(m - 4), false, '4 minutes old is refused');
  assert.equal(await at(m + 4), false, '4 minutes ahead is refused');
  assert.equal(await check('signin', 'ann@ocean.test', m, sign(key, 'signin', 'ann@ocean.test', auth.processID + 1, m)), false, 'another connection');
  assert.equal(await check('signin', 'ann@ocean.test', m, sign(randomBytes(32), 'signin', 'ann@ocean.test', auth.processID, m)), false, 'another key');
  assert.equal(await check('signin', 'ann@ocean.test', m, mac.subarray(0, 31)), false, 'a short MAC');
  await auth.query('ROLLBACK');
  assert.equal(unixMinute(Date.UTC(2026, 0, 1)), Date.UTC(2026, 0, 1) / 60000);
  assert.throws(() => assertion(auth, 'nope', 'x'), /purpose/);
  assert.throws(() => assertion(auth, 'signup', 'a\nb'), /payload/);
  assert.throws(() => assertion(auth, 'signup', ''), /payload/);
  assert.throws(() => createAssert(randomBytes(16)), /32 bytes/);
});
