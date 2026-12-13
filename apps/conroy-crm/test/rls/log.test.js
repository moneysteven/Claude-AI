// Database attacks, part 6 (PHASE-1-BRIEF.md §9.3): the security log. Ported from rls-proof.js sections 7, 21, 22,
// 23 (the parts that change nothing cluster-wide; the tripwire is in tripwire.test.js on a cluster of its own) and 24.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seed, A, B, n, one, expectErr } from './seed.js';
import { createDiskAnchors } from '../../server/ports/anchors/disk.js';
import { createAnchorJob } from '../../server/audit/anchor.js';
import { createAnchorsJob } from '../../server/jobs/anchors.js';
import { createLogger } from '../../server/log.js';
import { systemClock } from '../../server/ports/clock.js';

let t;
before(async () => { t = await seed(); });
after(async () => { await t?.close(); });
beforeEach(async () => {
  for (const c of [t.app, t.mig, t.maint, t.jobs]) await c.query('ROLLBACK');
});

const verify = async (tok, anchor) => {
  await t.begin(t.app, tok);
  const v = anchor ? (await one(t.app, 'SELECT crm_log.verify($1,$2) AS v', [anchor.seq, anchor.hash])).v
    : (await one(t.app, 'SELECT crm_log.verify() AS v')).v;
  await t.app.query('ROLLBACK');
  return v;
};

// A superuser change to the log with its triggers off (what an attacker with the host's admin could do).
const asSuperuser = async (fn) => {
  await t.su.query('BEGIN');
  await t.su.query('ALTER TABLE crm_log.security_log DISABLE TRIGGER USER');
  await fn();
  await t.su.query('ALTER TABLE crm_log.security_log ENABLE TRIGGER USER');
  await t.su.query('COMMIT');
};

const rechain = (tenant) => asSuperuser(() => t.su.query(`DO $$ DECLARE r crm_log.security_log;
    prev bytea := '\\x0000000000000000000000000000000000000000000000000000000000000000'; BEGIN
    FOR r IN SELECT * FROM crm_log.security_log WHERE tenant_id='${tenant}' ORDER BY seq LOOP
      r.prev_hash := prev; r.hash := sha256(prev || convert_to(crm_log.canonical(r), 'UTF8'));
      UPDATE crm_log.security_log SET prev_hash = r.prev_hash, hash = r.hash WHERE tenant_id = r.tenant_id AND seq = r.seq;
      prev := r.hash; END LOOP;
    UPDATE crm_log.security_log_head SET hash = prev WHERE tenant_id='${tenant}'; END $$`));

