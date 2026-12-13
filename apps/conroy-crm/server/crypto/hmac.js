// HMAC and hash helpers, and constant-time comparison. Every comparison of a secret-derived value goes through
// safeEqual, which hashes both sides first so neither the length nor the content leaks through timing.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export function sha256(data) {
  return createHash('sha256').update(data).digest();
}

export function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex');
}

export function hmac(key, message) {
  if (!Buffer.isBuffer(key) || key.length < 32) throw new Error('HMAC key must be at least 32 bytes');
  return createHmac('sha256', key).update(message).digest();
}

export function hmacHex(key, message) {
  return hmac(key, message).toString('hex');
}

export function hmacBase64url(key, message) {
  return hmac(key, message).toString('base64url');
}

// Constant time for any two values (strings or buffers), whatever their lengths.
export function safeEqual(a, b) {
  if (a === undefined || a === null || b === undefined || b === null) return false;
  const ha = sha256(Buffer.isBuffer(a) ? a : Buffer.from(String(a), 'utf8'));
  const hb = sha256(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8'));
  return timingSafeEqual(ha, hb);
}

// A keyed hash for rate-limit keys, code storage, realm lookups and the like: HMAC(key, purpose|value).
export function keyedHash(key, purpose, value) {
  if (!/^[a-z0-9_.:-]{1,64}$/.test(purpose)) throw new Error('bad keyed-hash purpose');
  return hmac(key, `${purpose}|${value}`);
}
