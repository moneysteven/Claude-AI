import { describe, expect, it } from 'vitest';
import { themeCss } from './themeCss';

describe('themeCss (Appearance: Auto, Light, Dark)', () => {
  it('keeps the phone rule for Auto and adds a forced Dark rule', () => {
    const out = themeCss('@media (prefers-color-scheme: dark) {\n  :root:not([data-contrast="high"]) { --a: 1; }\n  html[data-lite="on"] .x, :root .y { color: red; }\n}');
    expect(out).toContain(':root:not([data-theme="light"]):not([data-contrast="high"]) { --a: 1; }');
    expect(out).toContain(':root[data-theme="dark"]:not([data-contrast="high"]) { --a: 1; }');
    expect(out).toContain('html:not([data-theme="light"])[data-lite="on"] .x');
    expect(out).toContain('html[data-theme="dark"][data-lite="on"] .x');
    expect(out).toContain(':root[data-theme="dark"] .y');
    expect(out.match(/@media \(prefers-color-scheme: dark\)/g)).toHaveLength(1);
  });
  it('leaves other media blocks alone', () => {
    const css = '@media (min-width: 640px) { .a { color: red; } }';
    expect(themeCss(css)).toBe(css);
  });
  it('fails the build on a Night selector it cannot scope', () => {
    expect(() => themeCss('@media (prefers-color-scheme: dark) { .card { color: red; } }')).toThrow(/must start with :root or html/);
  });
  it('the app stylesheet converts', async () => {
    const { readFileSync } = await import('node:fs');
    const out = themeCss(readFileSync(`${process.cwd()}/src/styles.css`, 'utf8'));
    const forced = out.match(/\[data-theme="dark"\]/g)!.length;
    expect(forced).toBeGreaterThanOrEqual(16);
    expect(out.match(/:not\(\[data-theme="light"\]\)/g)!.length).toBe(forced);
  });
});
