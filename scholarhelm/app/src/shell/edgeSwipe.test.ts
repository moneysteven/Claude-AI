// The swipe back from the left edge (decision 366): when a finger counts as a swipe, when letting go goes
// back, the parallax peek, and the gesture on a strip (touch events) with Reduce Motion on and off.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMPLETE_FRACTION, EDGE_PX, PEEK_DIM, PEEK_SHIFT, attachEdgeSwipe, lockDirection, peekFor, swipeOutcome, type EdgeSwipeHost } from './edgeSwipe';

describe('the decisions', () => {
  it('the edge strip is 20 px and it goes back past 35% of the width', () => {
    expect(EDGE_PX).toBe(20);
    expect(COMPLETE_FRACTION).toBe(0.35);
  });
  it('sideways locks a swipe; up or down hands over to the scroll', () => {
    expect(lockDirection(4, 2)).toBeNull();
    expect(lockDirection(12, 3)).toBe('swipe');
    expect(lockDirection(3, 14)).toBe('scroll');
    expect(lockDirection(12, -14)).toBe('scroll');
    expect(lockDirection(-12, 0)).toBe('scroll');
  });
  it('letting go: back past 35%, or with a quick flick; otherwise spring back', () => {
    expect(swipeOutcome(140, 390, 0)).toBe('back');
    expect(swipeOutcome(130, 390, 0.1)).toBe('stay');
    expect(swipeOutcome(60, 390, 0.9)).toBe('back');
    expect(swipeOutcome(20, 390, 2)).toBe('stay');
    expect(swipeOutcome(0, 390, 2)).toBe('stay');
    expect(swipeOutcome(200, 0, 0)).toBe('stay');
  });
  it('the screen underneath starts a little to the left and dimmed, and arrives as the finger crosses', () => {
    expect(peekFor(0, 400)).toEqual({ shift: -PEEK_SHIFT * 400, dim: PEEK_DIM });
    expect(peekFor(400, 400)).toEqual({ shift: -0, dim: 0 });
    const half = peekFor(200, 400);
    expect(half.shift).toBeCloseTo(-PEEK_SHIFT * 200);
    expect(half.dim).toBeCloseTo(PEEK_DIM / 2);
  });
});

describe('the gesture on the strip', () => {
  let off: (() => void) | null = null;
  afterEach(() => { off?.(); off = null; document.body.innerHTML = ''; vi.useRealTimers(); });

  function setup(over: Partial<EdgeSwipeHost> = {}) {
    const strip = document.createElement('div');
    const page = document.createElement('main');
    const parent = document.createElement('div');
    parent.append(page, strip);
    document.body.appendChild(parent);
    // jsdom has no elementFromPoint.
    (document as unknown as { elementFromPoint: () => Element }).elementFromPoint = () => page;
    const back = vi.fn();
    off = attachEdgeSwipe(strip, { page: () => page, layerParent: () => parent, peek: () => null, blocked: () => false, reduced: () => false, back, ...over });
    const touch = (type: string, x: number, y = 300) => {
      const e = new Event(type, { bubbles: true }) as unknown as TouchEvent;
      const pts = type === 'touchend' || type === 'touchcancel' ? [] : [{ clientX: x, clientY: y }];
      Object.defineProperty(e, 'touches', { value: pts });
      strip.dispatchEvent(e as unknown as Event);
    };
    return { strip, page, parent, back, touch };
  }

  it('the screen follows the finger and a long swipe goes back', () => {
    vi.useFakeTimers();
    const { page, parent, back, touch } = setup();
    touch('touchstart', 6);
    for (let x = 16; x <= 226; x += 30) touch('touchmove', x);
    expect(page.style.transform).toMatch(/^translate3d\(220px, 0(px)?, 0(px)?\)$/);
    expect(parent.querySelector('.sh-edge-under')).not.toBeNull();
    // Past 35% of the width (jsdom's window is 1024 wide).
    touch('touchmove', 420);
    touch('touchend', 420);
    vi.advanceTimersByTime(400);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('a short slow swipe springs back and does not go back', () => {
    vi.useFakeTimers();
    const { back, touch, page } = setup();
    touch('touchstart', 6);
    touch('touchmove', 30);
    vi.advanceTimersByTime(200);
    touch('touchmove', 40);
    vi.advanceTimersByTime(200);
    touch('touchmove', 50);
    touch('touchend', 50);
    vi.advanceTimersByTime(400);
    expect(back).not.toHaveBeenCalled();
    expect(page.style.transform).toBe('');
  });

  it('up and down is a scroll, never a swipe', () => {
    const { back, touch, page } = setup();
    touch('touchstart', 6, 300);
    touch('touchmove', 9, 340);
    touch('touchmove', 200, 360);
    touch('touchend', 200);
    expect(page.style.transform).toBe('');
    expect(back).not.toHaveBeenCalled();
  });

  it('a cancelled touch (the browser took it) never goes back', () => {
    vi.useFakeTimers();
    const { back, touch } = setup();
    touch('touchstart', 6);
    for (let x = 16; x <= 300; x += 40) touch('touchmove', x);
    touch('touchcancel', 300);
    vi.advanceTimersByTime(400);
    expect(back).not.toHaveBeenCalled();
  });

  it('blocked (a sheet open, the map): nothing happens', () => {
    const { back, touch, page } = setup({ blocked: () => true });
    touch('touchstart', 6);
    for (let x = 16; x <= 300; x += 40) touch('touchmove', x);
    touch('touchend', 300);
    expect(page.style.transform).toBe('');
    expect(back).not.toHaveBeenCalled();
  });

  it('Reduce Motion: nothing follows the finger, and a completed swipe just goes back', () => {
    const { back, touch, page, parent } = setup({ reduced: () => true });
    touch('touchstart', 6);
    for (let x = 16; x <= 300; x += 40) touch('touchmove', x);
    expect(page.style.transform).toBe('');
    expect(parent.querySelector('.sh-edge-under')).toBeNull();
    touch('touchend', 300);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('starting outside the strip does nothing', () => {
    const { back, touch } = setup();
    touch('touchstart', 60);
    for (let x = 70; x <= 300; x += 40) touch('touchmove', x);
    touch('touchend', 300);
    expect(back).not.toHaveBeenCalled();
  });
});
