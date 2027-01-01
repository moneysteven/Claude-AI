import { describe, expect, it } from 'vitest';
import { DEMO_MODE, isLive, liveBuildProblem } from './demoMode';

describe('DEMO_MODE', () => {
  it('is on by default (no setting)', () => expect(DEMO_MODE).toBe(true));
  it('live needs both the build and the database', () => {
    expect(isLive({ live_mode: true }, true)).toBe(false);
    expect(isLive({ live_mode: false }, false)).toBe(false);
    expect(isLive(null, false)).toBe(false);
    expect(isLive({ live_mode: true }, false)).toBe(true);
  });
  it('a live build must have the robot check', () => {
    expect(liveBuildProblem({})).toBeNull();
    expect(liveBuildProblem({ VITE_DEMO_MODE: 'true' })).toBeNull();
    expect(liveBuildProblem({ VITE_DEMO_MODE: 'no' })).toBeNull();
    expect(liveBuildProblem({ VITE_DEMO_MODE: 'false' })).toMatch(/TURNSTILE/);
    expect(liveBuildProblem({ VITE_DEMO_MODE: 'false', VITE_TURNSTILE_SITE_KEY: '0x4AAA-public-site-key' })).toBeNull();
  });
});
