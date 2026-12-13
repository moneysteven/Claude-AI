// Sign-in, sign-out, forgot and reset, email-change confirm (PHASE-1-BRIEF.md §5.2, §7.1, §7.2, §7.5; API.md §2.1).
//
// Sign-in answers a wrong email and a wrong password with the same 401 text after the same work: one lookup, one
// scrypt (a dummy one for an unknown email), one more transaction, the same counters. Limits (lockout.js) are checked
// before the password and counted after a failure. A person whose email is not confirmed gets a session restricted to
// "confirm email" and a new code; a temporary password gives a "change password" session. A sign-in never opens the
// settings window. The database (crm.create_session) refuses a session for anyone with two-step sign-in, whatever
// this code does (phase 3 adds that path).
import { performance } from 'node:perf_hooks';
import { HttpError } from '../http/errors.js';
import { reply } from '../http/server.js';
import { audit } from '../audit/log.js';
import { preauthCtx, freezeCtx } from './context.js';
import { platformLog, emailRef } from '../audit/platform.js';
import { verifyPassword, dummyVerify, hashPassword, checkNewPassword } from './passwords.js';
import {
  createSession, deleteSession, sessionCookie, expiredSessionCookie, deviceCookie, deviceToken, deviceLabel, newToken,
  tokenHash,
} from './sessions.js';
import { HARD_CAP } from './lockout.js';
import { sendCode } from './codes.js';
import { queueEmail } from '../mail/queue.js';
import { sha256Hex } from '../crypto/hmac.js';
import { readDecoy, decoyRef } from './decoy.js';
import { passwordProblems } from '../../shared/password-rules.js';
import { PASSWORD_PROBLEMS } from '../../shared/plain-words.js';

export const WRONG = "That email and password don't match. Please try again.";
export const STOPPED = 'Signing in with a password is turned off for this account after many wrong tries. To turn it back on, choose a new password with "Forgot your password?".';

const norm = (email) => String(email || '').trim().toLowerCase();
const extraOf = (rq) => ({ requestId: rq.requestId, ip: rq.ip, userAgent: rq.userAgent });

async function lookup(c, assertion, emailNorm) {
  const [minute, mac] = assertion(c, 'signin', emailNorm);
  const { rows } = await c.query('SELECT * FROM crm.signin_lookup($1, $2, $3)', [emailNorm, minute, mac]);
  return rows[0] || null;
}

