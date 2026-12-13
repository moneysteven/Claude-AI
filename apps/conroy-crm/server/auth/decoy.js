// Sign-up's decoy cookie (PHASE-1-BRIEF.md §5.2; API.md §2.1 "Nobody can learn which emails are registered";
// THREAT-MODEL T14; findings T1 and WEB-04 of the phase-1 attack review).
//
// When the email already has an account, sign-up creates nothing and sets this cookie instead of a session. It must
// be answered exactly like the real sign-up cookie (a session restricted to "verify_email") on every route it can
// reach, for as long as a real one lives, so the cookie itself is a server-authenticated token that needs no storage:
//
//   32 bytes, base64url (43 characters, the shape of a session token) =
//     14 random bytes | its end time, 6 bytes (ms since 1970, big-endian) | the first 12 bytes of
//     HMAC(CRM_HMAC_KEY, "decoy|" + hex of the first 20 bytes)
//
// Only the server can make or recognise one; to anyone else it is 32 random-looking bytes, like a session token. It
// lives 30 minutes, like a real verify_email session (crm.auth_insert_session), and signing out ends it (a marker in
// crm.rate_counters until its end time), as signing out deletes a real one.
import { keyedHash, safeEqual, sha256Hex } from '../crypto/hmac.js';

export const DECOY_LIFE_MS = 30 * 60_000;
const NONCE = 14;
const TIME = 6;
const MAC = 12;
const SIZE = NONCE + TIME + MAC;

const macOf = (hmacKey, head) => keyedHash(hmacKey, 'decoy', head.toString('hex')).subarray(0, MAC);

// A new decoy that ends DECOY_LIFE_MS after `nowMs`.
export function newDecoy(hmacKey, ids, nowMs) {
  const nonce = Buffer.from(ids.token(NONCE), 'base64url');
  if (nonce.length !== NONCE) throw new Error('decoy nonce');
  const end = Buffer.alloc(TIME);
  end.writeUIntBE(Math.floor(nowMs + DECOY_LIFE_MS), 0, TIME);
  const head = Buffer.concat([nonce, end]);
  return Buffer.concat([head, macOf(hmacKey, head)]).toString('base64url');
}

// → { endsAt } for a decoy this server made (whether or not it has ended), or null for anything else.
export function readDecoy(hmacKey, token) {
  if (typeof token !== 'string' || token.length !== 43 || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const b = Buffer.from(token, 'base64url');
  if (b.length !== SIZE || b.toString('base64url') !== token) return null;
  const head = b.subarray(0, NONCE + TIME);
  if (!safeEqual(b.subarray(NONCE + TIME), macOf(hmacKey, head))) return null;
  return { endsAt: head.readUIntBE(NONCE, TIME) };
}

// The key a decoy's own counters (wrong codes, signing out) use: never the cookie itself.
export const decoyRef = (token) => sha256Hex(Buffer.from(token));

// The request context a live decoy gets: a session restricted to "verify_email", like the real sign-up cookie, with
// no business, person or permissions. checkAccess() then answers every route the way it answers the real one.
export function decoyCtx(extra = {}) {
  return Object.freeze({
    status: 'restricted', restriction: 'verify_email', decoy: true, tenantId: null, userId: null, level: null,
    isOwner: false, permissions: Object.freeze([]), scope: Object.freeze({ m: 'none' }), settingsFresh: false,
    sessionRef: null, brandVersion: 0, limitedUsersPresent: false, can: () => false,
    requestId: extra.requestId, ip: extra.ip, userAgent: extra.userAgent,
  });
}
