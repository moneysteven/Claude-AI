// Database attacks, part 2 (PHASE-1-BRIEF.md §9.3): one business can never reach another; the sealed context
// cannot be switched, forged, copied, resealed or kept; statements are bound to their connection and minute.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { seed, A, B, U, TEAM, n, one, expectErr, expectErrOutside, minute, sha } from './seed.js';

let t;
before(async () => { t = await seed(); });
after(async () => { await t?.close(); });

async function readableTables() {
  return (await t.su.query(`SELECT n.nspname||'.'||c.relname AS t,
      EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='tenant_id') AS has_tenant
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('crm','crm_log') AND c.relkind='r' AND has_table_privilege('crm_app', c.oid, 'SELECT') ORDER BY 1`)).rows;
}

test('rls.cross_tenant_matrix', async () => {
  const tables = await readableTables();
  const r = await t.begin(t.app, t.tok.ann);
  assert.equal(r.status, 'ok');
  const leaks = [];
  for (const { t: tb, has_tenant } of tables) {
    const k = has_tenant ? await n(t.app, `SELECT count(*) FROM ${tb} WHERE tenant_id = $1`, [B])
      : tb === 'crm.tenants' ? await n(t.app, 'SELECT count(*) FROM crm.tenants WHERE id = $1', [B]) : 0;
    if (k > 0) leaks.push(`${tb}=${k}`);
  }
  assert.deepEqual(leaks, [], 'business A context: 0 rows of business B in every readable table');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 6, 'A sees its own six people');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.tenants'), 1, 'A sees only its own business row');
  // Writes aimed at B touch nothing or are refused.
  assert.equal((await t.app.query(`UPDATE crm.tenants SET name='x' WHERE id=$1`, [B])).rowCount, 0, 'UPDATE of B tenant row');
  assert.equal((await t.app.query(`UPDATE crm.tenant_settings SET reminder_hour=3 WHERE tenant_id=$1`, [B])).rowCount, 0, 'UPDATE of B settings');
  assert.equal((await t.app.query(`DELETE FROM crm.tenant_settings WHERE tenant_id=$1`, [B])).rowCount, 0, 'DELETE of B settings');
  assert.equal((await t.app.query(`UPDATE crm.memberships SET full_name='x' WHERE tenant_id=$1`, [B])).rowCount, 0, 'UPDATE of B people');
  assert.equal((await t.app.query(`DELETE FROM crm.memberships WHERE tenant_id=$1`, [B])).rowCount, 0, 'DELETE of B people');
  assert.equal((await t.app.query(`DELETE FROM crm.sessions WHERE tenant_id=$1`, [B])).rowCount, 0, 'DELETE of B sessions');
  assert.equal((await t.app.query(`DELETE FROM crm.files WHERE tenant_id=$1`, [B])).rowCount, 0, 'DELETE of B files');
  assert.equal((await t.app.query(`UPDATE crm.files SET bytes=11 WHERE tenant_id=$1`, [B])).rowCount, 0, 'UPDATE of B files');
  assert.equal((await t.app.query(`DELETE FROM crm.notifications WHERE tenant_id=$1`, [B])).rowCount, 0, 'DELETE of B notifications');
  await expectErr(t.app, `INSERT INTO crm.teams (tenant_id,name) VALUES ($1,'x')`, [B], '42501', 'INSERT team into B');
  await expectErr(t.app, `INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by) VALUES ($1,$2,'logo','image/png',10,$3,$4)`,
    [B, `t/${B}/logo/aaaaaaaaaaaaaaaa-512.png`, sha('x'), U.ANN], '42501', 'INSERT file into B');
  await expectErr(t.app, `INSERT INTO crm.notifications (tenant_id,user_id,kind,title) VALUES ($1,$2,'x','y')`, [B, U.BOB], '42501', 'INSERT notification into B');
  await expectErr(t.app, `UPDATE crm.teams SET tenant_id=$1 WHERE id=$2`, [B, TEAM], '42501', 'moving an A row into B');
  await expectErr(t.app, `INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.login_fail','failure')`, [B], '42501', 'writing B log');
  await expectErr(t.app, `INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'email_code','x')`, [B, U.BOB], '42501', 'queueing B email');
  await t.app.query('ROLLBACK');
  // B sees none of A either.
  await t.begin(t.app, t.tok.bob);
  for (const { t: tb, has_tenant } of tables) {
    if (has_tenant) assert.equal(await n(t.app, `SELECT count(*) FROM ${tb} WHERE tenant_id = $1`, [A]), 0, `B sees no A rows in ${tb}`);
  }
  await t.app.query('ROLLBACK');
});

