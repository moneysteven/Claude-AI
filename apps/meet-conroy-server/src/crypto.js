// Small WebCrypto helpers. Web-standard APIs only, so the same code runs on Node 20+, Deno and Workers.

const enc = new TextEncoder();

export function utf8(s) {
  return enc.encode(s);
}

export function toHex(bytes) {
  let out = "";
  for (const b of new Uint8Array(bytes)) out += b.toString(16).padStart(2, "0");
  return out;
}

export function bytesToBase64(bytes) {
  let bin = "";
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 0x8000) bin += String.fromCharCode(...arr.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Strict base64 (standard alphabet, padding optional). Returns null on anything malformed. */
export function base64ToBytes(text) {
  if (typeof text !== "string" || text.length === 0 || text.length > 4096) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text)) return null;
  try {
    const bin = atob(text);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** Strict base64url without padding. Returns null on anything malformed. */
export function base64UrlToBytes(text) {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null;
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  if (padded.length === 0) return new Uint8Array(0);
  return base64ToBytes(padded);
}

export function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sha256(data) {
  const bytes = typeof data === "string" ? utf8(data) : data;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

export async function sha256Hex(data) {
  return toHex(await sha256(data));
}

export async function hmacSha256(keyBytes, data) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, typeof data === "string" ? utf8(data) : data));
}

/** Constant-time comparison of two byte arrays. Different lengths return false (length is not secret here). */
export function timingSafeEqual(a, b) {
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Compares two secret strings in constant time by comparing their SHA-256 digests. */
export async function secretEquals(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const [da, db] = await Promise.all([sha256(a), sha256(b)]);
  return timingSafeEqual(da, db) && a.length === b.length;
}

export function randomHex(bytes = 16) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

/**
 * A stable UUID derived from (namespace, userId, client Idempotency-Key). The same user retrying the
 * same action with the same key always gets the same resource ID, so a retry after a crash reuses the
 * row and Whop's own idempotency key (mc:<thing>:v1:<id>) instead of creating a second one.
 * Version nibble 8 (custom), RFC 4122 variant.
 */
export async function deriveId(namespace, userId, key) {
  const h = await sha256(`mc-id:v1:${namespace}:${userId}:${key}`);
  h[6] = (h[6] & 0x0f) | 0x80;
  h[8] = (h[8] & 0x3f) | 0x80;
  const hex = toHex(h.subarray(0, 16));
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}