export async function signIn(rq) {
  const { deps, input } = rq;
  const { tx, keyring, lockout, assertion, ids, config } = deps;
  const hmacKey = config.secrets.hmacKey;
  const emailNorm = norm(input.email);
  const device = deviceToken(rq.cookies);
  const counter = await lockout.counterFor(emailNorm, device);

  // 1. The lookup, in a transaction of its own (no connection is held while scrypt runs).
  const row = await tx.withSigned(null, null, (c) => lookup(c, assertion, emailNorm));
  // Limits before the password: this try is counted now (lockout.js), so tries sent together all see each other.
  let held;
  try {
    held = await lockout.begin(rq.ip, emailNorm, counter);
  } catch (e) {
    if (e.locked && row) {
      await tx.withSigned(null, null, async (c) => {
        const again = await lookup(c, assertion, emailNorm);
        if (again) await audit(c, preauthCtx(again, extraOf(rq)), 'authn.login_locked', { type: 'person', id: again.user_id }, { outcome: 'denied', detail: { reason: 'waiting' } });
      }).catch(() => {});
    }
    throw e;
  }

  // 2. The password check: always one scrypt.
  let ok = false, needsUpgrade = false;
  if (row && row.password_enc) {
    ({ ok, needsUpgrade } = await verifyPassword(keyring, row.password_enc, input.password, { tenantId: row.tenant_id, userId: row.user_id }));
  } else {
    await dummyVerify(input.password);
  }
  // An unknown email stops where a real one would: its counter stands in for the database's run of wrong passwords.
  const stopped = row ? row.password_signin_disabled : held.failures - 1 >= HARD_CAP;
  const tempExpired = row && row.must_change_password && row.temp_password_expires_at && row.temp_password_expires_at < new Date();

  if (!ok || stopped || tempExpired) {
    // The right password that is refused anyway (sign-in turned off, temporary password too old) is not a wrong one.
    if (ok) await held.giveBack();
    let hardCapNow = false;
    await tx.withSigned(null, null, async (c) => {
      const again = await lookup(c, assertion, emailNorm);
      if (again) {
        const ctx = preauthCtx(again, extraOf(rq));
        if (!ok) {
          const [minute, mac] = assertion(c, 'signin_failure', again.user_id);
          const { rows: [f] } = await c.query('SELECT crm.note_signin_failure($1, $2, $3) AS n', [again.user_id, minute, mac]);
          await audit(c, ctx, 'authn.login_fail', { type: 'person', id: again.user_id }, { outcome: 'failure', detail: { failures: f.n } });
          if (f.n === HARD_CAP && !again.password_signin_disabled) {
            hardCapNow = true;
            await audit(c, ctx, 'authn.login_locked', { type: 'person', id: again.user_id }, { outcome: 'alert', detail: { reason: 'hard_cap' } });
            await queueEmail(c, deps, { tenantId: again.tenant_id, toUserId: again.user_id, template: 'signin_stopped' });
          }
        } else {
          await audit(c, ctx, 'authn.login_fail', { type: 'person', id: again.user_id }, { outcome: 'denied', detail: { reason: stopped ? 'password_signin_off' : 'temporary_password_expired' } });
        }
      } else {
        await platformLog(c, hmacKey, 'signin.unknown_email', { ip: rq.ip, detail: { email: emailRef(hmacKey, emailNorm) } });
      }
    });
    if (hardCapNow) {
      // That transaction has committed and this request ends in an error (which drops afterCommit steps), so the
      // emails are sent from here.
      const warn = (e) => deps.logger?.warn('after sign-in stop step failed', { requestId: rq.requestId, error: String(e?.message || e).slice(0, 200) });
      Promise.resolve(deps.jobs?.kick('mail', row.tenant_id)).catch(warn);
      alertOwner(deps, row).catch(warn);
    }
    if (stopped || hardCapNow || (!row && held.failures >= HARD_CAP)) throw new HttpError('too_many', { message: STOPPED });
    throw new HttpError('signed_out', { message: WRONG });
  }

  // 3. The right password. Whatever stops it from here on, the try is given back.
  let session, restriction, dev, isNewDevice;
  try {
    if (row.member_status !== 'active' || row.tenant_status !== 'active') throw new HttpError('paused');
    if (row.totp_enabled) throw new Error('two-step sign-in arrives in phase 3');
    restriction = !row.email_verified ? 'verify_email' : row.must_change_password ? 'change_password'
      : row.require_two_step ? 'setup_two_step' : null;
    dev = device || newToken(ids);
    isNewDevice = restriction === null && !counter.known;
    session = await tx.withSigned(null, null, async (c) => {
      const again = await lookup(c, assertion, emailNorm);
      if (!again || again.user_id !== row.user_id) throw new HttpError('signed_out', { message: WRONG });
      // Another try may have turned password sign-in off since the first lookup (the 50th wrong password).
      if (again.password_signin_disabled || again.failed_signins >= HARD_CAP) throw new HttpError('too_many', { message: STOPPED });
      const s = await createSession(c, assertion, ids, { userId: row.user_id, restriction, device: dev, ip: rq.ip, userAgent: rq.userAgent });
      const ctx = preauthCtx(again, { ...extraOf(rq) });
      await audit(c, { ...ctx, sessionRef: s.sessionRef }, 'authn.login_success', { type: 'person', id: row.user_id }, { detail: { restriction: restriction || 'none' } });
      if (isNewDevice) {
        await audit(c, { ...ctx, sessionRef: s.sessionRef }, 'authn.new_device', { type: 'person', id: row.user_id }, { detail: { device: deviceLabel(rq.userAgent) } });
        await queueEmail(c, deps, { tenantId: row.tenant_id, toUserId: row.user_id, template: 'new_device', params: { device: deviceLabel(rq.userAgent), at: new Date().toISOString() } });
      }
      return s;
    });
  } catch (e) {
    await held.giveBack().catch(() => {});
    throw e;
  }
  await held.giveBack();
  await lockout.succeeded(emailNorm, counter);
  if (restriction === null) await lockout.rememberDevice(emailNorm, dev);

  // 4. After the session exists, inside it: a new code for an unconfirmed email; a stronger hash when the work
  //    factor changed (set_credentials keeps this session and ends the others, as any password change does).
  if (restriction === 'verify_email' || (restriction === null && needsUpgrade)) {
    await tx.withRequest(session.token, 'active', async (c, ctx) => {
      if (restriction === 'verify_email') await sendCode(c, ctx, deps, { purpose: 'verify_email' });
      if (restriction === null && needsUpgrade) await upgradeHash(c, ctx, deps, input.password);
    }, extraOf(rq));
  }
  if (isNewDevice || restriction === 'verify_email') rq.afterCommit(() => deps.jobs?.kick('mail', row.tenant_id));
  rq.setCookie(sessionCookie(session.token));
  rq.setCookie(deviceCookie(dev));
  return { next: restriction || 'done' };
}

