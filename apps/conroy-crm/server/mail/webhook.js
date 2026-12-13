// POST /webhooks/mail (PHASE-1-BRIEF.md §5.1, §7.11): the mail provider's bounce and complaint notices. The provider
// calls with HTTP Basic credentials whose password is MAIL_WEBHOOK_SECRET (Postmark's webhook form), checked in
// constant time. A hard bounce or a spam complaint adds the address (as a keyed hash) to crm.email_suppressions, so
// the mail sender never writes to it again; the platform log records it. Without a configured secret the route
// answers the identical 404. Nothing in the notice is trusted beyond the address and its type.
import { reply } from '../http/server.js';
import { HttpError } from '../http/errors.js';
import { safeEqual } from '../crypto/hmac.js';
import { platformLog, emailRef } from '../audit/platform.js';
import { emailHmac } from '../jobs/mail-sender.js';

function secretFrom(header) {
  const m = /^Basic ([A-Za-z0-9+/=]{1,400})$/.exec(String(header || ''));
  if (!m) return null;
  const text = Buffer.from(m[1], 'base64').toString('utf8');
  const i = text.indexOf(':');
  return i < 0 ? null : text.slice(i + 1);
}

export async function mailWebhook(rq) {
  const { deps } = rq;
  const secret = deps.config.secrets.mailWebhookSecret;
  if (!secret) return reply.notFound();
  const hmacKey = deps.config.secrets.hmacKey;
  if (!safeEqual(secretFrom(rq.req.headers.authorization) ?? '', secret)) {
    await platformLog(deps.pools.web, hmacKey, 'mail.webhook_bad_signature', { ip: rq.ip });
    throw new HttpError(401, 'signed_out', { message: 'Not accepted.' });
  }
  let note;
  try { note = JSON.parse(Buffer.from(rq.input || '').toString('utf8')); } catch { throw new HttpError('invalid_input'); }
  const email = typeof note?.Email === 'string' ? note.Email.trim().toLowerCase() : '';
  const kind = note?.RecordType === 'SpamComplaint' ? 'complaint'
    : note?.RecordType === 'Bounce' && ['HardBounce', 'BadEmailAddress', 'ManuallyDeactivated', 'SpamNotification'].includes(note?.Type) ? 'bounce' : null;
  if (!email || !email.includes('@') || email.length > 254 || !kind) return reply.empty(200);
  await deps.pools.web.query('INSERT INTO crm.email_suppressions (email_hmac, reason) VALUES ($1, $2) ON CONFLICT (email_hmac) DO NOTHING',
    [emailHmac(hmacKey, email), kind]);
  await platformLog(deps.pools.web, hmacKey, 'mail.suppressed', { ip: rq.ip, detail: { reason: kind, email: emailRef(hmacKey, email) } });
  return reply.empty(200);
}