test('rls.composite_fk', async () => {
  await t.begin(t.app, t.tok.ann);
  // A department in A managed by B's owner; a person in A placed in a department id that exists only in B.
  await expectErr(t.app, `INSERT INTO crm.teams (tenant_id,name,manager_user_id) VALUES ($1,'Cross',$2)`, [A, U.BOB], '23503', 'team pointing at B person');
  await t.app.query('ROLLBACK');
  await t.begin(t.app, t.tok.bob);
  const teamB = (await one(t.app, `INSERT INTO crm.teams (tenant_id,name) VALUES ($1,'Bakers') RETURNING id`, [B])).id;
  await t.app.query('COMMIT');
  await t.begin(t.app, t.tok.ann);
  await expectErr(t.app, 'UPDATE crm.memberships SET team_id=$1 WHERE tenant_id=$2 AND user_id=$3', [teamB, A, U.CARA], '23503', 'A person in a B department');
  await expectErr(t.app, `INSERT INTO crm.notifications (tenant_id,user_id,kind,title) VALUES ($1,$2,'x','y')`, [A, U.BOB], '23503', 'A notification for a B person');
  await t.app.query('ROLLBACK');
});

test('rls.set_config_ignored', async () => {
  await t.begin(t.app, t.tok.ann);
  await t.app.query(`SELECT set_config('app.tenant_id', $1, true), set_config('app.scope', 'all', true)`, [B]);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships WHERE tenant_id = $1', [B]), 0);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 6, 'still A after set_config(app.tenant_id, B)');
  const ctx = await one(t.app, `SELECT current_setting('crm.ctx') AS c`);
  const switched = JSON.parse(ctx.c); switched.t = B;
  await t.app.query(`SELECT set_config('crm.ctx', $1, true)`, [JSON.stringify(switched)]);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships WHERE tenant_id = $1', [B]), 0, "set_config('crm.ctx', B) shows nothing of B");
  await t.app.query('ROLLBACK');
});

test('rls.forged_or_copied_context_zero_rows', async () => {
  await t.begin(t.app, t.tok.ann);
  const ctxA = await one(t.app, `SELECT current_setting('crm.ctx') AS c, current_setting('crm.ctx_mac') AS m`);
  const forged = JSON.parse(ctxA.c); forged.t = B;
  await t.app.query(`SELECT set_config('crm.ctx', $1, true)`, [JSON.stringify(forged)]);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 0, 'edited context (business B, old MAC): 0 rows');
  assert.equal((await one(t.app, 'SELECT crm_log.ctx() AS c')).c, null, 'edited context reads as none');
  await t.app.query(`SELECT set_config('crm.ctx', $1, true), set_config('crm.ctx_mac', $2, true)`, [JSON.stringify(forged), 'ab'.repeat(32)]);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 0, 'forged context with a made-up MAC: 0 rows');
  await t.app.query('ROLLBACK');
  await t.app.query('BEGIN');
  await t.app.query(`SELECT set_config('crm.ctx', $1, true), set_config('crm.ctx_mac', $2, true)`, [ctxA.c, ctxA.m]);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 0, 'the exact context copied into a new transaction: 0 rows');
  await t.app.query('ROLLBACK');
  await t.app2.query('BEGIN');
  await t.app2.query(`SELECT set_config('crm.ctx', $1, true), set_config('crm.ctx_mac', $2, true)`, [ctxA.c, ctxA.m]);
  assert.equal(await n(t.app2, 'SELECT count(*) FROM crm.memberships'), 0, 'the context copied onto another connection: 0 rows');
  await t.app2.query('ROLLBACK');
});

test('rls.reseal_refused', async () => {
  await t.begin(t.app, t.tok.ann);
  await expectErr(t.app, 'SELECT * FROM crm.begin_request($1)', [t.tok.bob], '42501', 'begin_request twice in one transaction');
  // Any other entry point after a sealed context is refused too (a sign-up context on top of a session).
  const id = crypto.randomUUID();
  await expectErr(t.app, 'SELECT crm.begin_signup($1,$2,$3)', [id, minute(), t.mac(t.app, 'signup', id)], '42501', 'begin_signup after begin_request');
  await t.app.query('ROLLBACK');
});

test('rls.keys_unreadable', async () => {
  await t.begin(t.app, t.tok.ann);
  await expectErr(t.app, `SELECT crm_log.seal('{"k":"session","t":"${B}"}')`, [], '42501', 'crm_app calls crm_log.seal');
  await expectErr(t.app, `SELECT crm_log.hmac('context','x')`, [], '42501', 'crm_app calls crm_log.hmac');
  await expectErr(t.app, 'SELECT * FROM crm_log.keys', [], '42501', 'crm_app reads crm_log.keys');
  await expectErr(t.app, 'SELECT crm_log.check_assertion($1,$2,$3,$4)', ['signup', 'x', minute(), randomBytes(32)], '42501', 'crm_app calls check_assertion');
  await expectErr(t.app, 'SELECT crm_log.set_assert_key($1)', [randomBytes(32)], '42501', 'crm_app loads a statement key');
  await t.app.query('ROLLBACK');
  for (const c of [t.jobs, t.mig, t.maint]) {
    await c.query('BEGIN');
    await expectErr(c, 'SELECT * FROM crm_log.keys', [], '42501', 'reading crm_log.keys');
    await expectErr(c, `SELECT crm_log.hmac('assert','x')`, [], '42501', 'calling crm_log.hmac');
    await c.query('ROLLBACK');
  }
});

