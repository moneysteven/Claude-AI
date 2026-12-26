// Stage 4 (owner, 26 December 2026): "PARISH, SCHOOL AND THE REAL JAMAICA MAP".
// The picker's levels, the no-pin rule, the two-school switch and the
// zoom that shows the island. The server answer is faked (no network).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(() => cleanup());

const rpc = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock('../../lib/useRpc', () => ({
  useRpc: (fn: string) => ({ data: rpc.data[fn] ?? null, error: null, loading: false, reload: vi.fn(), savedAt: null }),
}));

import { levelOf } from '../../auth/SchoolPicker';
import FamilyBus, { hasPin } from '../bus/FamilyBus';
import { STREET_Z } from '../bus/SchoolMap';
import { fitView, project } from '../../lib/tiles';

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
  it('opens one school at street zoom and can show the whole island', () => {
    expect(STREET_Z).toBe(16);
    expect(fitView([{ lat: 18.47, lng: -77.92 }], 390, 500, STREET_Z, 7, 64).z).toBe(16);
    // Jamaica, west to east, fits on a 390-point phone at zoom 7.
    const w = project({ lat: 18.2, lng: -76.18 }, 7).x - project({ lat: 18.2, lng: -78.37 }, 7).x;
    expect(w).toBeLessThan(390);
  });
  it('shows only the chosen school, and a parent switches between their two', () => {
    rpc.data.my_school_places = [A, B];
    render(<FamilyBus />);
    expect(screen.getByTestId('bus-map').getAttribute('aria-label')).toBe('Map showing First Test High');
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((x) => x.textContent)).toEqual(['First Test High', 'Second Test High']);
    fireEvent.click(tabs[1]!);
    expect(screen.getByTestId('bus-map').getAttribute('aria-label')).toBe('Map showing Second Test High');
    expect(screen.getAllByText('Approximate location').length).toBeGreaterThan(0);
  });
  it('a school with no pin gets no map: "Location not confirmed"', () => {
    rpc.data.my_school_places = [NOPIN];
    render(<FamilyBus />);
    expect(screen.queryByTestId('bus-map')).toBeNull();
    expect(screen.getByText('Location not confirmed')).toBeTruthy();
    expect(screen.getByText(/Third Test Primary has no confirmed position yet/)).toBeTruthy();
  });
});
