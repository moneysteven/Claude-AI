// Emailed 6-digit codes (PHASE-1-BRIEF.md §7.4; OWNER-DECISIONS D11): confirming the email at sign-up and, from build
// step 7, the fresh code before settings changes. A code comes from crypto.randomInt, is stored only as
//   HMAC(CRM_HMAC_KEY, "code|" + session ref + "|" + code)
// lasts 10 minutes, allows 5 tries, and is bound to the session that asked for it (the table's policy shows a session
// only its own codes). A new code replaces the old one. Sends are limited per session by the route's bucket (3 in 15
// minutes). (The brief's form of the HMAC is used; the schema comment's "code|id" form is older.)
import { randomInt } from 'node:crypto';
import { hmac, safeEqual } from '../crypto/hmac.js';
import { queueEmail } from '../mail/queue.js';
import { audit } from '../audit/log.js';

export const CODE_MINUTES = 10;
export const CODE_TRIES = 5;

export function makeCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export function codeHmac(hmacKey, sessionRef, code) {
  return hmac(hmacKey, `code|${sessionRef}|${code}`);
}

// Makes a new code for this session (the old ones stop working), queues the email and writes the log row, all in
// the caller's transaction. c: the transaction's client; ctx: the session (full or restricted); purpose: verify_email
// or step_up. Returns nothing: the code exists only in the email.
export async function sendCode(c, ctx, deps, { purpose }) {
  const code = makeCode();
  await c.query('DELETE FROM crm.email_codes WHERE tenant_id = $1 AND user_id = $2 AND session_ref = $3 AND purpose = $4',
    [ctx.tenantId, ctx.userId, ctx.sessionRef, purpose]);
  await c.query(`INSERT INTO crm.email_codes (tenant_id, user_id, purpose, session_ref, code_hmac, expires_at)
    VALUES ($1, $2, $3, $4, $5, now() + make_interval(mins => $6))`,
  [ctx.tenantId, ctx.userId, purpose, ctx.sessionRef, codeHmac(deps.config.secrets.hmacKey, ctx.sessionRef, code), CODE_MINUTES]);
  await queueEmail(c, deps, { tenantId: ctx.tenantId, toUserId: ctx.userId, template: 'email_code', params: { code, purpose } });
  await audit(c, ctx, 'authn.email_code_sent', { type: 'person', id: ctx.userId }, { detail: { purpose } });
}

// Checks a typed code against this session's newest code. → { ok: true } | { ok: false, reason, triesLeft }
//   reason: wrong (tries left), used_up (5 wrong tries: send a new code), none (no code, expired or used).
export async function checkCode(c, ctx, deps, { purpose, code }) {
  const { rows: [row] } = await c.query(`SELECT id, code_hmac, attempts FROM crm.email_codes
    WHERE tenant_id = $1 AND user_id = $2 AND session_ref = $3 AND purpose = $4 AND used_at IS NULL AND expires_at > now()
    ORDER BY created_at DESC LIMIT 1 FOR UPDATE`, [ctx.tenantId, ctx.userId, ctx.sessionRef, purpose]);
  if (!row) return { ok: false, reason: 'none', triesLeft: 0 };
  if (row.attempts >= CODE_TRIES) return { ok: false, reason: 'used_up', triesLeft: 0 };
  const want = codeHmac(deps.config.secrets.hmacKey, ctx.sessionRef, String(code));
  if (safeEqual(want, row.code_hmac)) {
    await c.query('UPDATE crm.email_codes SET used_at = now() WHERE id = $1', [row.id]);
    return { ok: true };
  }
  const { rows: [u] } = await c.query('UPDATE crm.email_codes SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts', [row.id]);
  const triesLeft = Math.max(0, CODE_TRIES - u.attempts);
  return { ok: false, reason: triesLeft === 0 ? 'used_up' : 'wrong', triesLeft };
}