async function upgradeHash(c, ctx, deps, password) {
  const enc = await hashPassword(deps.keyring, password, { tenantId: ctx.tenantId, userId: ctx.userId });
  const fields = JSON.stringify({ password_enc: enc });
  const [minute, mac] = deps.assertion(c, 'credentials', `${ctx.userId}|${sha256Hex(Buffer.from(fields, 'utf8'))}`);
  await c.query('SELECT crm.set_credentials($1, $2, $3, $4)', [ctx.userId, fields, minute, mac]);
}

// The owner hears when someone's password sign-in is turned off (THREAT-MODEL T6), in a job context.
async function alertOwner(deps, row) {
  await deps.tx.withJob(row.tenant_id, 'owner_alert', async (c) => {
    const { rows: [o] } = await c.query('SELECT user_id FROM crm.memberships WHERE tenant_id = $1 AND is_owner', [row.tenant_id]);
    if (o && o.user_id !== row.user_id) {
      await queueEmail(c, deps, { tenantId: row.tenant_id, toUserId: o.user_id, template: 'owner_signin_stopped', params: { personName: row.full_name } });
    }
  });
  await deps.jobs?.kick('mail', row.tenant_id);
}

// POST /api/auth/sign-out (session or restricted): the row goes, the session cookie expires, and the browser is told to
// drop its cached pages (Clear-Site-Data: "cache"), so the back button shows nothing from the business; the page itself
// empties its sessionStorage (public/js/main.js).
//
// Not "cookies" or "storage" (findings WEB-08, S3 and S4; a conflict inside PHASE-1-BRIEF.md §7.2, flagged for the
// owner): "cookies" also deleted the 180-day device cookie, so every sign-in after a sign-out sent a false "New sign-in"
// email and lost the person's own lockout counter (§7.2, auth.new_device_email "the same device does not"), and it
// reached every cookie of the whole domain; "storage" emptied "Your accounts on this device" (§1.5, UI.md §3.2), which
// holds only sign-in links, names and colours (UI.md §16) and is needed exactly when someone has just signed out.
export const SIGN_OUT_CLEARS = '"cache"';
export async function signOut(rq) {
  if (rq.ctx.decoy) {
    // Sign-up's decoy ends as a real sign-up session does: from now on it is answered as signed out.
    const d = readDecoy(rq.deps.config.secrets.hmacKey, rq.sessionToken);
    await rq.deps.limiter.remember('decoy_ended', decoyRef(rq.sessionToken), d.endsAt);
  } else {
    await deleteSession(rq.db, rq.sessionToken);
    await audit(rq.db, rq.ctx, 'authn.logout', { type: 'person', id: rq.ctx.userId });
  }
  rq.setCookie(expiredSessionCookie());
  rq.res.setHeader('Clear-Site-Data', SIGN_OUT_CLEARS);
  return reply.empty(204);
}

// Reset links carry the business and person ids in front of 32 random bytes: the new password's sealed hash is bound
// to them (AAD), and the database checks the whole token's hash, so the ids cannot be changed.
const UUID_HEX = (b) => `${b.subarray(0, 4).toString('hex')}-${b.subarray(4, 6).toString('hex')}-${b.subarray(6, 8).toString('hex')}-${b.subarray(8, 10).toString('hex')}-${b.subarray(10, 16).toString('hex')}`;
const uuidBytes = (u) => Buffer.from(u.replace(/-/g, ''), 'hex');
export function resetToken(ids, tenantId, userId) {
  return Buffer.concat([uuidBytes(tenantId), uuidBytes(userId), Buffer.from(ids.token(32), 'base64url')]).toString('base64url');
}
export function readResetToken(token) {
  const b = Buffer.from(String(token), 'base64url');
  if (b.length !== 64 || b.toString('base64url') !== token) return null;
  return { tenantId: UUID_HEX(b.subarray(0, 16)), userId: UUID_HEX(b.subarray(16, 32)) };
}

