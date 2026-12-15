// Trusted Types (docs/PHASES.md, step 3, "Web protections"). The security
// policy says `require-trusted-types-for 'script'; trusted-types default`:
// in Chromium-based browsers no text can become HTML or script unless this
// "default" policy lets it. The app never builds HTML from text, so the
// policy refuses every HTML and script string, and only lets through
// script addresses on this site (the service worker) and the one address
// of Cloudflare's robot check (security v3, auth/RobotCheck.tsx). Other browsers
// ignore Trusted Types; there the rest of the policy still applies.

type Policy = {
  createHTML: (s: string) => string;
  createScript: (s: string) => string;
  createScriptURL: (s: string) => string;
};

/** The robot check's script: the only outside script address allowed (also in the security policy). */
export const ROBOT_CHECK_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export const ttRules: Policy = {
  createHTML() {
    throw new TypeError('Refused: the app does not turn text into HTML (Trusted Types).');
  },
  createScript() {
    throw new TypeError('Refused: the app does not run text as script (Trusted Types).');
  },
  createScriptURL(s: string) {
    const u = new URL(s, location.href);
    if (u.origin === location.origin) return u.href;
    if (u.href === ROBOT_CHECK_SCRIPT) return u.href;
    throw new TypeError(`Refused: scripts only from this site (Trusted Types), not ${u.origin}.`);
  },
};

export function installTrustedTypes(): void {
  const tt = (globalThis as { trustedTypes?: { createPolicy?: (name: string, rules: Policy) => unknown } }).trustedTypes;
  if (!tt?.createPolicy) return;
  try {
    tt.createPolicy('default', ttRules);
  } catch {
    /* already made (for example after a hot reload in development) */
  }
}
