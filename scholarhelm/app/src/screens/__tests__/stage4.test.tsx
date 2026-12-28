// Stage 4 (owner, 26 December 2026): "PARISH, SCHOOL AND THE REAL JAMAICA MAP".
// The picker's levels, the no-pin rule, the two-school switch and the
// zoom that shows the island. The server answer is faked (no network).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactElement } from 'react';
const render = (ui: ReactElement) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

afterEach(() => cleanup());

const rpc = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock('../../lib/useRpc', () => ({
  useRpc: (fn: string) => ({ data: rpc.data[fn] ?? null, error: null, loading: false, reload: vi.fn(), savedAt: null }),
}));

vi.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ active: { role: 'parent' } }) }));

import { levelOf, readRef, writeRef } from '../../auth/SchoolPicker';
import LiveMap, { hasPin } from '../bus/LiveMap';

// Invented schools and spots, for the rules only.
const A = { school_id: 'a', school_name: 'First Test High', parish: 'st_james', lat: '18.47', lng: '-77.92', label: null, is_demo_pin: true, is_approx: false };
const B = { school_id: 'b', school_name: 'Second Test High', parish: 'st_james', lat: '18.45', lng: '-77.88', label: null, is_demo_pin: true, is_approx: true };
const NOPIN = { school_id: 'c', school_name: 'Third Test Primary', parish: 'westmoreland', lat: null, lng: null, label: null, is_demo_pin: false, is_approx: false };

class RO { observe() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver ??= RO;

describe('Stage 4: the picker', () => {
  it('puts each school under Primary, High school or neither', () => {
    expect(levelOf({ name: 'x', short_code: 'X', primary: true, is_demo: false, level: 'primary' })).toBe('primary');
    expect(levelOf({ name: 'x', short_code: 'X', primary: false, is_demo: false, level: 'high' })).toBe('high');
    expect(levelOf({ name: 'x', short_code: 'X', primary: false, is_demo: false, level: 'other' })).toBe('other');
    // An older server sent only `primary`.
    expect(levelOf({ name: 'x', short_code: 'X', primary: true, is_demo: false })).toBe('primary');
    expect(levelOf({ name: 'x', short_code: 'X', primary: false, is_demo: false })).toBe('high');
  });
});

describe('Stage 4: the map', () => {
  it('never guesses a position', () => {
    expect(hasPin(A)).toBe(true);
    expect(hasPin(NOPIN)).toBe(false);
    expect(hasPin({ lat: '18.4', lng: null })).toBe(false);
  });
  // Checkpoint 4: the raster map (SchoolMap, lib/tiles) was replaced by the Live Map;
  // its street zoom (16) and island zoom (7) are checked in e2e/ck4-live-map.spec.ts.
  it('shows only the chosen school, and a parent switches between their two', () => {
    rpc.data.my_school_places = [A, B];
    render(<LiveMap />);
    expect(screen.getByRole('region', { name: /^Map of First Test High/ })).toBeTruthy();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((x) => x.textContent)).toEqual(['First Test High', 'Second Test High']);
    fireEvent.click(tabs[1]!);
    expect(screen.getByRole('region', { name: /^Map of Second Test High/ })).toBeTruthy();
    expect(screen.getAllByText(/Approximate location/).length).toBeGreaterThan(0);
  });
  it('a school with no pin gets no map: "Location not confirmed"', () => {
    rpc.data.my_school_places = [NOPIN];
    render(<LiveMap />);
    expect(screen.queryByRole('region', { name: /^Map of/ })).toBeNull();
    expect(screen.getByText('Location not confirmed')).toBeTruthy();
    expect(screen.getByText(/Third Test Primary has no confirmed position yet/)).toBeTruthy();
  });
});

// Scale audit (28 December 2026): the picker's public lists are kept for 12 hours.
describe('Scale audit: the picker keeps its public lists for a while', () => {
  it('returns a kept list within 12 hours and asks again after', () => {
    localStorage.clear();
    const t0 = 1_800_000_000_000;
    writeRef('parishes', { st_james: 3 }, t0);
    expect(readRef('parishes', t0 + 60_000)).toEqual({ st_james: 3 });
    expect(readRef('parishes', t0 + 12 * 60 * 60 * 1000 + 1)).toBeNull();
    expect(readRef('schools:hanover', t0)).toBeNull();
    localStorage.setItem('scholarhelm-ref:v1:parishes', 'not json');
    expect(readRef('parishes', t0)).toBeNull();
  });
});
