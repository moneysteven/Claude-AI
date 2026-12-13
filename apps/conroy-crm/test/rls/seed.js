// Seeds two businesses for the database attack tests (PHASE-1-BRIEF.md §9.3), through the real entry points with
// statements signed exactly as server/db/assert.js signs them (ported from docs/rls-proof.js, phase-1 tables only):
//   A "Ocean Grill": Ann (owner), Fay (a second Full-access person), and test people of every level (Ben and Cara,
//     sales reps; Max, sales manager of the Sales department with Ben; Olga, operations) added by a job context, so
//     the scope and vertical checks have someone to attack with.
//   B "Bay Bakery": Bob (owner).
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { testDatabase } from '../helpers/cluster.js';
import { sha, minute, newToken, signer, SESSION_SQL, sessionArgs } from '../helpers/sign.js';

export const A = '11111111-1111-4111-8111-111111111111';
export const B = '22222222-2222-4222-8222-222222222222';
export const U = Object.freeze({
  ANN: 'a0000000-0000-4000-8000-000000000001', BEN: 'a0000000-0000-4000-8000-000000000002',
  CARA: 'a0000000-0000-4000-8000-000000000003', MAX: 'a0000000-0000-4000-8000-000000000004',
  OLGA: 'a0000000-0000-4000-8000-000000000005', FAY: 'a0000000-0000-4000-8000-000000000006',
  BOB: 'b0000000-0000-4000-8000-000000000001',
});
export const TEAM = '70000000-0000-4000-8000-000000000001';

export { sha, minute, newToken, SESSION_SQL };

export async function one(c, sql, params) { return (await c.query(sql, params)).rows[0]; }
export async function n(c, sql, params) { return Number(Object.values((await c.query(sql, params)).rows[0])[0]); }

// Runs sql inside a savepoint and expects it to fail with the given SQLSTATE (or any error when code is null).
export async function expectErr(c, sql, params, code, label = sql) {
  await c.query('SAVEPOINT sp');
  let err = null;
  try { await c.query(sql, params); } catch (e) { err = e; }
  if (err) await c.query('ROLLBACK TO SAVEPOINT sp'); else await c.query('RELEASE SAVEPOINT sp');
  assert.ok(err, `expected an error: ${label}`);
  if (code) assert.equal(err.code, code, `${label}: ${err.message}`);
  return err;
}

// Runs fn (which starts its own transaction) and expects it to fail with 42501; always rolls back afterwards.
export async function expectErrOutside(c, fn, code = '42501') {
  let err = null;
  try { await fn(); } catch (e) { err = e; }
  await c.query('ROLLBACK');
  assert.ok(err, 'expected an error');
  assert.equal(err.code, code, err.message);
}

