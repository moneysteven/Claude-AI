// The mail webhook, the mail sender's retries and the hourly clean-up (PHASE-1-BRIEF.md §3, §5.1, §7.11).
//   mail.webhook_suppresses_bounces     the provider's notices need its secret (else 401 and a platform line); a hard
//                                       bounce or a complaint suppresses the address (stored as a keyed hash only),
//                                       and the mail sender never writes to it again; anything else is acknowledged
//   mail.sender_retries_then_gives_up   a provider that fails: the email waits and is tried again later; after the
//                                       6th try it is marked failed and its body wiped
//   jobs.cleanup_removes_what_expired   sessions past their limits, expired remembered devices, logo files a day out
//                                       of date (file and row) and day-old rate counters go; what is current stays.
//                                       (Expired codes, grants and links are not here: schema.sql gives a job context
//                                       no way to read them, see server/jobs/cleanup.js.)
//   jobs.no_leader_alert                another login holding the job leader's lock (finding T5) is a platform alert
//                                       once it has lasted the alert time; a real leader is not; the lock coming
//                                       free lets an instance lead again
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { startApp } from '../helpers/app.js';
import { testDatabase } from '../helpers/cluster.js';
import { LEADER_LOCK } from '../../server/jobs/scheduler.js';
import { createOutboxMailer } from '../../server/ports/mailer/outbox.js';
import { createCleanupJob } from '../../server/jobs/cleanup.js';
import { emailHmac, MAX_TRIES } from '../../server/jobs/mail-sender.js';
import { uploadLogo } from '../helpers/brand.js';
import { writePng, pattern } from '../helpers/png.js';
import { emailsTo } from '../helpers/outbox.js';
import { APP_ENV, signUp, signUpVerified, signIn, session, tenantOf, fixture, nextIp, fromIp, PASSWORD, settle } from '../helpers/flows.js';

const SECRET = `provider-webhook-shared-${randomBytes(12).toString('hex')}`;
let t, su, real;
// The outbox, except that the "provider" refuses any address starting with "down.".
const mailer = {
  async deliver(msg) {
    if (/^down\./.test(msg.to)) throw new Error('the provider did not answer');
    return real.deliver(msg);
  },
};

before(async () => {
  t = await startApp({ env: { ...APP_ENV, MAIL_WEBHOOK_SECRET: SECRET }, overrides: { mailer } });
  real = createOutboxMailer({ dir: t.outboxDir });
  su = await t.db.connect('postgres');
});
after(async () => { await su?.end(); await t?.close(); });

const one = async (sql, params) => (await su.query(sql, params)).rows[0];
const basic = (secret) => `Basic ${Buffer.from(`provider:${secret}`).toString('base64')}`;
const hook = (note, secret = SECRET) => t.request('POST', '/webhooks/mail', {
  body: typeof note === 'string' ? note : JSON.stringify(note), site: null,
  headers: { 'Content-Type': 'application/json', ...(secret === null ? {} : { Authorization: basic(secret) }), ...fromIp(nextIp()) },
});
const platform = async (event) => (await su.query('SELECT detail FROM crm.platform_log WHERE event = $1 ORDER BY id', [event])).rows.map((r) => r.detail);
const suppressed = async (email) => !!(await one('SELECT 1 AS x FROM crm.email_suppressions WHERE email_hmac = $1', [emailHmac(t.app.deps.config.secrets.hmacKey, email)]));
async function outboxRow(email, kind = 'email_code') {
  const { tenant_id: tenantId, user_id: userId } = await tenantOf(su, email);
  return one('SELECT id, status, attempts, next_attempt_at, error_plain, body_enc FROM crm.email_outbox WHERE tenant_id = $1 AND to_user_id = $2 AND kind = $3 ORDER BY created_at DESC LIMIT 1', [tenantId, userId, kind]);
}
async function waitFor(fn, ms = 8000) {
  const until = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > until) throw new Error('timed out waiting');
    await settle(50);
  }
}

