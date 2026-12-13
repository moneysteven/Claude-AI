// Database attacks, part 3 (PHASE-1-BRIEF.md §9.3): restricted sessions (confirm email, temporary password) and the
// pre-sign-in context reach only what they must.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { seed, A, U, n, one, expectErr, minute, sha } from './seed.js';

let t;
before(async () => { t = await seed(); });
after(async () => { await t?.close(); });
beforeEach(async () => { await t.app.query('ROLLBACK'); });

test('rls.restricted_session_own_rows_only', async () => {
  const r = await t.begin(t.app, t.tok.restricted);
  assert.equal(r.status, 'restricted');
  assert.equal(r.restriction, 'verify_email');
  assert.deepEqual(r.permissions, []);
  const rs = {};
  for (const tb of ['teams', 'tenant_settings', 'tenant_plans', 'files', 'notifications', 'permission_rules']) rs[tb] = await n(t.app, `SELECT count(*) FROM crm.${tb}`);
  assert.deepEqual(rs, { teams: 0, tenant_settings: 0, tenant_plans: 0, files: 0, notifications: 0, permission_rules: 0 }, 'no business data');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 1, 'its own membership only');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.users'), 1, 'its own user row only');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.tenants'), 1, 'its own business row only');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm_log.security_log'), 0, 'no security log');
  await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.email_code_sent','success')`, [A]);
  await expectErr(t.app, `INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'settings.brand_changed','success')`, [A], '42501', 'only authn.* events');
  const codeSql = `INSERT INTO crm.email_codes (tenant_id,user_id,purpose,session_ref,code_hmac,expires_at) VALUES ($1,$2,'verify_email',$3,$4,now()+interval '10 minutes')`;
  assert.equal((await t.app.query(codeSql, [A, U.CARA, r.session_ref, sha('123456')])).rowCount, 1, 'stores a code for its own session');
  await expectErr(t.app, codeSql, [A, U.CARA, 'ffffffffffffffff', sha('123456')], '42501', 'a code for another session');
  await expectErr(t.app, codeSql, [A, U.ANN, r.session_ref, sha('123456')], '42501', 'a code for another person');
  await t.app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'email_code','Your code')`, [A, U.CARA]);
  assert.equal((await t.app.query(`UPDATE crm.tenants SET name='Mine'`)).rowCount, 0, 'renaming the business');
  assert.equal((await t.app.query(`UPDATE crm.memberships SET full_name='x' WHERE user_id=$1`, [U.ANN])).rowCount, 0, 'changing someone else');
  const fv = '{"email_verified_at":"now"}';
  await t.app.query('SELECT crm.set_credentials($1,$2,$3,$4)', [U.CARA, fv, minute(), t.mac(t.app, 'credentials', `${U.CARA}|${sha(fv).toString('hex')}`)]);
  const fp = '{"password_enc":"v1.mine"}';
  await expectErr(t.app, 'SELECT crm.set_credentials($1,$2,$3,$4)', [U.CARA, fp, minute(), t.mac(t.app, 'credentials', `${U.CARA}|${sha(fp).toString('hex')}`)],
    '42501', 'a verify_email session may not change the password');
  await t.app.query('ROLLBACK');
});

test('rls.preauth_context_log_only', async () => {
  await t.app.query('BEGIN');
  const sl = await one(t.app, 'SELECT * FROM crm.signin_lookup($1,$2,$3)', ['ann@ocean.test', minute(), t.mac(t.app, 'signin', 'ann@ocean.test')]);
  assert.ok(sl && sl.user_id === U.ANN && sl.is_owner, 'signin_lookup returns the one person');
  for (const tb of ['crm.tenants', 'crm.users', 'crm.memberships', 'crm.sessions', 'crm.files', 'crm.tenant_settings']) {
    assert.equal(await n(t.app, `SELECT count(*) FROM ${tb}`), 0, `preauth reads no ${tb}`);
  }
  await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.signin_failed','failure')`, [A]);
  await expectErr(t.app, `INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'settings.brand_changed','success')`, [A], '42501', 'preauth logs only authn.*');
  await t.app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'security_notice','Sign-in attempt')`, [A, U.ANN]);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.email_outbox'), 0, 'preauth cannot read the outbox');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm_log.security_log'), 0, 'preauth cannot read the log');
  await t.app.query('ROLLBACK');
  await t.app.query('BEGIN');
  await expectErr(t.app, 'SELECT * FROM crm.signin_lookup($1,$2,$3)', ['ann@ocean.test', minute(), randomBytes(32)], '42501', 'an unsigned lookup');
  await t.app.query('ROLLBACK');
  await t.app.query('BEGIN');
  const none = await t.app.query('SELECT * FROM crm.signin_lookup($1,$2,$3)', ['nobody@ocean.test', minute(), t.mac(t.app, 'signin', 'nobody@ocean.test')]);
  assert.equal(none.rows.length, 0, 'an unknown email finds nobody');
  await t.app.query('ROLLBACK');
});

test('auth.temp_password_session_restricted', async () => {
  // Olga is given a temporary password again (as "reset two-step" does); a session asked for as full is still held.
  await t.setup('UPDATE crm.users SET must_change_password = true WHERE id = $1', [U.OLGA]);
  const tokOlga = t.newToken();
  await t.session(t.app, tokOlga, U.OLGA, {});
  let r = await t.begin(t.app, tokOlga);
  assert.equal(r.status, 'restricted');
  assert.equal(r.restriction, 'change_password');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.teams'), 0, 'sees no business rows');
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.tenant_settings'), 0);
  assert.equal(await n(t.app, 'SELECT count(*) FROM crm.memberships'), 1, 'only her own membership');
  const fb = '{"password_enc":"v1.k1.OLGAOWN","must_change_password":false,"temp_password_expires_at":null}';
  await t.app.query('SELECT crm.set_credentials($1,$2,$3,$4)', [U.OLGA, fb, minute(), t.mac(t.app, 'credentials', `${U.OLGA}|${sha(fb).toString('hex')}`)]);
  await t.app.query('COMMIT');
  const tokNew = t.newToken();
  await t.session(t.app, tokNew, U.OLGA, {});
  r = await t.begin(t.app, tokNew);
  await t.app.query('ROLLBACK');
  assert.equal(r.status, 'ok', 'after she chooses her own password, a new session is full');
  assert.equal(r.access_level, 'operations');
});

// Finding T6: the outbox names only a person of the same business (composite foreign key), and before full sign-in a
// context queues mail and writes sign-in log rows only for its own person.
test('rls.outbox_and_log_own_person', async () => {
  // A full session of business A cannot queue mail for business B's owner.
  await t.begin(t.app, t.tok.ann);
  await expectErr(t.app, `INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'security_notice','x')`,
    [A, U.BOB], '23503', 'a person of another business');
  await t.app.query('ROLLBACK');

  // A verify_email session (Cara): only her own mail, to the address on file, and log rows as herself or no one.
  await t.begin(t.app, t.tok.restricted);
  await t.app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'email_code','Your code')`, [A, U.CARA]);
  await expectErr(t.app, `INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'security_notice','x')`,
    [A, U.ANN], '42501', 'restricted: mail for the owner');
  await expectErr(t.app, `INSERT INTO crm.email_outbox (tenant_id,to_user_id,to_email_enc,kind,subject) VALUES ($1,NULL,'v1.k1.RAW','security_notice','x')`,
    [A], '42501', 'restricted: mail to a raw address');
  await expectErr(t.app, `INSERT INTO crm.email_outbox (tenant_id,to_user_id,to_email_enc,kind,subject) VALUES ($1,$2,'v1.k1.RAW','email_code','x')`,
    [A, U.CARA], '42501', 'restricted: her own mail to another address');
  await t.app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome,actor_user_id) VALUES ($1,'authn.email_code_sent','success',$2)`, [A, U.CARA]);
  await expectErr(t.app, `INSERT INTO crm_log.security_log (tenant_id,event,outcome,actor_user_id) VALUES ($1,'authn.login_success','success',$2)`,
    [A, U.ANN], '42501', 'restricted: a log row in the owner\'s name');
  await t.app.query('ROLLBACK');

  // A pre-sign-in context for Ann: the same limits.
  await t.app.query('BEGIN');
  await one(t.app, 'SELECT * FROM crm.signin_lookup($1,$2,$3)', ['ann@ocean.test', minute(), t.mac(t.app, 'signin', 'ann@ocean.test')]);
  await t.app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'security_notice','x')`, [A, U.ANN]);
  await expectErr(t.app, `INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'security_notice','x')`,
    [A, U.FAY], '42501', 'preauth: mail for someone else');
  await expectErr(t.app, `INSERT INTO crm_log.security_log (tenant_id,event,outcome,actor_user_id) VALUES ($1,'authn.login_fail','failure',$2)`,
    [A, U.FAY], '42501', 'preauth: a log row in someone else\'s name');
  await t.app.query('ROLLBACK');

  // A full session still queues mail for anyone in its business (an owner alert, an email-change link).
  await t.begin(t.app, t.tok.ann);
  await t.app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'owner_alert','x')`, [A, U.FAY]);
  await t.app.query('ROLLBACK');
});
