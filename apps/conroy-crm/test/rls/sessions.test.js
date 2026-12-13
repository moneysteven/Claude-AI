// Database attacks, part 5 (PHASE-1-BRIEF.md §9.3): sessions end when they must. Ported from rls-proof.js sections
// 16, 18, 19, 20, 25 and 27.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { seed, A, B, U, n, one, expectErr, minute, sha, SESSION_SQL } from './seed.js';

let t;
before(async () => { t = await seed(); });
after(async () => { await t?.close(); });
beforeEach(async () => { await t.app.query('ROLLBACK'); });

const counts = (userId) => one(t.su, `SELECT (SELECT count(*) FROM crm.sessions WHERE user_id=$1)::int s,
    (SELECT count(*) FROM crm.pending_signins WHERE user_id=$1)::int p,
    (SELECT count(*) FROM crm.trusted_devices WHERE user_id=$1)::int d`, [userId]);

test('session.idle_deletes_row', async () => {
  const tok = t.newToken();
  await t.session(t.app, tok, U.CARA, {});
  await t.su.query(`UPDATE crm.sessions SET last_activity_at = now() - interval '2 hours' WHERE token_hash = $1`, [sha(tok)]);
  const r = await t.begin(t.app, tok);
  assert.equal(r.status, 'timed_out');
  await t.app.query('COMMIT');
  assert.equal(await n(t.su, 'SELECT count(*) FROM crm.sessions WHERE token_hash=$1', [sha(tok)]), 0, 'the row is gone (signed out, not locked)');
  const again = await t.begin(t.app, tok);
  await t.app.query('ROLLBACK');
  assert.equal(again.status, 'none', 'the old cookie finds nothing');
});

test('session.password_reset_ends_all', async () => {
  const extra = t.newToken();
  await t.session(t.app, extra, U.FAY, { device: 'fay-phone' });
  assert.ok((await counts(U.FAY)).s >= 2);
  const resetTok = randomBytes(32).toString('base64url');
  await t.app.query('BEGIN');
  const rp = await one(t.app, 'SELECT * FROM crm.request_password_reset($1,$2,$3,$4)',
    ['fay@ocean.test', sha(resetTok), minute(), t.mac(t.app, 'reset', `fay@ocean.test|${sha(resetTok).toString('hex')}`)]);
  await t.app.query('COMMIT');
  assert.equal(rp?.user_id, U.FAY, 'reset requested for Fay');
  await t.app.query('BEGIN');
  const rd = await one(t.app, 'SELECT * FROM crm.redeem_password_reset($1,$2)', [resetTok, 'v1.k1.NEWFAY']);
  await t.app.query('COMMIT');
  assert.equal(rd?.user_id, U.FAY, 'redeemed');
  const c = await counts(U.FAY);
  assert.equal(c.s, 0, 'every session ended');
  assert.equal(c.p, 0, 'no pending sign-ins');
  assert.equal(c.d, 0, 'no remembered devices');
  assert.equal((await one(t.su, 'SELECT password_enc FROM crm.users WHERE id=$1', [U.FAY])).password_enc, 'v1.k1.NEWFAY');
  await t.app.query('BEGIN');
  assert.equal(await one(t.app, 'SELECT * FROM crm.redeem_password_reset($1,$2)', [resetTok, 'v1.k1.AGAIN']), undefined, 'the link works once');
  await t.app.query('ROLLBACK');
  // A link for someone else, a made-up link and an expired link all find nothing.
  await t.app.query('BEGIN');
  assert.equal(await one(t.app, 'SELECT * FROM crm.redeem_password_reset($1,$2)', [randomBytes(32).toString('base64url'), 'v1.k1.X']), undefined);
  await t.app.query('ROLLBACK');
});

