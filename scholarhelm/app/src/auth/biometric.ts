// Face ID, Touch ID and fingerprint sign-in, through passkeys (WebAuthn).
// The phone checks the face or finger itself; the app and the school never
// see it. Supabase stores only a public key for each phone (free feature).
// Works only when the phone has a screen lock with a face or finger set up,
// and the site is served over https (or localhost while testing).

import { isNativeApp } from '../lib/native';

/** True when this phone can check a face or fingerprint for the app. */
export async function canUseBiometric(): Promise<boolean> {
  try {
    if (typeof window === 'undefined' || !window.isSecureContext || !window.PublicKeyCredential) return false;
    // Inside the iPhone and Android app, passkeys need the hosted domain's
    // Associated Domains (iPhone) and Digital Asset Links (Android) first
    // (docs/APP-STORES.md, "Face ID and fingerprint in the app"). Until then
    // the button stays hidden there, so it never fails.
    if (isNativeApp()) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** The words for this phone: "Face ID" on Apple, "fingerprint" elsewhere. */
export function biometricName(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): string {
  if (/iPhone|iPad|iPod|Macintosh/.test(ua)) return 'Face ID or Touch ID';
  if (/Android/.test(ua)) return 'fingerprint or face recognition';
  if (/Windows/.test(ua)) return 'Windows Hello';
  return 'face or fingerprint';
}

/** "Face ID or Touch ID" → "Face ID or Touch ID", "fingerprint…" → "Fingerprint…". */
export function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The phone said no or the person cancelled: not worth an error message. */
export function wasCancelled(err: unknown): boolean {
  const e = err as { name?: string; code?: string; message?: string } | null;
  return !!e && (e.name === 'NotAllowedError' || e.name === 'AbortError' || e.code === 'ERROR_CEREMONY_ABORTED' || /cancel|not allowed/i.test(e.message ?? ''));
}