test('log.app_cannot_update_delete_truncate', async () => {
  await t.begin(t.app, t.tok.ann);
  await expectErr(t.app, `UPDATE crm_log.security_log SET event='x.y'`, [], '42501', 'UPDATE the log');
  await expectErr(t.app, 'DELETE FROM crm_log.security_log', [], '42501', 'DELETE the log');
  await expectErr(t.app, 'TRUNCATE crm_log.security_log', [], '42501', 'TRUNCATE the log');
  await expectErr(t.app, 'UPDATE crm_log.security_log_head SET seq=0', [], '42501', 'touch the chain head');
  await expectErr(t.app, 'DELETE FROM crm_log.security_log_anchors', [], '42501', 'delete the anchors');
  await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,seq,at,event,outcome,prev_hash,hash)
    VALUES ($1,999,'2000-01-01','authn.forged','success','\\x00','\\x00')`, [A]);
  const lr = await one(t.app, `SELECT seq, at > now() - interval '1 minute' AS fresh, length(hash) AS hl FROM crm_log.security_log WHERE event='authn.forged'`);
  assert.ok(lr && Number(lr.seq) < 999 && lr.fresh && lr.hl === 32, `forged seq, time and hash are overwritten: ${JSON.stringify(lr)}`);
  const v = (await one(t.app, 'SELECT crm_log.verify() AS v')).v;
  assert.equal(v.status, 'intact', JSON.stringify(v));
  await t.app.query('ROLLBACK');
});

test('log.migrator_cannot_alter_or_rechain', async () => {
  await t.mig.query('BEGIN');
  for (const [name, sql] of [
    ['NO FORCE ROW LEVEL SECURITY', 'ALTER TABLE crm_log.security_log NO FORCE ROW LEVEL SECURITY'],
    ['DISABLE TRIGGER', 'ALTER TABLE crm_log.security_log DISABLE TRIGGER ALL'],
    ['UPDATE', `UPDATE crm_log.security_log SET event='authn.logout'`],
    ['DELETE', 'DELETE FROM crm_log.security_log'],
    ['TRUNCATE', 'TRUNCATE crm_log.security_log'],
    ['DROP', 'DROP TABLE crm_log.security_log'],
    ['move the head', 'UPDATE crm_log.security_log_head SET seq = 0'],
    ['SET ROLE crm_log_owner', 'SET ROLE crm_log_owner'],
    ['SET ROLE crm_auth', 'SET ROLE crm_auth'],
    ['call seal', `SELECT crm_log.seal('{"k":"job","t":"${A}"}')`],
    ['read the keys', 'SELECT * FROM crm_log.keys'],
    ['replace a log function', 'CREATE OR REPLACE FUNCTION crm_log.deny() RETURNS trigger LANGUAGE plpgsql AS $f$BEGIN RETURN OLD; END$f$'],
    ['write an anchor', `SELECT crm_log.record_anchor('${A}', 1, '\\x00', 'x')`],
  ]) {
    await expectErr(t.mig, sql, [], null, `crm_migrator: ${name}`);
  }
  await expectErr(t.mig, 'SELECT crm_log.purge_expired()', [], '42501', 'crm_migrator: the 13-month purge');
  await t.mig.query('ROLLBACK');
});

test('log.purge_only_by_maint', async () => {
  await t.maint.query('BEGIN');
  assert.equal(Number((await one(t.maint, 'SELECT crm_log.purge_expired() AS n')).n), 0, 'crm_maint may purge (nothing is 13 months old)');
  await expectErr(t.maint, 'SELECT count(*) FROM crm_log.security_log', [], '42501', 'crm_maint reads the log');
  await expectErr(t.maint, 'SELECT count(*) FROM crm.tenants', [], '42501', "crm_maint reads the businesses' tables");
  await expectErr(t.maint, 'SELECT count(*) FROM crm.users', [], '42501', 'crm_maint reads users');
  await expectErr(t.maint, 'SELECT crm_log.set_assert_key($1)', [t.randomKey()], '42501', 'crm_maint loads a statement key');
  await expectErr(t.maint, 'SELECT * FROM crm_log.heads_for_anchor()', [], '42501', 'crm_maint reads the chain heads');
  await expectErr(t.maint, 'SELECT * FROM crm_log.integrity_check()', [], '42501', 'crm_maint runs the tripwire');
  await t.maint.query('ROLLBACK');
  await t.app.query('BEGIN');
  await expectErr(t.app, 'SELECT * FROM crm_log.integrity_check()', [], '42501', 'crm_app runs the tripwire');
  await expectErr(t.app, 'SELECT crm_log.purge_expired()', [], '42501', 'crm_app runs the purge');
  await expectErr(t.app, 'SELECT * FROM crm_log.heads_for_anchor()', [], '42501', 'crm_app reads the chain heads');
  await t.app.query('ROLLBACK');
  // An old row really is purged, and the chain still verifies from the new starting point.
  await t.begin(t.app, t.tok.bob);
  await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.old_row','success')`, [B]);
  await t.app.query('COMMIT');
  await asSuperuser(() => t.su.query(`UPDATE crm_log.security_log SET at = now() - interval '14 months'
    WHERE tenant_id = $1 AND seq = (SELECT min(seq) FROM crm_log.security_log WHERE tenant_id = $1)`, [B]));
  await rechain(B);
  await t.maint.query('BEGIN');
  assert.equal(Number((await one(t.maint, 'SELECT crm_log.purge_expired() AS n')).n), 1, 'the 14-month-old row is purged');
  await t.maint.query('COMMIT');
  assert.equal((await verify(t.tok.bob)).status, 'intact', 'the chain verifies after the purge');
});

