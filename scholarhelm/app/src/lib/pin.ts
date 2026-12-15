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
// Contract (POST {SUPABASE_URL}/functions/v1/pin, JSON):
//   { action: "set", device_id, public_key: JWK, pin }          + the person's fresh access token
//      -> 200 { wrapping_key: base64 } | 400 { error: "easy_pin" } | 401 { error: "reauth_required" }
//   { action: "unlock", device_id, pin, at: ISO time, signature: base64 }   (no access token needed)
//      signature = ECDSA-SHA256 over "unlock|<device_id>|<at>"
//      -> 200 { wrapping_key } | 401 { error: "wrong_pin", tries_left } | 410 { error: "signed_out" }
//   { action: "key", device_id, at, signature }                 + a fresh access token (after Face ID or password)
//      signature over "key|<device_id>|<at>"   -> 200 { wrapping_key }
//   { action: "remove", device_id }                              + access token -> 204

const DB = 'scholarhelm-pin';
const STORE = 'device';
const RECORD = 'scholarhelm-pin-device';
export const SEALED_PREFIX = 'pin:';

export type PinError = 'easy_pin' | 'wrong_pin' | 'signed_out' | 'reauth_required' | 'offline' | 'unavailable' | 'failed';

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

/** Makes this phone's device key. The private half can be used but never read. */
export async function makeDeviceKey(): Promise<{ deviceId: string; publicKey: JsonWebKey }> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const deviceId = crypto.randomUUID();
  await idbRun('readwrite', (s) => s.put({ deviceId, privateKey: pair.privateKey }, 'key'));
  return { deviceId, publicKey: await crypto.subtle.exportKey('jwk', pair.publicKey) };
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

async function call(body: Record<string, unknown>, token?: string): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: PinError; triesLeft?: number }> {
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
  if (res.status === 404 || res.status === 503) return { ok: false, error: 'unavailable' };
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.ok) return { ok: true, data };
  const e = data.error;
  const known: PinError[] = ['easy_pin', 'wrong_pin', 'signed_out', 'reauth_required'];
  return { ok: false, error: known.includes(e as PinError) ? (e as PinError) : 'failed', triesLeft: typeof data.tries_left === 'number' ? data.tries_left : undefined };
}

/** Sets a PIN on this phone. `token` must be a fresh sign-in (under 5 minutes). */
export async function setPin(pin: string, token: string): Promise<{ ok: true } | { ok: false; error: PinError }> {
  if (easyPin(pin)) return { ok: false, error: 'easy_pin' };
  const { deviceId, publicKey } = await makeDeviceKey();
  const r = await call({ action: 'set', device_id: deviceId, public_key: publicKey, pin }, token);
  if (!r.ok) {
    await forgetDeviceKey();
    return r;
  }
  await useWrappingKey(String(r.data.wrapping_key));
  try {
    localStorage.setItem(RECORD, deviceId);
  } catch {
    /* without the record the phone simply has no PIN */
  }
  return { ok: true };
}

/** Opens the app with the PIN: on success the wrapping key is in memory again. */
export async function unlockWithPin(pin: string): Promise<{ ok: true } | { ok: false; error: PinError; triesLeft?: number }> {
  const key = await deviceKey();
  if (!key) return { ok: false, error: 'signed_out' };
  const at = new Date().toISOString();
  const r = await call({ action: 'unlock', device_id: key.deviceId, pin, at, signature: await sign(key.privateKey, `unlock|${key.deviceId}|${at}`) });
  if (!r.ok) {
    if (r.error === 'signed_out') await removePinHere();
    return r;
  }
  await useWrappingKey(String(r.data.wrapping_key));
  return { ok: true };
}

/** After Face ID or the password: get the wrapping key back with the new, fresh sign-in. */
export async function keyAfterSignIn(token: string): Promise<boolean> {
  const key = await deviceKey();
  if (!key) return false;
  const at = new Date().toISOString();
  const r = await call({ action: 'key', device_id: key.deviceId, at, signature: await sign(key.privateKey, `key|${key.deviceId}|${at}`) }, token);
  if (!r.ok) return false;
  await useWrappingKey(String(r.data.wrapping_key));
  return true;
}

/** Removes the PIN from this phone (and from the server when there is signal). */
export async function removePinHere(token?: string): Promise<void> {
  const id = pinDeviceId();
  if (id && token) await call({ action: 'remove', device_id: id }, token);
  try {
    localStorage.removeItem(RECORD);
  } catch {
    /* ignore */
  }
  forgetWrappingKey();
  await forgetDeviceKey();
}
