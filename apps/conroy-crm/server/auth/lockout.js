// Sign-in limits (PHASE-1-BRIEF.md §5.2, §7.5; THREAT-MODEL.md T6, T7). Counters live in crm.rate_counters, keyed by
// HMAC (never a raw email or address), so several server instances agree; if the store fails the request is refused.
//
// Per email: 5 wrong passwords, then a wait that doubles with each further one (1, 2, 4 … 60 minutes). Unknown emails
// count exactly the same way, so the limits never tell whether an email has an account. A device the person has
// signed in from before (the __Host-crm_dev cookie) has its own counter, so strangers' failures make only strangers
// wait. Nothing here skips the hard cap: 50 wrong passwords in a row turn password sign-in off in the database
// (crm.note_signin_failure) until the person chooses a new password by email.
// Per address: 30 failures in 15 minutes, or 10 different emails failing within an hour.
//
// Every try is counted BEFORE its password is checked, and given back only when it signs in (findings WEB-01 and
// WEB-03: tries sent at the same moment used to read the old counts, so a burst got past every limit). The counter
// of one email is changed one try at a time (a transaction-scoped advisory lock), and the try that reaches a wait
// starts that wait at once, so a burst gets exactly the tries one-at-a-time sign-ins would get, known email or not.
//
// Special rows use window_start as "may be removed after" (jobs/cleanup.js removes rows a day past it).
import { keyedHash } from '../crypto/hmac.js';
import { HttpError } from '../http/errors.js';
import { tokenHash, DEVICE_DAYS } from './sessions.js';

export const FREE_TRIES = 5;          // wrong passwords before the first wait
export const MAX_WAIT_MIN = 60;
export const HARD_CAP = 50;

// Seconds to wait after this many wrong passwords in a row.
export function waitSeconds(failures) {
  if (failures < FREE_TRIES) return 0;
  return Math.min(MAX_WAIT_MIN, 2 ** (failures - FREE_TRIES)) * 60;
}

const unavailable = () => new HttpError('unavailable', { headers: { 'Retry-After': '60' } });

