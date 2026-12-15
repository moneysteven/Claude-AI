// ScholarHelm JA - checking a WebAuthn assertion (Face ID, Touch ID,
// fingerprint or the phone's screen lock) on the server, with WebCrypto
// only. No outside packages.
//
// What is checked (W3C WebAuthn Level 2, section 7.2):
//   * clientDataJSON: type "webauthn.get", the one-time challenge we gave,
//     and an allowed origin;
//   * authenticatorData: the rpIdHash is SHA-256 of the origin's host,
//     the "user present" flag AND the "user verified" flag are set (the
//     phone really checked the person, not just a tap);
//   * the signature over authenticatorData || SHA-256(clientDataJSON),
//     with the public key stored when unlock was turned on (ES256 or RS256).
// No face or fingerprint data is involved: the phone checks the person
// and only says "verified".
import { fromB64 } from './http.ts';

export interface Assertion {
  credentialId: string;      // base64url
  authenticatorData: string; // base64url
  clientDataJSON: string;    // base64url
  signature: string;         // base64url
}

export interface Expected {
  challenge: Uint8Array;     // the one-time challenge bytes
  origins: string[];         // allowed origins; empty = any http(s) origin (local tests only)
  publicKey: string;         // SPKI, base64
  alg: number;               // -7 (ES256) or -257 (RS256)
  credentialId: string;      // base64url, as stored
}

export type Verdict = { ok: true } | { ok: false; why: string };

export function toB64url(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** ECDSA signatures from authenticators are DER; WebCrypto wants r||s (64 bytes for P-256). */
export function derToRaw(der: Uint8Array): Uint8Array | null {
  if (der.length < 8 || der[0] !== 0x30) return null;
  let i = 2;
  if (der[1] & 0x80) i = 2 + (der[1] & 0x7f);
  const read = (): Uint8Array | null => {
    if (der[i] !== 0x02) return null;
    const len = der[i + 1];
    const v = der.subarray(i + 2, i + 2 + len);
    i += 2 + len;
    let start = 0;
    while (start < v.length - 1 && v[start] === 0) start++;
    const t = v.subarray(start);
    if (t.length > 32) return null;
    const out = new Uint8Array(32);
    out.set(t, 32 - t.length);
    return out;
  };
  const r = read();
  const s = read();
  if (!r || !s) return null;
  const raw = new Uint8Array(64);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
}

export async function verifyAssertion(a: Assertion, e: Expected): Promise<Verdict> {
  try {
    if (a.credentialId !== e.credentialId) return { ok: false, why: 'credential' };
    const clientBytes = fromB64(a.clientDataJSON);
    const client = JSON.parse(new TextDecoder().decode(clientBytes)) as { type?: string; challenge?: string; origin?: string };
    if (client.type !== 'webauthn.get') return { ok: false, why: 'type' };
    if (client.challenge !== toB64url(e.challenge)) return { ok: false, why: 'challenge' };
    const origin = String(client.origin ?? '');
    if (e.origins.length > 0 ? !e.origins.includes(origin) : !/^https?:\/\//.test(origin)) return { ok: false, why: 'origin' };
    const host = new URL(origin).hostname;

    const auth = fromB64(a.authenticatorData);
    if (auth.length < 37) return { ok: false, why: 'auth_data' };
    const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(host)));
    if (!same(auth.subarray(0, 32), rpHash)) return { ok: false, why: 'rp_id' };
    const flags = auth[32];
    if ((flags & 0x01) === 0) return { ok: false, why: 'user_present' };
    if ((flags & 0x04) === 0) return { ok: false, why: 'user_verified' };

    const clientHash = new Uint8Array(await crypto.subtle.digest('SHA-256', clientBytes));
    const signed = new Uint8Array(auth.length + clientHash.length);
    signed.set(auth, 0);
    signed.set(clientHash, auth.length);
    const sig = fromB64(a.signature);
    const spki = fromB64(e.publicKey);
    let good = false;
    if (e.alg === -7) {
      const raw = derToRaw(sig);
      if (!raw) return { ok: false, why: 'signature' };
      const key = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, signed);
    } else if (e.alg === -257) {
      const key = await crypto.subtle.importKey('spki', spki, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, signed);
    } else {
      return { ok: false, why: 'alg' };
    }
    return good ? { ok: true } : { ok: false, why: 'signature' };
  } catch {
    return { ok: false, why: 'malformed' };
  }
}

/** Hex nonce (64 characters) to the 32 challenge bytes. */
export function hexBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
