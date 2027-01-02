// Master fix Checkpoint 3 (owner, Saturday 2 January 2027): Appearance (Auto, Light, Dark), hold to confirm and
// the screen-wide refresh behind pull to refresh.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldButton, HOLD_MS } from '../HoldButton';
import { applyAppearance, isNight, loadAppearance, nightMedia, setAppearance } from '../../lib/theme';
import { REFRESH_EVENT, refreshScreen } from '../../lib/useRpc';

describe('Appearance', () => {
  afterEach(() => { localStorage.clear(); applyAppearance('auto'); document.body.innerHTML = ''; });
  it('is Auto by default and puts nothing on <html>', () => {
    expect(loadAppearance()).toBe('auto');
    applyAppearance('auto');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
  it('Dark and Light are saved and set on <html>; isNight follows them', () => {
    setAppearance('dark');
    expect(loadAppearance()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(isNight()).toBe(true);
    setAppearance('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(isNight()).toBe(false);
  });
  it('tells the maps and the signature pad when the look changes', () => {
    const fn = vi.fn();
    const m = nightMedia();
    m.addEventListener('change', fn);
    applyAppearance('dark');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(m.matches).toBe(true);
    m.removeEventListener('change', fn);
    applyAppearance('light');
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('without View Transitions the old look fades away (a veil, opacity only), then is removed', () => {
    const anim = { onfinish: null as null | (() => void) };
    const spy = vi.fn(() => anim);
    (HTMLElement.prototype as unknown as { animate: unknown }).animate = spy;
    applyAppearance('light');
    setAppearance('dark');
    expect(document.querySelector('[data-theme-veil]')).not.toBeNull();
    expect(spy).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0 }], expect.objectContaining({ duration: 220 }));
    anim.onfinish?.();
    expect(document.querySelector('[data-theme-veil]')).toBeNull();
    delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate;
  });
});

describe('HoldButton', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  it('a quick tap does nothing and shows "Press and hold to confirm."', () => {
    const go = vi.fn();
    render(<HoldButton onConfirm={go}>Yes, delete my account</HoldButton>);
    const b = screen.getByRole('button', { name: 'Yes, delete my account' });
    expect(b).toHaveAccessibleDescription('Press and hold to confirm.');
    fireEvent.pointerDown(b, { button: 0 });
    act(() => { vi.advanceTimersByTime(300); });
    fireEvent.pointerUp(b);
    act(() => { vi.advanceTimersByTime(HOLD_MS); });
    expect(go).not.toHaveBeenCalled();
    expect(document.querySelector('[data-hold-hint]')).toHaveAttribute('data-nudge');
  });
  it('holding for 900 ms confirms once; the ring fills while held', () => {
    const go = vi.fn();
    render(<HoldButton onConfirm={go}>Unlink</HoldButton>);
    const b = screen.getByRole('button', { name: 'Unlink' });
    fireEvent.pointerDown(b, { button: 0 });
    expect(b).toHaveAttribute('data-holding');
    act(() => { vi.advanceTimersByTime(HOLD_MS - 1); });
    expect(go).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(go).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveAttribute('data-holding');
  });
  it('works with the keyboard: hold Space', () => {
    const go = vi.fn();
    render(<HoldButton onConfirm={go}>Post</HoldButton>);
    const b = screen.getByRole('button', { name: 'Post' });
    fireEvent.keyDown(b, { key: ' ' });
    act(() => { vi.advanceTimersByTime(HOLD_MS); });
    expect(go).toHaveBeenCalledTimes(1);
  });
  it('does nothing while disabled', () => {
    const go = vi.fn();
    render(<HoldButton onConfirm={go} disabled>Unlink</HoldButton>);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Unlink' }), { button: 0 });
    act(() => { vi.advanceTimersByTime(HOLD_MS * 2); });
    expect(go).not.toHaveBeenCalled();
  });
});

describe('refreshScreen', () => {
  it('sends the one screen-wide refresh every loader listens to', () => {
    const fn = vi.fn();
    window.addEventListener(REFRESH_EVENT, fn);
    refreshScreen();
    window.removeEventListener(REFRESH_EVENT, fn);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
