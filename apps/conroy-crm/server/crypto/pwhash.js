// Password storage (PHASE-1-BRIEF.md §7.1): scrypt N = 2^17, r = 8, p = 1, 16-byte random salt, 32-byte output,
// maxmem 256 MB, at most 4 hashes at once (the rest wait in line). The result
//   "$scrypt$ln=17,r=8,p=1$<salt>$<hash>"
// is sealed with AES-256-GCM under the keyring's "pwhash" subkey, AAD = business id | person id | "password", and
// stored as "v1.<key id>.<base64url>". A copy of the database alone cannot be brute-forced.
// The password rules (length, blocklist, breach check) live in server/auth/passwords.js, which calls this module.
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';

export const PARAMS = Object.freeze({ ln: 17, r: 8, p: 1 });
const MAXMEM = 256 * 1024 * 1024;
const MAX_AT_ONCE = 4;
const FORMAT = /^\$scrypt\$ln=(\d{1,2}),r=(\d{1,2}),p=(\d{1,2})\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{43})$/;

let running = 0;
const waiting = [];
async function withSlot(fn) {
  if (running >= MAX_AT_ONCE) await new Promise((resolve) => waiting.push(resolve));
  running++;
  try { return await fn(); } finally {
    running--;
    const next = waiting.shift();
    if (next) next();
  }
}
export function hashingNow() { return { running, waiting: waiting.length }; }

function scrypt(password, salt, { ln, r, p }) {
  return withSlot(() => new Promise((resolve, reject) => {
    scryptCb(password, salt, 32, { N: 2 ** ln, r, p, maxmem: MAXMEM }, (err, key) => (err ? reject(err) : resolve(key)));
  }));
}

function aad({ tenantId, userId }) {
  if (!tenantId || !userId) throw new Error('password hashes are bound to a business and a person');
  return `${tenantId}|${userId}|password`;
}

function normalise(password) {
  if (typeof password !== 'string') throw new TypeError('password must be a string');
  return Buffer.from(password.normalize('NFC'), 'utf8');
}

export async function hashPassword(keyring, password, who, params = PARAMS) {
  if (!keyring) throw new Error('a key ring is needed to store a password');
  const salt = randomBytes(16);
  const out = await scrypt(normalise(password), salt, params);
  const text = `$scrypt$ln=${params.ln},r=${params.r},p=${params.p}$${salt.toString('base64url')}$${out.toString('base64url')}`;
  return keyring.sealCompact('pwhash', text, aad(who));
}

// { ok, needsUpgrade }: needsUpgrade when the parameters or the key changed since the hash was made.
export async function verifyPassword(keyring, envelope, password, who) {
  if (!keyring) throw new Error('a key ring is needed to check a password');
  let m;
  try {
    m = FORMAT.exec(keyring.openCompact('pwhash', envelope, aad(who)).toString('utf8'));
  } catch {
    m = null;
  }
  if (!m) { await dummyVerify(password); return { ok: false, needsUpgrade: false }; }
  const params = { ln: Number(m[1]), r: Number(m[2]), p: Number(m[3]) };
  if (params.ln < 14 || params.ln > 20 || params.r < 1 || params.r > 32 || params.p < 1 || params.p > 4) {
    await dummyVerify(password);
    return { ok: false, needsUpgrade: false };
  }
  const want = Buffer.from(m[5], 'base64url');
  const got = await scrypt(normalise(password), Buffer.from(m[4], 'base64url'), params);
  const ok = timingSafeEqual(want, got);
  const needsUpgrade = ok && (params.ln !== PARAMS.ln || params.r !== PARAMS.r || params.p !== PARAMS.p || keyring.isOldKey(envelope));
  return { ok, needsUpgrade };
}

// Unknown emails run the same work, so the answer takes as long as a real check.
export async function dummyVerify(password) {
  await scrypt(normalise(typeof password === 'string' ? password : ''), randomBytes(16), PARAMS);
  return false;
}
