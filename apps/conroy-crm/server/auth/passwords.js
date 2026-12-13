// Passwords (PHASE-1-BRIEF.md §7.1): NFC, 15-128 characters, not a name, not on the common-passwords list, not found
// by the breach check; then scrypt and the sealed envelope (server/crypto/pwhash.js), verify and the work-factor
// upgrade. The breach check sends only the first 5 characters of the SHA-1 (ports/breach/hibp.js), waits 2 seconds at
// most, and fails open with a platform log line, so a slow outside service never stops a sign-up.
import { readFileSync } from 'node:fs';
import { HttpError } from '../http/errors.js';
import { passwordProblems, normalizePassword } from '../../shared/password-rules.js';
import { PASSWORD_PROBLEMS } from '../../shared/plain-words.js';
import { hashPassword, verifyPassword, dummyVerify, PARAMS } from '../crypto/pwhash.js';
import { platformLog } from '../audit/platform.js';

export { hashPassword, verifyPassword, dummyVerify, PARAMS };

const LIST_URL = new URL('./common-passwords.txt', import.meta.url);
let blocklist = null;

// The list's first line is its source and licence; every other line is one password. Compared case-insensitively.
export function commonPasswords() {
  if (!blocklist) {
    const lines = readFileSync(LIST_URL, 'utf8').split('\n');
    blocklist = new Set();
    for (let i = 1; i < lines.length; i++) {
      const p = lines[i].replace(/\r$/, '');
      if (p) blocklist.add(p.normalize('NFC').toLowerCase());
    }
  }
  return blocklist;
}

export function isCommon(pw) {
  return commonPasswords().has(normalizePassword(pw).toLowerCase());
}

// → null when the password may be used, else the reason key (PASSWORD_PROBLEMS in shared/plain-words.js).
// breach: the breach port; onUnavailable(reason): called when the check could not be made (the password is allowed).
export async function passwordProblem(pw, { names = [], breach = null, onUnavailable = null } = {}) {
  const local = passwordProblems(pw, { names });
  if (local.length) return local[0];
  if (isCommon(pw)) return 'common';
  if (breach) {
    let r;
    try { r = await breach.check(normalizePassword(pw)); } catch { r = { ok: false, reason: 'error' }; }
    if (r && r.ok && r.breached) return 'breached';
    if (!r || !r.ok) await onUnavailable?.(r?.reason || 'unknown');
  }
  return null;
}

// The route-level check: throws 400 with the plain reason under the password box. deps: { breach, pools, config }.
export async function checkNewPassword(pw, { names = [], field = 'password', deps, ip = null } = {}) {
  const problem = await passwordProblem(pw, {
    names,
    breach: deps?.breach || null,
    onUnavailable: async (reason) => {
      deps?.logger?.warn('breach check unavailable', { reason });
      try {
        await platformLog(deps.pools.web, deps.config.secrets.hmacKey, 'breach.unavailable', { ip, detail: { reason: String(reason).slice(0, 40) } });
      } catch { /* the log line is best effort; the password is allowed either way */ }
    },
  });
  if (problem) {
    throw new HttpError('invalid_input', { fields: { [field]: PASSWORD_PROBLEMS[problem] } });
  }
}
