// Database attacks, part 4 (PHASE-1-BRIEF.md §9.3): vertical privilege on phase 1's tables. Ported from rls-proof.js
// sections 8, 10, 12 and 13, keeping only the checks whose tables exist in 0001_phase1.sql.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { seed, A, U, TEAM, n, one, expectErr, minute, sha } from './seed.js';

let t;
before(async () => { t = await seed(); });
after(async () => { await t?.close(); });
beforeEach(async () => { await t.app.query('ROLLBACK'); });

const LOGO_SQL = `INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by)
  VALUES ($1::uuid,'t/'||$1::text||'/logo/'||$3||'-512.png','logo','image/png',10,decode(repeat('ab',32),'hex'),$2)`;

test('rls.vertical_phase1', async (tt) => {
  await tt.test('a sales rep (no settings.business) is refused every settings write', async () => {
    const r = await t.begin(t.app, t.tok.ben);
    assert.equal(r.status, 'ok');
    assert.equal(r.access_level, 'sales_rep');
    assert.ok(!r.permissions.includes('settings.business'));
    await expectErr(t.app, `UPDATE crm.tenants SET name='Mine'`, [], '42501', 'rename the business');
    await expectErr(t.app, `UPDATE crm.tenants SET accent_color='#000000'`, [], '42501', 'change the accent');
    await expectErr(t.app, LOGO_SQL, [A, U.BEN, '1111111111111111'], '42501', 'insert a logo file');
    await expectErr(t.app, `UPDATE crm.tenant_settings SET reminder_hour=9`, [], '42501', 'change settings');
    await expectErr(t.app, `UPDATE crm.tenant_settings SET require_two_step=false`, [], '42501', 'turn off "require two-step"');
    await expectErr(t.app, `UPDATE crm.memberships SET access_level='full' WHERE user_id=$1`, [U.BEN], '42501', 'raise his own level');
    await expectErr(t.app, `INSERT INTO crm.permission_rules (tenant_id,access_level,permission,allowed,updated_by) VALUES ($1,'sales_rep','data.download',true,$2)`,
      [A, U.BEN], '42501', 'grant reps data.download');
    await expectErr(t.app, `INSERT INTO crm.person_permission_overrides (tenant_id,user_id,permission,allowed,updated_by) VALUES ($1,$2,'data.download',true,$2)`,
      [A, U.BEN], '42501', 'give himself data.download');
    await expectErr(t.app, `INSERT INTO crm.teams (tenant_id,name) VALUES ($1,'Mine')`, [A], '42501', 'create a department');
    await t.app.query('ROLLBACK');
  });

  await tt.test('a sales rep reads only his own rows of people tables', async () => {
    await t.begin(t.app, t.tok.ben);
    assert.equal(await n(t.app, 'SELECT count(*) FROM crm.users'), 1, 'own users row only');
    assert.equal(await n(t.app, 'SELECT count(*) FROM crm.sessions'), 1, 'own sessions only');
    assert.equal(await n(t.app, 'SELECT count(*) FROM crm.notifications'), 1, 'own notifications only');
    assert.equal(await n(t.app, 'SELECT count(*) FROM crm_log.security_log'), 0, 'no security log');
    assert.equal(await n(t.app, `SELECT count(*) FROM crm.files WHERE purpose='logo'`), 1, 'the logo is readable by everyone in the business');
    assert.equal((await t.app.query('DELETE FROM crm.sessions WHERE user_id=$1', [U.ANN])).rowCount, 0, "deleting the owner's sessions touches nothing");
    await expectErr(t.app, 'SELECT * FROM crm.pending_signins', [], '42501', 'read pending sign-ins');
    await expectErr(t.app, `INSERT INTO crm.sessions (token_hash,tenant_id,user_id,absolute_expires_at) VALUES ($1,$2,$3,now()+interval '1 day')`,
      [sha('x'), A, U.BEN], '42501', 'insert a session row');
    await t.app.query('ROLLBACK');
  });

  await tt.test('users: no direct UPDATE; set_credentials needs a valid and authorised statement', async () => {
    const r = await t.begin(t.app, t.tok.ben);
    await expectErr(t.app, `UPDATE crm.users SET password_enc='v1.x' WHERE id=$1`, [U.BEN], '42501', 'direct UPDATE of users');
    await expectErr(t.app, 'SELECT crm.set_credentials($1,$2,$3,$4)', [U.ANN, '{"password_enc":"v1.x"}', minute(), randomBytes(32)], '42501', 'forged statement');
    const f1 = '{"password_enc":"v1.x","must_change_password":true}';
    await expectErr(t.app, 'SELECT crm.set_credentials($1,$2,$3,$4)', [U.ANN, f1, minute(), t.mac(t.app, 'credentials', `${U.ANN}|${sha(f1).toString('hex')}`)],
      '42501', 'valid statement, not allowed');
    await expectErr(t.app, 'SELECT crm.end_access($1)', [U.ANN], '42501', 'end_access(owner)');
    const g1 = sha('filters');
    await expectErr(t.app, 'SELECT crm.grant_step_up($1,$2,$3,$4,$5)',
      ['download', '/api/downloads/customers.csv', g1, minute(), t.mac(t.app, 'step_up', `${r.session_ref}|download|/api/downloads/customers.csv|${g1.toString('hex')}`)],
      '42501', 'download grant without data.download');
    await expectErr(t.app, 'SELECT crm.begin_job($1,$2,$3,$4)', [A, 'x', minute(), randomBytes(32)], '42501', 'begin_job from crm_app');
    await t.app.query('ROLLBACK');
  });

  await tt.test('the owner without a fresh code is refused; with a code the same changes work', async () => {
    let r = await t.begin(t.app, t.tok.ann2);
    assert.equal(r.settings_fresh, false, 'a plain sign-in is not fresh');
    await expectErr(t.app, `UPDATE crm.tenants SET name='Ocean Grill Ltd'`, [], '42501', 'rename without a code');
    await expectErr(t.app, `UPDATE crm.tenants SET accent_color='#0f766e', accent_source='chosen'`, [], '42501', 'accent without a code');
    await expectErr(t.app, LOGO_SQL, [A, U.ANN, '2222222222222222'], '42501', 'logo file without a code');
    await expectErr(t.app, `UPDATE crm.tenant_settings SET reminder_hour=9`, [], '42501', 'settings without a code');
    await expectErr(t.app, `UPDATE crm.memberships SET status='paused', paused_at=now(), paused_reason='x' WHERE user_id=$1`, [U.BEN], '42501', 'pause without a code');
    await t.app.query(`SELECT crm.grant_step_up('settings', NULL, NULL, $1, $2)`, [minute(), t.mac(t.app, 'step_up', `${r.session_ref}|settings|-|-`)]);
    await t.app.query('COMMIT');
    r = await t.begin(t.app, t.tok.ann2);
    assert.equal(r.settings_fresh, true, 'after the code, settings_fresh is true');
    assert.equal((await t.app.query(`UPDATE crm.tenants SET name='Ocean Grill Ltd' WHERE id=$1`, [A])).rowCount, 1, 'rename');
    assert.equal((await t.app.query(`UPDATE crm.tenants SET accent_color='#0f766e', accent_source='chosen' WHERE id=$1`, [A])).rowCount, 1, 'accent');
    assert.equal((await t.app.query(LOGO_SQL, [A, U.ANN, '3333333333333333'])).rowCount, 1, 'logo file');
    assert.equal((await t.app.query(`UPDATE crm.tenant_settings SET reminder_hour=9 WHERE tenant_id=$1`, [A])).rowCount, 1, 'settings');
    await t.app.query('ROLLBACK');
  });

  await tt.test('operations and the assistant reader', async () => {
    const r = await t.begin(t.app, t.tok.olga);
    assert.equal(r.access_level, 'operations');
    assert.ok(!r.permissions.includes('team.view') && !r.permissions.includes('settings.business') && r.permissions.includes('people.pick'), r.permissions.join(','));
    await expectErr(t.app, `UPDATE crm.tenants SET name='Mine'`, [], '42501', 'operations renames the business');
    await t.app.query('SET LOCAL ROLE crm_ai_reader');
    await expectErr(t.app, 'SELECT count(*) FROM crm.users', [], '42501', 'assistant reader reads users');
    await expectErr(t.app, 'SELECT count(*) FROM crm.sessions', [], '42501', 'assistant reader reads sessions');
    await t.app.query('ROLLBACK');
    await t.begin(t.app, t.tok.max);
    assert.equal(await n(t.app, 'SELECT count(*) FROM crm.teams WHERE id=$1', [TEAM]), 1, 'the manager sees his department');
    await expectErr(t.app, `UPDATE crm.tenants SET name='Mine'`, [], '42501', 'manager renames the business');
    await t.app.query('ROLLBACK');
  });
});

