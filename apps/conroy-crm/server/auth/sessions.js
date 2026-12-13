// Sessions and cookies (PHASE-1-BRIEF.md §7.2).
//   __Host-crm_s    32 random bytes, base64url; Secure, HttpOnly, SameSite=Strict, Path=/, no Domain, no Max-Age (it
//                   closes with the browser); the database keeps only SHA-256 of it, with a 12-hour absolute limit and
//                   the idle limit. A new token at sign-in, after the email code and at a password change.
//   __Host-crm_dev  32 random bytes, 180 days, only its hash is stored: used for "new sign-in" emails and to give the
//                   person's own device its own short-wait counter. It never skips anything.
import { sha256 } from '../crypto/hmac.js';
import { serializeCookie, SESSION_COOKIE, DEVICE_COOKIE } from '../http/cookies.js';

export const DEVICE_DAYS = 180;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const tokenHash = (token) => sha256(Buffer.from(String(token), 'utf8'));
export const sessionRef = (token) => tokenHash(token).subarray(0, 8).toString('hex');

export function newToken(ids) {
  const t = ids.token(32);
  if (!TOKEN.test(t)) throw new Error('a session token is 32 random bytes in base64url');
  return t;
}

export const sessionCookie = (token) => serializeCookie(SESSION_COOKIE, token, {});
export const expiredSessionCookie = () => serializeCookie(SESSION_COOKIE, '', { expire: true });
export const deviceCookie = (token) => serializeCookie(DEVICE_COOKIE, token, { maxAge: DEVICE_DAYS * 86400 });

// The device cookie a request carried, if it has the right shape; otherwise null (a new one is made at sign-in).
export function deviceToken(cookies) {
  const v = cookies?.get?.(DEVICE_COOKIE);
  return typeof v === 'string' && TOKEN.test(v) ? v : null;
}

// "Chrome on Android", "Safari on iPhone": the label in "new sign-in" emails and the signed-in devices list.
export function deviceLabel(userAgent = '') {
  const ua = String(userAgent);
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\/|CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'A browser';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook'
      : /Linux/.test(ua) ? 'Linux' : 'a computer';
  return `${browser} on ${os}`;
}

// crm.create_session with its signed statement (schema.sql PART 11b §6):
//   session | <hex token hash>|<person id>|<restriction or ->|<two_step_ok>|<settings_fresh>|<hex device hash or ->
// c: the open transaction's client (the statement is signed for its connection). Returns { token, sessionRef }.
export async function createSession(c, assertion, ids, {
  userId, restriction = null, twoStepOk = false, settingsFresh = false, device = null, ip = null, userAgent = null,
}) {
  const token = newToken(ids);
  const h = tokenHash(token);
  const dh = device ? tokenHash(device) : null;
  const payload = `${h.toString('hex')}|${userId}|${restriction || '-'}|${!!twoStepOk}|${!!settingsFresh}|${dh ? dh.toString('hex') : '-'}`;
  const [minute, mac] = assertion(c, 'session', payload);
  const { rows: [r] } = await c.query('SELECT crm.create_session($1,$2,$3,$4,$5,$6,$7,$8::inet,$9,$10,$11) AS ref', [
    h, userId, restriction, !!twoStepOk, !!settingsFresh, dh, device ? deviceLabel(userAgent) : null, ip, userAgent ? String(userAgent).slice(0, 256) : null, minute, mac,
  ]);
  return { token, sessionRef: r.ref };
}

// Deletes the session this transaction belongs to (sign-out, and the old session after the email code).
export async function deleteSession(c, token) {
  await c.query('DELETE FROM crm.sessions WHERE token_hash = $1', [tokenHash(token)]);
}