test('log.chain_verify', async () => {
  for (const tok of [t.tok.ann, t.tok.bob]) {
    const v = await verify(tok);
    assert.equal(v.status, 'intact', JSON.stringify(v));
  }
  // Rows written by different people in one business chain in order.
  await t.begin(t.app, t.tok.fay);
  await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'settings.business_changed','success')`, [A]);
  await t.app.query('COMMIT');
  const gaps = await n(t.su, `SELECT count(*) FROM (SELECT seq - lag(seq) OVER (ORDER BY seq) AS d FROM crm_log.security_log WHERE tenant_id = $1) x WHERE d <> 1`, [A]);
  assert.equal(gaps, 0, 'seq has no gaps');
  assert.equal((await verify(t.tok.ann)).status, 'intact');
  // A person without security.log cannot run verify for the business (it reads the whole chain).
  await t.begin(t.app, t.tok.ben);
  const vb = await t.app.query('SELECT crm_log.verify() AS v').then((r) => r.rows[0].v, (e) => ({ status: `error ${e.code}` }));
  await t.app.query('ROLLBACK');
  assert.notEqual(vb.status, 'intact', `a sales rep is not told the chain is intact: ${JSON.stringify(vb)}`);
});

test('log.tamper_detected', async () => {
  await asSuperuser(() => t.su.query(`UPDATE crm_log.security_log SET event='authn.logout' WHERE tenant_id=$1 AND event='authn.login_success'`, [A]));
  const v = await verify(t.tok.ann);
  assert.equal(v.status, 'broken', JSON.stringify(v));
  await asSuperuser(() => t.su.query(`UPDATE crm_log.security_log SET event='authn.login_success' WHERE tenant_id=$1 AND event='authn.logout'`, [A]));
  assert.equal((await verify(t.tok.ann)).status, 'intact', 'putting it back makes it intact again');
  // Deleting a row in the middle is caught too.
  await t.su.query(`CREATE TEMP TABLE saved_row AS SELECT * FROM crm_log.security_log WHERE tenant_id=$1 AND event='settings.brand_changed'`.replace('$1', `'${A}'`));
  await asSuperuser(() => t.su.query(`DELETE FROM crm_log.security_log WHERE tenant_id=$1 AND event='settings.brand_changed'`, [A]));
  assert.notEqual((await verify(t.tok.ann)).status, 'intact', 'a missing row breaks the chain');
  assert.equal((await verify(t.tok.bob)).status, 'intact', "another business's chain is unaffected");
  await asSuperuser(() => t.su.query('INSERT INTO crm_log.security_log SELECT * FROM saved_row'));
  await t.su.query('DROP TABLE saved_row');
  assert.equal((await verify(t.tok.ann)).status, 'intact', 'putting the row back makes it intact again');
});

test('log.ip_prefix_in_chain', async () => {
  await t.begin(t.app, t.tok.bob);
  await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome,ip) VALUES ($1,'authn.signin_success','success','10.1.2.3')`, [B]);
  await t.app.query('COMMIT');
  const setIp = (from, to) => asSuperuser(() => t.su.query('UPDATE crm_log.security_log SET ip = $3::inet WHERE tenant_id = $1 AND ip = $2::inet', [B, from, to]));
  await setIp('10.1.2.3/32', '10.1.2.3/8');
  assert.equal((await verify(t.tok.bob)).status, 'broken', 'changing only the prefix (/32 to /8) breaks the chain');
  await setIp('10.1.2.3/8', '10.1.2.3/32');
  assert.equal((await verify(t.tok.bob)).status, 'intact', 'restoring it says intact');
});

