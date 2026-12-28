// Bus admin helpers (28 December 2026): the tracker status words, the road
// line's school end, the route form checks and the school's Live minutes.
import { describe, expect, it } from 'vitest';
import { busStatus, routeFormProblem, timeBox, trackerAddress, withSchoolEnd, type AdminBus } from './data';
import { freshness, liveMs } from '../../../lib/busMath';

const now = Date.parse('2026-12-28T15:00:00Z');
const bus = (patch: Partial<AdminBus> = {}): AdminBus => ({
  id: 'b', name: 'Bus 9', plate_number: null, capacity: null, active: true, routes: [], position_at: null,
  tracker: { id: 't', label: 'Unit', created_at: '2026-12-01T00:00:00Z', last_report_at: null, locked: false }, ...patch,
});
const ago = (min: number) => new Date(now - min * 60_000).toISOString();

describe('bus admin › status', () => {
  it('Live, Last seen, No tracker, Locked, Retired', () => {
    expect(busStatus(bus({ position_at: ago(1) }), 3, true, now).text).toBe('Live');
    expect(busStatus(bus({ position_at: ago(4) }), 3, true, now).text).toBe('Last seen 4 min ago');
    expect(busStatus(bus({ position_at: ago(4) }), 5, true, now).text).toBe('Live');
    expect(busStatus(bus({ position_at: ago(130) }), 3, true, now).text).toBe('Last seen 2 hr ago');
    expect(busStatus(bus({ tracker: null }), 3, true, now).text).toBe('No tracker');
    expect(busStatus(bus({ tracker: { ...bus().tracker!, locked: true }, position_at: ago(1) }), 3, true, now).text).toBe('Locked');
    expect(busStatus(bus({ active: false }), 3, true, now).text).toBe('Retired');
    expect(busStatus(bus(), 3, true, now).status).toBe('waiting');
    expect(busStatus(bus({ position_at: ago(1) }), 3, false, now).text).toBe('Tracking off');
  });
  it('the Map uses the school\'s Live minutes, 3 when unknown', () => {
    expect(liveMs(5)).toBe(300_000);
    expect(liveMs(7)).toBe(180_000);
    expect(liveMs(null)).toBe(180_000);
    expect(freshness(ago(4), now, liveMs(5))?.live).toBe(true);
    expect(freshness(ago(4), now)?.live).toBe(false);
  });
});

describe('bus admin › routes', () => {
  const school: [number, number] = [18.0127, -76.7969];
  it('the road line is joined to the school pin at the school end', () => {
    expect(withSchoolEnd([[18.03, -76.79], [18.02, -76.795]], school, 'to_school').at(-1)).toEqual(school);
    expect(withSchoolEnd([[18.02, -76.795], [18.03, -76.79]], school, 'from_school')[0]).toEqual(school);
    expect(withSchoolEnd([[18.03, -76.79], [18.0127, -76.79691]], school, 'to_school')).toHaveLength(2);
    expect(withSchoolEnd([], school, 'to_school')).toEqual([]);
  });
  it('the form is checked before sending', () => {
    expect(routeFormProblem({ name: '', stops: [{ name: 'A' }], run_starts: '', run_ends: '' })).toMatch(/name/);
    expect(routeFormProblem({ name: 'R', stops: [], run_starts: '', run_ends: '' })).toMatch(/stop/);
    expect(routeFormProblem({ name: 'R', stops: [{ name: 'A' }], run_starts: '16:00', run_ends: '15:00' })).toMatch(/arrival/);
    expect(routeFormProblem({ name: 'R', stops: [{ name: 'A' }], run_starts: '15:00', run_ends: '' })).toMatch(/both/);
    expect(routeFormProblem({ name: 'R', stops: [{ name: 'A' }], run_starts: '15:00', run_ends: '16:00' })).toBeNull();
    // Checkpoint 6: a stop whose name is only a house number or unit code needs a real name.
    expect(routeFormProblem({ name: 'R', stops: [{ name: 'A' }, { name: 'No.51b, 2C' }], run_starts: '', run_ends: '' })).toMatch(/stop 2/);
    expect(timeBox('07:30:00')).toBe('07:30');
    expect(timeBox(null)).toBe('');
  });
  it('trackers send to the bus-tracker function of this project', () => {
    expect(trackerAddress('https://x.supabase.co/')).toBe('https://x.supabase.co/functions/v1/bus-tracker');
  });
});
