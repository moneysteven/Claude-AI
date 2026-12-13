// My account (PHASE-1-BRIEF.md §1.5, §5.2; API.md §2.3; UI.md §17): your own name, phone and reminder choice, your
// password and email (auth/password-change.js and auth/email-change.js, both behind the settings code), and the
// devices you are signed in on, with "Sign out" for each and "Sign out all other devices".
//   GET   /api/me                    your own person and membership rows
//   PATCH /api/me                    your own name, phone, daily reminder (no code: they are yours)
//   GET   /api/me/sessions           your sessions: an opaque id (the session reference), device, last active
//   DELETE /api/me/sessions/:id      one of your other sessions               session.ended_by_self
//   DELETE /api/me/sessions          every other session: crm.end_access     session.ended_by_self
// Every query names the business and the person (tenant_id = $1 AND user_id = $2); row-level security shows a
// session only its own person's sessions, and the guard on crm.memberships lets a person change only their own name,
// phone and reminder choice. An id that is not one of your sessions (another person's, another business's, made up)
// gets the same 404.
import { HttpError } from '../http/errors.js';
import { reply } from '../http/server.js';
import { audit } from '../audit/log.js';
import { deviceLabel } from '../auth/sessions.js';
import { WORDS } from '../../shared/plain-words.js';

export { changePassword } from '../auth/password-change.js';
export { changeEmail } from '../auth/email-change.js';

const PHONE = /^[0-9+()\-. ]{0,32}$/;
const REF_SQL = "encode(substring(s.token_hash FROM 1 FOR 8), 'hex')";

async function readMe(c, ctx) {
  const { rows: [m] } = await c.query(`SELECT u.email, u.totp_enabled_at, m.full_name, m.phone, m.job_title, m.access_level, m.daily_reminder
      FROM crm.users u JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id
     WHERE u.tenant_id = $1 AND u.id = $2`, [ctx.tenantId, ctx.userId]);
  if (!m) throw new HttpError('not_found');
  let recoveryCodesLeft = null;
  if (m.totp_enabled_at) {
    const { rows: [r] } = await c.query('SELECT count(*)::int AS n FROM crm.recovery_codes WHERE tenant_id = $1 AND user_id = $2 AND used_at IS NULL', [ctx.tenantId, ctx.userId]);
    recoveryCodesLeft = r.n;
  }
  return {
    fullName: m.full_name,
    email: m.email,
    phone: m.phone || null,
    jobTitle: m.job_title || null,
    level: m.access_level,
    dailyReminder: m.daily_reminder,
    twoStepOn: !!m.totp_enabled_at,
    recoveryCodesLeft,
  };
}

// GET /api/me
export async function getMe(rq) {
  return readMe(rq.db, rq.ctx);
}

// PATCH /api/me
export async function updateMe(rq) {
  const { db: c, ctx, input } = rq;
  const set = {};
  if (input.fullName !== undefined) {
    const name = input.fullName.normalize('NFC').trim().replace(/\s+/g, ' ');
    if (!name) throw new HttpError('invalid_input', { fields: { fullName: 'required' } });
    set.full_name = name;
  }
  if (input.phone !== undefined) {
    const phone = input.phone.trim().replace(/\s+/g, ' ');
    if (!PHONE.test(phone) || (phone && !/[0-9]/.test(phone))) {
      throw new HttpError('invalid_input', { fields: { phone: WORDS.account.phoneProblem } });
    }
    set.phone = phone || null;
  }
  if (input.dailyReminder !== undefined) set.daily_reminder = input.dailyReminder;
  const keys = Object.keys(set);
  if (keys.length) {
    const { rowCount } = await c.query(`UPDATE crm.memberships SET ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')}
       WHERE tenant_id = $1 AND user_id = $2`, [ctx.tenantId, ctx.userId, ...keys.map((k) => set[k])]);
    if (rowCount !== 1) throw new HttpError('not_found');
  }
  return { me: await readMe(c, ctx) };
}

// GET /api/me/sessions: newest activity first; this device first among equals.
export async function listSessions(rq) {
  const { db: c, ctx } = rq;
  const { rows } = await c.query(`SELECT ${REF_SQL} AS ref, s.user_agent, s.last_activity_at
      FROM crm.sessions s WHERE s.tenant_id = $1 AND s.user_id = $2 AND s.restriction IS NULL
     ORDER BY s.last_activity_at DESC LIMIT 50`, [ctx.tenantId, ctx.userId]);
  const items = rows.map((r) => ({
    id: r.ref,
    device: deviceLabel(r.user_agent || ''),
    approxPlace: null,
    lastActive: r.last_activity_at.toISOString(),
    current: r.ref === ctx.sessionRef,
  }));
  items.sort((a, b) => Number(b.current) - Number(a.current));
  return { items };
}

// DELETE /api/me/sessions/:id: one of your other devices. This device signs out with Sign out (which also clears what
// the browser kept); asking for it here is refused in plain words.
export async function endSession(rq) {
  const { db: c, ctx, params } = rq;
  if (params.id === ctx.sessionRef) {
    throw new HttpError('invalid_input', { message: WORDS.account.thisDevice, fields: { id: WORDS.account.thisDevice } });
  }
  const { rows } = await c.query(`DELETE FROM crm.sessions s WHERE s.tenant_id = $1 AND s.user_id = $2 AND ${REF_SQL} = $3
      RETURNING s.user_agent`, [ctx.tenantId, ctx.userId, params.id]);
  if (!rows.length) throw new HttpError('not_found');
  await audit(c, ctx, 'session.ended_by_self', { type: 'person', id: ctx.userId }, { detail: { which: 'one', device: deviceLabel(rows[0].user_agent || '') } });
  return reply.empty(204);
}

// DELETE /api/me/sessions: every other device (crm.end_access keeps this session and its device, and also removes
// half-finished sign-ins, unused reset and email-change links and the other remembered devices).
export async function endOtherSessions(rq) {
  const { db: c, ctx } = rq;
  const { rows: [r] } = await c.query('SELECT crm.end_access($1, $2) AS n', [ctx.userId, ctx.sessionRef]);
  await audit(c, ctx, 'session.ended_by_self', { type: 'person', id: ctx.userId }, { detail: { which: 'all_others', sessions: r.n } });
  return reply.empty(204);
}
