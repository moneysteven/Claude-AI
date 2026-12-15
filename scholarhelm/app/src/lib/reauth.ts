// "Fresh code before sensitive actions" (docs/PHASES.md, step 3).
// The access token's "amr" claim lists how and when the person last proved
// who they are. A proof under 5 minutes old counts as fresh. The server
// makes the same check in its own functions and refuses with
// "reauth_required"; this file only decides when the app asks first.

export const FRESH_MS = 5 * 60 * 1000;

interface Amr { method?: string; timestamp?: number }

/** The claims in a token, without checking its signature (the server does that). */
export function tokenClaims(token: string | undefined | null): Record<string, unknown> | null {
  if (!token) return null;
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const text = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    return JSON.parse(decodeURIComponent(Array.from(text, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''))) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** When the person last typed a password, a code or used a passkey (ms), or null. */
export function lastProofAt(token: string | undefined | null): number | null {
  const amr = tokenClaims(token)?.amr;
  if (!Array.isArray(amr)) return null;
  const times = (amr as Amr[]).map((a) => (typeof a?.timestamp === 'number' ? a.timestamp * 1000 : NaN)).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

export function isFresh(token: string | undefined | null, now = Date.now()): boolean {
  const at = lastProofAt(token);
  return at !== null && now - at < FRESH_MS && at - now < 60_000;
}
