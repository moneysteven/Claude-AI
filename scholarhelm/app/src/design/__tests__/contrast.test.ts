/// <reference types="node" />
// Calculates the contrast of every text and border pair in design/tokens.css
// with the WCAG 2.2 formula. The run fails if any pair drops below AA.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(`${process.cwd()}/src/design/tokens.css`, 'utf8');

const rootBlock = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
const token = (name: string): string => {
  const m = rootBlock.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`));
  if (!m) throw new Error(`token --${name} not found`);
  return m[1]!;
};

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const [r = 0, g = 0, b = 0] = c;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const hi = Math.max(luminance(a), luminance(b));
  const lo = Math.min(luminance(a), luminance(b));
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = '#FFFFFF';
// [foreground, background, minimum, what it is]
const pairs: [string, string, number, string][] = [
  ['text', 'paper', 4.5, 'body text on the page'],
  ['text', 'surface', 4.5, 'body text on panels'],
  ['text', 'surface-2', 4.5, 'body text on quiet panels'],
  ['ink-900', 'paper', 4.5, 'headings on the page'],
  ['ink-900', 'surface', 4.5, 'headings on panels'],
  ['text-2', 'paper', 4.5, 'secondary text on the page'],
  ['text-2', 'surface', 4.5, 'secondary text on panels'],
  ['text-2', 'surface-2', 4.5, 'table headers'],
  ['text-3', 'paper', 4.5, 'hints on the page'],
  ['text-3', 'surface', 4.5, 'hints on panels'],
  ['text-3', 'surface-2', 4.5, 'hints on quiet panels'],
  ['green-700', 'paper', 4.5, 'links on the page'],
  ['green-700', 'surface', 4.5, 'links and text buttons'],
  ['green-700', 'green-050', 4.5, 'text button hover'],
  ['text', 'green-050', 4.5, 'text on a selected row'],
  ['success', 'success-bg', 4.5, 'success'],
  ['warning', 'warning-bg', 4.5, 'warning'],
  ['error', 'error-bg', 4.5, 'error'],
  ['info', 'info-bg', 4.5, 'info and the demo strip'],
  ['text', 'error-bg', 4.5, 'body text inside an error'],
  ['error', 'surface', 4.5, 'field error text'],
  ['line-strong', 'surface', 3, 'input borders on panels'],
  ['line-strong', 'paper', 3, 'input borders on the page'],
  ['line-strong', 'surface-2', 3, 'input borders on quiet panels'],
  ['ink-700', 'paper', 3, 'focus ring on the page'],
  ['ink-700', 'surface', 3, 'focus ring on panels'],
  ['green-700', 'paper', 3, 'primary button edge on the page'],
];

describe('design token contrast (WCAG 2.2 AA)', () => {
  it.each(pairs)('%s on %s is at least %s:1 (%s)', (fg, bg, min) => {
    expect(ratio(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
  });

  it('white text on the primary, pressed and danger buttons is at least 4.5:1', () => {
    for (const bg of ['green-700', 'green-800', 'error', 'ink-900']) {
      expect(ratio(WHITE, token(bg))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