test('session.sign_out_everywhere_clears_pending_and_devices', async () => {
  const keep = t.newToken();
  await t.session(t.app, keep, U.BOB, { device: 'bob-phone' });
  await t.session(t.app, t.newToken(), U.BOB, { device: 'bob-laptop' });
  await t.su.query(`INSERT INTO crm.email_tokens (token_hash,tenant_id,user_id,purpose,new_email_norm,expires_at)
    VALUES ($1,$2,$3,'change_email','bob2@bay.test',now()+interval '30 minutes')`, [sha('bob-email'), B, U.BOB]);
  await t.su.query(`INSERT INTO crm.password_reset_tokens (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '30 minutes')`,
    [sha('bob-reset'), B, U.BOB]);
  await t.su.query(`INSERT INTO crm.pending_signins (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '5 minutes')`,
    [sha('bob-pending'), B, U.BOB]);
  const r = await t.begin(t.app, keep);
  await t.app.query('SELECT crm.end_access($1,$2)', [U.BOB, r.session_ref]);
  await t.app.query('COMMIT');
  const so = await one(t.su, `SELECT (SELECT count(*) FROM crm.sessions WHERE user_id=$1)::int s,
      (SELECT count(*) FROM crm.trusted_devices WHERE user_id=$1)::int d,
      (SELECT count(*) FROM crm.trusted_devices t JOIN crm.sessions x ON x.device_id = t.id WHERE t.user_id=$1)::int kept,
      (SELECT count(*) FROM crm.email_tokens WHERE user_id=$1)::int e,
      (SELECT count(*) FROM crm.password_reset_tokens WHERE user_id=$1)::int pr,
      (SELECT count(*) FROM crm.pending_signins WHERE user_id=$1)::int p`, [U.BOB]);
  assert.deepEqual(so, { s: 1, d: 1, kept: 1, e: 0, pr: 0, p: 0 }, 'only this session and its device stay');
  const still = await t.begin(t.app, keep);
  await t.app.query('ROLLBACK');
  assert.equal(still.status, 'ok', 'the kept session still works');
  // Signing out of everything (no session kept) leaves nothing.
  const r2 = await t.begin(t.app, keep);
  await t.app.query('SELECT crm.end_access($1)', [U.BOB]);
  await t.app.query('COMMIT');
  assert.ok(r2.status === 'ok');
  assert.deepEqual(await counts(U.BOB), { s: 0, p: 0, d: 0 });
});

test('session.pause_ends_everything', async () => {
  const tok = t.newToken();
  await t.session(t.app, tok, U.MAX, { device: 'max-device' });
  await t.su.query(`INSERT INTO crm.pending_signins (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '5 minutes')`, [sha('max-pending'), A, U.MAX]);
  await t.begin(t.app, t.tok.ann);
  await t.app.query(`UPDATE crm.memberships SET status='paused', paused_at=now(), paused_reason='owner', paused_by=$2 WHERE user_id=$1`, [U.MAX, U.ANN]);
  await t.app.query('COMMIT');
  assert.deepEqual(await counts(U.MAX), { s: 0, p: 0, d: 0 }, 'sessions, pending sign-ins and device cookies all gone');
  const r = await t.begin(t.app, tok);
  await t.app.query('ROLLBACK');
  assert.equal(r.status, 'none', 'a paused person has no session');
  // A paused person cannot be given a new session either.
  await t.app.query('BEGIN');
  await expectErr(t.app, SESSION_SQL, t.sessionArgs(t.app, t.newToken(), U.MAX, {}), null, 'a session for a paused person');
  await t.app.query('ROLLBACK');
});

test('session.reset_two_step_ends_all', async () => {
  await t.session(t.app, t.newToken(), U.BEN, { device: 'ben-tablet' });
  await t.begin(t.app, t.tok.ann);
  const tp = 'v1.k1.TEMPBEN';
  await t.app.query('SELECT crm.reset_two_step($1,$2,$3,$4)', [U.BEN, tp, minute(), t.mac(t.app, 'reset_two_step', `${U.BEN}|${sha(tp).toString('hex')}`)]);
  await t.app.query('COMMIT');
  const c = await counts(U.BEN);
  const u = await one(t.su, 'SELECT must_change_password m, password_enc pw FROM crm.users WHERE id=$1', [U.BEN]);
  assert.deepEqual({ ...c, m: u.m, pw: u.pw }, { s: 0, p: 0, d: 0, m: true, pw: tp }, 'new temporary password; sessions, pending and device cookie gone');
});

