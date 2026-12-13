// Sealing and password storage (PHASE-1-BRIEF.md §9.1, §7.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createKeyring, parseKeyRing, SealError } from '../../server/crypto/keyring.js';
import { hashPassword, verifyPassword, PARAMS } from '../../server/crypto/pwhash.js';
import { hmac, safeEqual, keyedHash } from '../../server/crypto/hmac.js';

const ring = (ids = ['k1'], current = 'k1', keys = new Map(ids.map((id) => [id, randomBytes(32)]))) => ({ kr: createKeyring({ keys, currentId: current }), keys });
const WHO = { tenantId: '11111111-1111-4111-8111-111111111111', userId: 'a0000000-0000-4000-8000-000000000001' };

test('crypto.roundtrip', () => {
  const { kr, keys } = ring(['k1', 'k2'], 'k2');
  for (const text of ['', 'hello', 'é ü 漢字 🙂', 'x'.repeat(10000)]) {
    for (const purpose of ['mail', 'totp', 'pwhash']) {
      const env = kr.seal(purpose, text, 'aad-1');
      assert.match(env, /^v1\.k2\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]{22}$/);
      assert.equal(kr.open(purpose, env, 'aad-1').toString('utf8'), text);
      const c = kr.sealCompact(purpose, text || '.', 'aad-1');
      assert.match(c, /^v1\.k2\.[A-Za-z0-9_-]+$/);
      assert.equal(kr.openCompact(purpose, c, 'aad-1').toString('utf8'), text || '.');
    }
  }
  // Two seals of the same text differ (random IV); an envelope made with an older key still opens and is flagged.
  assert.notEqual(kr.seal('mail', 'same', 'a'), kr.seal('mail', 'same', 'a'));
  const old = createKeyring({ keys, currentId: 'k1' }).seal('mail', 'from k1', 'a');
  assert.equal(kr.open('mail', old, 'a').toString(), 'from k1');
  assert.equal(kr.isOldKey(old), true);
  // Each purpose has its own subkey: a mail envelope does not open as totp.
  assert.throws(() => kr.open('totp', kr.seal('mail', 'x', 'a'), 'a'), SealError);
  // The key ring text format.
  const parsed = parseKeyRing(`k1:${randomBytes(32).toString('base64')},k2:${randomBytes(32).toString('base64')}`);
  assert.deepEqual([...parsed.keys()], ['k1', 'k2']);
  assert.throws(() => parseKeyRing(`k1:${randomBytes(16).toString('base64')}`));
  // HMAC helpers.
  const k = randomBytes(32);
  assert.equal(hmac(k, 'a').length, 32);
  assert.ok(safeEqual('abc', 'abc') && !safeEqual('abc', 'abd') && !safeEqual('abc', 'abcd'));
  assert.notDeepEqual(keyedHash(k, 'rate', 'x'), keyedHash(k, 'csrf', 'x'));
  assert.throws(() => hmac(randomBytes(16), 'a'), /32/);
  // Secrets never show in logs.
  assert.doesNotMatch(JSON.stringify({ kr }), /[A-Za-z0-9+/]{40,}/);
});

test('crypto.aad_mismatch_fails', () => {
  const { kr } = ring();
  const env = kr.seal('mail', 'secret text', 'tenant-a|user-1');
  assert.throws(() => kr.open('mail', env, 'tenant-b|user-1'), SealError);
  assert.throws(() => kr.open('mail', env, 'tenant-a|user-2'), SealError);
  assert.throws(() => kr.seal('mail', 'x', ''), /AAD/);
  assert.throws(() => kr.seal('mail', 'x'), /AAD/);
  const c = kr.sealCompact('pwhash', 'p', 'A|B|password');
  assert.throws(() => kr.openCompact('pwhash', c, 'A|C|password'), SealError);
});

test('crypto.bit_flip_fails', () => {
  const { kr } = ring();
  const env = kr.seal('mail', 'pay 100 to Ann', 'aad');
  const parts = env.split('.');
  for (const i of [2, 3, 4]) {
    const b = Buffer.from(parts[i], 'base64url');
    for (const bit of [0, 7, b.length * 8 - 1]) {
      const flipped = Buffer.from(b);
      flipped[bit >> 3] ^= 1 << (bit & 7);
      const p = [...parts];
      p[i] = flipped.toString('base64url');
      assert.throws(() => kr.open('mail', p.join('.'), 'aad'), SealError, `flip in part ${i}`);
    }
  }
  const c = kr.sealCompact('mail', 'x', 'aad');
  const blob = Buffer.from(c.split('.')[2], 'base64url');
  blob[13] ^= 0x10;
  assert.throws(() => kr.openCompact('mail', `v1.k1.${blob.toString('base64url')}`, 'aad'), SealError);
  for (const bad of ['', 'v2.k1.a.b.c', 'v1.zz.a.b.c', 'v1.k1.a.b', 'v1.k9.AAAA.AAAA.AAAA', null, 42]) {
    assert.throws(() => kr.open('mail', bad, 'aad'), SealError);
  }
});

test('crypto.pwhash_format_and_verify', async () => {
  const { kr } = ring();
  const fast = { ln: 14, r: 8, p: 1 };   // the real parameters are ln=17; a smaller N keeps the test quick
  const stored = await hashPassword(kr, 'blue boats at Port Royal', WHO, fast);
  assert.match(stored, /^v1\.k1\.[A-Za-z0-9_-]+$/);
  const inner = kr.openCompact('pwhash', stored, `${WHO.tenantId}|${WHO.userId}|password`).toString();
  assert.match(inner, /^\$scrypt\$ln=14,r=8,p=1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(await verifyPassword(kr, stored, 'blue boats at Port Royal', WHO), { ok: true, needsUpgrade: true }, 'old parameters ask for an upgrade');
  assert.equal((await verifyPassword(kr, stored, 'blue boats at port royal', WHO)).ok, false);
  // NFC: the same letters typed as one code point or as letter + accent are the same password.
  const s2 = await hashPassword(kr, 'café by the sea', WHO, fast);
  assert.equal((await verifyPassword(kr, s2, 'café by the sea', WHO)).ok, true);
  // A hash moved to another person or business no longer verifies.
  assert.equal((await verifyPassword(kr, stored, 'blue boats at Port Royal', { ...WHO, userId: 'a0000000-0000-4000-8000-000000000002' })).ok, false);
  // The real parameters, once.
  assert.deepEqual(PARAMS, { ln: 17, r: 8, p: 1 });
  const real = await hashPassword(kr, 'a long enough sentence', WHO);
  assert.deepEqual(await verifyPassword(kr, real, 'a long enough sentence', WHO), { ok: true, needsUpgrade: false });
});

test('crypto.pwhash_needs_key', async () => {
  await assert.rejects(hashPassword(null, 'password here', WHO), /key ring/);
  const { kr } = ring();
  const stored = await hashPassword(kr, 'the right password', WHO, { ln: 14, r: 8, p: 1 });
  await assert.rejects(verifyPassword(undefined, stored, 'the right password', WHO), /key ring/);
  // Another key ring (a database copied without the server's keys) cannot check or crack it.
  const { kr: other } = ring();
  assert.equal((await verifyPassword(other, stored, 'the right password', WHO)).ok, false);
  await assert.rejects(hashPassword(kr, 'x', { tenantId: WHO.tenantId }), /bound/);
});
