// Sign-up (PHASE-1-BRIEF.md §5.2, §10; API.md §2.1; OWNER-DECISIONS D11): step 1 creates the business and its owner,
// step 1b confirms the email with a 6-digit code.
//
// POST /api/signup always answers 202 {next: "confirm_email", sentTo, csrfToken} with a cookie, after about the same
// time, whether or not the email already has an account:
//   new email       one transaction: crm.signin_lookup (no one), crm.begin_signup, the business, owner, membership,
//                   settings, plan, log rows and a session restricted to "confirm email"; a second one, inside that
//                   session, stores the code and queues its email.
//   existing email  nothing is created: that address gets "Someone tried to start a business with this email", the
//                   platform log notes it (the email as a keyed hash), and the cookie is sign-up's decoy
//                   (server/auth/decoy.js): it matches no session, and every route answers it exactly as it answers
//                   the real sign-up cookie, for the same 30 minutes.
// The password is checked and scrypt-hashed before the paths part, so both take the same time; the database work
// after that is padded to the same length.
import { performance } from 'node:perf_hooks';
import { HttpError } from '../http/errors.js';
import { reply } from '../http/server.js';
import { csrfToken } from '../http/csrf.js';
import { audit } from '../audit/log.js';
import { platformLog, emailRef } from '../audit/platform.js';
import { checkNewPassword, hashPassword } from '../auth/passwords.js';
import { createSession, deleteSession, sessionCookie, deviceCookie, deviceToken, newToken } from '../auth/sessions.js';
import { newDecoy, decoyRef } from '../auth/decoy.js';
import { sendCode, checkCode } from '../auth/codes.js';
import { queueEmail } from '../mail/queue.js';
import { maskEmail } from '../mail/templates.js';
import { slugify, newSigninLink } from './slug.js';
import { sha256Hex } from '../crypto/hmac.js';
import { WORDS } from '../../shared/plain-words.js';

export const DEFAULT_ACCENT = '#334155';
// The database part of sign-up is padded to this many milliseconds (both paths), so its length says nothing.
export const PAD_MS = 250;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const extraOf = (rq) => ({ requestId: rq.requestId, ip: rq.ip, userAgent: rq.userAgent });

function signupCtx(tenantId, userId, rq) {
  return Object.freeze({ status: 'signup', tenantId, userId, level: 'full', ...extraOf(rq), sessionRef: null });
}

function allowedOnStaging(list, emailNorm) {
  if (!list.length) return true;
  return list.some((x) => (x.startsWith('@') ? emailNorm.endsWith(x) : emailNorm === x));
}