export async function seed({ ownCluster = false } = {}) {
  const db = await testDatabase({ ownCluster });
  const key = db.key;
  const S = signer(key);
  const mac = S.mac;
  const tok = {};
  for (const k of ['ann', 'ann2', 'ben', 'cara', 'max', 'olga', 'fay', 'bob', 'restricted']) tok[k] = newToken();

  const su = await db.connect('postgres');
  const app = await db.connect('crm_app');
  const app2 = await db.connect('crm_app');
  const jobs = await db.connect('crm_jobs');
  const mig = await db.connect('crm_migrator');
  const maint = await db.connect('crm_maint');

  // Test set-up only: a superuser change with triggers off, standing in for a step the test does not repeat.
  const setup = async (sql, params) => {
    await su.query('BEGIN'); await su.query('SET LOCAL session_replication_role = replica');
    await su.query(sql, params); await su.query('COMMIT');
  };
  const session = async (c, token, user, opts = {}) => (await one(c, SESSION_SQL, sessionArgs(key, c, token, user, opts))).r;
  const begin = async (c, token, mode = 'active') => {
    await c.query('BEGIN');
    return one(c, 'SELECT * FROM crm.begin_request($1, $2)', [token, mode]);
  };

  // ---- sign-up of both businesses, as POST /api/signup and the email code do it --------------------------------
  for (const [t, owner, name, link, email] of [[A, U.ANN, 'Ocean Grill', 'ocean-grill-k7qm3xrt9w', 'ann@ocean.test'],
                                               [B, U.BOB, 'Bay Bakery', 'bay-bakery-p4tn8vwx2z', 'bob@bay.test']]) {
    await app.query('BEGIN');
    await app.query('SELECT crm.begin_signup($1,$2,$3)', [t, minute(), mac(app, 'signup', t)]);
    await app.query(`INSERT INTO crm.tenants (id,name,slug,signin_link,country,currency,time_zone,accent_color)
                     VALUES ($1,$2,$3,$4,'JM','JMD','America/Jamaica','#334155')`, [t, name, link.slice(0, -11), link]);
    await app.query(`INSERT INTO crm.users (tenant_id,id,email_norm,email,password_enc,email_verified_at)
                     VALUES ($1,$2,$3,$3,'v1.k1.SEALED',now())`, [t, owner, email]);
    await app.query(`INSERT INTO crm.memberships (tenant_id,user_id,full_name,access_level,is_owner) VALUES ($1,$2,'Owner','full',true)`, [t, owner]);
    await app.query('UPDATE crm.tenants SET owner_user_id = $2 WHERE id = $1', [t, owner]);
    await app.query('INSERT INTO crm.tenant_settings (tenant_id) VALUES ($1)', [t]);
    await app.query('INSERT INTO crm.tenant_plans (tenant_id) VALUES ($1)', [t]);
    await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome,actor_user_id) VALUES ($1,'tenant.created','success',$2),($1,'authn.signup','success',$2)`, [t, owner]);
    await app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'email_code','Your code')`, [t, owner]);
    await session(app, t === A ? tok.ann : tok.bob, owner, { fresh: true });
    await app.query('COMMIT');
  }

  // ---- A's other people, added by a job context (a system context for business A only) -------------------------
  await jobs.query('BEGIN');
  await jobs.query('SELECT crm.begin_job($1,$2,$3,$4)', [A, 'seed_people', minute(), mac(jobs, 'job', `${A}|seed_people`)]);
  await jobs.query(`INSERT INTO crm.teams (tenant_id,id,name) VALUES ($1,$2,'Sales')`, [A, TEAM]);
  for (const [k, lvl, team] of [['BEN', 'sales_rep', true], ['CARA', 'sales_rep', false], ['MAX', 'sales_manager', true],
                                ['OLGA', 'operations', false], ['FAY', 'full', false]]) {
    await jobs.query(`INSERT INTO crm.users (tenant_id,id,email_norm,email,password_enc,must_change_password,email_verified_at)
                      VALUES ($1,$2,$3,$3,'v1.k1.TEMP',true,now())`, [A, U[k], `${k.toLowerCase()}@ocean.test`]);
    await jobs.query(`INSERT INTO crm.memberships (tenant_id,user_id,full_name,access_level,team_id) VALUES ($1,$2,$3,$4,$5)`,
      [A, U[k], k, lvl, team ? TEAM : null]);
  }
  await jobs.query('UPDATE crm.teams SET manager_user_id = $1 WHERE id = $2', [U.MAX, TEAM]);
  await jobs.query(`INSERT INTO crm.notifications (tenant_id,user_id,kind,title) VALUES ($1,$2,'x','For Ann'),($1,$3,'x','For Ben')`, [A, U.ANN, U.BEN]);
  await jobs.query('COMMIT');
  await jobs.query('BEGIN');
  await jobs.query('SELECT crm.begin_job($1,$2,$3,$4)', [B, 'seed_people', minute(), mac(jobs, 'job', `${B}|seed_people`)]);
  await jobs.query(`INSERT INTO crm.notifications (tenant_id,user_id,kind,title) VALUES ($1,$2,'x','For Bob')`, [B, U.BOB]);
  await jobs.query('COMMIT');

  // ---- A's logo (Ann typed her sign-up code, so her settings window is open) and some log rows ------------------
  await begin(app, tok.ann);
  await app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by) VALUES
    ($1,$2,'logo','image/png',10,$3,$4)`, [A, `t/${A}/logo/0123456789abcdef-512.png`, sha('logo-a'), U.ANN]);
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome,actor_user_id) VALUES ($1,'authn.login_success','success',$2),($1,'settings.brand_changed','success',$2)`, [A, U.ANN]);
  await app.query('COMMIT');
  await begin(app, tok.bob);
  await app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by) VALUES
    ($1,$2,'logo','image/png',10,$3,$4)`, [B, `t/${B}/logo/fedcba9876543210-512.png`, sha('logo-b'), U.BOB]);
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome,actor_user_id) VALUES ($1,'authn.login_success','success',$2)`, [B, U.BOB]);
  await app.query('COMMIT');

  // ---- sessions for every person, made through create_session ---------------------------------------------------
  await session(app, tok.ann2, U.ANN, {});
  await session(app, tok.ben, U.BEN, { device: 'ben-device' });
  await session(app, tok.cara, U.CARA, {});
  await session(app, tok.max, U.MAX, {});
  await session(app, tok.olga, U.OLGA, {});
  await session(app, tok.fay, U.FAY, { fresh: true });
  await session(app, tok.restricted, U.CARA, { restriction: 'verify_email' });
  await su.query(`INSERT INTO crm.pending_signins (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '5 minutes')`,
    [sha('ben-pending'), A, U.BEN]);
  // Staff were added with temporary passwords; here each has since chosen their own (while a temporary password is
  // set, every session is held to "change password": auth.temp_password_session_restricted).
  await setup('UPDATE crm.users SET must_change_password = false WHERE tenant_id = $1 AND id <> $2', [A, U.ANN]);

  return {
    db, key, mac, tok, su, app, app2, jobs, mig, maint, setup, session, begin,
    sessionArgs: (c, token, user, opts) => sessionArgs(key, c, token, user, opts),
    newToken, randomKey: () => randomBytes(32),
    async close() { await db.close(); },
  };
}
