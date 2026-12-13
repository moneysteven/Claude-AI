// The ids port: request ids, uuids, cookie tokens and the random part of a sign-in link. Tests may swap it for a
// predictable one; production always uses node:crypto.
import { randomBytes, randomUUID, randomInt } from 'node:crypto';

// Crockford base32 without I, L, O, U (the DB CHECK for sign-in links: [0-9a-hjkmnp-tv-z]).
export const CROCKFORD = '0123456789abcdefghjkmnpqrstvwxyz';

export function crockford(n) {
  let s = '';
  for (let i = 0; i < n; i++) s += CROCKFORD[randomInt(32)];
  return s;
}

export const ids = Object.freeze({
  requestId: () => randomBytes(8).toString('hex'),          // 16 hex characters
  uuid: () => randomUUID(),
  token: (bytes = 32) => randomBytes(bytes).toString('base64url'),
  hex: (bytes = 8) => randomBytes(bytes).toString('hex'),
  crockford,
});
