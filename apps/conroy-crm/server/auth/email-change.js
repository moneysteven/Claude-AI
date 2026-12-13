// Asking to change a person's email (THREAT-MODEL T12; API.md §2.1, §3): needs a full session with a fresh code
// (crm.request_email_change refuses otherwise). A link goes to the new address (30 minutes, once) and a notice to the
// old one, sent to the old address itself so it still arrives if the change is confirmed first. Confirming the link
// is POST /api/auth/email-change/confirm (signin.js). Build step 7 puts POST /api/me/email in front of this.
import { audit } from '../audit/log.js';
import { queueEmail } from '../mail/queue.js';
import { maskEmail } from '../mail/templates.js';
import { tokenHash } from './sessions.js';
import { reply } from '../http/server.js';

// c: the request's transaction; ctx: its session. Returns { sentTo } (the new address, masked).
export async function requestEmailChange(c, ctx, deps, { newEmail }) {
  const typed = String(newEmail).trim();
  const emailNorm = typed.toLowerCase();
  const { rows: [me] } = await c.query('SELECT email FROM crm.users WHERE tenant_id = $1 AND id = $2', [ctx.tenantId, ctx.userId]);
  const token = deps.ids.token(32);
  const [minute, mac] = deps.assertion(c, 'email_change', `${emailNorm}|${tokenHash(token).toString('hex')}`);
  await c.query('SELECT crm.request_email_change($1, $2, $3, $4)', [emailNorm, tokenHash(token), minute, mac]);
  await queueEmail(c, deps, { tenantId: ctx.tenantId, toUserId: ctx.userId, toEmail: typed, template: 'email_change_link', params: { token } });
  await queueEmail(c, deps, { tenantId: ctx.tenantId, toUserId: ctx.userId, toEmail: me.email, template: 'email_change_requested', params: { newEmailMasked: maskEmail(typed) } });
  await audit(c, ctx, 'authn.email_change_requested', { type: 'person', id: ctx.userId });
  return { sentTo: maskEmail(typed) };
}

// POST /api/me/email (route me.email: a full session with a fresh code) → 202 {sentTo} (API.md §2.3): the change
// waits for the link. My account (services/me.js, views/account.js) puts this behind its "Change email" form.
export async function changeEmail(rq) {
  const out = await requestEmailChange(rq.db, rq.ctx, rq.deps, { newEmail: rq.input.newEmail });
  rq.afterCommit(() => rq.deps.jobs?.kick('mail', rq.ctx.tenantId));
  return reply.json(202, out);
}
