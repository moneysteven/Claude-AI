// Master fix Checkpoint 1 (owner, Friday 1 January 2027): the Progress ring never shows 0. With startFraction it
// starts at about two thirds of the value, counts in one loop, and the last frame is the exact value.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useCountUp } from '../bold';

function Probe({ v }: { v: number }) {
  const c = useCountUp(v, 'percent', { startFraction: 0.65, duration: 450 });
  return <span data-testid="n" data-p={c.progress}>{c.done ? v : c.shown}</span>;
}

describe('useCountUp with startFraction', () => {
  let frames: ((t: number) => void)[] = [];
  let now = 0;
  beforeEach(() => {
    frames = []; now = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => { frames.push(cb); return frames.length; });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const tick = (ms: number) => act(() => { now += ms; const f = frames; frames = []; f.forEach((cb) => cb(now)); });

  it('starts at 65% of the value (never 0) and lands exactly on it', () => {
    const { getByTestId } = render(<Probe v={84} />);
    const seen: number[] = [Number(getByTestId('n').textContent)];
    expect(seen[0]).toBe(55);
    expect(Number(getByTestId('n').dataset.p)).toBeCloseTo(0.65);
    for (let i = 0; i < 40; i++) { tick(16); seen.push(Number(getByTestId('n').textContent)); }
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(55);
    expect(seen.at(-1)).toBe(84);
    expect(getByTestId('n').dataset.p).toBe('1');
  });
});
