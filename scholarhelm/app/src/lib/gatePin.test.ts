import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAN_BOX, PIN_BOX, pinInJamaica, pinWords } from './gatePin';

describe('gate pin › the Jamaica check', () => {
  it('takes a point in Jamaica and refuses one outside', () => {
    expect(pinInJamaica(18.0127, -76.7969)).toBe(true); // Half Way Tree (the demo pin)
    expect(pinInJamaica(18.4655, -77.9188)).toBe(true); // Montego Bay
    expect(pinInJamaica(25.7617, -80.1918)).toBe(false); // Miami
    expect(pinInJamaica(18.54, -72.34)).toBe(false); // Port-au-Prince
    expect(pinInJamaica(16.9, -77)).toBe(false); // south of the box
    expect(pinInJamaica(Number.NaN, -77)).toBe(false);
  });

  it('uses the same box as the server', () => {
    const sql = readFileSync(path.resolve(import.meta.dirname, '../../../supabase/migrations/20261226000100_stage4_school_map.sql'), 'utf8');
    expect(sql).toContain(`p_lat not between ${PIN_BOX.south.toFixed(1)} and ${PIN_BOX.north.toFixed(1)}`);
    expect(sql).toContain(`p_lng not between ${PIN_BOX.west.toFixed(1)} and ${PIN_BOX.east}`);
  });

  it('lets the map wander just past the box, so a point outside can be refused in words', () => {
    const [[w, s], [e, n]] = PAN_BOX;
    expect(w).toBeLessThan(PIN_BOX.west);
    expect(s).toBeLessThan(PIN_BOX.south);
    expect(e).toBeGreaterThan(PIN_BOX.east);
    expect(n).toBeGreaterThan(PIN_BOX.north);
    expect(e).toBeLessThan(0); // always west of Greenwich, so "west" is always right
  });

  it('says the position in plain words with six decimal places', () => {
    expect(pinWords(18.0127, -76.7969)).toEqual({ lat: '18.012700', lng: '76.796900' });
  });
});
