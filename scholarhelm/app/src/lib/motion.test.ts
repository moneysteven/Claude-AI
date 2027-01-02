// Stage 3 (25 December 2026): only two curves anywhere, and only transform and
// opacity are ever animated. These read the app's own code, so a new curve or a
// transition of another property fails here before it reaches a phone.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bezier, EASE, easeAt, SPRING } from './motion';

const SRC = path.resolve(__dirname, '..');
function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== '__tests__') yield* files(p); } else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) yield p;
  }
}
const all = [...files(SRC)].map((f) => ({ f: path.relative(SRC, f), text: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));
const css = all.find((x) => x.f === 'styles.css')!.text;
const norm = (c: string) => c.replace(/\s+/g, '').replace(/(^|[(,])0\./g, '$1.').toLowerCase();
// Immersive Checkpoint 1 (owner prompt, 30 December 2026): --ease is now cubic-bezier(0.22, 1, 0.36, 1).
// Master fix Checkpoint 3 (owner prompt, 2 January 2027) names three more, each for one job: the sheet spring
// (0.32, 0.72, 0, 1), the tab bar glide (0.25, 1, 0.5, 1) and the Appearance circle (0.4, 0, 0.2, 1).
const OK = new Set([
  norm('cubic-bezier(0.22, 1, 0.36, 1)'), norm('cubic-bezier(0.34, 1.36, 0.64, 1)'),
  norm('cubic-bezier(0.32, 0.72, 0, 1)'), norm('cubic-bezier(0.25, 1, 0.5, 1)'), norm('cubic-bezier(0.4, 0, 0.2, 1)'),
]);

describe('Stage 3: the two curves', () => {
  it('the tokens are exactly the two curves of the master prompt', () => {
    expect(css).toMatch(/--ease:\s*cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
    expect(css).toMatch(/--spring:\s*cubic-bezier\(0\.34, 1\.36, 0\.64, 1\)/);
    expect(EASE).toBe('cubic-bezier(0.22, 1, 0.36, 1)');
    expect(SPRING).toBe('cubic-bezier(0.34, 1.36, 0.64, 1)');
  });

  it('no cubic-bezier is written anywhere in the app but the owner\'s named curves', () => {
    const other: string[] = [];
    for (const { f, text } of all) for (const m of text.matchAll(/cubic-bezier\([^)]*\)/g)) if (!OK.has(norm(m[0]))) other.push(`${f}: ${m[0]}`);
    expect(other).toEqual([]);
  });

  // Master fix Checkpoint 3: the owner names "ease-out" (the press going in, screens arriving, the 150 ms Reduce
  // Motion fade) and "linear" (the loading sweep, the hold ring, a spinner). Every other keyword curve is refused.
  it('no transition or animation uses a keyword curve except the owner\'s ease-out and linear', () => {
    const bad: string[] = [];
    for (const m of css.matchAll(/(?:^|[;{\s])(transition|animation)(?:-timing-function)?\s*:\s*([^;}]+)/g)) {
      if (/\b(ease|ease-in|ease-in-out|step-start|step-end)\b(?!-)/.test(m[2]!.replace(/var\([^)]*\)/g, ''))) bad.push(`${m[1]}: ${m[2]!.trim()}`);
    }
    expect(bad).toEqual([]);
  });

  it('transitions move only transform and opacity (or the separate scale, translate and rotate)', () => {
    const moving = new Set(['transform', 'opacity', 'scale', 'translate', 'rotate', 'none']);
    const bad: string[] = [];
    for (const m of css.matchAll(/(?:^|[;{\s])transition\s*:\s*([^;}]+)/g)) {
      for (const part of m[1]!.split(/,(?![^(]*\))/)) {
        const prop = part.trim().split(/\s+/)[0]!.replace('!important', '');
        if (!moving.has(prop)) bad.push(part.trim());
      }
    }
    for (const m of css.matchAll(/transition-property\s*:\s*([^;}]+)/g)) for (const p of m[1]!.split(',')) if (!moving.has(p.trim())) bad.push(p.trim());
    expect(bad).toEqual([]);
  });

  it('keyframes change only transform and opacity (scale/translate/rotate too)', () => {
    const allowed = new Set(['transform', 'opacity', 'scale', 'translate', 'rotate']);
    const bad: string[] = [];
    for (const k of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
      for (const d of k[2]!.matchAll(/([\w-]+)\s*:/g)) if (!allowed.has(d[1]!)) bad.push(`${k[1]}: ${d[1]}`);
    }
    expect(bad).toEqual([]);
  });

  it('the Tailwind transition utilities use --ease', () => {
    expect(css).toMatch(/--default-transition-timing-function:\s*cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
    expect(css).toMatch(/--ease-\*:\s*initial/);
  });
});

describe('Stage 3: the curve maths for numbers that count up', () => {
  it('starts at 0 and ends at exactly 1', () => {
    expect(easeAt(0)).toBe(0);
    expect(easeAt(1)).toBe(1);
  });
  it('rises without going back and stays within 0 to 1 for --ease', () => {
    let last = 0;
    for (let i = 1; i <= 100; i++) {
      const v = easeAt(i / 100);
      expect(v).toBeGreaterThanOrEqual(last - 1e-9);
      expect(v).toBeLessThanOrEqual(1 + 1e-9);
      last = v;
    }
  });
  it('is fast at first, as the curve is (more than half done at a quarter of the time)', () => {
    expect(easeAt(0.25)).toBeGreaterThan(0.5);
  });
  it('a linear curve gives back its input', () => {
    const lin = bezier(0.25, 0.25, 0.75, 0.75);
    for (const t of [0.1, 0.33, 0.5, 0.9]) expect(lin(t)).toBeCloseTo(t, 5);
  });
  it('the spring overshoots a little before it settles', () => {
    const spring = bezier(0.34, 1.36, 0.64, 1);
    const peak = Math.max(...Array.from({ length: 99 }, (_, i) => spring((i + 1) / 100)));
    expect(peak).toBeGreaterThan(1);
    expect(spring(1)).toBe(1);
  });
});
