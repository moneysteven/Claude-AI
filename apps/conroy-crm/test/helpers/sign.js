// The same signed statements as the server (server/db/assert.js), for database tests. mac() can also sign for another
// pid or another minute, which the attack tests use.
import { createHash, randomBytes } from 'node:crypto';
import { createAssert, sign, unixMinute } from '../../server/db/assert.js';

export { createAssert, unixMinute };

export const sha = (s) => createHash('sha256').update(s, 'utf8').digest();
export const minute = () => unixMinute(Date.now());
export const newToken = () => randomBytes(32).toString('base64url');

export function signer(key) {
  return {
    assertion: createAssert(key),
    mac(c, purpose, payload, min = minute(), pid = c.processID) { return sign(key, purpose, payload, pid, min); },
  };
}

// crm.create_session's arguments, signed as server/auth/sessions.js signs them.
export const SESSION_SQL = 'SELECT crm.create_session($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) AS r';
export function sessionArgs(key, c, token, user, opts = {}) {
  const h = sha(token);
  const payload = `${h.toString('hex')}|${user}|${opts.restriction || '-'}|${!!opts.twoStep}|${!!opts.fresh}|${opts.device ? sha(opts.device).toString('hex') : '-'}`;
  return [h, user, opts.restriction || null, !!opts.twoStep, !!opts.fresh, opts.device ? sha(opts.device) : null,
    'Test device', '127.0.0.1', 'test', minute(), sign(key, 'session', payload, c.processID, minute())];
}
