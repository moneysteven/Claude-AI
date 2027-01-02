// Checkpoint 7 (owner, 28 December 2026): "Delete my account" in Settings. The server and the
// Edge Function are faked here (no network); their rules are pgTAP test 36, the Deno test
// delete-account.test.ts and scripts/api-ck7-delete-account-test.mjs.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

afterEach(() => cleanup());
beforeAll(() => {
  // jsdom has no <dialog> methods.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute('open'); };
});

const fake = vi.hoisted(() => ({
  check: { demo: false, last_admin_of: null as string | null },
  fn: { ok: true, data: { deleted: true } } as unknown,
  fnCalls: [] as { name: string; body: unknown }[],
  signOut: vi.fn(),
  role: 'parent',
  providers: ['email'] as string[],
}));
vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: async () => ({ data: fake.check, error: null }),
    auth: { getSession: async () => ({ data: { session: null } }), signInWithOAuth: vi.fn(async () => ({ error: null })) },
  },
  callFunction: async (name: string, body: unknown) => { fake.fnCalls.push({ name, body }); return fake.fn; },
}));
vi.mock('../../auth/AuthProvider', () => ({
  useAuth: () => ({
    session: { access_token: 'x.y.z', user: { app_metadata: { providers: fake.providers } } },
    active: { role: fake.role, school: { name: 'Demo High' } },
    hasVerifiedFactor: false,
    signOut: fake.signOut,
  }),
}));
vi.mock('../../auth/FreshCheck', () => ({
  FreshForm: ({ onDone }: { onDone: () => void }) => <button type="button" onClick={onDone}>Password confirmed</button>,
}));

import { DeleteAccountCard } from '../account/DeleteAccount';

async function openSheet() {
  render(<MemoryRouter><DeleteAccountCard /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
  await act(async () => { await Promise.resolve(); });
}
const step = () => document.querySelector('[data-delete-step]')?.getAttribute('data-delete-step');
/** Master fix Checkpoint 3: the last button is hold to confirm (900 ms). */
// Hold the last button for 950 ms (the hold is 900 ms). The clock is moved on rather than waited for, so several
// holds in one test stay well inside the test time limit on a slow machine.
async function holdFinal() {
  const faked = vi.isFakeTimers();
  if (!faked) vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Yes, delete my account' }), { button: 0 });
  await act(async () => { await vi.advanceTimersByTimeAsync(950); });
  if (!faked) vi.useRealTimers();
}
async function toFinal() {
  await openSheet();
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(screen.getByRole('button', { name: 'Password confirmed' }));
  fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

describe('Delete my account (Checkpoint 7)', () => {
  it('says what is deleted, what the school keeps, and links the Privacy Policy', async () => {
    fake.check = { demo: false, last_admin_of: null };
    await openSheet();
    expect(step()).toBe('about');
    const sheet = document.querySelector('dialog')!;
    expect(sheet.textContent).toContain('Your sign-in account');
    expect(sheet.textContent).toContain('My Bus Zone');
    expect(sheet.textContent).toContain('Your links to your children');
    expect(sheet.textContent).toContain('belong to the school');
    expect(sheet.textContent).toContain('signed out on every phone and computer');
    expect([...sheet.querySelectorAll('a')].some((a) => a.getAttribute('href') === '/privacy-policy')).toBe(true);
  });

  it('asks who you are, then for DELETE, then a last confirm, before calling the server once', async () => {
    fake.fnCalls = []; fake.fn = { ok: true, data: { deleted: true } }; fake.signOut.mockClear();
    await openSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(step()).toBe('reauth');
    fireEvent.click(screen.getByRole('button', { name: 'Password confirmed' }));
    expect(step()).toBe('type');
    const next = screen.getByRole('button', { name: 'Continue' });
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'delete' } });
    expect(next).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Type DELETE to confirm'), { target: { value: 'DELETE' } });
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(step()).toBe('final');
    expect(fake.fnCalls).toEqual([]);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await holdFinal();
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(fake.fnCalls).toEqual([{ name: 'delete-account', body: { confirm: 'DELETE' } }]);
    expect(step()).toBe('done');
    expect(fake.signOut).toHaveBeenCalledWith('deleted');
    vi.useRealTimers();
  });

  it('a demo account: "Demo account: nothing was deleted", and nobody is signed out', async () => {
    fake.fn = { ok: true, data: { deleted: false, demo: true } }; fake.signOut.mockClear();
    await toFinal();
    await holdFinal();
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText('Demo account: nothing was deleted')).toBeInTheDocument();
    expect(fake.signOut).not.toHaveBeenCalled();
  });

  it('the last school admin is told to add another admin and cannot go on', async () => {
    fake.check = { demo: false, last_admin_of: 'Demo High School' };
    fake.role = 'school_admin';
    await openSheet();
    expect(document.querySelector('dialog')!.textContent).toContain('You are the only school admin at Demo High School');
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    fake.role = 'parent';
    fake.check = { demo: false, last_admin_of: null };
  });

  it('never fails silently: each refusal says the account was not deleted', async () => {
    const cases: [unknown, string, string][] = [
      [{ ok: false, status: 403, error: 'reauth_required', body: {} }, 'reauth', 'more than 5 minutes'],
      [{ ok: false, status: 429, error: 'rate_limited', body: {} }, 'final', 'wait an hour'],
      [{ ok: false, status: 0, error: 'network', body: {} }, 'final', 'not deleted'],
      [{ ok: false, status: 500, error: 'error', body: {} }, 'final', 'not deleted'],
      [{ ok: false, status: 409, error: 'last_admin', body: { detail: 'You are the only school admin at Demo High School.' } }, 'about', 'only school admin'],
    ];
    for (const [answer, where, words] of cases) {
      fake.fn = answer; fake.signOut.mockClear();
      await toFinal();
      await holdFinal();
      await act(async () => { await Promise.resolve(); });
      expect(step()).toBe(where);
      expect(document.querySelector('dialog')!.textContent).toContain(words);
      expect(fake.signOut).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('the sign-in could not be closed yet: says so and offers Try again', async () => {
    fake.fn = { ok: false, status: 502, error: 'auth_delete_pending', body: {} };
    await toFinal();
    await holdFinal();
    await act(async () => { await Promise.resolve(); });
    expect(step()).toBe('pending');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('a Google-only account confirms with a fresh Google sign-in instead of a password', async () => {
    fake.providers = ['google'];
    await openSheet();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('button', { name: 'Sign in again with Google' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Password confirmed' })).toBeNull();
    fake.providers = ['email'];
  });
});
