// Scale audit (28 December 2026): saving the morning register. The server
// is faked here (no network); the database side (one call for 40 pupils,
// a repeated save changes nothing, a wrong class is refused) is pgTAP
// test 35, and the real browser check is e2e/register-save.spec.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Answer = { data: unknown; error: { code?: string; message?: string; details?: string } | null } | 'throw';
const server = vi.hoisted(() => ({ calls: [] as { fn: string; args: Record<string, unknown> }[], answers: [] as Answer[] }));
vi.mock('./supabase', () => ({
  supabase: {
    rpc: (fn: string, args: Record<string, unknown>) => ({
      abortSignal: async () => {
        server.calls.push({ fn, args });
        const a = server.answers.shift() ?? { data: { register_id: 'reg-1', version: 1, changed: 40 }, error: null };
        if (a === 'throw') throw new TypeError('Failed to fetch');
        return a;
      },
    }),
  },
  friendlyError: (e: { message?: string; details?: string }) => e?.details ?? e?.message ?? 'Error',
}));

import {
  clearRegisterOutbox, flushRegisterSaves, isRetryable, keyFor, pendingFor, retryRegisterSave, saveRegister,
  subscribeRegisterSaves, type RegisterArgs,
} from './registerSave';
import { wipeSavedCopies } from './offlineCache';

const forty = Array.from({ length: 40 }, (_, i) => `pupil-${i + 1}`);
function args(event = 'event-1'): RegisterArgs {
  return {
    p_class_id: 'class-7a', p_date: '2027-01-11', p_session: 'day', p_expected_version: null, p_client_event_id: event,
    p_exceptions: [{ student_id: forty[3]!, status: 'absent' }, { student_id: forty[17]!, status: 'late' }],
  };
}
const KEY = keyFor('teacher-1', args());

function setOnline(on: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { value: on, configurable: true });
}

beforeEach(() => {
  server.calls = [];
  server.answers = [];
  clearRegisterOutbox();
  setOnline(true);
});
afterEach(() => setOnline(true));

describe('register save (morning rush)', () => {
  it('saves a whole class with ONE request and keeps nothing afterwards', async () => {
    const outcome = await saveRegister('teacher-1', args());
    expect(outcome.kind).toBe('saved');
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]!.fn).toBe('submit_register');
    expect(server.calls[0]!.args.p_client_event_id).toBe('event-1');
    expect(pendingFor(KEY)).toBeNull();
  });

  it('with no signal: sends nothing, keeps the save, and sends it once when the signal is back', async () => {
    setOnline(false);
    const outcome = await saveRegister('teacher-1', args());
    expect(outcome).toMatchObject({ kind: 'waiting', offline: true });
    expect(server.calls).toHaveLength(0);
    expect(pendingFor(KEY)?.args.p_exceptions).toHaveLength(2);
    setOnline(true);
    const seen: string[] = [];
    const stop = subscribeRegisterSaves((_k, o) => seen.push(o?.kind ?? 'none'));
    await flushRegisterSaves('teacher-1', true);
    stop();
    expect(server.calls).toHaveLength(1);
    expect(seen).toEqual(['saved']);
    expect(pendingFor(KEY)).toBeNull();
  });

  it('a lost answer is sent again with the SAME event id, so the server can ignore the repeat', async () => {
    server.answers = ['throw'];
    const first = await saveRegister('teacher-1', args('event-9'));
    expect(first.kind).toBe('waiting');
    expect(pendingFor(KEY)?.tries).toBe(1);
    server.answers = [{ data: { register_id: 'reg-1', version: 1, changed: 0, duplicate: true }, error: null }];
    const again = await retryRegisterSave(KEY);
    expect(again?.kind).toBe('saved');
    expect(server.calls.map((c) => c.args.p_client_event_id)).toEqual(['event-9', 'event-9']);
  });

  it('waits longer after each failure (no hammering the server at 7:45)', async () => {
    server.answers = [{ data: null, error: { code: 'PT429', message: 'rate_limited' } }];
    const t0 = Date.now();
    const a = await saveRegister('teacher-1', args());
    expect(a.kind).toBe('waiting');
    const firstWait = (pendingFor(KEY)?.nextAt ?? 0) - t0;
    server.answers = ['throw'];
    await retryRegisterSave(KEY);
    const secondWait = (pendingFor(KEY)?.nextAt ?? 0) - Date.now();
    expect(firstWait).toBeGreaterThanOrEqual(4_000);
    expect(secondWait).toBeGreaterThan(firstWait);
    // Not yet due: the timer sends nothing.
    await flushRegisterSaves('teacher-1');
    expect(server.calls).toHaveLength(2);
  });

  it('a refusal is never dropped quietly: it stays with the reason and is not retried by itself', async () => {
    server.answers = [{ data: null, error: { code: 'PT409', message: 'conflict', details: 'Someone else saved this register (version 2). Reload to see their changes.' } }];
    const outcome = await saveRegister('teacher-1', args());
    expect(outcome).toEqual({ kind: 'failed', message: 'Someone else saved this register (version 2). Reload to see their changes.', conflict: true });
    expect(pendingFor(KEY)?.error).toContain('Someone else saved');
    await flushRegisterSaves('teacher-1', true);
    expect(server.calls).toHaveLength(1);
  });

  it('a newer save of the same class replaces the one still waiting', async () => {
    setOnline(false);
    await saveRegister('teacher-1', args('event-1'));
    await saveRegister('teacher-1', { ...args('event-2'), p_exceptions: [] });
    expect(pendingFor(KEY)?.args.p_client_event_id).toBe('event-2');
    expect(pendingFor(KEY)?.args.p_exceptions).toEqual([]);
  });

  it('only sends a person\'s own saves, and sign-out wipes them', async () => {
    setOnline(false);
    await saveRegister('teacher-1', args());
    setOnline(true);
    await flushRegisterSaves('teacher-2', true);
    expect(server.calls).toHaveLength(0);
    clearRegisterOutbox();
    expect(pendingFor(KEY)).toBeNull();
    // Sign-out (which calls wipeSavedCopies) wipes them too.
    setOnline(false);
    await saveRegister('teacher-1', args());
    expect(pendingFor(KEY)).not.toBeNull();
    await wipeSavedCopies();
    expect(pendingFor(KEY)).toBeNull();
  });

  it('tells retryable trouble from a refusal', () => {
    expect(isRetryable({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isRetryable({ message: 'timeout' })).toBe(true);
    expect(isRetryable({ code: 'PT429', message: 'rate_limited' })).toBe(true);
    expect(isRetryable({ code: 'PGRST301', message: 'JWT expired' })).toBe(true);
    expect(isRetryable({ code: '57014', message: 'canceling statement due to statement timeout' })).toBe(true);
    expect(isRetryable({ code: '503', message: 'Service Unavailable' })).toBe(true);
    expect(isRetryable({ code: 'PT403', message: 'not_allowed' })).toBe(false);
    expect(isRetryable({ code: 'PT409', message: 'conflict' })).toBe(false);
    expect(isRetryable({ code: 'PT400', message: 'invalid_input' })).toBe(false);
    expect(isRetryable({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isRetryable(null)).toBe(false);
  });
});
