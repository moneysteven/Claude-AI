import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { spring, springToCSS, ease, staggerDelay } from '../src/js/motion-tokens.js';

const css = readFileSync(new URL('../src/css/tokens.css', import.meta.url), 'utf8');
const token = (name) => css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();

describe('CSS mirrors the JS motion tokens', () => {
  for (const name of ['soft', 'snappy', 'lazy']) {
    it(`spring.${name} matches --spring-${name}`, () => {
      const { easing, ms } = springToCSS(spring[name]);
      expect(token(`spring-${name}`)).toBe(easing);
      expect(token(`spring-${name}-ms`)).toBe(`${ms}ms`);
    });
  }

  it('cubic curves match', () => {
    expect(token('ease-out-expo')).toBe(`cubic-bezier(${ease.outExpo.join(', ')})`);
    expect(token('ease-in-out')).toBe(`cubic-bezier(${ease.inOut.join(', ')})`);
    expect(token('ease-press')).toBe(`cubic-bezier(${ease.press.join(', ')})`);
  });

  it('the soft spring settles in about the 700 ms reveal time', () => {
    const { ms } = springToCSS(spring.soft);
    expect(ms).toBeGreaterThan(600);
    expect(ms).toBeLessThan(800);
  });

  it('staggers 60 ms per item, for at most 8 items', () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(3)).toBeCloseTo(0.18);
    expect(staggerDelay(20)).toBeCloseTo(0.42);
  });
});
