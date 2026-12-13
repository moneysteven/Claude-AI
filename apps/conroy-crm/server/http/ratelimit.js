// Rate limits (PHASE-1-BRIEF.md §5.2, §7.5). Counters live in crm.rate_counters so several server instances agree,
// keyed by HMAC(CRM_HMAC_KEY, "rate|<bucket>|<value>"): never a raw email or address. Fixed windows. If the counter
// store cannot be reached the request is refused (fail closed).
import { keyedHash } from '../crypto/hmac.js';
import { HttpError } from './errors.js';

// key: what the bucket counts by. "ip" and "session" are known before the body is read; "email" comes from the body.
export const BUCKETS = Object.freeze({
  ip_global:        { limit: 120, windowSec: 60,   key: 'ip' },       // every request before sign-in
  // Cookies that turned out to be no session (made up, or long gone), per address: a signed-in route refuses an
  // address that sent 120 in a minute before it opens a transaction (finding WEB-07; server/http/server.js).
  ip_unverified:    { limit: 120, windowSec: 60,   key: 'ip' },
  session_global:   { limit: 600, windowSec: 60,   key: 'session' },  // every signed-in request
  signup_ip:        { limit: 5,   windowSec: 3600, key: 'ip' },
  signup_email:     { limit: 3,   windowSec: 3600, key: 'email' },
  verify_ip:        { limit: 10,  windowSec: 900,  key: 'ip' },
  resend_session:   { limit: 3,   windowSec: 900,  key: 'session' },
  signin_ip:        { limit: 30,  windowSec: 900,  key: 'ip' },       // failures only: counted by server/auth/lockout.js
  signin_ip_emails: { limit: 10,  windowSec: 3600, key: 'ip' },       // different emails per address (lockout.js)
  signin_ip_seen:   { limit: 1,   windowSec: 3600, key: 'ip' },       // which emails an address tried (lockout.js)
  decoy_tries:      { limit: 5,   windowSec: 900,  key: 'session' },  // wrong codes typed against sign-up's decoy
  stepup_send:      { limit: 3,   windowSec: 900,  key: 'session' },
  forgot_account:   { limit: 3,   windowSec: 3600, key: 'email' },
  forgot_ip:        { limit: 10,  windowSec: 3600, key: 'ip' },
  reset_ip:         { limit: 10,  windowSec: 3600, key: 'ip' },
  email_confirm_ip: { limit: 10,  windowSec: 3600, key: 'ip' },
  public_brand_ip:  { limit: 60,  windowSec: 60,   key: 'ip' },
  signin_page_ip:   { limit: 60,  windowSec: 60,   key: 'ip' },
  logo_session:     { limit: 20,  windowSec: 3600, key: 'session' },
  rotate_session:   { limit: 5,   windowSec: 3600, key: 'session' },
  password_session: { limit: 5,   windowSec: 3600, key: 'session' },
  email_session:    { limit: 3,   windowSec: 3600, key: 'session' },
  csp_ip:           { limit: 20,  windowSec: 60,   key: 'ip' },
  webhook_ip:       { limit: 120, windowSec: 60,   key: 'ip' },
});

const HIT_SQL = `INSERT INTO crm.rate_counters (key, window_start, count) VALUES ($1, to_timestamp($2), 1)
  ON CONFLICT (key, window_start) DO UPDATE SET count = crm.rate_counters.count + 1
  RETURNING count`;
const RESET_SQL = 'DELETE FROM crm.rate_counters WHERE key = $1';
const PEEK_SQL = 'SELECT count FROM crm.rate_counters WHERE key = $1 AND window_start = to_timestamp($2)';
const MARK_SQL = `INSERT INTO crm.rate_counters (key, window_start, count) VALUES ($1, to_timestamp($2), 1)
  ON CONFLICT (key, window_start) DO NOTHING RETURNING count`;

const unavailable = () => new HttpError('unavailable', { headers: { 'Retry-After': '60' } });

