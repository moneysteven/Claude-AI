// Android's back button and back gesture (decision 367): the decision is a pure function; the handler
// closes a sheet first, then goes back, then to the first tab, then leaves the app.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeSheet, decideAndroidBack, handleAndroidBack, openSheet, setAndroidBackFrame, type AndroidBackState } from './androidBack';

const base: AndroidBackState = { sheetOpen: false, signedIn: true, inner: false, onHome: false, canGoBack: true };

describe('decideAndroidBack', () => {
  it('an open sheet or pop-up closes first, wherever you are', () => {
    expect(decideAndroidBack({ ...base, sheetOpen: true })).toBe('close-sheet');
    expect(decideAndroidBack({ ...base, sheetOpen: true, inner: true })).toBe('close-sheet');
    expect(decideAndroidBack({ ...base, sheetOpen: true, onHome: true })).toBe('close-sheet');
    expect(decideAndroidBack({ ...base, sheetOpen: true, signedIn: false, canGoBack: false })).toBe('close-sheet');
  });
  it('an inner screen goes back one screen', () => {
    expect(decideAndroidBack({ ...base, inner: true })).toBe('back');
  });
  it('another tab goes to the first tab (Home or Today)', () => {
    expect(decideAndroidBack({ ...base, inner: false, onHome: false })).toBe('home-tab');
  });
  it('the first tab leaves the app', () => {
    expect(decideAndroidBack({ ...base, inner: false, onHome: true })).toBe('exit');
  });
  it('signed out: back one step if there is one, else leave the app', () => {
    expect(decideAndroidBack({ ...base, signedIn: false, canGoBack: true })).toBe('back');
    expect(decideAndroidBack({ ...base, signedIn: false, canGoBack: false })).toBe('exit');
  });
});

describe('handleAndroidBack', () => {
  let off: (() => void) | null = null;
  afterEach(() => { off?.(); off = null; document.body.innerHTML = ''; });

  const frame = (over: Partial<{ inner: boolean; onHome: boolean }> = {}) => {
    const calls: string[] = [];
    off = setAndroidBackFrame({
      inner: () => over.inner ?? false, onHome: () => over.onHome ?? false,
      back: () => calls.push('back'), home: () => calls.push('home'),
    });
    return calls;
  };

  it('closes an open dialog (through its cancel, as Escape would) before anything else', () => {
    const calls = frame({ inner: true });
    const d = document.createElement('dialog');
    document.body.appendChild(d);
    d.setAttribute('open', '');
    // jsdom has no close(); give it one the way a browser behaves.
    d.close = () => d.removeAttribute('open');
    const cancel = vi.fn();
    d.addEventListener('cancel', cancel);
    const exit = vi.fn();
    expect(handleAndroidBack(true, exit)).toBe('close-sheet');
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(d.hasAttribute('open')).toBe(false);
    expect(calls).toEqual([]);
    expect(exit).not.toHaveBeenCalled();
  });

  it('a sheet that handles its own cancel stays in charge of closing', () => {
    frame();
    const d = document.createElement('dialog');
    document.body.appendChild(d);
    d.setAttribute('open', '');
    const closed = vi.fn();
    d.close = closed;
    d.addEventListener('cancel', (e) => e.preventDefault());
    closeSheet(d);
    expect(closed).not.toHaveBeenCalled();
  });

  it('a full-screen layer (the scanner) gets Escape', () => {
    frame();
    const el = document.createElement('div');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
    expect(openSheet()).toBe(el);
    const keys: string[] = [];
    window.addEventListener('keydown', (e) => keys.push(e.key), { once: true });
    expect(handleAndroidBack(true, vi.fn())).toBe('close-sheet');
    expect(keys).toEqual(['Escape']);
  });

  it('inner screen: back; other tab: Home; Home: leave the app', () => {
    let calls = frame({ inner: true });
    handleAndroidBack(true, vi.fn());
    expect(calls).toEqual(['back']);
    off?.();
    calls = frame({ inner: false, onHome: false });
    handleAndroidBack(true, vi.fn());
    expect(calls).toEqual(['home']);
    off?.();
    calls = frame({ inner: false, onHome: true });
    const exit = vi.fn();
    expect(handleAndroidBack(true, exit)).toBe('exit');
    expect(exit).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([]);
  });

  it('signed out with nowhere to go back to: leaves the app', () => {
    const exit = vi.fn();
    expect(handleAndroidBack(false, exit)).toBe('exit');
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it('a web browser (no Capacitor): installing does nothing and never throws', async () => {
    const { installAndroidBack } = await import('./androidBack');
    await expect(installAndroidBack()).resolves.toBeUndefined();
  });
});