export async function createSignup(rq) {
  const { deps, input } = rq;
  const { tx, keyring, assertion, ids, config } = deps;
  const hmacKey = config.secrets.hmacKey;
  const email = input.email.trim();
  const emailNorm = email.toLowerCase();
  if (!allowedOnStaging(config.stagingSignupAllowlist, emailNorm)) throw new HttpError('not_allowed');

  // The same for both paths: the password rules (with the breach check), new ids and one scrypt hash.
  await checkNewPassword(input.password, { names: [input.businessName, input.ownerName], deps, ip: rq.ip });
  const tenantId = ids.uuid();
  const userId = ids.uuid();
  const passwordEnc = await hashPassword(keyring, input.password, { tenantId, userId });
  const started = performance.now();

  let result;
  try {
    result = await tx.withSigned('signin', emailNorm, async (c, [minute, mac], sign) => {
      const { rows: [existing] } = await c.query('SELECT tenant_id, user_id FROM crm.signin_lookup($1, $2, $3)', [emailNorm, minute, mac]);
      if (existing) return { existing };
      const [m2, mac2] = sign('signup', tenantId);
      await c.query('SELECT crm.begin_signup($1, $2, $3)', [tenantId, m2, mac2]);
      const slug = slugify(input.businessName);
      await c.query(`INSERT INTO crm.tenants (id, name, slug, signin_link, country, currency, time_zone, accent_color)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [tenantId, input.businessName.trim(), slug, newSigninLink(slug, ids.crockford), input.country, input.currency, input.timeZone, DEFAULT_ACCENT]);
      await c.query(`INSERT INTO crm.users (tenant_id, id, email_norm, email, password_enc, password_set_at, breach_checked_at)
        VALUES ($1, $2, $3, $4, $5, now(), now())`, [tenantId, userId, emailNorm, email, passwordEnc]);
      await c.query(`INSERT INTO crm.memberships (tenant_id, user_id, full_name, access_level, is_owner, created_by)
        VALUES ($1, $2, $3, 'full', true, $2)`, [tenantId, userId, input.ownerName.trim()]);
      await c.query('UPDATE crm.tenants SET owner_user_id = $2 WHERE id = $1', [tenantId, userId]);
      await c.query('INSERT INTO crm.tenant_settings (tenant_id, updated_by) VALUES ($1, $2)', [tenantId, userId]);
      await c.query('INSERT INTO crm.tenant_plans (tenant_id) VALUES ($1)', [tenantId]);
      const ctx = signupCtx(tenantId, userId, rq);
      await audit(c, ctx, 'tenant.created', { type: 'business', id: tenantId, label: input.businessName.trim() }, { detail: { country: input.country, currency: input.currency, timeZone: input.timeZone } });
      await audit(c, ctx, 'authn.signup', { type: 'person', id: userId });
      const session = await createSession(c, assertion, ids, { userId, restriction: 'verify_email', ip: rq.ip, userAgent: rq.userAgent });
      return { session };
    });
  } catch (e) {
    // Two sign-ups racing for one new email: the second takes the existing-email path.
    if (e?.code !== '23505') throw e;
    result = await tx.withSigned('signin', emailNorm, async (c, [minute, mac]) => {
      const { rows: [existing] } = await c.query('SELECT tenant_id, user_id FROM crm.signin_lookup($1, $2, $3)', [emailNorm, minute, mac]);
      if (!existing) throw e;
      return { existing };
    });
  }

  let token;
  let mailTenant;
  if (result.session) {
    token = result.session.token;
    await tx.withRequest(token, 'active', async (c, ctx) => {
      await sendCode(c, ctx, deps, { purpose: 'verify_email' });
    }, extraOf(rq));
    mailTenant = tenantId;
  } else {
    const ex = result.existing;
    await tx.withSigned('signin', emailNorm, async (c, [minute, mac]) => {
      // The lookup again seals the existing business's pre-sign-in context, which may queue its person an email.
      await c.query('SELECT 1 FROM crm.signin_lookup($1, $2, $3)', [emailNorm, minute, mac]);
      await queueEmail(c, deps, { tenantId: ex.tenant_id, toUserId: ex.user_id, template: 'signup_attempt' });
      await platformLog(c, hmacKey, 'signup.existing_email', { ip: rq.ip, detail: { email: emailRef(hmacKey, emailNorm) } });
    });
    token = newDecoy(hmacKey, ids, (deps.clock || Date).now());   // the same shape as a session cookie, matching nothing
    mailTenant = ex.tenant_id;
  }
  rq.afterCommit(() => deps.jobs?.kick('mail', mailTenant));
  const left = PAD_MS - (performance.now() - started);
  if (left > 0) await sleep(left);
  rq.setCookie(sessionCookie(token));
  return reply.json(202, { next: 'confirm_email', sentTo: maskEmail(email), csrfToken: csrfToken(hmacKey, token) });
}

// The code step's answers for a code that did not work (UI.md §2.1).
const wrongCode = () => new HttpError('invalid_input', { message: WORDS.code.wrong, fields: { code: WORDS.code.wrong } });
const sendNew = () => new HttpError('invalid_input', { message: WORDS.code.tooMany, fields: { code: WORDS.code.tooMany } });

// POST /api/signup/verify-email. The right code: the email is confirmed, the restricted session is replaced by a full
// one (new cookie) whose settings window is open for 10 minutes. A wrong one: its try is counted and logged, and the
// transaction still commits (reply.fail). The decoy: always "That code didn't work", counted the same way.
export async function verifyEmail(rq) {
  const { deps, input } = rq;
  if (rq.ctx.decoy) return decoyVerify(rq);
  const { db: c, ctx } = rq;
  const r = await checkCode(c, ctx, deps, { purpose: 'verify_email', code: input.code });
  if (!r.ok) {
    await audit(c, ctx, 'authn.email_code_fail', { type: 'person', id: ctx.userId }, { outcome: 'failure', detail: { purpose: 'verify_email', reason: r.reason } });
    return reply.fail(r.reason === 'wrong' ? wrongCode() : sendNew());
  }
  const fields = JSON.stringify({ email_verified_at: 'now' });
  const [minute, mac] = deps.assertion(c, 'credentials', `${ctx.userId}|${sha256Hex(Buffer.from(fields, 'utf8'))}`);
  await c.query('SELECT crm.set_credentials($1, $2, $3, $4)', [ctx.userId, fields, minute, mac]);
  const device = deviceToken(rq.cookies) || newToken(deps.ids);
  const { rows: [me] } = await c.query('SELECT email_norm FROM crm.users WHERE tenant_id = $1 AND id = $2', [ctx.tenantId, ctx.userId]);
  const session = await createSession(c, deps.assertion, deps.ids, {
    userId: ctx.userId, restriction: null, settingsFresh: true, device, ip: rq.ip, userAgent: rq.userAgent,
  });
  await deleteSession(c, rq.sessionToken);
  await audit(c, { ...ctx, sessionRef: session.sessionRef }, 'authn.email_verified', { type: 'person', id: ctx.userId });
  // This device signed up, so signing in from it later is not a "new sign-in".
  rq.afterCommit(() => deps.lockout.rememberDevice(me.email_norm, device));
  rq.setCookie(sessionCookie(session.token));
  rq.setCookie(deviceCookie(device));
  return { next: 'logo' };
}

// The decoy's code step: the same answers in the same order (wrong, then "send a new code" after 5 tries).
async function decoyVerify(rq) {
  const tries = await rq.deps.limiter.add('decoy_tries', decoyRef(rq.sessionToken));
  throw tries >= 5 ? sendNew() : wrongCode();
}

// POST /api/signup/resend-code: a new code (the old one stops working); the route's bucket allows 3 in 15 minutes.
export async function resendCode(rq) {
  const { deps } = rq;
  if (rq.ctx.decoy) {
    await deps.limiter.reset('decoy_tries', decoyRef(rq.sessionToken));
    return reply.json(202, {});
  }
  await sendCode(rq.db, rq.ctx, deps, { purpose: 'verify_email' });
  rq.afterCommit(() => deps.jobs?.kick('mail', rq.ctx.tenantId));
  return reply.json(202, {});
}