// POST /api/auth/forgot: always 202 "If that email has an account, we've sent a link."
export async function forgot(rq) {
  const { deps, input } = rq;
  const emailNorm = norm(input.email);
  const started = performance.now();
  const found = await deps.tx.withSigned(null, null, (c) => lookup(c, deps.assertion, emailNorm));
  const token = found ? resetToken(deps.ids, found.tenant_id, found.user_id) : resetToken(deps.ids, deps.ids.uuid(), deps.ids.uuid());
  const sent = await deps.tx.withSigned('reset', `${emailNorm}|${tokenHash(token).toString('hex')}`, async (c, [minute, mac]) => {
    const { rows: [r] } = await c.query('SELECT * FROM crm.request_password_reset($1, $2, $3, $4)', [emailNorm, tokenHash(token), minute, mac]);
    if (!r || !found || r.user_id !== found.user_id) return null;
    const ctx = preauthCtx(r, extraOf(rq));
    await audit(c, ctx, 'authn.password_reset_requested', { type: 'person', id: r.user_id });
    await queueEmail(c, deps, { tenantId: r.tenant_id, toUserId: r.user_id, template: 'password_reset', params: { token } });
    return r;
  });
  if (sent) rq.afterCommit(() => deps.jobs?.kick('mail', sent.tenant_id));
  // The same answer, after about the same time, whether or not the email has an account.
  const left = 150 - (performance.now() - started);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
  return reply.json(202, { ok: true });
}

export const BAD_LINK = 'This link has expired or was already used. Please ask for a new one.';

// POST /api/auth/reset: a new password; every session, device, code and link of that person ends.
export async function reset(rq) {
  const { deps, input } = rq;
  const who = readResetToken(input.token);
  if (!who) throw new HttpError('invalid_input', { message: BAD_LINK, fields: { token: BAD_LINK } });
  await checkNewPassword(input.newPassword, { field: 'newPassword', deps, ip: rq.ip });
  const enc = await hashPassword(deps.keyring, input.newPassword, who);
  const done = await deps.tx.withSigned(null, null, async (c) => {
    const { rows: [r] } = await c.query('SELECT * FROM crm.redeem_password_reset($1, $2)', [input.token, enc]);
    if (!r) return null;
    if (r.tenant_id !== who.tenantId || r.user_id !== who.userId) throw new Error('reset link ids do not match');
    // The rules that need the person: no name of theirs or of their business in the password (PHASE-1-BRIEF.md §7.1;
    // finding WEB-05). Checked once the link has proved itself, and a refusal rolls the whole reset back, so the link
    // still works for a better password.
    const names = await deps.tx.withJob(r.tenant_id, 'password_reset_names', async (j) => {
      const { rows: [n] } = await j.query(`SELECT m.full_name, t.name AS business_name, u.email_norm FROM crm.memberships m
        JOIN crm.tenants t ON t.id = m.tenant_id JOIN crm.users u ON u.tenant_id = m.tenant_id AND u.id = m.user_id
        WHERE m.tenant_id = $1 AND m.user_id = $2`, [r.tenant_id, r.user_id]);
      return n || null;
    });
    if (names && passwordProblems(input.newPassword, { names: [names.full_name, names.business_name] }).includes('contains_name')) {
      throw new HttpError('invalid_input', { fields: { newPassword: PASSWORD_PROBLEMS.contains_name } });
    }
    r.email_norm = names?.email_norm || null;
    await audit(c, preauthCtx(r, extraOf(rq)), 'authn.password_reset', { type: 'person', id: r.user_id });
    await queueEmail(c, deps, { tenantId: r.tenant_id, toUserId: r.user_id, template: 'password_changed', params: { at: new Date().toISOString() } });
    return r;
  });
  if (!done) throw new HttpError('invalid_input', { message: BAD_LINK, fields: { token: BAD_LINK } });
  // The waits of strangers' wrong passwords (and this browser's own) start again: the new password works at once.
  if (done.email_norm) await deps.lockout.passwordReset(done.email_norm, deviceToken(rq.cookies));
  rq.afterCommit(() => deps.jobs?.kick('mail', done.tenant_id));
  return { ok: true };
}

// POST /api/auth/email-change/confirm: the link sent to the new address. Every session ends; the person signs in
// again with the new address. (The notice to the old address went when the change was asked for: email-change.js.)
export async function emailChangeConfirm(rq) {
  const { deps, input } = rq;
  const done = await deps.tx.withSigned(null, null, async (c) => {
    const { rows: [r] } = await c.query('SELECT * FROM crm.redeem_email_token($1)', [input.token]);
    if (!r) return null;
    await audit(c, preauthCtx(r, extraOf(rq)), 'authn.email_changed', { type: 'person', id: r.user_id });
    return r;
  }).catch((e) => {
    if (e.code === '23505') return null;   // the new address belongs to another account by now: nothing changes
    throw e;
  });
  if (!done) {
    const msg = 'This link has expired or was already used. Please ask for a new one from My account.';
    throw new HttpError('invalid_input', { message: msg, fields: { token: msg } });
  }
  return { ok: true };
}

export { freezeCtx };
