// Encryption for saved copies kept on this phone or computer.
//
// - One AES-GCM 256-bit key per device, made by the browser's own Web
//   Crypto. It is "non-extractable": the app can use it, but no code
//   (ours included) can read the key itself out of the browser.
// - The key lives in IndexedDB; the encrypted copies live in
//   localStorage. Someone who copies the storage files, or reads them
//   with developer tools, sees only scrambled text.
// - The key is deleted on sign-out, so any copy left behind can never be
//   read again.
// - What it does NOT protect against: someone using the unlocked phone
//   while the person is still signed in. The app shows them the same data.
//
// Where IndexedDB is missing (some private windows, unit tests), the key
// is kept in memory only: copies then cannot be read after a reload,
// which is the safe way to fail.

const DB = 'scholarhelm-vault';
const STORE = 'keys';
const KEY_ID = 'cache-key';

let memoryKey: CryptoKey | null = null;
let pending: Promise<CryptoKey> | null = null;

function idb(): IDBFactory | null {
  try {
    return typeof indexedDB === 'undefined' ? null : indexedDB;
  } catch {
    return null;
  }
}

function openDb(f: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = f.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(db: IDBDatabase, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = op(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result as T);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function newKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function loadOrMakeKey(): Promise<CryptoKey> {
  const f = idb();
  if (!f) return (memoryKey ??= await newKey());
  try {
    const db = await openDb(f);
    try {
      const found = await run<CryptoKey | undefined>(db, 'readonly', (s) => s.get(KEY_ID));
      if (found) return found;
      const k = await newKey();
      await run(db, 'readwrite', (s) => s.put(k, KEY_ID));
      return k;
    } finally {
      db.close();
    }
  } catch {
    return (memoryKey ??= await newKey());
  }
}

/** The device key, made on first use. */
export function getKey(): Promise<CryptoKey> {
  pending ??= loadOrMakeKey().catch((e) => {
    pending = null;
    throw e;
  });
  return pending;
}

/** Deletes the key, so every saved copy on this device becomes unreadable. */
export async function deleteKey(): Promise<void> {
  memoryKey = null;
  pending = null;
  const f = idb();
  if (!f) return;
  try {
    const db = await openDb(f);
    try {
      await run(db, 'readwrite', (s) => s.delete(KEY_ID));
    } finally {
      db.close();
    }
  } catch {
    // Nothing stored, or storage blocked: nothing to delete.
  }
}

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Encrypts text. The result is "<iv>.<ciphertext>", both base64. */
export async function seal(text: string, extra = ''): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(extra) },
    await getKey(),
    new TextEncoder().encode(text),
  );
  return `${toB64(iv)}.${toB64(new Uint8Array(ct))}`;
}

/** Decrypts what seal() made, or returns null if it cannot (wrong key, changed text, or the key was deleted). */
export async function open(sealed: string, extra = ''): Promise<string | null> {
  try {
    const [iv, ct] = sealed.split('.');
    if (!iv || !ct) return null;
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(iv), additionalData: new TextEncoder().encode(extra) },
      await getKey(),
      fromB64(ct),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

/** A short one-way fingerprint, so storage key names do not show which pupil or screen a copy is for. */
export async function fingerprint(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return toB64(new Uint8Array(d)).slice(0, 22).replace(/\+/g, '-').replace(/\//g, '_');
}