test('mail.webhook_suppresses_bounces', async () => {
  const bounced = `bounced.${randomBytes(4).toString('hex')}@kites.test`;
  const complained = `complained.${randomBytes(4).toString('hex')}@kites.test`;
  const soft = `soft.${randomBytes(4).toString('hex')}@kites.test`;

  // Without the provider's secret, or with a wrong one: refused, nothing stored, one platform line each.
  const badBefore = (await platform('mail.webhook_bad_signature')).length;
  for (const secret of [null, 'not-the-provider-secret-at-all']) {
    const r = await hook({ RecordType: 'Bounce', Type: 'HardBounce', Email: bounced }, secret);
    assert.equal(r.status, 401);
    assert.deepEqual(Object.keys(r.json).sort(), ['error', 'message', 'requestId']);
  }
  assert.equal(await suppressed(bounced), false);
  assert.equal((await platform('mail.webhook_bad_signature')).length, badBefore + 2);

  // A hard bounce and a spam complaint suppress; a soft bounce, an unknown kind or no address are acknowledged only.
  assert.equal((await hook({ RecordType: 'Bounce', Type: 'HardBounce', Email: ` ${bounced.toUpperCase()} ` })).status, 200);
  assert.equal((await hook({ RecordType: 'SpamComplaint', Email: complained })).status, 200);
  assert.equal((await hook({ RecordType: 'Bounce', Type: 'SoftBounce', Email: soft })).status, 200);
  assert.equal((await hook({ RecordType: 'Delivery', Email: soft })).status, 200);
  assert.equal((await hook({ RecordType: 'Bounce', Type: 'HardBounce' })).status, 200);
  assert.equal((await hook('{"RecordType": ')).status, 400);
  assert.equal(await suppressed(bounced), true);
  assert.equal(await suppressed(complained), true);
  assert.equal(await suppressed(soft), false);
  // The same notice twice keeps one row.
  assert.equal((await hook({ RecordType: 'Bounce', Type: 'HardBounce', Email: bounced })).status, 200);
  assert.equal(Number((await one('SELECT count(*) AS n FROM crm.email_suppressions WHERE email_hmac = $1', [emailHmac(t.app.deps.config.secrets.hmacKey, bounced)])).n), 1);
  // Only keyed hashes are kept: the address is in neither table.
  const lines = await platform('mail.suppressed');
  assert.ok(lines.length >= 2);
  const kept = JSON.stringify([lines, (await su.query('SELECT * FROM crm.email_suppressions')).rows]);
  assert.ok(!kept.includes(bounced) && !kept.includes('bounced.'), 'no address stored');
  assert.deepEqual([...new Set(lines.map((l) => l.reason))].sort(), ['bounce', 'complaint']);

  // A sign-up from the bounced address: the code email is marked suppressed and never written.
  const s = await signUp(t, { email: bounced });
  assert.equal(s.res.status, 202);
  const row = await waitFor(async () => { const r = await outboxRow(bounced); return r && r.status !== 'queued' && r.status !== 'sending' ? r : null; });
  assert.equal(row.status, 'suppressed');
  assert.equal(row.body_enc, null, 'the body is wiped');
  assert.equal((await emailsTo(t.outboxDir, bounced)).length, 0);
});

