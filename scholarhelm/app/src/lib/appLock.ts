// The shared-phone quick lock (Stage 1, Checkpoint 3, item 4; Friday 1 January 2027): an optional
// 4-digit PIN that families who share one phone set in Settings. It is a screen lock for this app
// on this phone only, on top of the sign-in (Face ID or fingerprint stays in Sign-in and security,
// src/lib/unlock.ts, which is the real, server-checked lock).
//   - The PIN itself is never stored: only a salted PBKDF2-SHA-256 hash (150,000 rounds).
//   - The app asks for it when it opens, and when it comes back after 1 minute or more away.
//   - 5 wrong tries: a wait of 30 seconds, doubling after each further wrong try (at most 15 minutes).
//   - Signing out removes it (the next person on the phone signs in afresh).
const KEY = 'scholarhelm-quick-lock';
const TRIES_KEY = 'scholarhelm-quick-lock-tries';
export const AWAY_MS = 60_000;
export const FREE_TRIES = 5;
const ROUNDS = 150_000;

interface Stored { v: 1; salt: string; hash: string }
interface Tries { wrong: number; until: number }

function store(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b))));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** A PIN must be 4 digits, not all the same (1111) and not a run up or down (1234, 9876). */
export function pinProblem(pin: string): 'format' | 'weak' | null {
  if (!/^\d{4}$/.test(pin)) return 'format';
  const d = [...pin].map(Number);
  if (d.every((x) => x === d[0])) return 'weak';
  const steps = d.slice(1).map((x, i) => x - d[i]!);
  if (steps.every((s) => s === 1) || steps.every((s) => s === -1)) return 'weak';
  return null;
}

async function hashPin(pin: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: ROUNDS }, key, 256);
  return b64(bits);
}

export function quickLockOn(): boolean {
  const raw = store()?.getItem(KEY);
  if (!raw) return false;
  try { return (JSON.parse(raw) as Stored).v === 1; } catch { return false; }
}

export async function setQuickLock(pin: string): Promise<void> {
  if (pinProblem(pin)) throw new Error('weak');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const stored: Stored = { v: 1, salt: b64(salt), hash: await hashPin(pin, salt) };
  store()?.setItem(KEY, JSON.stringify(stored));
  store()?.removeItem(TRIES_KEY);
}

export function clearQuickLock(): void {
  store()?.removeItem(KEY);
  store()?.removeItem(TRIES_KEY);
}

function readTries(): Tries {
  try { return { wrong: 0, until: 0, ...(JSON.parse(store()?.getItem(TRIES_KEY) ?? '{}') as Partial<Tries>) }; } catch { return { wrong: 0, until: 0 }; }
}

/** Seconds to wait before the next try (0 when a try is allowed now). */
export function waitSeconds(now = Date.now()): number {
  return Math.max(0, Math.ceil((readTries().until - now) / 1000));
}

/** Tries left before a wait starts. */
export function triesLeft(): number {
  return Math.max(0, FREE_TRIES - readTries().wrong);
}

/** The wait after the n-th wrong try (n counted from 1): none for the first four, then 30 s doubling, at most 15 minutes. */
export function waitAfter(wrong: number): number {
  if (wrong < FREE_TRIES) return 0;
  return Math.min(15 * 60, 30 * 2 ** (wrong - FREE_TRIES)) * 1000;
}

export type CheckResult = { ok: true } | { ok: false; wait: number; left: number };

export async function checkQuickLock(pin: string, now = Date.now()): Promise<CheckResult> {
  const raw = store()?.getItem(KEY);
  if (!raw) return { ok: true };
  if (waitSeconds(now) > 0) return { ok: false, wait: waitSeconds(now), left: 0 };
  const s = JSON.parse(raw) as Stored;
  if (/^\d{4}$/.test(pin) && (await hashPin(pin, unb64(s.salt))) === s.hash) {
    store()?.removeItem(TRIES_KEY);
    return { ok: true };
  }
  const t = readTries();
  const wrong = t.wrong + 1;
  const until = now + waitAfter(wrong);
  store()?.setItem(TRIES_KEY, JSON.stringify({ wrong, until }));
  return { ok: false, wait: Math.ceil((until - now) / 1000), left: Math.max(0, FREE_TRIES - wrong) };
}
