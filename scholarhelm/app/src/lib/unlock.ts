// Open the app with Face ID, Touch ID, fingerprint or the phone's own
// screen lock (owner, 15 December 2026). Free: it uses WebAuthn, built
// into every modern phone browser. No face or fingerprint data is ever
// stored or sent; the phone checks the person itself and only signs a
// one-time challenge with a passkey that never leaves the phone.
//
// It is a real lock, not just a screen:
// 1. Turning it on makes a platform passkey for this site on this phone
//    (userVerification "required") and sends its PUBLIC key to the
//    `unlock` Edge Function, which keeps it with a random 256-bit
//    wrapping key, tied to this sign-in.
// 2. The saved sign-in (with its refresh token) is then kept on the phone
//    only encrypted with that wrapping key (AES-GCM). The key itself is
//    held in memory only while the app is open.
// 3. When the app opens, the phone signs the server's one-time challenge
//    after Face ID or fingerprint (or its passcode). The function checks
//    the signature against the stored public key and only then gives the
//    wrapping key back, so the saved sign-in can be opened.
// 4. Signing out (here, from Devices signed in, or by an admin) deletes
//    the wrapping key on the server, so what is saved can never be opened.
// The passkey belongs to the site's domain (rpId), so it works only on
// the final https address (and on localhost while testing).
//
// This file must not import supabase.ts (sharedDevice.ts uses it, and
// supabase.ts uses sharedDevice.ts).

const RECORD = 'scholarhelm-unlock';          // { device_id, credential_id, uid }: unlock is on for this sign-in
const PREF = (uid: string) => `scholarhelm-unlock-pref:${uid}`; // 'on' (with the passkey) | 'not-now' | 'off'
export const SEALED_PREFIX = 'unlock:';

export type UnlockKind = 'face' | 'fingerprint' | 'touch' | 'screen';

/** How this phone is unlocked, for the words on screen. */
export function unlockKind(ua: string = navigator.userAgent, touchPoints: number = navigator.maxTouchPoints ?? 0): UnlockKind {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'face';
  if (/Android/.test(ua)) return 'fingerprint';
  if (/Macintosh|Mac OS X/.test(ua)) return 'touch';
  return 'screen';
}

/** "Face ID", "fingerprint", "Touch ID" or "your device's screen lock". */
export function unlockWord(kind: UnlockKind = unlockKind()): string {
  return kind === 'face' ? 'Face ID' : kind === 'fingerprint' ? 'fingerprint' : kind === 'touch' ? 'Touch ID' : "your device's screen lock";
}

/** Can this phone check the person itself (Face ID, fingerprint, screen lock) for this site? */
export async function unlockAvailable(): Promise<boolean> {
  try {
    if (typeof window === 'undefined' || !window.isSecureContext || !window.PublicKeyCredential) return false;
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------- local records */

interface Record_ { device_id: string; credential_id: string; uid: string }
interface Pref { state: 'on' | 'not-now' | 'off'; credential_id?: string; public_key?: string; alg?: number }

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown): void {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage blocked: unlock simply stays off */
  }
}

export const unlockRecord = (): Record_ | null => read<Record_>(RECORD);
export const unlockPref = (uid: string): Pref | null => read<Pref>(PREF(uid));
export function setNotNow(uid: string): void {
  write(PREF(uid), { state: 'not-now' } satisfies Pref);
}
/** Unlock is on for the sign-in saved on this device. */
export const unlockIsOn = (uid?: string) => {
  const r = unlockRecord();
  return Boolean(r && (!uid || r.uid === uid));
};

/* ---------------------------------------------------------------- the wrapping key (memory only) */

let wrapping: CryptoKey | null = null;
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (buf: ArrayBuffer | Uint8Array) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
const hexBytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));

async function useKey(raw: string): Promise<void> {
  wrapping = await crypto.subtle.importKey('raw', unb64(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export const hasKey = () => wrapping !== null;
/** Unit tests only: put a key in memory as the server would give it. */
export const __useKeyForTests = (raw: string) => useKey(raw);
export function forgetKey(): void {
  wrapping = null;
}

export async function seal(text: string): Promise<string | null> {
  if (!wrapping) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapping, new TextEncoder().encode(text));
  return `${SEALED_PREFIX}${b64(iv)}.${b64(ct)}`;
}

export async function unseal(stored: string): Promise<string | null> {
  if (!wrapping || !stored.startsWith(SEALED_PREFIX)) return null;
  try {
    const [iv, ct] = stored.slice(SEALED_PREFIX.length).split('.');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv!) }, wrapping, unb64(ct!));
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- the unlock function */

const base = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'http://127.0.0.1:54321').replace(/\/$/, '');
const anon = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '';

