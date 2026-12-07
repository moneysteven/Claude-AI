// Inactivity sign-out. The school sets the minutes (shorter for admins).
// One minute before the end, the person is warned and can stay signed in.
// This runs in the app; Supabase's own server-side session limits are a
// paid feature. Tokens also expire every 15 minutes on the server.

export interface IdleState {
  remainingMs: number;
  warning: boolean;  // show "You'll be signed out soon"
  expired: boolean;  // sign out now
}

export const WARNING_MS = 60_000;

/** Pure calculation, easy to test. */
export function idleState(lastActivity: number, now: number, timeoutMinutes: number): IdleState {
  const limit = Math.max(1, timeoutMinutes) * 60_000;
  const remainingMs = Math.max(0, lastActivity + limit - now);
  return { remainingMs, warning: remainingMs > 0 && remainingMs <= Math.min(WARNING_MS, limit / 2), expired: remainingMs === 0 };
}

const KEY = 'scholarhelm-last-activity';

/** Shared across tabs, so activity in one tab keeps the others alive. */
export function markActivity(now: number = Date.now()): void {
  try {
    localStorage.setItem(KEY, String(now));
  } catch {
    /* storage blocked: the in-memory timer still works */
  }
}

export function lastActivity(fallback: number): number {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? Math.max(v, fallback) : fallback;
  } catch {
    return fallback;
  }
}
