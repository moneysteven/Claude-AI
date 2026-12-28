// Checkpoint 6 (owner, 28 December 2026): clean, readable stop names.
import { describe, expect, it } from 'vitest';
import { cleanStopName } from './stopName';

describe('cleanStopName', () => {
  it('the three names the owner saw', () => {
    expect(cleanStopName('Little London square')).toBe('Little London Square');
    expect(cleanStopName('Little London (3)')).toBe('Little London');
    expect(cleanStopName('No.51b, 2C, St. Pauls, Little London')).toBe('St. Pauls, Little London');
  });
  it('drops house numbers and unit codes, keeps place names with numbers in them', () => {
    expect(cleanStopName('#4, Lot 12, Main Road, Savanna-la-mar')).toBe('Main Road, Savanna-la-mar');
    expect(cleanStopName('No. 7 Hope Road')).toBe('Hope Road');
    expect(cleanStopName('8 Miles, Bull Bay')).toBe('8 Miles, Bull Bay');
  });
  it('says a part only once, and tidies spaces and capitals', () => {
    expect(cleanStopName('Little London,  little london')).toBe('Little London');
    expect(cleanStopName('  half   way tree  ')).toBe('Half Way Tree');
    expect(cleanStopName('JUTC stop, UWI')).toBe('JUTC Stop, UWI');
    expect(cleanStopName('Demo Plaza (DEMO)')).toBe('Demo Plaza (DEMO)');
    expect(cleanStopName('corner of the square')).toBe('Corner of the Square');
    expect(cleanStopName('McKenzie Drive')).toBe('McKenzie Drive');
    expect(cleanStopName('De Carteret Road, Old Harbour')).toBe('De Carteret Road, Old Harbour');
  });
  it('a name that is only numbers is empty (the editor then asks for a name)', () => {
    expect(cleanStopName('No.51b, 2C')).toBe('');
    expect(cleanStopName('')).toBe('');
  });
});
