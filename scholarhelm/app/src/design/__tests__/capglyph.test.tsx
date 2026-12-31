// The top-bar cap glyph (owner, 31 December 2026): a plain solid cap drawn in code, no tile, box or border,
// decorative, 20 x 20, the same drawing as the preview's (scripts/demo-parts/v44.js). The tab icon stays the
// owner's own picture.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { BrandMark } from '../BrandMark';
import { CAP_BOARD, CAP_BODY, CAP_TASSEL } from '../CapGlyph';

afterEach(() => cleanup());
const ROOT = path.resolve(import.meta.dirname, '../../..');

describe('cap glyph', () => {
  it('is an inline 20 x 20 SVG with no tile, hidden from screen readers, 6 px before the name', () => {
    const { container } = render(<BrandMark />);
    const svg = container.querySelector('svg[data-cap-glyph]')!;
    expect(svg).toBeTruthy();
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('width')).toBe('20');
    expect(svg.getAttribute('height')).toBe('20');
    expect(svg.querySelectorAll('rect, linearGradient, radialGradient, filter')).toHaveLength(0);
    expect(svg.getAttribute('style')).toContain('var(--cap-ink)');
    expect(svg.parentElement!.className).toContain('gap-1.5');
    expect(container.querySelector('img, .sh-logo-crop')).toBeNull();
    expect(container.textContent).toBe('ScholarHelm JA');
  });

  it('the About card keeps the logo crop', () => {
    const { container } = render(<BrandMark photo />);
    expect(container.querySelector('.sh-logo-crop')).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('the preview draws the same cap, and the tab icon is still the owner\'s picture', () => {
    const preview = readFileSync(path.join(ROOT, '../scripts/demo-parts/v44.js'), 'utf8');
    for (const d of [CAP_BOARD, CAP_BODY, CAP_TASSEL]) expect(preview).toContain(`d="${d}"`);
    const css = readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8');
    expect(css).toContain('--cap-ink: #1c1c1e;');
    expect(css).toContain('--cap-ink: #ffffff;');
    expect(readFileSync(path.join(ROOT, 'index.html'), 'utf8')).toContain('<link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />');
  });
});
