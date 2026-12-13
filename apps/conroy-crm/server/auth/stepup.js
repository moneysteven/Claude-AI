// Step-up: the emailed 6-digit code before settings changes and downloads (PHASE-1-BRIEF.md §5.2, §7.4; API.md §0,
// §2.1; UI.md §3.7).
//   POST /api/auth/step-up/send-code {purpose}  → 202 {sentTo}   a new code for this session (3 sends in 15 minutes)
//   POST /api/auth/step-up {purpose, code}      → {freshUntil}   'settings': 10 minutes of settings changes
//                                                 {grantId, expiresAt} 'download': one use of that route and filters
// Only crm.grant_step_up opens the settings window, with a signed statement bound to this session; the database's
// guards then allow branding, settings, logo-file, team and rule writes for 10 minutes. A sign-in never opens it. A
// password is never accepted here (the route's schema refuses any field it does not declare).
//
// Wrong codes: each code allows 5 tries (codes.js), and 5 wrong codes in one session end that session, whichever
// codes they were typed against (sending a new code does not start the count again). The count lives in
// crm.rate_counters (the app cannot write crm.sessions.step_up_failures), keyed by HMAC of the session and kept
// until a day after the session's 12-hour limit; like step_up_failures in crm.grant_step_up, a right code clears it.
//
// Downloads (phase 2 adds the routes): the page asks for a grant for one route and one set of filters; the route's
// own transaction then uses it up (useDownloadGrant, called by the request pipeline for every route declared with
// stepUp: 'download'), so a download without its log row, or two downloads from one code, cannot happen.
import { createHash } from 'node:crypto';
import { HttpError } from '../http/errors.js';
import { reply } from '../http/server.js';
import { audit } from '../audit/log.js';
import { keyedHash } from '../crypto/hmac.js';
import { sendCode, checkCode } from './codes.js';
import { deleteSession, expiredSessionCookie, tokenHash } from './sessions.js';
import { maskEmail } from '../mail/templates.js';
import { WORDS } from '../../shared/plain-words.js';

export const SETTINGS_MINUTES = 10;
export const GRANT_MINUTES = 2;
export const SESSION_WRONG_CODES = 5;

