// Trusted devices: the authenticator code only on the first sign-in on a
// new device (owner, 15 December 2026).
//
// 1. After the person types a correct code, the app asks the server to
//    trust this device (remember_this_phone). The server makes a 256-bit
//    secret with its own random generator, keeps only its SHA-256, and
//    gives the secret to this device once.
// 2. The secret is kept here in IndexedDB, one per person on this device.
// 3. On a later sign-in here, the app shows the secret to the server
//    (use_remembered_phone). The server links that sign-in to the device,
//    and its own checks (rls.aal2) then count the sign-in as confirmed.
//    The app only skips the code screen when the server says so
//    (my_context.mfa); nothing in the browser can switch that on.
// A shared computer is never trusted.
import { supabase } from './supabase';
import { isSharedDevice } from './sharedDevice';
import { deviceName } from './deviceName';

const DB = 'scholarhelm-device';
const STORE = 'trusted';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T | null> {
  try {
    const db = await open();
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
  } catch {
    return null; // storage blocked (private window): the code is simply asked again
  }
}

interface Saved { token: string; saved_at: string }

export async function readTrustedSecret(uid: string): Promise<string | null> {
  const v = await run<Saved | undefined>('readonly', (s) => s.get(uid));
  return v && /^[0-9a-f]{64}$/.test(v.token) ? v.token : null;
}

export async function forgetTrustedDevice(uid?: string): Promise<void> {
  await run('readwrite', (s) => (uid ? s.delete(uid) : s.clear()));
}

/** After a correct authenticator code: ask the server to trust this device. */
export async function trustThisDevice(): Promise<boolean> {
  if (isSharedDevice()) return false;
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return false;
  const { data: r, error } = await supabase.rpc('remember_this_phone', { p_label: deviceName(navigator.userAgent) });
  const token = (r as { token?: string } | null)?.token;
  if (error || !token) return false;
  await run('readwrite', (s) => s.put({ token, saved_at: new Date().toISOString() } satisfies Saved, uid));
  return true;
}

/** A new sign-in on this device: show the server the device's secret. True when the server recognised it. */
export async function showTrustedDevice(uid: string): Promise<boolean> {
  if (isSharedDevice()) return false;
  const token = await readTrustedSecret(uid);
  if (!token) return false;
  const { data, error } = await supabase.rpc('use_remembered_phone', { p_token: token });
  if (error) return false;
  if (data !== true) {
    // Forgotten on the server (Devices signed in, Sign out of all devices): drop it here too.
    await forgetTrustedDevice(uid);
    return false;
  }
  return true;
}
