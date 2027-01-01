// Stage 4 (living Helm AI character): the drawing is hidden from screen readers and made of separate parts;
// it pauses when the app is in the background (no frames run) and starts again when it comes back.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { HelmCharacter } from './HelmCharacter';
import { __resetActivity, installActivity, paused } from './activity';
import { DEFAULT_LOOK } from './look';

afterEach(() => { cleanup(); vi.restoreAllMocks(); __resetActivity(); });

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('helm character › drawing', () => {
  it('is an inline SVG, aria-hidden, with the parts that move on their own', () => {
    const { container } = render(<HelmCharacter size={44} look={DEFAULT_LOOK} />);
    const svg = container.querySelector('svg[data-helm-character]')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect([svg.getAttribute('width'), svg.getAttribute('height')]).toEqual(['44', '44']);
    for (const p of ['all', 'shadow', 'eyes', 'eye-l', 'eye-r', 'cap', 'tassel', 'orbit', 'sparkle', 'confetti', 'dot', 'ring']) {
      expect(svg.querySelector(`[data-part="${p}"]`), p).not.toBeNull();
    }
    expect(svg.querySelectorAll('linearGradient, radialGradient, image')).toHaveLength(0);
  });
  it('the other styles draw without the cap; no photo', () => {
    const { container } = render(<HelmCharacter size={44} look={{ ...DEFAULT_LOOK, style: 'initials' }} name="Skipper" />);
    expect(container.querySelector('[data-style="initials"]')!.textContent).toContain('SK');
    expect(container.querySelector('image')).toBeNull();
  });
});

describe('helm character › pauses in the background', () => {
  it('no animation frames while the app is hidden; they start again when it is back', () => {
    installActivity();
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    setHidden(true);
    expect(paused()).toBe(true);
    const { container } = render(<HelmCharacter size={44} look={DEFAULT_LOOK} />);
    const svg = container.querySelector('svg')!;
    expect(svg.dataset.paused).toBe('true');
    expect(raf).not.toHaveBeenCalled();
    act(() => setHidden(false));
    expect(paused()).toBe(false);
    expect(raf).toHaveBeenCalled();
  });
});
