// The one initials avatar (owner, 31 December 2026, the alignment pass): one shared component, the letters
// in their own span (so the text box can be trimmed to the capitals), 40% of the circle, the gold ring a
// box-shadow (2 px gap, then 2 px of gold), and no other avatar markup left in the app.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Avatar, initialsFrom } from '../Avatar';

afterEach(() => cleanup());
const SRC = path.resolve(import.meta.dirname, '../..');
const files = (d: string): string[] => readdirSync(d).flatMap((f) => {
  const p = path.join(d, f);
  return statSync(p).isDirectory() ? (f === '__tests__' ? [] : files(p)) : /\.tsx?$/.test(f) ? [p] : [];
});

describe('Avatar', () => {
  it('works out two capital initials', () => {
    expect(initialsFrom('Kemar Demo')).toBe('KD');
    expect(initialsFrom('shanique  williams brown')).toBe('SW');
    expect(initialsFrom('Jaheim', 'Demofamily')).toBe('JD');
    expect(initialsFrom('')).toBe('');
  });

  it('puts the letters in their own span, sizes the circle, and marks the ring', () => {
    const { container } = render(<Avatar name="Shanique Williams" size={32} tone="accent" ring />);
    const el = container.querySelector('[data-avatar]') as HTMLElement;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.className).toContain('sh-avatar');
    expect(el.dataset.tone).toBe('accent');
    expect(el.hasAttribute('data-ring')).toBe(true);
    expect(el.style.getPropertyValue('--av-size')).toBe('32px');
    expect(el.querySelector(':scope > .sh-avatar-txt')!.textContent).toBe('SW');
  });

  it('is styled once: grid centre, line-height 1, tabular figures, 40% text, cap trim, box-shadow ring', () => {
    const css = readFileSync(path.join(SRC, 'styles.css'), 'utf8');
    const rule = css.slice(css.indexOf('.sh-avatar {'), css.indexOf('}', css.indexOf('.sh-avatar {')));
    for (const bit of ['display: grid', 'place-items: center', 'line-height: 1', 'font-feature-settings: "tnum"', 'font-size: calc(var(--av-size) * 0.4)']) expect(rule).toContain(bit);
    expect(css).toContain('.sh-avatar[data-ring] { box-shadow: 0 0 0 2px var(--av-gap, var(--color-white)), 0 0 0 3.75px var(--color-gold-accent); }');
    expect(css).toMatch(/\.sh-cap, \.sh-avatar-txt \{[^}]*text-box: trim-both cap alphabetic/);
    expect(css).toMatch(/@supports not \(text-box: trim-both cap alphabetic\) \{\s*\.sh-cap, \.sh-avatar-txt \{ transform: translateY\(0\.5px\); \}/);
  });

  it('is the only avatar in the app (no old Initials or sh-avatar-gold left)', () => {
    for (const f of files(SRC)) {
      const s = readFileSync(f, 'utf8');
      expect(s, f).not.toMatch(/sh-avatar-gold|<Initials\b/);
    }
  });
});
