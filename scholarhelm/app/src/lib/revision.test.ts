import { describe, expect, it } from 'vitest';
import { SAMPLE_TOPICS, examFor, ticked } from './revision';

describe('revision checklist (Stage 2, Checkpoint 3)', () => {
  it('picks the exam from the grade', () => {
    expect(examFor(4)).toBe('pep');
    expect(examFor(6)).toBe('pep');
    expect(examFor(7)).toBe('csec');
    expect(examFor(11)).toBe('csec');
    expect(examFor(12)).toBe('cape');
    expect(examFor(13)).toBe('cape');
    expect(examFor(null)).toBe(null);
    expect(examFor(14)).toBe(null);
  });
  it('every topic key is a short lower-case key the database accepts, and unique', () => {
    const keys = Object.values(SAMPLE_TOPICS).flat().flatMap((s) => s.topics.map((t) => t.key));
    for (const k of keys) expect(k).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const k of keys) expect(k.length).toBeLessThanOrEqual(80);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('counts ticks', () => {
    expect(ticked(['a', 'b', 'c'], new Set(['a', 'c', 'z']))).toBe(2);
  });
});
