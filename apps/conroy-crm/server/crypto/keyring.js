// AES-256-GCM envelopes under per-purpose subkeys (HKDF-SHA256) of a key ring with key ids, so keys can rotate:
// new envelopes use the current key; old envelopes still open with the key named in them.
//
//   seal()        "v1.<keyId>.<iv>.<ciphertext>.<tag>"  (schema.sql header; base64url parts)
//   sealCompact() "v1.<keyId>.<base64url(iv | ciphertext | tag)>"  (PHASE-1-BRIEF.md §7.1, used for password hashes)
//
// The additional data (AAD) binds an envelope to where it belongs (for example business id | person id | "password"),
// so an envelope copied into another row does not open. A failure never says why.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

export const PURPOSES = Object.freeze(['pwhash', 'totp', 'qbo', 'mail', 'ai', 'billing']);
const SALT = Buffer.from('conroy-crm keyring v1', 'utf8');
const KEY_ID = /^[a-z0-9]{1,16}$/;
const B64URL = /^[A-Za-z0-9_-]+$/;

export class SealError extends Error {
  constructor() { super('the sealed value could not be opened'); this.name = 'SealError'; }
}

// "k1:<base64 of 32 bytes>,k2:<base64>" -> Map
export function parseKeyRing(text) {
  const keys = new Map();
  if (typeof text !== 'string' || !text.trim()) throw new Error('CRM_DATA_KEYS is empty');
  for (const part of text.split(',')) {
    const i = part.indexOf(':');
    const id = part.slice(0, i).trim();
    const b64 = part.slice(i + 1).trim();
    if (i < 1 || !KEY_ID.test(id)) throw new Error('CRM_DATA_KEYS: each key needs an id of 1-16 lowercase letters or digits');
    if (keys.has(id)) throw new Error(`CRM_DATA_KEYS: key id ${id} appears twice`);
    const key = Buffer.from(b64, 'base64');
    if (key.length !== 32 || key.toString('base64').replace(/=+$/, '') !== b64.replace(/=+$/, '')) {
      throw new Error(`CRM_DATA_KEYS: key ${id} must be exactly 32 bytes in base64`);
    }
    keys.set(id, key);
  }
  return keys;
}

export function createKeyring({ keys, currentId }) {
  if (!(keys instanceof Map) || keys.size === 0) throw new Error('key ring is empty');
  if (!keys.has(currentId)) throw new Error('the current key id is not in the key ring');
  for (const [id, k] of keys) {
    if (!KEY_ID.test(id) || !Buffer.isBuffer(k) || k.length !== 32) throw new Error('bad key in the key ring');
  }
  const subkeys = new Map();

  function subkey(purpose, keyId) {
    if (!PURPOSES.includes(purpose)) throw new Error(`unknown key purpose: ${purpose}`);
    const base = keys.get(keyId);
    if (!base) throw new SealError();
    const cacheKey = `${keyId}/${purpose}`;
    let k = subkeys.get(cacheKey);
    if (!k) { k = Buffer.from(hkdfSync('sha256', base, SALT, Buffer.from(purpose, 'utf8'), 32)); subkeys.set(cacheKey, k); }
    return k;
  }

  function aadBuffer(aad) {
    if (aad === undefined || aad === null || aad === '') throw new Error('additional data (AAD) is required');
    return Buffer.isBuffer(aad) ? aad : Buffer.from(String(aad), 'utf8');
  }

  function encrypt(purpose, plaintext, aad) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', subkey(purpose, currentId), iv);
    cipher.setAAD(aadBuffer(aad));
    const pt = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(String(plaintext), 'utf8');
    const ct = Buffer.concat([cipher.update(pt), cipher.final()]);
    return { iv, ct, tag: cipher.getAuthTag() };
  }

  function decrypt(purpose, keyId, iv, ct, tag, aad) {
    try {
      if (iv.length !== 12 || tag.length !== 16) throw new SealError();
      const d = createDecipheriv('aes-256-gcm', subkey(purpose, keyId), iv);
      d.setAAD(aadBuffer(aad));
      d.setAuthTag(tag);
      return Buffer.concat([d.update(ct), d.final()]);
    } catch {
      throw new SealError();
    }
  }

  function parse(envelope, parts) {
    if (typeof envelope !== 'string') throw new SealError();
    const p = envelope.split('.');
    if (p.length !== parts || p[0] !== 'v1' || !KEY_ID.test(p[1])) throw new SealError();
    // An empty text seals to an empty ciphertext (the 5-part form's 4th part); every other part has content.
    p.slice(2).forEach((x, i) => { if (!(B64URL.test(x) || (parts === 5 && i === 1 && x === ''))) throw new SealError(); });
    return p;
  }

  return Object.freeze({
    currentId,
    seal(purpose, plaintext, aad) {
      const { iv, ct, tag } = encrypt(purpose, plaintext, aad);
      return `v1.${currentId}.${iv.toString('base64url')}.${ct.toString('base64url')}.${tag.toString('base64url')}`;
    },
    open(purpose, envelope, aad) {
      const [, id, iv, ct, tag] = parse(envelope, 5);
      return decrypt(purpose, id, Buffer.from(iv, 'base64url'), Buffer.from(ct, 'base64url'), Buffer.from(tag, 'base64url'), aad);
    },
    sealCompact(purpose, plaintext, aad) {
      const { iv, ct, tag } = encrypt(purpose, plaintext, aad);
      return `v1.${currentId}.${Buffer.concat([iv, ct, tag]).toString('base64url')}`;
    },
    openCompact(purpose, envelope, aad) {
      const [, id, blob] = parse(envelope, 3);
      const b = Buffer.from(blob, 'base64url');
      if (b.length < 12 + 16 + 1) throw new SealError();
      return decrypt(purpose, id, b.subarray(0, 12), b.subarray(12, b.length - 16), b.subarray(b.length - 16), aad);
    },
    // True when an envelope was made with an older key (rewrap it at the next chance).
    isOldKey(envelope) {
      const id = typeof envelope === 'string' ? envelope.split('.')[1] : undefined;
      return id !== currentId;
    },
    [Symbol.for('nodejs.util.inspect.custom')]() { return `Keyring(current=${currentId}, keys=${keys.size})`; },
    toJSON() { return { keyring: 'redacted' }; },
  });
}
