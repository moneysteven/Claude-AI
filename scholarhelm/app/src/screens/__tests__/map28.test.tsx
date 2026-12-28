// The Map tab (owner, 28 December 2026): a real map of Jamaica with the
// person's own school only, no buses or routes until real GPS trackers, and a
// quiet note in Bus tracking. The server answers are faked (no network).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactElement } from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
const render = (ui: ReactElement) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

afterEach(() => cleanup());

const rpc = vi.hoisted(() => ({ data: {} as Record<string, unknown>, asked: [] as string[] }));
vi.mock('../../lib/useRpc', () => ({
  useRpc: (fn: string | null) => {
    if (fn) rpc.asked.push(fn);
    return { data: fn ? rpc.data[fn] ?? null : null, error: null, loading: false, reload: vi.fn(), savedAt: null };
  },
}));
const role = vi.hoisted(() => ({ value: 'parent' }));
vi.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ active: { role: role.value } }) }));

import LiveMap, { LIVE_BUS_MARKERS, OPEN_ZOOM } from '../bus/LiveMap';
import { JAMAICA_BOUNDS, inJamaica, insideRing, offlineStyle, onlineStyle, parishLabelPoints, PARISH_NAME, type Palette } from '../bus/mapStyle';
import { toWorld } from '../bus/flatMap';

const P: Palette = { sea: 's', land: 'l', green: 'g', water: 'w', border: 'b', building: 'bu', road: 'r', roadMajor: 'rm', casing: 'c', casingMajor: 'cm', label: 'la', ink: 'i', halo: 'h' };
const SCHOOL = { school_id: 'a', school_name: 'First Test High', parish: 'st_james', lat: '18.47', lng: '-77.92', label: null, is_demo_pin: true, is_approx: false };
const geo = JSON.parse(readFileSync(path.resolve(__dirname, '../../../public/map/jm-geo.json'), 'utf8')) as { coast: [number, number][]; parishes: Record<string, [number, number][]> };