test('log.anchor_job', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'crm-anchors-'));
  try {
    const anchors = createDiskAnchors({ dir });
    const pool = { connect: async () => Object.assign(t.jobs, { release() {} }) };
    const job = createAnchorJob({ pool, anchors, clock: systemClock });
    const first = await job.run();
    assert.deepEqual(first, { heads: 2, shipped: 2 }, 'both businesses are anchored the first time');
    assert.deepEqual(await job.run(), { heads: 2, shipped: 0 }, 'heads that did not move are not shipped again');
    await t.begin(t.app, t.tok.bob);
    await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.signin_success','success')`, [B]);
    await t.app.query('COMMIT');
    assert.deepEqual(await job.run(), { heads: 2, shipped: 1 }, 'only the head that moved is shipped');
    assert.equal((await readdir(join(dir, B))).length, 2);
    assert.equal((await readdir(join(dir, A))).length, 1);
    // The store is append-only: an existing anchor file is never overwritten.
    const [name] = await readdir(join(dir, A));
    await assert.rejects(writeFile(join(dir, A, name), 'x', { flag: 'wx' }));
    // The database recorded what was shipped, and the business's latest anchor matches its head.
    await t.begin(t.app, t.tok.bob);
    const la = await one(t.app, 'SELECT * FROM crm_log.latest_anchor()');
    const v = (await one(t.app, 'SELECT crm_log.verify($1,$2) AS v', [la.seq, la.hash])).v;
    await t.app.query('ROLLBACK');
    assert.match(la.external_ref, /^disk:/);
    assert.equal(v.status, 'intact', JSON.stringify(v));
    const onDisk = await anchors.latest(B);
    assert.equal(onDisk.hash, la.hash.toString('hex'), 'the outside copy matches what the database recorded');

    // The scheduled job (server/jobs/anchors.js): the same shipping, then the tripwire, which is clean here.
    const lines = [];
    const logger = createLogger({ level: 'debug', sink: (l) => lines.push(JSON.parse(l)) });
    const jobsPool = { connect: pool.connect, query: (...a) => t.jobs.query(...a) };
    const scheduled = createAnchorsJob({ pools: { jobs: jobsPool }, anchors, clock: systemClock, logger, config: { secrets: { hmacKey: Buffer.alloc(32, 7) } } });
    assert.equal(scheduled.name, 'anchors');
    assert.deepEqual(await scheduled.run(), { heads: 2, shipped: 2, problems: 0 }, 'a new process ships both heads once, and the tripwire is clean');
    assert.deepEqual(await scheduled.run(), { heads: 2, shipped: 0, problems: 0 });
    assert.equal(lines.filter((l) => l.level === 'error').length, 0, 'no platform alert');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('log.superuser_rechain_caught_by_anchor', async () => {
  await t.jobs.query('BEGIN');
  const heads = (await t.jobs.query('SELECT * FROM crm_log.heads_for_anchor()')).rows;
  const hA = heads.find((h) => h.tenant_id === A);
  await t.jobs.query('SELECT crm_log.record_anchor($1,$2,$3,$4)', [A, hA.seq, hA.hash, 'disk:test/rechain']);
  await t.jobs.query('COMMIT');
  assert.equal(heads.length, 2);
  assert.deepEqual(Object.keys(heads[0]).sort(), ['hash', 'seq', 'tenant_id'], 'the anchor job reads ids and hashes only');
  await asSuperuser(() => t.su.query(`UPDATE crm_log.security_log SET event='authn.logout' WHERE tenant_id=$1 AND event='tenant.created'`, [A]));
  await rechain(A);
  assert.equal((await verify(t.tok.ann)).status, 'intact', 'a superuser re-chain fools the chain alone');
  await t.begin(t.app, t.tok.ann);
  const la = await one(t.app, 'SELECT * FROM crm_log.latest_anchor()');
  await t.app.query('ROLLBACK');
  const v = await verify(t.tok.ann, la);
  assert.equal(v.status, 'anchor_mismatch', `the outside anchor catches it: ${JSON.stringify(v)}`);
});
