/**
 * The tokens file: the prompt's exact values, contrast for every pair the app
 * uses, and the generated stylesheet.
 */
import { describe, expect, it } from 'vitest';
import { colours, contrast, size, space, textPairs, tokensToCss, type as typeTokens, uiPairs } from '../../src/design/tokens';

describe('tokens: values from Part 2', () => {
  it('keeps the light and dark colours exactly', () => {
    expect(colours.light).toMatchObject({
      page: '#F5F5F3',
      card: '#FFFFFF',
      fill: '#F0F1EF',
      line: '#E6E8E6',
      ink: '#0F1412',
      ink2: '#5B625E',
      ink3: '#6B716D',
      accent: '#0F6B45',
      accentPress: '#0B5C3B',
      accentTint: '#E7F1EB',
      warn: '#9A5200',
      warnTint: '#FFF3E2',
      danger: '#B3261E',
      dangerTint: '#FDECEA',
    });
    expect(colours.dark).toMatchObject({
      page: '#0B0D0C',
      card: '#161A18',
      fill: '#222725',
      line: '#2C322F',
      ink: '#F3F5F4',
      ink2: '#A3AAA6',
      ink3: '#8E9591',
      accent: '#3FBF83',
      accentPress: '#36A873',
      accentTint: '#16322A',
      onAccent: '#0B0D0C',
      warn: '#F0B45C',
      warnTint: '#33270F',
      danger: '#FF8A80',
      dangerTint: '#3A1715',
    });
  });

  it('has five type sizes and the 4-point spacing scale', () => {
    expect([typeTokens.display.size, typeTokens.title.size, typeTokens.body.size, typeTokens.sub.size, typeTokens.cap.size]).toEqual([32, 22, 17, 15, 12]);
    expect(Object.values(space)).toEqual([4, 8, 12, 16, 20, 24, 32, 40]);
    expect(size.target).toBe(44);
    expect(size.tabbar).toBe(62);
  });
});

describe('tokens: contrast (WCAG 2.x)', () => {
  for (const theme of ['light', 'dark'] as const) {
    const set = colours[theme];
    for (const p of textPairs) {
      it(`${theme}: ${p.fg} on ${p.bg} reaches 4.5:1 (${p.use})`, () => {
        expect(contrast(set[p.fg], set[p.bg])).toBeGreaterThanOrEqual(4.5);
      });
    }
    for (const p of uiPairs) {
      it(`${theme}: ${p.fg} on ${p.bg} reaches 3:1 (${p.use})`, () => {
        expect(contrast(set[p.fg], set[p.bg])).toBeGreaterThanOrEqual(3);
      });
    }
  }

  it('computes known ratios correctly', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });
});

describe('tokens: generated stylesheet', () => {
  const css = tokensToCss();
  it('writes every colour for both themes', () => {
    for (const key of Object.keys(colours.light)) {
      const name = `--c-${key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([a-z])([0-9])/g, '$1-$2').toLowerCase()}:`;
      expect(css.split(name).length - 1, name).toBeGreaterThanOrEqual(3); // light, dark, and the system dark-mode block
    }
  });
  it('turns shadows off in dark mode and honours reduced motion', () => {
    expect(css).toContain("[data-theme='dark'] {");
    expect(css).toMatch(/--shadow-1: none;/);
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('uses rem for type so browser text size works', () => {
    expect(css).toContain('--t-body-size: 1.0625rem;');
  });
});

describe('tokens: the ink-3 on fill rule', () => {
  it('light ink-3 on fill is below 4.5:1, so ink-3 is never used on fill in either mode', () => {
    expect(contrast(colours.light.ink3, colours.light.fill)).toBeLessThan(4.5);
  });
  it('dark ink-3 on fill happens to pass (4.95:1), and the rule is kept anyway for one rule in both modes', () => {
    expect(contrast(colours.dark.ink3, colours.dark.fill)).toBeGreaterThanOrEqual(4.5);
  });
});
