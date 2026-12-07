import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { busLine } from '../home/FamilyHome';
import { describeDevice } from '../account/Devices';
import { NotYet } from '../Placeholders';

describe('bus status words', () => {
  const base = { route: 'Route 1', stop: 'Stop B1', trip_status: null, last_event: null, delay_minutes: null };
  it('says where the child is', () => {
    expect(busLine(base)).toBe('Stop: Stop B1');
    expect(busLine({ ...base, trip_status: 'active' })).toBe('Bus is on the way');
    expect(busLine({ ...base, trip_status: 'active', delay_minutes: 10 })).toBe('Bus on the way, about 10 min late');
    expect(busLine({ ...base, trip_status: 'active', last_event: { event: 'boarded', at: '2026-12-07T12:00:00Z' } })).toBe('On the bus now');
    expect(busLine({ ...base, trip_status: 'completed', last_event: { event: 'dropped_off', at: '2026-12-07T12:00:00Z' } })).toBe('Dropped off');
  });
});

describe('device names', () => {
  it('turns browser strings into plain words', () => {
    expect(describeDevice('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36')).toBe('Chrome on Android');
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iPhone or iPad');
    expect(describeDevice(null)).toBe('Unknown device');
  });
});

describe('placeholder page', () => {
  it('has a heading and a way back', () => {
    render(<MemoryRouter><NotYet title="Homework" /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: 'Homework' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to today/i })).toHaveAttribute('href', '/today');
  });
});