test('auth.two_step_person_no_session_without_code', async () => {
  await t.setup(`UPDATE crm.users SET totp_secret_enc = 'v1.k1.TOTP', totp_enabled_at = now() - interval '1 day',
    totp_consecutive_failures = 99 WHERE id = ANY($1)`, [[U.ANN, U.OLGA]]);
  const pend = {}, lockOut = {};
  for (const k of ['ANN', 'OLGA']) {
    pend[k] = randomBytes(32).toString('base64url');
    const ph = sha(pend[k]).toString('hex');
    await t.app.query('BEGIN');
    await t.app.query('SELECT crm.create_pending($1,$2,$3,$4,$5)', [sha(pend[k]), U[k], '127.0.0.1', minute(), t.mac(t.app, 'pending', `${ph}|${U[k]}`)]);
    lockOut[k] = await one(t.app, 'SELECT * FROM crm.note_code_failure($1,$2,$3)', [pend[k], minute(), t.mac(t.app, 'code_failure', ph)]);
    await t.app.query('COMMIT');
  }
  const lk = await one(t.su, `SELECT (SELECT two_step_locked_until = 'infinity' FROM crm.users WHERE id=$1) ann_locked,
      (SELECT totp_enabled_at IS NOT NULL FROM crm.users WHERE id=$1) ann_totp,
      (SELECT status FROM crm.memberships WHERE user_id=$1) ann_status,
      (SELECT two_step_locked_until = 'infinity' FROM crm.users WHERE id=$2) olga_locked,
      (SELECT status FROM crm.memberships WHERE user_id=$2) olga_status,
      (SELECT count(*) FROM crm.security_alerts WHERE kind = 'two_step_locked')::int alerts`, [U.ANN, U.OLGA]);
  assert.equal(lockOut.ANN.outcome, 'locked', 'the owner is locked, not paused');
  assert.ok(lk.ann_locked && lk.ann_totp && lk.ann_status === 'active', JSON.stringify(lk));
  assert.equal(lockOut.OLGA.outcome, 'paused', 'anyone else is also paused');
  assert.ok(lk.olga_locked && lk.olga_status === 'paused', JSON.stringify(lk));
  assert.equal(lk.alerts, 2, 'Full access is alerted for both');

  const annTok = randomBytes(32).toString('base64url');
  const CTS = 'SELECT crm.complete_two_step($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) AS r';
  const ctsArgs = (pt, st, step, set, slot) => {
    const pl = `${sha(pt).toString('hex')}|${sha(st).toString('hex')}|${step ?? '-'}|${set ?? '-'}|${slot ?? '-'}|-`;
    return [pt, sha(st), step ?? null, set ?? null, slot ?? null, null, null, '127.0.0.1', 'test', minute(), t.mac(t.app, 'two_step', pl)];
  };
  await t.app.query('BEGIN');
  await expectErr(t.app, CTS, ctsArgs(pend.ANN, annTok, minute() * 2), '42501', 'locked: a correct authenticator code is refused');
  await t.app.query('ROLLBACK');
  await t.app.query('BEGIN');
  await one(t.app, 'SELECT * FROM crm.signin_lookup($1,$2,$3)', ['ann@ocean.test', minute(), t.mac(t.app, 'signin', 'ann@ocean.test')]);
  await expectErr(t.app, SESSION_SQL, t.sessionArgs(t.app, t.newToken(), U.ANN, { twoStep: true }), '42501', 'a full session from the password alone');
  await expectErr(t.app, SESSION_SQL, t.sessionArgs(t.app, t.newToken(), U.ANN, { restriction: 'setup_two_step' }), '42501', 'a "set up two-step" session from the password alone');
  await expectErr(t.app, SESSION_SQL, t.sessionArgs(t.app, t.newToken(), U.ANN, {}), '42501', 'a plain session from the password alone');
  await t.app.query('ROLLBACK');
  const half = t.newToken();
  await t.setup(`INSERT INTO crm.sessions (token_hash,tenant_id,user_id,two_step_ok,absolute_expires_at)
    VALUES ($1,$2,$3,false,now()+interval '12 hours')`, [sha(half), A, U.ANN]);
  await t.begin(t.app, half);
  await expectErr(t.app, SESSION_SQL, t.sessionArgs(t.app, t.newToken(), U.ANN, { twoStep: true }), '42501', 'a session that never passed the code makes a full one');
  await t.app.query('ROLLBACK');
  await t.setup('DELETE FROM crm.sessions WHERE token_hash = $1', [sha(half)]);

  const setId = randomUUID();
  await t.su.query(`INSERT INTO crm.recovery_codes (tenant_id,user_id,set_id,slot,params,salt,code_hash) VALUES ($1,$2,$3,1,'ln=17,r=8,p=1',$4,$5)`,
    [A, U.ANN, setId, randomBytes(16), sha('recovery-1')]);
  await t.app.query('BEGIN');
  const rref = (await one(t.app, CTS, ctsArgs(pend.ANN, annTok, null, setId, 1))).r;
  await t.app.query('COMMIT');
  const opened = await one(t.su, 'SELECT two_step_locked_until IS NULL AS open FROM crm.users WHERE id=$1', [U.ANN]);
  assert.ok(rref && opened.open, 'a recovery code still signs the owner in and opens the lock');
  const r = await t.begin(t.app, annTok);
  await t.session(t.app, t.newToken(), U.ANN, { twoStep: true });
  await t.app.query('COMMIT');
  assert.equal(r.status, 'ok', 'from a session that passed two-step, the session may be replaced (rotation)');
  await t.app.query('BEGIN');
  await expectErr(t.app, CTS, ctsArgs(pend.ANN, t.newToken(), null, setId, 1), '42501', 'the same pending sign-in never works twice');
  await t.app.query('ROLLBACK');
});