class RO { observe() {} disconnect() {} }
(globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver ??= RO;

describe('Map tab: no buses until real trackers', () => {
  it('keeps live bus markers switched off', () => {
    expect(LIVE_BUS_MARKERS).toBe(false);
  });
  it('shows the school only: no bus sheet, no bus list asked for, and Bus tracking says why', () => {
    rpc.data = { my_school_places: [SCHOOL], my_bus_settings: { tracking_on: true } };
    rpc.asked = [];
    render(<LiveMap />);
    expect(screen.getByRole('region', { name: /^Map of First Test High in Jamaica/ })).toBeTruthy();
    expect(screen.getByTestId('lm-pill').textContent).toBe('First Test High');
    expect(screen.queryByTestId('lm-bus-sheet')).toBeNull();
    expect(screen.queryByText(/Notify me/)).toBeNull();
    expect(rpc.asked).not.toContain('school_buses');
    expect(screen.queryByTestId('lm-bus-empty')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Bus tracking' }));
    expect(screen.getByTestId('lm-bus-empty').textContent).toContain('Live school bus tracking will appear here once your school connects GPS trackers.');
    expect(screen.getByTestId('lm-bus-empty').textContent).not.toContain('School Bus Tracking is off');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('lm-bus-empty')).toBeNull();
  });
  it('a family that turned bus tracking off is told so in Bus tracking, with the way to Settings', () => {
    rpc.data = { my_school_places: [SCHOOL], my_bus_settings: { tracking_on: false } };
    render(<LiveMap />);
    fireEvent.click(screen.getByRole('button', { name: 'Bus tracking' }));
    expect(screen.getByTestId('lm-bus-empty').textContent).toContain('School Bus Tracking is off');
    expect(screen.getByRole('button', { name: 'Open Settings' })).toBeTruthy();
  });
  it('staff do not ask for the family bus setting', () => {
    role.value = 'teacher';
    rpc.data = { my_school_places: [SCHOOL] };
    rpc.asked = [];
    render(<LiveMap />);
    expect(rpc.asked).not.toContain('my_bus_settings');
    expect(screen.getByRole('button', { name: 'Recentre on my school' })).toBeTruthy();
    role.value = 'parent';
  });
});

describe('Map tab: the map style', () => {
  it('draws road names, towns, villages, water and parishes, with free fonts and no key', () => {
    const s = onlineStyle(P, parishLabelPoints(geo.parishes));
    const ids = s.layers.map((l) => l.id);
    for (const id of ['road-name-major', 'road-name-mid', 'road-name-minor', 'place-city', 'place-town', 'place-village', 'water-name', 'parish-name', 'parish-border', 'road-major-casing', 'road-major']) expect(ids).toContain(id);
    expect(s.glyphs).toBe('https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf');
    expect(JSON.stringify(s)).not.toMatch(/key=|access_token|mapbox|googleapis/i);
  });
  it('has no point-of-interest or school layer (only the person\'s own school pin is ever drawn)', () => {
    const s = onlineStyle(P, null);
    const layers = s.layers.map((l) => `${l.id}|${(l as { 'source-layer'?: string })['source-layer'] ?? ''}|${JSON.stringify((l as { filter?: unknown }).filter ?? '')}`);
    expect(layers.filter((x) => /poi|school|aerodrome|housenumber|isolated_dwelling/.test(x))).toEqual([]);
    expect(s.sprite).toBeUndefined();
  });
  it('railways, ferries and footpaths are not drawn as roads', () => {
    const minor = onlineStyle(P).layers.find((l) => l.id === 'road-minor') as { filter: unknown };
    expect(JSON.stringify(minor.filter)).toMatch(/rail.*ferry.*path/);
  });
  it('uses the token colours given (Day and Night come from the tokens)', () => {
    const s = onlineStyle(P);
    expect((s.layers[0] as unknown as { paint: Record<string, string> }).paint['background-color']).toBe('l');
    const town = s.layers.find((l) => l.id === 'place-town') as unknown as { paint: Record<string, string> };
    expect(town.paint['text-color']).toBe('i');
    expect(town.paint['text-halo-color']).toBe('h');
    expect(offlineStyle(P, { coast: geo.coast, parishes: geo.parishes, roads: [] }).layers[0]!.id).toBe('sea');
  });
  it('puts each of the 14 parish names inside its own parish', () => {
    const pts = parishLabelPoints(geo.parishes);
    expect(pts.features.map((f) => f.properties.name).sort()).toEqual(Object.values(PARISH_NAME).sort());
    const byName = Object.fromEntries(Object.entries(geo.parishes).map(([code, ring]) => [code, ring]));
    for (const f of pts.features) {
      const ring = Object.values(byName).find((r) => insideRing(f.geometry.coordinates, r));
      expect(ring, f.properties.name).toBeTruthy();
    }
  });
});

describe('Map tab: around Jamaica', () => {
  it('the bounds hold the whole island and nothing far away', () => {
    const [[w, s], [e, n]] = JAMAICA_BOUNDS as [[number, number], [number, number]];
    for (const [lng, lat] of geo.coast) { expect(lng).toBeGreaterThanOrEqual(w - 0.4); expect(lng).toBeLessThanOrEqual(e + 0.4); expect(lat).toBeGreaterThanOrEqual(s - 0.4); expect(lat).toBeLessThanOrEqual(n + 0.4); }
    expect(inJamaica(18.0127, -76.7969)).toBe(true); // Kingston
    expect(inJamaica(23.13, -82.38)).toBe(false); // Havana
    expect(inJamaica(18.54, -72.34)).toBe(false); // Port-au-Prince
  });
  it('opens at street level, where road names show', () => {
    expect(OPEN_ZOOM).toBeGreaterThanOrEqual(15);
    expect(OPEN_ZOOM).toBeLessThanOrEqual(16.5);
  });
  it('the plain map projects like the main map (Web Mercator)', () => {
    const [x0] = toWorld(-180, 0), [x1, y1] = toWorld(0, 0);
    expect(x0).toBe(0);
    expect(x1).toBe(128);
    expect(y1).toBeCloseTo(128, 6);
  });
});
