// Security v3, feature 3: the robot check's script is the only outside
// script Trusted Types lets through, and only at its exact address.
import { describe, expect, it } from 'vitest';
import { ROBOT_CHECK_SCRIPT, ttRules } from '../lib/trustedTypes';

describe('robot check (Turnstile)', () => {
  it('Trusted Types allows only the exact Turnstile script address', () => {
    expect(ttRules.createScriptURL(ROBOT_CHECK_SCRIPT)).toBe(ROBOT_CHECK_SCRIPT);
    for (const bad of [
      'https://challenges.cloudflare.com/turnstile/v0/api.js',
      'https://challenges.cloudflare.com/other.js',
      'https://challenges.cloudflare.com.evil.example/turnstile/v0/api.js?render=explicit',
      'http://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    ]) expect(() => ttRules.createScriptURL(bad), bad).toThrow(TypeError);
  });
});
