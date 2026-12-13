// Have I Been Pwned "range" check (k-anonymity): only the first 5 hex characters of the SHA-1 leave the server. Two
// seconds at most; any failure "fails open" (the password is allowed) and the caller writes a platform log line.
import { createHash } from 'node:crypto';

export const HIBP_BASE = 'https://api.pwnedpasswords.com';

export function createHibp({ base = HIBP_BASE, timeoutMs = 2000, fetchImpl = fetch } = {}) {
  return {
    name: 'hibp',
    // → { ok: true, breached: boolean, count } | { ok: false, reason }
    async check(password) {
      const sha1 = createHash('sha1').update(String(password), 'utf8').digest('hex').toUpperCase();
      const prefix = sha1.slice(0, 5);
      const suffix = sha1.slice(5);
      try {
        const res = await fetchImpl(`${base}/range/${prefix}`, {
          headers: { 'Add-Padding': 'true', 'User-Agent': 'crm-password-check' },
          signal: AbortSignal.timeout(timeoutMs),
          redirect: 'error',
        });
        if (!res.ok) return { ok: false, reason: `status ${res.status}` };
        const body = await res.text();
        for (const line of body.split('\n')) {
          const [s, c] = line.trim().split(':');
          if (s === suffix) {
            const count = Number(c) || 0;
            return { ok: true, breached: count > 0, count };
          }
        }
        return { ok: true, breached: false, count: 0 };
      } catch (e) {
        return { ok: false, reason: e.name === 'TimeoutError' ? 'timeout' : 'unreachable' };
      }
    },
  };
}
