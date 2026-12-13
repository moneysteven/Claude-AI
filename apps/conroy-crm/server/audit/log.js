// The security-log writer (ARCHITECTURE.md §2 step 12): one INSERT into crm_log.security_log, inside the caller's
// transaction, so an action and its log row commit together. The database sets seq, time and the hash chain.
// Never logged: passwords, codes, tokens, cookies, keys, email bodies (API.md §8). detail is checked for those keys.
const EVENT = /^[a-z_]+(\.[a-z_]+)+$/;
const OUTCOMES = new Set(['success', 'failure', 'denied', 'alert']);
const SECRET_KEY = /pass(word)?|code|token|cookie|secret|key|mac|csrf|otp|totp|recovery|authorization|body/i;

const SQL = `INSERT INTO crm_log.security_log
  (tenant_id, actor_user_id, actor_level, actor_label, event, target_type, target_id, target_label, outcome, ip,
   user_agent, session_ref, request_id, detail)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::inet, $11, $12, $13, $14::jsonb)`;

function cleanDetail(detail) {
  if (!detail || typeof detail !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(detail)) {
    if (SECRET_KEY.test(k)) throw new Error(`security log detail must not carry "${k}"`);
    out[k] = v;
  }
  const text = JSON.stringify(out);
  if (Buffer.byteLength(text) > 4000) throw new Error('security log detail is too large');
  return out;
}

// target: { type, id, label }; opts: { outcome, detail, actorLabel }
export async function audit(client, ctx, event, target = null, opts = {}) {
  if (!EVENT.test(event)) throw new Error(`bad security log event ${event}`);
  const outcome = opts.outcome || 'success';
  if (!OUTCOMES.has(outcome)) throw new Error(`bad security log outcome ${outcome}`);
  if (!ctx || !ctx.tenantId) throw new Error('the security log needs a business');
  const ua = typeof ctx.userAgent === 'string' ? ctx.userAgent.slice(0, 256) : null;
  await client.query(SQL, [
    ctx.tenantId, ctx.userId || null, ctx.level || null, opts.actorLabel ? String(opts.actorLabel).slice(0, 80) : null,
    event, target?.type ? String(target.type).slice(0, 40) : null, target?.id || null,
    target?.label ? String(target.label).slice(0, 120) : null, outcome, ctx.ip || null, ua,
    ctx.sessionRef || null, ctx.requestId ? String(ctx.requestId).slice(0, 40) : null, JSON.stringify(cleanDetail(opts.detail)),
  ]);
}