test('mail.sender_retries_then_gives_up', async () => {
  const down = `down.${randomBytes(4).toString('hex')}@kites.test`;
  const s = await signUp(t, { email: down });
  assert.equal(s.res.status, 202);
  // The first try fails: the email waits about a minute and keeps its body for the next try.
  const first = await waitFor(async () => { const r = await outboxRow(down); return r && r.attempts >= 1 && r.status === 'queued' ? r : null; });
  assert.equal(first.attempts, 1);
  assert.ok(first.body_enc, 'kept for the next try');
  assert.match(first.error_plain, /did not answer/);
  const wait = (first.next_attempt_at - Date.now()) / 1000;
  assert.ok(wait > 30 && wait <= 61, `tried again in about a minute (${wait} s)`);
  // A row left "sending" by an instance that stopped goes back in the queue, then fails again.
  await fixture(su, "UPDATE crm.email_outbox SET status = 'sending', next_attempt_at = now() - interval '11 minutes' WHERE id = $1", [first.id]);
  await t.app.deps.jobs.kick('mail', (await tenantOf(su, down)).tenant_id);
  const second = await outboxRow(down);
  assert.equal(second.status, 'queued');
  assert.equal(second.attempts, 2);
  // The 6th failure is final: marked failed, body wiped.
  await fixture(su, 'UPDATE crm.email_outbox SET attempts = $2, next_attempt_at = now() WHERE id = $1', [first.id, MAX_TRIES - 1]);
  await t.app.deps.jobs.kick('mail', (await tenantOf(su, down)).tenant_id);
  const last = await outboxRow(down);
  assert.equal(last.status, 'failed');
  assert.equal(last.attempts, MAX_TRIES);
  assert.equal(last.body_enc, null);
  assert.equal((await emailsTo(t.outboxDir, down)).length, 0);
});

test('jobs.cleanup_removes_what_expired', async () => {
  const a = await signUpVerified(t, { businessName: 'Bath Fountain Spa' });
  const { tenant_id: tenantId } = await tenantOf(su, a.email);
  const keep = await signIn(t, a.email, PASSWORD);
  const idle = await signIn(t, a.email, PASSWORD);
  const old = await signIn(t, a.email, PASSWORD);
  for (const x of [keep, idle, old]) assert.equal(x.res.status, 200);
  const hashOf = "sha256(convert_to($1, 'UTF8'))";
  await fixture(su, `UPDATE crm.sessions SET last_activity_at = now() - interval '31 minutes' WHERE token_hash = ${hashOf}`, [idle.token]);
  await fixture(su, `UPDATE crm.sessions SET absolute_expires_at = now() - interval '1 second' WHERE token_hash = ${hashOf}`, [old.token]);

  // A remembered device past its 180 days.
  assert.ok(Number((await one('SELECT count(*) AS n FROM crm.trusted_devices WHERE tenant_id = $1', [tenantId])).n) > 0, 'remembered devices');
  await fixture(su, 'UPDATE crm.trusted_devices SET expires_at = now() - interval \'1 second\' WHERE tenant_id = $1', [tenantId]);

  // Logos: an old one replaced more than a day ago (its five files go), the current one (stays).
  assert.equal((await uploadLogo(t, a, writePng(pattern(90, 45, { seed: 21 }), 90, 45))).status, 200);
  const oldHash = (await one('SELECT logo_hash FROM crm.tenants WHERE id = $1', [tenantId])).logo_hash;
  assert.equal((await uploadLogo(t, a, writePng(pattern(90, 45, { seed: 22 }), 90, 45))).status, 200);
  const newHash = (await one('SELECT logo_hash FROM crm.tenants WHERE id = $1', [tenantId])).logo_hash;
  assert.notEqual(oldHash, newHash);
  await fixture(su, "UPDATE crm.files SET created_at = now() - interval '25 hours' WHERE tenant_id = $1 AND purpose = 'logo'", [tenantId]);
  const files = async (hash) => (await su.query("SELECT key FROM crm.files WHERE tenant_id = $1 AND purpose = 'logo' AND key LIKE $2", [tenantId, `%/${hash}-%`])).rows.map((r) => r.key);
  const oldKeys = await files(oldHash);
  assert.equal(oldKeys.length, 5);
  const store = t.app.deps.store;
  assert.ok(await store.get({ tenantId }, oldKeys[0]), 'the old file is in the store');

  // Rate counters: one a day out of date, one current.
  const oldKey = randomBytes(32), newKey = randomBytes(32);
  await fixture(su, `INSERT INTO crm.rate_counters (key, window_start, count) VALUES
    ($1, now() - interval '2 days', 3), ($2, now(), 3)`, [oldKey, newKey]);

  const warnings = [];
  const job = createCleanupJob({ tx: t.app.deps.tx, pools: t.app.deps.pools, store, logger: { warn: (m, d) => warnings.push([m, d]) } });
  assert.equal(await job.run(), true);
  assert.deepEqual(warnings, []);

  const sessionAlive = async (token) => !!(await one(`SELECT 1 AS x FROM crm.sessions WHERE token_hash = ${hashOf}`, [token]));
  assert.equal(await sessionAlive(keep.token), true);
  assert.equal(await sessionAlive(a.token), true);
  assert.equal(await sessionAlive(idle.token), false, 'idle past 30 minutes');
  assert.equal(await sessionAlive(old.token), false, 'past 12 hours');
  assert.equal((await session(t, keep.token)).status, 200);
  assert.equal(Number((await one('SELECT count(*) AS n FROM crm.trusted_devices WHERE tenant_id = $1', [tenantId])).n), 0);
  assert.deepEqual(await files(oldHash), [], 'the old logo rows went');
  assert.equal((await files(newHash)).length, 5, 'the current logo stays');
  assert.equal(await store.get({ tenantId }, oldKeys[0]), null, 'the old file left the store');
  assert.ok(await store.get({ tenantId }, (await files(newHash))[0]));
  const counters = (await su.query('SELECT key FROM crm.rate_counters WHERE key = ANY($1::bytea[])', [[oldKey, newKey]])).rows;
  assert.deepEqual(counters.map((c) => c.key.toString('hex')), [newKey.toString('hex')], 'only the current counter stays');
  // A single business can be cleaned on its own too.
  assert.equal(await job.run(tenantId), undefined);
});

