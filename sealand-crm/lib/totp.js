// Two-step verification codes (TOTP, RFC 6238): the 6-digit codes that
// authenticator apps such as Google Authenticator, Microsoft Authenticator
// or Authy show, changing every 30 seconds. Plus one-time recovery codes for
// when a phone is lost.

const crypto = require("crypto");
const QRCode = require("qrcode");

const PERIOD = 30;
const DIGITS = 6;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buf) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(text) {
  const clean = String(text || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateSecret() {
  return base32Encode(crypto.randomBytes(20));
}

function currentStep(now = Date.now()) {
  return Math.floor(now / 1000 / PERIOD);
}

function codeAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const bin = ((hmac[offset] & 127) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(bin % 10 ** DIGITS).padStart(DIGITS, "0");
}

// Accepts the code for now, 30 seconds ago or 30 seconds ahead (phone clocks
// drift). A code is only good once: pass the step last used and get back the
// step this code matched, or null.
function verify(secret, code, lastStep = -1, now = Date.now()) {
  const clean = String(code || "").replace(/\D/g, "");
  if (!secret || clean.length !== DIGITS) return null;
  const step = currentStep(now);
  for (const s of [step, step - 1, step + 1]) {
    if (s <= lastStep) continue;
    const expected = Buffer.from(codeAt(secret, s));
    if (crypto.timingSafeEqual(expected, Buffer.from(clean))) return s;
  }
  return null;
}

function otpauthUrl(secret, account, issuer) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD}`;
}

function qrSvg(text) {
  return QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b1020", light: "#ffffff" } });
}

// "ABCD EFGH IJKL ..." for typing the key in by hand.
function groupSecret(secret) {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

// ---------- recovery codes ----------

const RECOVERY_COUNT = 10;

function hashRecovery(code) {
  return crypto.createHash("sha256").update(String(code).toLowerCase().replace(/[^a-z0-9]/g, "")).digest("hex");
}

// Returns the codes to show once, and the hashes to store.
function newRecoveryCodes() {
  const codes = [];
  for (let i = 0; i < RECOVERY_COUNT; i++) {
    const raw = base32Encode(crypto.randomBytes(7)).toLowerCase().slice(0, 10);
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`);
  }
  return { codes, stored: codes.map((c) => ({ hash: hashRecovery(c), usedAt: "" })) };
}

// Returns the index of the unused recovery code that matches, or -1.
function matchRecovery(stored, code) {
  const hash = Buffer.from(hashRecovery(code), "hex");
  let found = -1;
  (stored || []).forEach((r, i) => {
    if (!r.usedAt && crypto.timingSafeEqual(Buffer.from(r.hash, "hex"), hash)) found = i;
  });
  return found;
}

module.exports = {
  generateSecret,
  codeAt,
  currentStep,
  verify,
  otpauthUrl,
  qrSvg,
  groupSecret,
  newRecoveryCodes,
  matchRecovery,
  RECOVERY_COUNT,
};
