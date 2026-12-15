// ScholarHelm JA - the PIN's slow hash: scrypt from Deno's built-in
// node:crypto (no outside package). N = 2^16, r = 8, p = 1 uses 64 MiB of
// memory and about 0.3 to 0.5 s of CPU per try (measured in docs/API.md),
// inside the free plan's 2 s CPU and 256 MB memory per request.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const SCRYPT = { N: 65536, r: 8, p: 1, keylen: 32 };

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