test('rls.context_gone_after_commit', async () => {
  await t.begin(t.app, t.tok.ann);
  await t.app.query('COMMIT');
  assert.equal((await one(t.app, 'SELECT crm_log.ctx() AS c')).c, null, 'after COMMIT');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 0);
  await t.begin(t.app, t.tok.ann);
  await t.app.query('ROLLBACK');
  assert.equal((await one(t.app, 'SELECT crm_log.ctx() AS c')).c, null, 'after ROLLBACK');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.tenants'), 0);
});

test('assert.wrong_pid_refused', async () => {
  await expectErrOutside(t.app, async () => {
    await t.app.query('BEGIN');
    const x = await one(t.app, 'SELECT * FROM crm.begin_request($1)', [t.tok.ann2]);
    await t.app.query(`SELECT crm.grant_step_up('settings', NULL, NULL, $1, $2)`,
      [minute(), t.mac(t.app, 'step_up', `${x.session_ref}|settings|-|-`, minute(), t.app.processID + 1)]);
  });
  // A statement made for one connection, sent on another.
  await expectErrOutside(t.app2, async () => {
    await t.app2.query('BEGIN');
    const id = crypto.randomUUID();
    await t.app2.query('SELECT crm.begin_signup($1,$2,$3)', [id, minute(), t.mac(t.app, 'signup', id)]);
  });
});

test('assert.old_minute_refused', async () => {
  await expectErrOutside(t.app, async () => {
    await t.app.query('BEGIN');
    const x = await one(t.app, 'SELECT * FROM crm.begin_request($1)', [t.tok.ann2]);
    await t.app.query(`SELECT crm.grant_step_up('settings', NULL, NULL, $1, $2)`,
      [minute() - 5, t.mac(t.app, 'step_up', `${x.session_ref}|settings|-|-`, minute() - 5)]);
  });
  await expectErrOutside(t.app, async () => {
    await t.app.query('BEGIN');
    const id = crypto.randomUUID();
    await t.app.query('SELECT crm.begin_signup($1,$2,$3)', [id, minute() + 3, t.mac(t.app, 'signup', id, minute() + 3)]);
  });
  // Two minutes either way are still accepted (clock drift between the server and the database).
  await t.app.query('BEGIN');
  const id = crypto.randomUUID();
  await t.app.query('SELECT crm.begin_signup($1,$2,$3)', [id, minute() - 2, t.mac(t.app, 'signup', id, minute() - 2)]);
  await t.app.query('ROLLBACK');
});

test('jobs.one_tenant_per_tx', async () => {
  await t.jobs.query('BEGIN');
  assert.equal(await n(t.jobs, 'SELECT count(*) FROM crm.memberships'), 0, 'crm_jobs without a context sees nothing');
  await t.jobs.query('SELECT crm.begin_job($1,$2,$3,$4)', [B, 'reminders', minute(), t.mac(t.jobs, 'job', `${B}|reminders`)]);
  assert.equal(await n(t.jobs, 'SELECT count(*) FROM crm.memberships'), 1, 'with B: only B (Bob)');
  assert.equal(await n(t.jobs, 'SELECT count(*) FROM crm.memberships WHERE tenant_id=$1', [A]), 0);
  assert.equal(await n(t.jobs, 'SELECT count(*) FROM crm.email_outbox'), 1, 'the job reads the outbox of B only');
  await expectErr(t.jobs, 'SELECT crm.begin_job($1,$2,$3,$4)', [A, 'reminders', minute(), t.mac(t.jobs, 'job', `${A}|reminders`)], '42501', 'a second business in the same transaction');
  await t.jobs.query('ROLLBACK');
  await t.jobs.query('BEGIN');
  await expectErr(t.jobs, 'SELECT crm.begin_job($1,$2,$3,$4)', [A, 'reminders', minute(), randomBytes(32)], '42501', 'begin_job without a valid statement');
  await t.jobs.query('ROLLBACK');
  await t.app.query('BEGIN');
  await expectErr(t.app, 'SELECT crm.begin_job($1,$2,$3,$4)', [A, 'x', minute(), t.mac(t.app, 'job', `${A}|x`)], '42501', 'crm_app cannot call begin_job');
  await t.app.query('ROLLBACK');
});