test('rls.owner_untouchable', async () => {
  // Fay has Full access and a fresh code, and still cannot touch the owner.
  const r = await t.begin(t.app, t.tok.fay);
  assert.equal(r.access_level, 'full');
  assert.equal(r.is_owner, false);
  await expectErr(t.app, `UPDATE crm.memberships SET status='paused', paused_at=now(), paused_reason='owner' WHERE user_id=$1`, [U.ANN], '42501', 'pause the owner');
  await expectErr(t.app, `UPDATE crm.memberships SET access_level='operations' WHERE user_id=$1`, [U.ANN], '42501', "change the owner's level");
  await expectErr(t.app, `UPDATE crm.memberships SET full_name='Not Ann' WHERE user_id=$1`, [U.ANN], '42501', "change the owner's name");
  assert.equal((await t.app.query('DELETE FROM crm.sessions WHERE user_id=$1', [U.ANN])).rowCount, 0, "delete the owner's sessions");
  await expectErr(t.app, 'SELECT crm.end_access($1)', [U.ANN], '42501', 'end_access(owner)');
  const tp = 'v1.k1.TEMP2';
  await expectErr(t.app, 'SELECT crm.reset_two_step($1,$2,$3,$4)', [U.ANN, tp, minute(), t.mac(t.app, 'reset_two_step', `${U.ANN}|${sha(tp).toString('hex')}`)],
    '42501', 'reset_two_step(owner)');
  await expectErr(t.app, `UPDATE crm.tenants SET owner_user_id=$1 WHERE id=$2`, [U.FAY, A], '42501', 'make herself the owner');
  // ...while she may manage someone who is not the owner (her fresh code covers it).
  assert.equal((await t.app.query(`UPDATE crm.memberships SET full_name='Benjamin' WHERE user_id=$1`, [U.BEN])).rowCount, 1, 'rename Ben');
  await t.app.query('ROLLBACK');
  // The owner may change her own membership.
  await t.begin(t.app, t.tok.ann);
  assert.equal((await t.app.query(`UPDATE crm.memberships SET full_name='Ann Owner' WHERE user_id=$1`, [U.ANN])).rowCount, 1, 'the owner renames herself');
  await t.app.query('ROLLBACK');
});

test('rls.download_grant_single_use', async () => {
  const g1 = sha('filters');
  const r = await t.begin(t.app, t.tok.ann);
  const route = '/api/downloads/customers.csv';
  const gid = (await one(t.app, 'SELECT crm.grant_step_up($1,$2,$3,$4,$5) AS g',
    ['download', route, g1, minute(), t.mac(t.app, 'step_up', `${r.session_ref}|download|${route}|${g1.toString('hex')}`)])).g;
  assert.ok(gid, 'grant issued');
  const use = 'DELETE FROM crm.step_up_grants WHERE id=$1 AND route=$2 AND filter_hash=$3 AND expires_at>now() RETURNING id';
  assert.equal((await t.app.query(use, [gid, route, sha('other')])).rowCount, 0, 'other filters do not match');
  assert.equal((await t.app.query(use, [gid, '/api/downloads/people.csv', g1])).rowCount, 0, 'another route does not match');
  assert.equal((await t.app.query(use, [gid, route, g1])).rowCount, 1, 'used once');
  assert.equal((await t.app.query(use, [gid, route, g1])).rowCount, 0, 'never twice');
  await t.app.query('ROLLBACK');
});
