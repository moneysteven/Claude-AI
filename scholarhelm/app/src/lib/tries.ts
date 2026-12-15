// Growing delays after wrong passwords, in the app (docs/PHASES.md, step 3,
// "Wrong tries"). There is no hard lock, because anyone who knows a
// parent's email could then lock them out. After the second wrong try in a
// row the app waits 1 second, then 2, 4, 8 and so on, up to 15 minutes.
// The count is kept on this device under a fingerprint of the address, not
// the address itself, and cleared by a right password. It slows someone
// guessing on this device; the server's own limits still apply everywhere.

import { tn } from './i18n';

const PREFIX = 'scholarhelm-tries:';
export const MAX_WAIT_MS = 15 * 60 * 1000;

interface Tries { n: number; last: number }

/** How long to wait after `fails` wrong tries in a row. */
export function waitAfter(fails: number): number {
  if (fails < 2) return 0;
  return Math.min(MAX_WAIT_MS, 1000 * 2 ** (fails - 2));
}

async function keyFor(who: string): Promise<string> {
  const text = who.trim().toLowerCase();
  try {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`tries:${text}`));
    return PREFIX + btoa(String.fromCharCode(...new Uint8Array(d))).slice(0, 16);
  } catch {
    return PREFIX + text.length;
  }
}

function read(k: string): Tries {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? 'null') as Tries | null;
    if (v && typeof v.n === 'number' && typeof v.last === 'number') return v;
  } catch {
    /* blocked storage: counted for this visit only */
  }
  return { n: 0, last: 0 };
}

const memory = new Map<string, Tries>();

/** Milliseconds still to wait before the next try for this address (0 = go ahead). */
export async function waitLeft(who: string, now = Date.now()): Promise<number> {
  const k = await keyFor(who);
  const t = memory.get(k) ?? read(k);
  // A day without tries starts the count again.
  if (now - t.last > 24 * 3600 * 1000) return 0;
  return Math.max(0, t.last + waitAfter(t.n) - now);
}

export async function recordWrong(who: string, now = Date.now()): Promise<number> {
  const k = await keyFor(who);
  const before = memory.get(k) ?? read(k);
  const t = { n: now - before.last > 24 * 3600 * 1000 ? 1 : before.n + 1, last: now };
  memory.set(k, t);
  try {
    localStorage.setItem(k, JSON.stringify(t));
  } catch {
    /* kept in memory */
  }
  return waitAfter(t.n);
}

export async function recordRight(who: string): Promise<void> {
  const k = await keyFor(who);
  memory.delete(k);
  try {
    localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

/** "1 second", "2 minutes": for the wait message. */
export function waitWords(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return s < 60 ? tn('tries.seconds', s) : tn('tries.minutes', Math.ceil(s / 60));
}
