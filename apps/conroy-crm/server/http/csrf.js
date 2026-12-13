// Cross-site request forgery (PHASE-1-BRIEF.md §7.3, ARCHITECTURE.md §2 steps 4 and 8).
//   1. Origin gate for /api/*: Sec-Fetch-Site must be same-origin when present; otherwise Origin must equal
//      APP_ORIGIN; state-changing requests with neither are refused. Signed webhooks are the only exception.
//   2. Signed-in state changes also need X-CRM-CSRF = HMAC(CRM_HMAC_KEY, "csrf|" + session hash), compared in constant
//      time. The session hash is SHA-256 of the cookie, which is what the database stores.
import { hmacHex, safeEqual, sha256Hex } from '../crypto/hmac.js';
import { HttpError } from './errors.js';

export const SAFE_METHODS = new Set(['GET', 'HEAD']);

// Returns null when the request may continue, or the reason it was refused (for the log line; never sent back).
export function originProblem(req, appOrigin) {
  const site = req.headers['sec-fetch-site'];
  const origin = req.headers.origin;
  if (site !== undefined) {
    if (site !== 'same-origin') return `sec-fetch-site:${String(site).slice(0, 20)}`;
    if (origin !== undefined && origin !== appOrigin) return 'origin-mismatch';
    return null;
  }
  if (origin !== undefined) return origin === appOrigin ? null : 'origin-mismatch';
  return SAFE_METHODS.has(req.method) ? null : 'no-origin';
}

export function checkOrigin(req, appOrigin) {
  const p = originProblem(req, appOrigin);
  if (p) { const e = new HttpError('csrf'); e.logReason = p; throw e; }
}

export function csrfToken(hmacKey, sessionToken) {
  return hmacHex(hmacKey, `csrf|${sha256Hex(Buffer.from(sessionToken, 'utf8'))}`);
}

export function checkCsrfToken(req, hmacKey, sessionToken) {
  const sent = req.headers['x-crm-csrf'];
  if (typeof sent !== 'string' || !sessionToken || !safeEqual(sent, csrfToken(hmacKey, sessionToken))) {
    const e = new HttpError('csrf'); e.logReason = 'token'; throw e;
  }
}
