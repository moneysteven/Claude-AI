// A small copy of the last answers from the server, kept on this device,
// so screens still show something when there is no signal.
//
// - Encrypted with a key that never leaves the browser (see vault.ts).
//   Storage key names are one-way fingerprints, so they do not show which
//   screen or pupil a copy is for.
// - Kept per signed-in person, and wiped on sign-out (including
//   "Sign out everywhere") or when someone else signs in.
//   Sign-out also deletes the encryption key.
// - At most 60 answers, each kept for at most 7 days, for every role.
// - Nothing at all is kept when "Shared computer, don't save" was chosen.
// - Never kept: school-wide lists of people, money and alerts, the
//   Ministry views and counsellor notes. They are only shown live.
// - It is a convenience, not a record: the screen says it is a saved copy.
// Attorney to confirm these rules before real data is used.

import { isSharedDevice } from './sharedDevice';
import { deleteKey, fingerprint, open, seal } from './vault';

const PREFIX = 'scholarhelm-cache:';
export const MAX_ENTRIES = 60;
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Server functions whose answers are never stored on the device. */
export const NEVER_CACHED = new Set([
  'admin_alerts', 'people_directory', 'fee_overview', 'read_counsellor_notes', 'audit_search',
  'ministry_attendance', 'ministry_enrolment', 'ministry_schools', 'list_my_sessions',
]);

let user: string | null = null;

interface Entry<T> { at: number; data: T }
interface Stored { at: number; v: string }

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Called when the signed-in person changes. A different person never sees the last one's copies. */
export function setCacheUser(id: string | null): void {
  user = id;
  if (id) clearCache(id);
}

/** Wipe every saved copy, or every copy except this person's. */
export function clearCache(keepUser?: string): void {
  const s = store();
  if (!s) return;
  for (let i = s.length - 1; i >= 0; i--) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX) && !(keepUser && k.startsWith(`${PREFIX}${keepUser}:`))) s.removeItem(k);
  }
}

/** Registers waiting to be sent (lib/registerSave.ts). Named here so sign-out can wipe them without loading that file. */
export const REGISTER_OUTBOX_KEY = 'scholarhelm-register-outbox';

/** Sign-out: wipe every copy and delete the key, so nothing left behind can be read. */
export async function wipeSavedCopies(): Promise<void> {
  clearCache();
  // Registers not yet sent go too: the next person on this phone must not send (or see) them.
  try {
    store()?.removeItem(REGISTER_OUTBOX_KEY);
  } catch {
    /* ignore */
  }
  await deleteKey();
}

async function keyFor(fn: string, argsKey: string): Promise<string | null> {
  if (!user || NEVER_CACHED.has(fn) || isSharedDevice()) return null;
  return `${PREFIX}${user}:${await fingerprint(`${fn}:${argsKey}`)}`;
}

export async function readCache<T>(fn: string, argsKey: string, now = Date.now()): Promise<Entry<T> | null> {
  const s = store();
  const k = await keyFor(fn, argsKey);
  if (!s || !k) return null;
  try {
    const raw = s.getItem(k);
    if (!raw) return null;
    const e = JSON.parse(raw) as Stored;
    if (typeof e.at !== 'number' || now - e.at > MAX_AGE_MS) {
      s.removeItem(k);
      return null;
    }
    // The storage key is bound into the encryption, so a copy cannot be moved to another key.
    const plain = await open(e.v, k);
    if (plain == null) {
      s.removeItem(k);
      return null;
    }
    return { at: e.at, data: JSON.parse(plain) as T };
  } catch {
    return null;
  }
}

export async function writeCache<T>(fn: string, argsKey: string, data: T, now = Date.now()): Promise<void> {
  const s = store();
  const k = await keyFor(fn, argsKey);
  if (!s || !k) return;
  try {
    const v = await seal(JSON.stringify(data), k);
    if (user == null || !k.startsWith(`${PREFIX}${user}:`)) return; // Signed out meanwhile.
    s.setItem(k, JSON.stringify({ at: now, v } satisfies Stored));
    // Keep only the newest entries.
    const mine: { k: string; at: number }[] = [];
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      try {
        mine.push({ k: key, at: (JSON.parse(s.getItem(key) ?? '{}') as Stored).at ?? 0 });
      } catch {
        mine.push({ k: key, at: 0 });
      }
    }
    mine.sort((a, b) => b.at - a.at).slice(MAX_ENTRIES).forEach((e) => s.removeItem(e.k));
  } catch {
    // Storage full or blocked: carry on without a copy.
  }
}

/** Is this error a lost connection (rather than a refusal from the server)? */
export function isNetworkError(message: string | undefined): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return /Failed to fetch|NetworkError|Load failed|network|timed out/i.test(message ?? '');
}
