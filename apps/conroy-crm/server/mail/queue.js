// The mailer port's "send" (ARCHITECTURE.md §6.1, PHASE-1-BRIEF.md §7.11): one INSERT into crm.email_outbox inside the
// caller's transaction, so an email exists only if the action that sends it commits. Nothing is sent here: the mail
// sender job (server/jobs/mail-sender.js) renders and delivers it a moment later.
//   The address (when given) and the template's values are sealed under the "mail" key, bound to the business and
//   this outbox row. With no address, the sender looks up the person's current address when it sends.
import { TEMPLATES } from './templates.js';
import { cleanHeader } from './render.js';

// q: the transaction's client (any sealed context of the business may queue). deps: { keyring, ids }.
// mail: { tenantId, toUserId, toEmail?, template, params?, dedupeKey? } → the outbox row id
export async function queueEmail(q, deps, { tenantId, toUserId = null, toEmail = null, template, params = {}, dedupeKey = null }) {
  const t = TEMPLATES[template];
  if (!t) throw new Error(`unknown email template ${template}`);
  if (!tenantId) throw new Error('an email belongs to a business');
  if (!toUserId && !toEmail) throw new Error('an email needs a person or an address');
  const id = deps.ids.uuid();
  const subject = cleanHeader(t.subject({ brand: null, person: null, params }), 200);
  const body = deps.keyring.seal('mail', JSON.stringify({ template, params }), `${tenantId}|${id}|body`);
  const to = toEmail ? deps.keyring.seal('mail', String(toEmail).trim(), `${tenantId}|${id}|to`) : null;
  await q.query(`INSERT INTO crm.email_outbox (tenant_id, id, to_user_id, to_email_enc, kind, subject, body_enc, dedupe_key)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [tenantId, id, toUserId, to, t.kind, subject, body, dedupeKey]);
  return id;
}

// Opens what queueEmail sealed (the mail sender, inside a job context for that business).
export function openQueued(keyring, row) {
  const body = JSON.parse(keyring.open('mail', row.body_enc, `${row.tenant_id}|${row.id}|body`).toString('utf8'));
  const to = row.to_email_enc ? keyring.open('mail', row.to_email_enc, `${row.tenant_id}|${row.id}|to`).toString('utf8') : null;
  return { template: body.template, params: body.params || {}, to };
}