export type UnlockError = 'cancelled' | 'offline' | 'off' | 'unavailable' | 'failed';
type Answer = { ok: true; data: Record<string, unknown> } | { ok: false; error: UnlockError };

async function call(body: Record<string, unknown>, token?: string): Promise<Answer> {
  if (!navigator.onLine) return { ok: false, error: 'offline' };
  let res: Response;
  try {
    res = await fetch(`${base}/functions/v1/unlock`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: anon, Authorization: `Bearer ${token ?? anon}` },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.ok) return { ok: true, data };
  if (data.error === 'unlock_off') return { ok: false, error: 'off' };
  if (!data.error && (res.status === 404 || res.status === 503)) return { ok: false, error: 'unavailable' };
  return { ok: false, error: 'failed' };
}

function wasCancelled(err: unknown): boolean {
  const e = err as { name?: string } | null;
  return !!e && (e.name === 'NotAllowedError' || e.name === 'AbortError');
}

/**
 * Turns unlock on for this sign-in. Makes the passkey on this phone the
 * first time (the phone asks for Face ID or fingerprint); later sign-ins
 * on the same phone reuse it without asking.
 */
export async function turnOnUnlock(token: string, uid: string, label: string): Promise<{ ok: true } | { ok: false; error: UnlockError }> {
  let pref = unlockPref(uid);
  if (!pref?.credential_id || !pref.public_key || !pref.alg) {
    let cred: PublicKeyCredential | null;
    try {
      cred = (await navigator.credentials.create({
        publicKey: {
          rp: { id: location.hostname, name: 'ScholarHelm JA' },
          // A random handle, not the person's name or email: nothing personal is put in the passkey.
          user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'ScholarHelm JA', displayName: 'ScholarHelm JA' },
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
          attestation: 'none',
          timeout: 60_000,
        },
      })) as PublicKeyCredential | null;
    } catch (e) {
      return { ok: false, error: wasCancelled(e) ? 'cancelled' : 'failed' };
    }
    const resp = cred?.response as AuthenticatorAttestationResponse | undefined;
    const spki = resp?.getPublicKey?.();
    const alg = resp?.getPublicKeyAlgorithm?.();
    if (!cred || !spki || (alg !== -7 && alg !== -257)) return { ok: false, error: 'unavailable' };
    pref = { state: 'on', credential_id: b64url(cred.rawId), public_key: b64(spki), alg };
  }
  const r = await call({ action: 'register', credential_id: pref.credential_id, public_key: pref.public_key, alg: pref.alg, label }, token);
  if (!r.ok) return r;
  await useKey(String(r.data.wrapping_key));
  write(PREF(uid), { ...pref, state: 'on' });
  write(RECORD, { device_id: String(r.data.device_id), credential_id: pref.credential_id!, uid } satisfies Record_);
  return { ok: true };
}

/** Opens the app: Face ID or fingerprint, then the server gives back the wrapping key. */
export async function unlockNow(): Promise<{ ok: true } | { ok: false; error: UnlockError }> {
  const rec = unlockRecord();
  if (!rec) return { ok: false, error: 'off' };
  const ch = await call({ action: 'challenge', device_id: rec.device_id });
  if (!ch.ok) return ch;
  const nonce = String(ch.data.nonce);
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.get({
      publicKey: {
        challenge: hexBytes(nonce),
        rpId: location.hostname,
        allowCredentials: [{ type: 'public-key', id: unb64url(rec.credential_id), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
  } catch (e) {
    return { ok: false, error: wasCancelled(e) ? 'cancelled' : 'failed' };
  }
  const a = cred?.response as AuthenticatorAssertionResponse | undefined;
  if (!cred || !a) return { ok: false, error: 'cancelled' };
  const r = await call({
    action: 'unlock', device_id: rec.device_id, nonce, credential_id: b64url(cred.rawId),
    authenticator_data: b64url(a.authenticatorData), client_data_json: b64url(a.clientDataJSON), signature: b64url(a.signature),
  });
  if (!r.ok) return r;
  await useKey(String(r.data.wrapping_key));
  return { ok: true };
}

/** Turns unlock off for this sign-in (Settings). The person chose it, so it is not offered again. */
export async function turnOffUnlock(token: string | undefined, uid: string): Promise<void> {
  if (token) await call({ action: 'remove' }, token);
  write(PREF(uid), { state: 'off' } satisfies Pref);
  write(RECORD, null);
}

/** Signing out: the server deletes the key; here the record and key go. The person's choice (and passkey) stay for next time. */
export function forgetUnlockHere(): void {
  write(RECORD, null);
  forgetKey();
}
