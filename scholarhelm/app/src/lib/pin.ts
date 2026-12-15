// Phone PIN (docs/PHASES.md, step 3, "Phone PIN"). Phones only.
//
// What the phone does:
// 1. Setting a PIN needs a fresh sign-in. The phone makes a device key
//    (ECDSA P-256 through WebCrypto) that cannot be copied out of the
//    browser ("non-extractable"), keeps it in IndexedDB, and registers its
//    public key with the `pin` Edge Function.
// 2. The function keeps the PIN as a slow scrypt hash with a random 256-bit
//    wrapping key, and gives the wrapping key to the phone.
// 3. The phone keeps its sign-in (and so its refresh token) on the phone
//    only encrypted with that wrapping key (see sealedStorage below), and
//    holds the wrapping key in memory only while the app is open and
//    unlocked.
// 4. To open the app again, the phone sends the PIN with a signature from
//    the device key; with both right, the function gives back the wrapping
//    key and the phone decrypts its sign-in.
// 5. The function counts wrong PINs per phone; on the fifth it deletes the
//    wrapping key and ends that session, so the phone needs the password.
// 6. Easy PINs (123456, 111111 ...) are refused here and by the function.
//
// The `pin` Edge Function is built by the server side of step 3. Until it
// is on the server, every call here answers "unavailable" and the app
// says the PIN is not ready yet; nothing else changes.
//
// Contract (POST {SUPABASE_URL}/functions/v1/pin, JSON), as the server
// side's function answers it:
//   { action: "set", pin, public_key, signature, label }   + the person's fresh access token
//      public_key: the device key's public half, SPKI, base64
//      signature:  ECDSA-SHA256 over "scholarhelm-pin-set\n<public_key>"
//      -> 200 { device_id, wrapping_key } | 400 { error: "easy_pin" | "bad_device" }
//         | 403 { error: "reauth_required" }
//   { action: "challenge", device_id }                      (no token)
//      -> 200 { nonce } | 404 { error: "pin_not_set" } | 429 { error: "wait", wait_seconds }
//   { action: "unlock", device_id, nonce, signature, pin }  (no token)
//      signature over "scholarhelm-pin-unlock\n<device_id>\n<nonce>"
//      -> 200 { wrapping_key } | 401 { error: "pin_wrong" | "bad_device", tries_left, wait_seconds }
//         | 401 { error: "pin_reset" } (fifth wrong PIN: the sign-in is ended) | 409 { error: "challenge_expired" }
//   { action: "remove", all? }                              + access token -> 200 { removed }
//
// There is no way to get the wrapping key back with a new sign-in: after
// Face ID or the password the PIN on this phone is removed, and can be set
// again in Security.

const DB = 'scholarhelm-pin';
const STORE = 'device';
const RECORD = 'scholarhelm-pin-device';
export const SEALED_PREFIX = 'pin:';

export type PinError = 'easy_pin' | 'wrong_pin' | 'wait' | 'signed_out' | 'reauth_required' | 'offline' | 'unavailable' | 'failed';
export type PinFail = { ok: false; error: PinError; triesLeft?: number; waitSeconds?: number };

/** Refuses PINs that are easy to guess: one or two digits only, runs up or down, repeats and a list of common ones. */
export function easyPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return true;
  if (new Set(pin).size <= 2) return true;
  const d = [...pin].map(Number);
  const step = d[1]! - d[0]!;
  if (Math.abs(step) === 1 && d.every((x, i) => i === 0 || x - d[i - 1]! === step)) return true;
  if (/^(\d\d)\1\1$/.test(pin) || /^(\d{3})\1$/.test(pin)) return true;
  return ['123123', '121212', '112233', '102030', '147258', '159753', '852456', '147369', '789456', '654321', '123654', '696969', '131313', '007007'].includes(pin);
}

/* ---------------------------------------------------------------- device key */

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbRun<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await idb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = op(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Makes a new device key. The private half can be used but never read. */
async function makeDeviceKey(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
}

async function keepDeviceKey(deviceId: string, privateKey: CryptoKey): Promise<void> {
  await idbRun('readwrite', (s) => s.put({ deviceId, privateKey }, 'key'));
}

/** Is the stored private key really unreadable? (Used by the tests.) */
export async function deviceKeyIsLocked(): Promise<boolean | null> {
  const k = await deviceKey();
  return k ? !k.privateKey.extractable : null;
}

async function deviceKey(): Promise<{ deviceId: string; privateKey: CryptoKey } | null> {
  try {
    return (await idbRun<{ deviceId: string; privateKey: CryptoKey } | undefined>('readonly', (s) => s.get('key'))) ?? null;
  } catch {
    return null;
  }
}

export async function forgetDeviceKey(): Promise<void> {
  try {
    await idbRun('readwrite', (s) => s.delete('key'));
  } catch {
    /* nothing stored */
  }
}

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function sign(privateKey: CryptoKey, text: string): Promise<string> {
  return b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, new TextEncoder().encode(text)));
}