export function createLockout({ pool, hmacKey, clock, limiter }) {
  const key = (kind, value) => keyedHash(hmacKey, 'rate', `${kind}|${value}`);
  const nowSec = () => clock.now() / 1000;

  async function q(sql, params) {
    try { return await pool.query(sql, params); } catch { throw unavailable(); }
  }
  // One counter's change, one try at a time: a short transaction holding an advisory lock named by the counter's key.
  async function locked(k, fn) {
    let c;
    try { c = await pool.connect(); } catch { throw unavailable(); }
    let broken = false;
    try {
      await c.query('BEGIN');
      await c.query('SELECT pg_advisory_xact_lock($1::bigint)', [k.readBigInt64BE(0).toString()]);
      const out = await fn(c);
      await c.query('COMMIT');
      return out;
    } catch (e) {
      await c.query('ROLLBACK').catch(() => { broken = true; });
      if (e instanceof HttpError) throw e;
      throw unavailable();
    } finally {
      c.release(broken);
    }
  }
  const readRow = async (c, k) => {
    const { rows } = await c.query(`SELECT count, extract(epoch FROM locked_until) AS until, extract(epoch FROM window_start) AS keep
      FROM crm.rate_counters WHERE key = $1 ORDER BY count DESC LIMIT 1`, [k]);
    return rows.length ? { failures: rows[0].count, lockedUntil: rows[0].until ? Number(rows[0].until) : 0, keep: Number(rows[0].keep) } : null;
  };
  const writeRow = async (c, k, row) => {
    await c.query('DELETE FROM crm.rate_counters WHERE key = $1', [k]);
    if (row) {
      await c.query('INSERT INTO crm.rate_counters (key, window_start, count, locked_until) VALUES ($1, to_timestamp($2), $3, to_timestamp($4))',
        [k, row.keep, row.failures, row.lockedUntil || null]);
    }
  };

  // The counter a sign-in attempt uses: the device's own when the device signed in to this email before.
  async function counterFor(emailNorm, device) {
    if (device) {
      const { rows } = await q('SELECT 1 FROM crm.rate_counters WHERE key = $1 LIMIT 1', [key('signin_device', `${emailNorm}|${tokenHash(device).toString('hex')}`)]);
      if (rows.length) return { known: true, k: key('signin_wait', `${emailNorm}|dev:${tokenHash(device).toString('hex')}`) };
    }
    return { known: false, k: key('signin_wait', `${emailNorm}|*`) };
  }

  async function state(k) {
    const { rows } = await q('SELECT count, extract(epoch FROM locked_until) AS until FROM crm.rate_counters WHERE key = $1 ORDER BY count DESC LIMIT 1', [k]);
    if (!rows.length) return { failures: 0, lockedUntil: 0 };
    return { failures: rows[0].count, lockedUntil: rows[0].until ? Number(rows[0].until) : 0 };
  }

  return Object.freeze({
    counterFor,
    state,

    // Before the password is checked: counts this try on the address and on the email's counter, or refuses (429)
    // while the address is over its limits or the counter is waiting (and then counts nothing). Returns
    // { failures (this try included), giveBack() } — giveBack() takes the try back off every counter.
    async begin(ip, emailNorm, counter) {
      const back = [];
      const giveBack = async () => { for (const f of back.reverse()) await f(); back.length = 0; };
      try {
        const perIp = await limiter.take('signin_ip', ip);
        back.push(perIp.release);
        if (perIp.count > perIp.limit) throw perIp.tooMany();
        // 10 different emails an hour from one address: an 11th is refused; the ten it already tried may go on.
        const seen = await limiter.markTake('signin_ip_seen', `${ip}|${emailNorm}`);
        if (seen.fresh) {
          back.push(seen.release);
          const emails = await limiter.take('signin_ip_emails', ip);
          back.push(emails.release);
          if (emails.count > emails.limit) throw emails.tooMany();
        }
        const mine = await locked(counter.k, async (c) => {
          const was = await readRow(c, counter.k);
          const now = nowSec();
          if (was && was.lockedUntil > now) {
            const e = new HttpError('too_many', { headers: { 'Retry-After': String(Math.ceil(was.lockedUntil - now)) } });
            e.locked = true;
            throw e;
          }
          const failures = (was?.failures || 0) + 1;
          const waitSec = waitSeconds(failures);
          const lockedUntil = waitSec > 0 ? now + waitSec : 0;
          await writeRow(c, counter.k, { failures, lockedUntil, keep: (lockedUntil || now) + 86400 });
          return { was, failures };
        });
        // Taking it back puts the counter as it was, unless another try has counted on it since.
        back.push(() => locked(counter.k, async (c) => {
          const cur = await readRow(c, counter.k);
          if (cur && cur.failures === mine.failures) await writeRow(c, counter.k, mine.was);
        }));
        return { failures: mine.failures, giveBack };
      } catch (e) {
        await giveBack().catch(() => {});
        throw e;
      }
    },

    // After a sign-in: the run of wrong passwords in a row is over (the database's count starts again too), so this
    // counter and strangers' shared one start again; other devices' own counters keep theirs. (Before the fix for
    // WEB-01 a wait was skipped while the database's run was under 5, which every try of a burst read at once.)
    async succeeded(emailNorm, counter) {
      await q('DELETE FROM crm.rate_counters WHERE key = ANY($1::bytea[])', [[counter.k, key('signin_wait', `${emailNorm}|*`)]]);
    },

    // After a new password by email: strangers' counter and that browser's own start again, so the person can sign in
    // with the new password at once (the run of wrong passwords in the database starts again too).
    async passwordReset(emailNorm, device) {
      await q('DELETE FROM crm.rate_counters WHERE key = $1', [key('signin_wait', `${emailNorm}|*`)]);
      if (device) await q('DELETE FROM crm.rate_counters WHERE key = $1', [key('signin_wait', `${emailNorm}|dev:${tokenHash(device).toString('hex')}`)]);
    },

    // Remembers that this device signed in to this email (its own counter from now on; no "new sign-in" email).
    async rememberDevice(emailNorm, device) {
      const k = key('signin_device', `${emailNorm}|${tokenHash(device).toString('hex')}`);
      await q('DELETE FROM crm.rate_counters WHERE key = $1', [k]);
      await q('INSERT INTO crm.rate_counters (key, window_start, count) VALUES ($1, to_timestamp($2), 1) ON CONFLICT DO NOTHING',
        [k, nowSec() + DEVICE_DAYS * 86400]);
    },
  });
}
