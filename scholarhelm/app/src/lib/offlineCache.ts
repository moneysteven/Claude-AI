// A small copy of the last answers from the server, kept on this phone,
// so screens still show something when there is no signal.
//
// - Kept per signed-in person, and wiped on sign-out (including the
//   automatic sign-out after inactivity) or when someone else signs in.
// - At most 60 answers, each kept for at most 7 days.
// - Never kept: school-wide lists of people, money and alerts, the
//   Ministry views and counsellor notes. They are only shown live.
// - It is a convenience, not a record: the screen says it is a saved copy.

const PREFIX = 'scholarhelm-cache:';
const MAX_ENTRIES = 60;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Server functions whose answers are never stored on the phone. */
export const NEVER_CACHED = new Set([
  'admin_alerts', 'people_directory', 'fee_overview', 'read_counsellor_notes', 'audit_search',
  'ministry_attendance', 'ministry_enrolment', 'ministry_schools', 'list_my_sessions',
]);

let user: string | null = null;

interface Entry<T> { at: number; data: T }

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

function keyFor(fn: string, argsKey: string): string | null {
  if (!user || NEVER_CACHED.has(fn)) return null;
  return `${PREFIX}${user}:${fn}:${argsKey}`;
}

export function readCache<T>(fn: string, argsKey: string, now = Date.now()): Entry<T> | null {
  const s = store();
  const k = keyFor(fn, argsKey);
  if (!s || !k) return null;
  try {
    const raw = s.getItem(k);
    if (!raw) return null;
    const e = JSON.parse(raw) as Entry<T>;
    if (typeof e.at !== 'number' || now - e.at > MAX_AGE_MS) {
      s.removeItem(k);
      return null;
    }
    return e;
  } catch {
    return null;
  }
}

export function writeCache<T>(fn: string, argsKey: string, data: T, now = Date.now()): void {
  const s = store();
  const k = keyFor(fn, argsKey);
  if (!s || !k) return;
  try {
    s.setItem(k, JSON.stringify({ at: now, data }));
    // Keep only the newest entries.
    const mine: { k: string; at: number }[] = [];
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      try {
        mine.push({ k: key, at: (JSON.parse(s.getItem(key) ?? '{}') as Entry<unknown>).at ?? 0 });
      } catch {
        mine.push({ k: key, at: 0 });
      }
    }
    mine.sort((a, b) => b.at - a.at).slice(MAX_ENTRIES).forEach((e) => s.removeItem(e.k));
  } catch {
    // Phone storage full or blocked: carry on without a copy.
  }
}

/** Is this error a lost connection (rather than a refusal from the server)? */
export function isNetworkError(message: string | undefined): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return /Failed to fetch|NetworkError|Load failed|network|timed out/i.test(message ?? '');
}