// The same JSON for the same filters whatever order the keys came in (the grant is bound to its hash).
export function canonicalJson(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(',')}}`;
}
export const filterHash = (filters) => createHash('sha256').update(canonicalJson(filters ?? {}), 'utf8').digest();

// POST /api/auth/step-up/send-code
export async function sendStepUpCode(rq) {
  const { db: c, ctx, deps } = rq;
  await sendCode(c, ctx, deps, { purpose: 'step_up' });
  const { rows: [u] } = await c.query('SELECT email FROM crm.users WHERE tenant_id = $1 AND id = $2', [ctx.tenantId, ctx.userId]);
  rq.afterCommit(() => deps.jobs?.kick('mail', ctx.tenantId));
  return reply.json(202, { sentTo: maskEmail(u?.email) });
}

const wrongCode = () => new HttpError('invalid_input', { message: WORDS.code.wrong, fields: { code: WORDS.code.wrong } });
const sendNew = () => new HttpError('invalid_input', { message: WORDS.code.tooMany, fields: { code: WORDS.code.tooMany } });

// This session's wrong-code count: one more, and the new total. The row is keyed by the session and dated by the
// session's own 12-hour limit, so it is the same row for the whole life of the session.
const failKey = (deps, token) => keyedHash(deps.config.secrets.hmacKey, 'rate', `stepup_fail|${tokenHash(token).toString('hex')}`);
async function countWrongCode(c, deps, token) {
  const { rows: [r] } = await c.query(`INSERT INTO crm.rate_counters (key, window_start, count)
      SELECT $1, s.absolute_expires_at, 1 FROM crm.sessions s WHERE s.token_hash = $2
      ON CONFLICT (key, window_start) DO UPDATE SET count = crm.rate_counters.count + 1
      RETURNING count`, [failKey(deps, token), tokenHash(token)]);
  return r ? r.count : SESSION_WRONG_CODES;
}
async function clearWrongCodes(c, deps, token) {
  await c.query('DELETE FROM crm.rate_counters WHERE key = $1', [failKey(deps, token)]);
}

// POST /api/auth/step-up
export async function verifyStepUp(rq) {
  const { db: c, ctx, deps, input } = rq;
  const r = await checkCode(c, ctx, deps, { purpose: 'step_up', code: input.code });
  if (!r.ok) {
    const wrongInSession = r.reason === 'none' ? 0 : await countWrongCode(c, deps, rq.sessionToken);
    if (r.reason === 'used_up' || wrongInSession >= SESSION_WRONG_CODES) {
      // Five wrong codes in this session: it ends (the page shows "signed out"; its live stream closes at once).
      await audit(c, ctx, 'authn.step_up_locked', { type: 'person', id: ctx.userId }, { outcome: 'denied', detail: { purpose: input.purpose } });
      await deleteSession(c, rq.sessionToken);
      rq.setCookie(expiredSessionCookie());
      return reply.fail(new HttpError('signed_out'));
    }
    await audit(c, ctx, 'authn.step_up_fail', { type: 'person', id: ctx.userId }, { outcome: 'failure', detail: { purpose: input.purpose, reason: r.reason } });
    return reply.fail(r.reason === 'wrong' ? wrongCode() : sendNew());
  }
  await clearWrongCodes(c, deps, rq.sessionToken);
  if (input.purpose === 'settings') {
    const [minute, mac] = deps.assertion(c, 'step_up', `${ctx.sessionRef}|settings|-|-`);
    await c.query('SELECT crm.grant_step_up($1, NULL, NULL, $2, $3)', ['settings', minute, mac]);
    const { rows: [s] } = await c.query('SELECT settings_fresh_until FROM crm.sessions WHERE token_hash = $1', [tokenHash(rq.sessionToken)]);
    await audit(c, ctx, 'authn.step_up_success', { type: 'person', id: ctx.userId }, { detail: { purpose: 'settings' } });
    return { freshUntil: (s?.settings_fresh_until || new Date(Date.now() + SETTINGS_MINUTES * 60_000)).toISOString() };
  }
  if (!input.route || !input.route.startsWith('/api/downloads/')) throw new HttpError('invalid_input', { fields: { route: 'format' } });
  const fh = filterHash(input.filters);
  const [minute, mac] = deps.assertion(c, 'step_up', `${ctx.sessionRef}|download|${input.route}|${fh.toString('hex')}`);
  const { rows: [g] } = await c.query('SELECT crm.grant_step_up($1, $2, $3, $4, $5) AS id', ['download', input.route, fh, minute, mac]);
  const { rows: [row] } = await c.query('SELECT expires_at FROM crm.step_up_grants WHERE tenant_id = $1 AND id = $2', [ctx.tenantId, g.id]);
  await audit(c, ctx, 'authn.step_up_success', { type: 'person', id: ctx.userId }, { detail: { purpose: 'download', route: input.route } });
  return { grantId: g.id, expiresAt: (row?.expires_at || new Date(Date.now() + GRANT_MINUTES * 60_000)).toISOString() };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Uses up a download grant inside the download's own transaction: this session's grant, for this exact path and
// these filters, not expired. → the grant id, or throws 403 step_up_required (the page asks for a new code). The
// policy on crm.step_up_grants shows a session only its own grants, and the row is deleted here, so it works once;
// if the download fails afterwards its transaction rolls back and the grant is still there.
export async function useDownloadGrant(c, ctx, { grantId, route, filters }) {
  if (typeof grantId !== 'string' || !UUID.test(grantId)) throw new HttpError('step_up_required');
  const { rows } = await c.query(`DELETE FROM crm.step_up_grants
     WHERE tenant_id = $1 AND id = $2 AND user_id = $3 AND session_ref = $4 AND route = $5 AND filter_hash = $6 AND expires_at > now()
     RETURNING id`, [ctx.tenantId, grantId, ctx.userId, ctx.sessionRef, route, filterHash(filters)]);
  if (!rows.length) throw new HttpError('step_up_required');
  return rows[0].id;
}