export function createRateLimiter({ pool, hmacKey, clock, buckets = BUCKETS }) {
  function where(bucket, value) {
    const b = buckets[bucket];
    if (!b) throw new Error(`unknown rate bucket ${bucket}`);
    const now = clock.now();
    const windowStart = Math.floor(now / 1000 / b.windowSec) * b.windowSec;
    return { b, now, windowStart, key: keyedHash(hmacKey, 'rate', `${bucket}|${value ?? ''}`) };
  }
  function tooMany(b, windowStart, now) {
    const retryAfter = Math.max(1, Math.ceil(windowStart + b.windowSec - now / 1000));
    return new HttpError('too_many', { headers: { 'Retry-After': String(retryAfter) } });
  }
  // Counts one and refuses (429) over the limit.
  async function hit(bucket, value) {
    const { b, now, windowStart, key } = where(bucket, value);
    const count = await add0(key, windowStart);
    if (count > b.limit) throw tooMany(b, windowStart, now);
    return { count, limit: b.limit };
  }
  async function add0(key, windowStart) {
    try {
      const { rows: [{ count }] } = await pool.query(HIT_SQL, [key, windowStart]);
      return count;
    } catch {
      throw unavailable();
    }
  }
  // Counts one without refusing (failures counted after the fact); returns the new count.
  async function add(bucket, value) {
    const { windowStart, key } = where(bucket, value);
    return add0(key, windowStart);
  }
  // The count so far in this window, without counting.
  async function peek(bucket, value) {
    const { windowStart, key } = where(bucket, value);
    try {
      const { rows } = await pool.query(PEEK_SQL, [key, windowStart]);
      return rows.length ? rows[0].count : 0;
    } catch {
      throw unavailable();
    }
  }
  // Refuses (429) when this window's count has already reached the limit; counts nothing.
  async function check(bucket, value) {
    const { b, now, windowStart } = where(bucket, value);
    const count = await peek(bucket, value);
    if (count >= b.limit) throw tooMany(b, windowStart, now);
    return { count, limit: b.limit };
  }
  // Counts one now and hands back what is needed to take it back: { count, limit, tooMany(), release() }. Sign-in
  // counts each try before the password is checked (server/auth/lockout.js), so tries sent at the same moment all
  // see each other, and gives the try back when it signs in.
  async function take(bucket, value) {
    const { b, now, windowStart, key } = where(bucket, value);
    const count = await add0(key, windowStart);
    return {
      count, limit: b.limit, tooMany: () => tooMany(b, windowStart, now),
      release: async () => {
        try {
          await pool.query('UPDATE crm.rate_counters SET count = count - 1 WHERE key = $1 AND window_start = to_timestamp($2) AND count > 0', [key, windowStart]);
        } catch { throw unavailable(); }
      },
    };
  }
  // markOnce, with a way to take the mark back: { fresh, release() }.
  async function markTake(bucket, value) {
    const { windowStart, key } = where(bucket, value);
    let fresh;
    try {
      fresh = (await pool.query(MARK_SQL, [key, windowStart])).rows.length > 0;
    } catch { throw unavailable(); }
    return {
      fresh,
      release: async () => {
        if (!fresh) return;
        try { await pool.query('DELETE FROM crm.rate_counters WHERE key = $1 AND window_start = to_timestamp($2)', [key, windowStart]); } catch { throw unavailable(); }
      },
    };
  }
  // true the first time a value is seen in this window (sets of values, such as the emails one address tried).
  async function markOnce(bucket, value) {
    const { windowStart, key } = where(bucket, value);
    try {
      const { rows } = await pool.query(MARK_SQL, [key, windowStart]);
      return rows.length > 0;
    } catch {
      throw unavailable();
    }
  }
  // A marker kept until a given moment (window_start holds "may be removed after", as for lockout rows; jobs/cleanup.js
  // removes it a day later): sign-up's decoy cookie after signing out (server/auth/decoy.js).
  async function remember(kind, value, untilMs) {
    const key = keyedHash(hmacKey, 'rate', `${kind}|${value ?? ''}`);
    try {
      await pool.query('INSERT INTO crm.rate_counters (key, window_start, count) VALUES ($1, to_timestamp($2), 1) ON CONFLICT DO NOTHING', [key, untilMs / 1000]);
    } catch { throw unavailable(); }
  }
  async function remembered(kind, value) {
    const key = keyedHash(hmacKey, 'rate', `${kind}|${value ?? ''}`);
    try {
      const { rows } = await pool.query('SELECT 1 FROM crm.rate_counters WHERE key = $1 LIMIT 1', [key]);
      return rows.length > 0;
    } catch { throw unavailable(); }
  }
  async function reset(bucket, value) {
    const key = keyedHash(hmacKey, 'rate', `${bucket}|${value ?? ''}`);
    try { await pool.query(RESET_SQL, [key]); } catch { throw unavailable(); }
  }
  return Object.freeze({ hit, add, take, peek, check, markOnce, markTake, remember, remembered, reset, buckets });
}
