// Stage 1, Checkpoint 2 (1 January 2027): the school picker is searchable by name from its first
// step, before a parish or Primary/High is chosen. The server answer is faked (no network).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const calls = vi.hoisted(() => ({ list: [] as Record<string, unknown>[], fail: false }));
vi.mock('../lib/supabase', () => ({
  callFunction: (_fn: string, body: Record<string, unknown>) => {
    calls.list.push(body);
    if (body.action === 'parishes') return Promise.resolve({ ok: true, data: { counts: { westmoreland: 2 } } });
    if (body.action === 'search') {
      if (calls.fail) return Promise.resolve({ ok: false, status: 400, data: null });
      return Promise.resolve({ ok: true, data: { schools: [
        { name: 'Invented Test High', short_code: 'ITH', primary: false, is_demo: true, level: 'high', has_pin: true, parish: 'westmoreland' },
      ] } });
    }
    return Promise.resolve({ ok: false, status: 400, data: null });
  },
}));

import { SchoolPicker } from './SchoolPicker';

HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) { this.removeAttribute('open'); };
class RO { observe() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver ??= RO;
afterEach(() => { cleanup(); calls.list = []; calls.fail = false; localStorage.clear(); });

describe('school picker › search from step 1', () => {
  it('finds a school by name in any parish and picks it', async () => {
    const onPick = vi.fn();
    render(<SchoolPicker open onClose={() => undefined} onPick={onPick} />);
    const box = screen.getByLabelText('Search all schools by name');
    fireEvent.change(box, { target: { value: '  invented   test ' } });
    await waitFor(() => expect(screen.getByText('Invented Test High')).toBeTruthy(), { timeout: 2000 });
    expect(calls.list.find((c) => c.action === 'search')).toEqual({ action: 'search', q: 'invented test' });
    expect(screen.getByText('1 school found')).toBeTruthy();
    expect(screen.getByText(/ITH · Westmoreland/)).toBeTruthy();
    fireEvent.click(screen.getByText('Invented Test High'));
    expect(onPick).toHaveBeenCalledWith('ITH', 'Invented Test High');
  });

  it('asks nothing for one letter, and falls back to the parishes when search fails', async () => {
    calls.fail = true;
    render(<SchoolPicker open onClose={() => undefined} onPick={() => undefined} />);
    const box = screen.getByLabelText('Search all schools by name');
    fireEvent.change(box, { target: { value: 'i' } });
    await new Promise((r) => setTimeout(r, 400));
    expect(calls.list.some((c) => c.action === 'search')).toBe(false);
    fireEvent.change(box, { target: { value: 'in' } });
    await waitFor(() => expect(screen.getByText(/Search is not available right now/)).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByText('Or choose your parish')).toBeTruthy();
  });
});
