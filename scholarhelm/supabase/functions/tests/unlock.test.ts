// unlock › the WebAuthn check of the `unlock` Edge Function (Deno, no server).
// A software passkey stands in for the phone: it signs exactly as Face ID,
// Touch ID or a fingerprint reader would, with the same data layout.
// The served function is tested in scripts/api-signin-test.mjs.
import { assert, assertEquals } from 'jsr:@std/assert@1.0.13';
import { derToRaw, toB64url, verifyAssertion, type Assertion } from '../_shared/webauthn.ts';
import { toB64 } from '../_shared/http.ts';

const ORIGIN = 'https://app.scholarhelm.example';
const challenge = crypto.getRandomValues(new Uint8Array(32));
const credentialId = toB64url(crypto.getRandomValues(new Uint8Array(32)));

function rawToDer(raw: Uint8Array): Uint8Array {
  const part = (v: Uint8Array) => {
    let i = 0;
    while (i < v.length - 1 && v[i] === 0) i++;
    let t = v.subarray(i);
    if (t[0] & 0x80) t = new Uint8Array([0, ...t]);
    return new Uint8Array([0x02, t.length, ...t]);
  };
  const r = part(raw.subarray(0, 32));
  const s = part(raw.subarray(32));
  return new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
}

async function makeAssertion(opts: { flags?: number; origin?: string; challenge?: Uint8Array; type?: string; host?: string; rsa?: boolean } = {}) {
  const alg = opts.rsa
    ? { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
    : { name: 'ECDSA', namedCurve: 'P-256' };
  const keys = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']) as CryptoKeyPair;
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', keys.publicKey));
  const host = opts.host ?? new URL(opts.origin ?? ORIGIN).hostname;
  const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(host)));
  const auth = new Uint8Array(37);
  auth.set(rpHash, 0);
  auth[32] = opts.flags ?? 0x05; // user present + user verified
  const client = new TextEncoder().encode(JSON.stringify({
    type: opts.type ?? 'webauthn.get', challenge: toB64url(opts.challenge ?? challenge), origin: opts.origin ?? ORIGIN, crossOrigin: false,
  }));
  const clientHash = new Uint8Array(await crypto.subtle.digest('SHA-256', client));
  const signed = new Uint8Array([...auth, ...clientHash]);
  const sig = opts.rsa
    ? new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, signed))
    : rawToDer(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, signed)));
  const a: Assertion = { credentialId, authenticatorData: toB64url(auth), clientDataJSON: toB64url(client), signature: toB64url(sig) };
  return { a, publicKey: toB64(spki), alg: opts.rsa ? -257 : -7 };
}

const expected = (publicKey: string, alg: number, origins = [ORIGIN]) => ({ challenge, origins, publicKey, alg, credentialId });

Deno.test('unlock › a verified passkey signature is accepted (ES256)', async () => {
  const { a, publicKey, alg } = await makeAssertion();
  assertEquals(await verifyAssertion(a, expected(publicKey, alg)), { ok: true });
});

Deno.test('unlock › RS256 passkeys (some Windows and Android devices) are accepted', async () => {
  const { a, publicKey, alg } = await makeAssertion({ rsa: true });
  assertEquals(await verifyAssertion(a, expected(publicKey, alg)), { ok: true });
});

Deno.test('unlock › the phone must have checked the person (user verified flag)', async () => {
  const { a, publicKey, alg } = await makeAssertion({ flags: 0x01 });
  assertEquals(await verifyAssertion(a, expected(publicKey, alg)), { ok: false, why: 'user_verified' });
});

Deno.test('unlock › an old or someone else\'s challenge is refused', async () => {
  const { a, publicKey, alg } = await makeAssertion({ challenge: new Uint8Array(32) });
  assertEquals(await verifyAssertion(a, expected(publicKey, alg)), { ok: false, why: 'challenge' });
});

Deno.test('unlock › another website cannot use the passkey', async () => {
  const other = await makeAssertion({ origin: 'https://evil.example' });
  assertEquals(await verifyAssertion(other.a, expected(other.publicKey, other.alg)), { ok: false, why: 'origin' });
  const wrongRp = await makeAssertion({ host: 'evil.example' });
  assertEquals(await verifyAssertion(wrongRp.a, expected(wrongRp.publicKey, wrongRp.alg)), { ok: false, why: 'rp_id' });
});

Deno.test('unlock › a registration response cannot be replayed as an unlock', async () => {
  const { a, publicKey, alg } = await makeAssertion({ type: 'webauthn.create' });
  assertEquals(await verifyAssertion(a, expected(publicKey, alg)), { ok: false, why: 'type' });
});

Deno.test('unlock › a signature by a different key is refused', async () => {
  const one = await makeAssertion();
  const two = await makeAssertion();
  assertEquals(await verifyAssertion(one.a, expected(two.publicKey, two.alg)), { ok: false, why: 'signature' });
  assertEquals((await verifyAssertion({ ...one.a, credentialId: 'x'.repeat(20) }, expected(one.publicKey, one.alg))).ok, false);
  assertEquals((await verifyAssertion({ ...one.a, signature: 'AAAA' }, expected(one.publicKey, one.alg))).ok, false);
});

Deno.test('unlock › DER signatures become r||s', () => {
  const raw = new Uint8Array(64).map((_, i) => (i === 0 || i === 32 ? 0x80 : i));
  const back = derToRaw(rawToDer(raw));
  assert(back);
  assertEquals([...back], [...raw]);
});
