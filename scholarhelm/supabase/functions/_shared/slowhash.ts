// ScholarHelm JA - the PIN's slow hash: scrypt from Deno's built-in
// node:crypto (no outside package).
//
// N = 2^14, r = 8, p = 1 (16 MiB of memory). Measured 15 December 2026 in
// the local Edge Runtime, median of 7, three runs: N=2^16 176-266 ms,
// N=2^15 87-122 ms, N=2^14 41-64 ms, N=2^13 20-29 ms. Supabase may limit
// an Edge Function to 200 ms of CPU, and the hosted CPU can be slower than
// this computer, so 2^14 is the strongest setting that stays safely under
// it with the rest of the request (signature check, database calls).
//
// The trade-off: a 6-digit PIN has only a million values, so no setting
// of scrypt stops someone who has stolen the hash from trying them all
// (about 14 CPU-hours at 2^14, 56 at 2^16). What protects the PIN is that
// the hash and the wrapping key never leave the server, the server's own
// per-device counter (growing waits), and the fifth wrong PIN wiping the
// key and ending the sign-in. The hash only has to stop a quick look.
// Hashes stored earlier with N=2^16 still check (N is read from the
// stored value).
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 };

function run(pin: string, salt: Uint8Array, N: number, r: number, p: number, keylen: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    scrypt(pin, salt, keylen, { N, r, p, maxmem: 160 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(new Uint8Array(key))));
  });
}

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** "scrypt$N$r$p$salt$hash" */
export async function hashPin(pin: string): Promise<string> {
  const salt = new Uint8Array(randomBytes(16));
  const key = await run(pin, salt, SCRYPT.N, SCRYPT.r, SCRYPT.p, SCRYPT.keylen);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${b64(salt)}$${b64(key)}`;
}

export async function checkPin(pin: string, stored: string): Promise<boolean> {
  const m = /^scrypt\$([0-9]+)\$([0-9]+)\$([0-9]+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(stored);
  if (!m) return false;
  const [N, r, p] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (N > 1 << 17 || r > 16 || p > 4) return false; // never let a stored value ask for more than the limits allow
  const want = unb64(m[5]);
  const got = await run(pin, unb64(m[4]), N, r, p, want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}
