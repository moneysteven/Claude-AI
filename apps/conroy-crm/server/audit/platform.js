// The operator-only platform log (crm.platform_log): events that belong to no business, or that must not reveal
// one (sign-in failures for unknown emails, sign-up with a registered email, CSP reports, the breach check being
// unreachable, mail webhook signature failures, log integrity alerts). Addresses and emails go in as HMACs only.
import { keyedHash } from '../crypto/hmac.js';

const EVENT = /^[a-z_]+(\.[a-z_]+)+$/;
const SECRET_KEY = /pass(word)?|code|token|cookie|secret|key|mac|csrf|otp|authorization|body/i;

function clean(detail) {
  const out = {};
  for (const [k, v] of Object.entries(detail || {})) {
    if (SECRET_KEY.test(k)) throw new Error(`platform log detail must not carry "${k}"`);
    if (v !== undefined) out[k] = v;
  }
  if (Buffer.byteLength(JSON.stringify(out)) > 4000) throw new Error('platform log detail is too large');
  return out;
}

// q: a pool or a client (inside a transaction, so the line commits with the work). ip: a raw address, hashed here.
export async function platformLog(q, hmacKey, event, { ip = null, detail = {} } = {}) {
  if (!EVENT.test(event)) throw new Error(`bad platform log event ${event}`);
  await q.query('INSERT INTO crm.platform_log (event, ip_hmac, detail) VALUES ($1, $2, $3::jsonb)',
    [event, ip ? keyedHash(hmacKey, 'ip', ip) : null, JSON.stringify(clean(detail))]);
}

// An email as it may appear in the platform log: a short keyed hash, never the address.
export function emailRef(hmacKey, emailNorm) {
  return keyedHash(hmacKey, 'email', emailNorm).toString('hex').slice(0, 16);
}