/* ---------------------------------------------------------------- wrapping key (memory only) */

let wrapping: CryptoKey | null = null;
const listeners = new Set<() => void>();

async function useWrappingKey(raw: string): Promise<void> {
  wrapping = await crypto.subtle.importKey('raw', unb64(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
  listeners.forEach((f) => f());
}

/** Locks: the wrapping key is forgotten, so the sign-in saved on the phone cannot be read until the PIN is used again. */
export function forgetWrappingKey(): void {
  wrapping = null;
}

export function hasWrappingKey(): boolean {
  return wrapping !== null;
}

/* ---------------------------------------------------------------- is a PIN set on this phone? */

export function pinDeviceId(): string | null {
  try {
    return localStorage.getItem(RECORD);
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- sealed sign-in storage */

/** Encrypts the saved sign-in with the wrapping key. */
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

/* ---------------------------------------------------------------- the pin function */

const base = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? 'http://127.0.0.1:54321').replace(/\/$/, '');
const anon = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '';

type Answer = { ok: true; data: Record<string, unknown> } | PinFail;

async function call(body: Record<string, unknown>, token?: string): Promise<Answer> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { ok: false, error: 'offline' };
  let res: Response;
  try {
    res = await fetch(`${base}/functions/v1/pin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: anon, Authorization: `Bearer ${token ?? anon}` },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.ok) return { ok: true, data };
  const e = typeof data.error === 'string' ? data.error : '';
  const num = (v: unknown) => (typeof v === 'number' ? v : undefined);
  const extra = { triesLeft: num(data.tries_left), waitSeconds: num(data.wait_seconds) };
  // A missing function answers 404 or 503 without one of our error words.
  if (!e && (res.status === 404 || res.status === 503)) return { ok: false, error: 'unavailable' };
  const map: Record<string, PinError> = {
    easy_pin: 'easy_pin', pin_wrong: 'wrong_pin', wait: 'wait', reauth_required: 'reauth_required',
    pin_reset: 'signed_out', pin_not_set: 'signed_out', bad_device: 'signed_out',
  };
  return { ok: false, error: map[e] ?? 'failed', ...extra };
}

/** Sets a PIN on this phone. `token` must be a fresh sign-in (under 5 minutes). */
export async function setPin(pin: string, token: string, label?: string): Promise<{ ok: true } | PinFail> {
  if (easyPin(pin)) return { ok: false, error: 'easy_pin' };
  const pair = await makeDeviceKey();
  const publicKey = b64(await crypto.subtle.exportKey('spki', pair.publicKey));
  const signature = await sign(pair.privateKey, `scholarhelm-pin-set\n${publicKey}`);
  const r = await call({ action: 'set', pin, public_key: publicKey, signature, label: label ?? null }, token);
  if (!r.ok) return r;
  const deviceId = String(r.data.device_id);
  await keepDeviceKey(deviceId, pair.privateKey);
  await useWrappingKey(String(r.data.wrapping_key));
  try {
    localStorage.setItem(RECORD, deviceId);
  } catch {
    /* without the record the phone simply has no PIN */
  }
  return { ok: true };
}

/** Opens the app with the PIN: on success the wrapping key is in memory again. */
export async function unlockWithPin(pin: string): Promise<{ ok: true } | PinFail> {
  const key = await deviceKey();
  if (!key) return { ok: false, error: 'signed_out' };
  const ch = await call({ action: 'challenge', device_id: key.deviceId });
  if (!ch.ok) {
    if (ch.error === 'signed_out') await removePinHere();
    return ch;
  }
  const nonce = String(ch.data.nonce);
  const signature = await sign(key.privateKey, `scholarhelm-pin-unlock\n${key.deviceId}\n${nonce}`);
  const r = await call({ action: 'unlock', device_id: key.deviceId, nonce, signature, pin });
  if (!r.ok) {
    if (r.error === 'signed_out') await removePinHere();
    return r;
  }
  await useWrappingKey(String(r.data.wrapping_key));
  return { ok: true };
}

/** Removes the PIN from this phone (and from the server when there is signal). */
export async function removePinHere(token?: string): Promise<void> {
  if (pinDeviceId() && token) await call({ action: 'remove' }, token);
  try {
    localStorage.removeItem(RECORD);
  } catch {
    /* ignore */
  }
  forgetWrappingKey();
  await forgetDeviceKey();
}
