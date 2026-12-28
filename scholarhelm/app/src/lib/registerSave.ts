// Saving the morning register (scale audit, 28 December 2026).
//
// 7:30 to 8:15 is the busiest time of the day: every teacher saves a
// register at once, often on weak mobile data. So:
// - One save is ONE request: the whole class goes to submit_register in a
//   single call (the server writes all the marks in one transaction).
// - Every save carries its own event id. If the answer is lost and the
//   same save is sent again, the server sees the id and changes nothing.
// - With no signal, or when the server is busy, the save is kept on this
//   phone and sent again by itself: when the signal comes back, and with
//   growing waits (5 s, 15 s, 30 s, 1 min, then every 2 min).
// - A save the server refuses (for example someone else changed the
//   register) is never dropped quietly: it stays here with the reason
//   until the teacher retries it or reloads.
// - Saves are kept per signed-in person and only ever sent with that
//   person's sign-in. They hold pupil ids and marks, no names, and are
//   wiped on sign-out with the other saved copies.
import { friendlyError, supabase } from './supabase';
import { isNetworkError, REGISTER_OUTBOX_KEY } from './offlineCache';

export interface RegisterArgs {
  p_class_id: string;
  p_date: string;
  p_exceptions: { student_id: string; status: string; minutes_late?: number; reason?: string }[];
  p_session: string;
  p_expected_version: number | null;
  p_client_event_id: string;
}

export interface RegisterResult { register_id: string; version: number; changed: number; duplicate?: boolean }

export interface PendingSave {
  key: string;              // user:class:date:session
  user: string;
  args: RegisterArgs;
  queuedAt: number;
  tries: number;
  nextAt: number;           // when to try again (ms since 1970)
  error?: string;           // set when the server refused it: not retried by itself
  conflict?: boolean;       // someone else saved the register meanwhile
}

export type SaveOutcome =
  | { kind: 'saved'; result: RegisterResult }
  | { kind: 'waiting'; offline: boolean; nextAt: number }
  | { kind: 'failed'; message: string; conflict: boolean };

const KEY = REGISTER_OUTBOX_KEY;
export const TIMEOUT_MS = 15_000;
const WAITS = [5_000, 15_000, 30_000, 60_000, 120_000];

type Listener = (key: string, outcome: SaveOutcome | null) => void;
const listeners = new Set<Listener>();
const inFlight = new Map<string, Promise<SaveOutcome>>();

export function keyFor(user: string, args: Pick<RegisterArgs, 'p_class_id' | 'p_date' | 'p_session'>): string {
  return `${user}:${args.p_class_id}:${args.p_date}:${args.p_session}`;
}

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readPending(): PendingSave[] {
  try {
    return JSON.parse(store()?.getItem(KEY) ?? '[]') as PendingSave[];
  } catch {
    return [];
  }
}

function writePending(items: PendingSave[]): void {
  try {
    store()?.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked: the save stays on screen with its state */
  }
}

function put(item: PendingSave): void {
  writePending([...readPending().filter((x) => x.key !== item.key), item]);
}

function drop(key: string): void {
  writePending(readPending().filter((x) => x.key !== key));
}

export function pendingFor(key: string): PendingSave | null {
  return readPending().find((x) => x.key === key) ?? null;
}

/** Sign-out: nothing of one person's is ever sent with someone else's sign-in. */
export function clearRegisterOutbox(): void {
  try {
    store()?.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function subscribeRegisterSaves(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function tell(key: string, outcome: SaveOutcome | null) {
  listeners.forEach((l) => l(key, outcome));
}

/** Errors worth sending again: no signal, a timeout, the server busy or briefly down, an expired sign-in being renewed. */
export function isRetryable(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  if (code === 'PT429' || code === 'PGRST301' || code === 'PGRST303') return true;   // rate limit, expired token
  if (/^PT4\d\d$/.test(code) || /^(42|22|23|P0)/.test(code)) return false;           // the server said no
  if (/^(08|53|57|58|PGRST0)/.test(code)) return true;                               // connection, resources, server starting
  if (/^5\d\d$/.test(code)) return true;
  return isNetworkError(error.message) || error.message === 'timeout' || !code;
}

async function sendOnce(item: PendingSave): Promise<SaveOutcome> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let error: { code?: string; message?: string; details?: string } | null = null;
  let data: unknown = null;
  try {
    const res = await supabase.rpc('submit_register', item.args as unknown as Record<string, unknown>).abortSignal(ctrl.signal);
    error = res.error;
    data = res.data;
  } catch (e) {
    error = { message: ctrl.signal.aborted ? 'timeout' : String((e as Error)?.message ?? e) };
  } finally {
    clearTimeout(timer);
  }
  if (ctrl.signal.aborted && !error) error = { message: 'timeout' };
  if (error && /abort/i.test(error.message ?? '')) error = { message: 'timeout' };

  if (!error) {
    drop(item.key);
    return { kind: 'saved', result: data as RegisterResult };
  }
  if (isRetryable(error)) {
    const tries = item.tries + 1;
    const nextAt = Date.now() + (WAITS[Math.min(tries - 1, WAITS.length - 1)] ?? 120_000);
    put({ ...item, tries, nextAt, error: undefined, conflict: undefined });
    return { kind: 'waiting', offline: typeof navigator !== 'undefined' && !navigator.onLine, nextAt };
  }
  const message = friendlyError(error);
  const conflict = error.message === 'conflict';
  put({ ...item, error: message, conflict });
  return { kind: 'failed', message, conflict };
}

function attempt(item: PendingSave): Promise<SaveOutcome> {
  const running = inFlight.get(item.key);
  if (running) return running;
  const p = sendOnce(item).then((outcome) => {
    inFlight.delete(item.key);
    tell(item.key, outcome);
    return outcome;
  });
  inFlight.set(item.key, p);
  return p;
}

/**
 * Save a register now (one request), or keep it to send later. A newer save
 * of the same class and day replaces an older one that is still waiting.
 */
export async function saveRegister(user: string, args: RegisterArgs): Promise<SaveOutcome> {
  const key = keyFor(user, args);
  const running = inFlight.get(key);
  if (running) await running.catch(() => undefined);
  const item: PendingSave = { key, user, args, queuedAt: Date.now(), tries: 0, nextAt: Date.now() };
  put(item);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const outcome: SaveOutcome = { kind: 'waiting', offline: true, nextAt: Date.now() };
    tell(key, outcome);
    return outcome;
  }
  return attempt(item);
}

/** Try the waiting saves of this person whose time has come (or all of them, when asked). */
export async function flushRegisterSaves(user: string | null, now = false): Promise<void> {
  if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  const due = readPending().filter((x) => x.user === user && !x.error && (now || x.nextAt <= Date.now()));
  for (const item of due) await attempt(item);
}

/** Retry one save by hand (the Retry button), even one the server refused before. */
export function retryRegisterSave(key: string): Promise<SaveOutcome> | null {
  const item = pendingFor(key);
  if (!item) return null;
  return attempt({ ...item, error: undefined, conflict: undefined, nextAt: Date.now() });
}

/** Give up a waiting or refused save (after a reload shows the latest register). */
export function discardRegisterSave(key: string): void {
  drop(key);
  tell(key, null);
}

let currentUser: string | null = null;
let started = false;
/** Called once the person is known: sends waiting saves now, when the signal returns, and on a timer. */
export function startRegisterSaves(user: string | null): void {
  currentUser = user;
  if (user) void flushRegisterSaves(user);
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('online', () => void flushRegisterSaves(currentUser, true));
  window.setInterval(() => void flushRegisterSaves(currentUser), 5_000);
}
