// Changing your own password (PHASE-1-BRIEF.md §5.2 POST /api/me/password, §7.2; UI.md §17): a full session with a
// fresh code (the route's settings step-up), the current password, and a new one that passes the rules. The database
// (crm.set_credentials) ends the person's other sessions, devices, codes and links and keeps this one; this session
// then gets a new token too, so a cookie copied before the change stops working. Build step 7 adds the My account page.
import { HttpError } from '../http/errors.js';
import { audit } from '../audit/log.js';
import { queueEmail } from '../mail/queue.js';
import { sha256Hex } from '../crypto/hmac.js';
import { verifyPassword, hashPassword, checkNewPassword } from './passwords.js';
import { createSession, deleteSession, sessionCookie, deviceToken } from './sessions.js';

export const WRONG_CURRENT = "That isn't your current password. Please try again.";

export async function changePassword(rq) {
  const { deps, input, ctx } = rq;
  const c = rq.db;
  const { rows: [me] } = await c.query(`SELECT u.password_enc, m.full_name, t.name AS business_name
      FROM crm.users u JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id
      JOIN crm.tenants t ON t.id = u.tenant_id
     WHERE u.tenant_id = $1 AND u.id = $2`, [ctx.tenantId, ctx.userId]);
  const who = { tenantId: ctx.tenantId, userId: ctx.userId };
  const { ok } = me?.password_enc ? await verifyPassword(deps.keyring, me.password_enc, input.currentPassword, who) : { ok: false };
  if (!ok) throw new HttpError('invalid_input', { message: WRONG_CURRENT, fields: { currentPassword: WRONG_CURRENT } });
  await checkNewPassword(input.newPassword, { names: [me.full_name, me.business_name], field: 'newPassword', deps, ip: rq.ip });

  const enc = await hashPassword(deps.keyring, input.newPassword, who);
  const fields = JSON.stringify({ password_enc: enc, breach_checked_at: 'now' });
  const [minute, mac] = deps.assertion(c, 'credentials', `${ctx.userId}|${sha256Hex(Buffer.from(fields, 'utf8'))}`);
  await c.query('SELECT crm.set_credentials($1, $2, $3, $4)', [ctx.userId, fields, minute, mac]);

  // A new token for this device; the old row goes. The settings window carries over (UI.md §3.7: settings changes
  // ask for a code once, then not again for 10 minutes), restarted from now by crm.create_session.
  const s = await createSession(c, deps.assertion, deps.ids, {
    userId: ctx.userId, settingsFresh: !!ctx.settingsFresh, device: deviceToken(rq.cookies), ip: rq.ip, userAgent: rq.userAgent,
  });
  await deleteSession(c, rq.sessionToken);
  await audit(c, { ...ctx, sessionRef: s.sessionRef }, 'authn.password_changed', { type: 'person', id: ctx.userId });
  await queueEmail(c, deps, { tenantId: ctx.tenantId, toUserId: ctx.userId, template: 'password_changed', params: { at: new Date().toISOString() } });
  rq.afterCommit(() => deps.jobs?.kick('mail', ctx.tenantId));
  rq.setCookie(sessionCookie(s.token));
  return { ok: true };
}
