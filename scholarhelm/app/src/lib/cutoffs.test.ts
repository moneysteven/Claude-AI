// The School settings page opened slower than 1.5 s on a slow signal (CI, 28 December 2026)
// because the cut-offs row was asked for twice at once and the page's other data waited for a
// free connection. Two asks at the same moment now share one request; a later ask is fresh.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
vi.mock('./supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: (_c: string, school: string) => ({
          maybeSingle: () => {
            calls.push(`${table}:${school}`);
            return Promise.resolve({ data: { grade_good_from: 80, grade_watch_from: 60, attendance_good_from: 90, attendance_watch_from: 75 }, error: null });
          },
        }),
      }),
    }),
  },
}));

const { fetchCutoffsRow } = await import('./cutoffs');

describe('fetchCutoffsRow', () => {
  beforeEach(() => { calls.length = 0; });
  it('two asks at the same moment share one request', async () => {
    const [a, b] = await Promise.all([fetchCutoffsRow('s1'), fetchCutoffsRow('s1')]);
    expect(calls).toEqual(['grade_colour_cutoffs:s1']);
    expect(a).toEqual(b);
    expect(a.error).toBeNull();
  });
  it('a later ask goes to the server again, and another school is its own request', async () => {
    await fetchCutoffsRow('s1');
    await fetchCutoffsRow('s1');
    await fetchCutoffsRow('s2');
    expect(calls).toEqual(['grade_colour_cutoffs:s1', 'grade_colour_cutoffs:s1', 'grade_colour_cutoffs:s2']);
  });
});