test('jobs.no_leader_alert', async () => {
  const quick = { scheduler: { retryLeadMs: 50, noLeaderAlertMs: 300 } };
  const said = (app, text) => app.logs.some((l) => JSON.stringify(l).includes(text));
  const waitFor = async (fn, ms = 5000) => { const end = Date.now() + ms; while (!(await fn())) { if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 25)); } return true; };

  // A second instance next to a real leader: no alert.
  const beside = await startApp({ db: t.db, overrides: quick });
  try {
    await new Promise((r) => setTimeout(r, 700));
    assert.equal(beside.app.deps.jobs.leading, false, 'the first instance leads');
    assert.equal(said(beside, 'no job leader'), false, 'a crm_jobs leader is fine');
  } finally { await beside.close(); }

  // The web login takes the lock first and holds it.
  const db = await testDatabase();
  const squatter = await db.connect('crm_app');
  try {
    assert.equal((await squatter.query('SELECT pg_try_advisory_lock($1) AS ok', [LEADER_LOCK])).rows[0].ok, true);
    const lone = await startApp({ db, overrides: quick });
    try {
      assert.ok(await waitFor(() => said(lone, 'platform alert: no job leader')), 'the alert is raised');
      const line = lone.logs.find((l) => JSON.stringify(l).includes('no job leader'));
      assert.equal(line.level, 'error');
      assert.equal(line.holder, 'crm_app');
      const su2 = await db.connect('postgres');
      try {
        const { rows } = await su2.query("SELECT detail FROM crm.platform_log WHERE event = 'jobs.no_leader'");
        assert.ok(rows.length >= 1 && rows[0].detail.holder === 'crm_app', JSON.stringify(rows));
      } finally { await su2.end(); }
      assert.equal(lone.app.deps.jobs.leading, false);
      await squatter.query('SELECT pg_advisory_unlock($1)', [LEADER_LOCK]);
      assert.ok(await waitFor(() => lone.app.deps.jobs.leading), 'an instance leads once the lock is free');
    } finally { await lone.close(); }
  } finally { await db.close(); }
});
