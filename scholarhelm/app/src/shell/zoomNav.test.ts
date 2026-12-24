// V20: the path stack behind "open from the card, close back into it", the
// keys that find the card again, where back goes, and the movement's
// clean-up (no layer left behind, nothing that takes taps).
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  STACK_MAX, createZoomNav, decide, findByKey, isTabRoot, keyFor, motionAllowed, parentOf, type ZoomEntry,
} from './zoomNav';

const rect = { top: 100, left: 20, width: 350, height: 80 };
const tap = (key: string | null = 'a[href="/marks"]') => ({ key, rect, radius: 22, scroll: 140 });

describe('decide (the path stack)', () => {
  it('a tap that changes the screen opens and pushes the screen it was on', () => {
    const d = decide([], '/today', '/marks', tap(), false);
    expect(d.kind).toBe('open');
    expect(d.stack).toHaveLength(1);
    expect(d.stack[0]).toMatchObject({ sig: '/today', key: 'a[href="/marks"]', scroll: 140 });
  });

  it('going back to a screen on the path closes into its card and pops it', () => {
    const one = decide([], '/today', '/marks', tap(), false).stack;
    const two = decide(one, '/marks', '/marks/x', tap('#x'), false).stack;
    expect(two.map((e) => e.sig)).toEqual(['/today', '/marks']);
    const back = decide(two, '/marks/x', '/marks', null, false);
    expect(back.kind).toBe('close');
    if (back.kind === 'close') expect(back.entry.key).toBe('#x');
    expect(back.stack.map((e) => e.sig)).toEqual(['/today']);
  });

  it('jumping back two screens closes into the first card and drops both', () => {
    let s: ZoomEntry[] = decide([], '/today', '/a', tap('#a'), false).stack;
    s = decide(s, '/a', '/a/b', tap('#b'), false).stack;
    const d = decide(s, '/a/b', '/today', null, true);
    expect(d.kind).toBe('close');
    if (d.kind === 'close') expect(d.entry.key).toBe('#a');
    expect(d.stack).toEqual([]);
  });

  it('back wins over a fresh tap (an in-page back link is also a tap)', () => {
    const s = decide([], '/messages', '/messages/new', tap(), false).stack;
    expect(decide(s, '/messages/new', '/messages', tap('#other'), true).kind).toBe('close');
  });

  it('a change with no tap is plain; landing on a tab starts a new path', () => {
    const s = decide([], '/today', '/marks', tap(), false).stack;
    expect(decide(s, '/marks', '/settings', null, false)).toMatchObject({ kind: 'none', stack: s });
    expect(decide(s, '/marks', '/messages', null, true)).toEqual({ kind: 'none', stack: [] });
  });

  it('the same screen again changes nothing', () => {
    expect(decide([], '/a', '/a', tap(), false)).toEqual({ kind: 'none', stack: [] });
  });

  it('the stack keeps the last few screens only', () => {
    let s: ZoomEntry[] = [];
    for (let i = 0; i < STACK_MAX + 5; i++) s = decide(s, `/p${i}`, `/p${i + 1}`, tap(`#c${i}`), false).stack;
    expect(s).toHaveLength(STACK_MAX);
    expect(s[s.length - 1]!.sig).toBe(`/p${STACK_MAX + 4}`);
  });
});

describe('keys (finding the card again)', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('a link is found by its address, a card by its id or data attributes', () => {
    document.body.innerHTML = `<div id="r"><a href="/marks">Marks</a><button id="kid-1">Kemar</button>
      <button data-role-card="parent" data-in="">Parent</button></div>`;
    const root = document.getElementById('r')!;
    const [a, b, c] = [...root.children];
    expect(keyFor(a!, root)).toBe('a[href="/marks"]');
    expect(keyFor(b!, root)).toBe('#kid-1');
    // data-in (a passing state) is not part of the key.
    expect(keyFor(c!, root)).toBe('[data-role-card="parent"]');
    for (const el of [a!, b!, c!]) expect(findByKey(root, keyFor(el, root))).toBe(el);
  });

  it('a card with nothing else is found by its place among cards of its kind, after a redraw', () => {
    document.body.innerHTML = '<div id="r"><button class="sh-chunky">1</button><button class="sh-chunky">2</button></div>';
    const root = document.getElementById('r')!;
    const key = keyFor(root.children[1]!, root);
    expect(key).toBe('::nth:button:sh-chunky:1');
    root.innerHTML = '<button class="sh-chunky">1</button><button class="sh-chunky">2 again</button>';
    expect(findByKey(root, key)?.textContent).toBe('2 again');
  });

  it('a missing or broken key finds nothing', () => {
    document.body.innerHTML = '<div id="r"></div>';
    const root = document.getElementById('r')!;
    expect(findByKey(root, null)).toBeNull();
    expect(findByKey(root, '#gone')).toBeNull();
    expect(findByKey(root, '[[[')).toBeNull();
  });
});

describe('where back goes with no earlier screen', () => {
  const tabs = ['/today', '/attendance', '/bus', '/messages', '/more'];
  const allowed = [...tabs, '/settings', '/settings/devices', '/marks', '/notifications', '/fees', '/classes'];
  it('one step up the address when that is a page', () => {
    expect(parentOf('/settings/devices', tabs, allowed, '/more')).toBe('/settings');
    expect(parentOf('/messages/abc', tabs, allowed, '/more')).toBe('/messages');
    expect(parentOf('/fees/abc', tabs, allowed, '/more')).toBe('/fees');
    expect(parentOf('/classes/a/b', tabs, allowed, '/more')).toBe('/classes/a');
  });
  it('account pages go to More (or Me), the bell to Today', () => {
    expect(parentOf('/settings', tabs, allowed, '/more')).toBe('/more');
    expect(parentOf('/marks', tabs, allowed, '/more')).toBe('/more');
    expect(parentOf('/notifications', tabs, allowed, '/more')).toBe('/today');
    expect(parentOf('/more', ['/today', '/me'], allowed, '/me')).toBe('/me');
  });
  it('tab roots have no back button', () => {
    expect(isTabRoot('/today', tabs)).toBe(true);
    expect(isTabRoot('/settings', tabs)).toBe(false);
  });
});

describe('the movement', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    delete document.documentElement.dataset.motion;
    vi.restoreAllMocks();
  });

  function setup() {
    document.body.innerHTML = '<main id="main"><div class="sh-page"><a href="/marks" class="sh-chunky">Marks</a></div></main>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      { top: 100, left: 20, width: 350, height: 80, right: 370, bottom: 180, x: 20, y: 100, toJSON: () => ({}) } as DOMRect);
    const z = createZoomNav({ page: () => document.querySelector('.sh-page'), layerParent: () => document.getElementById('main') }, '/today', { scroll: false });
    const stop = new AbortController();
    document.addEventListener('click', (e) => z.onTap(e), { capture: true, signal: stop.signal });
    return { ...z, dispose: () => { stop.abort(); z.dispose(); } };
  }

  it('Reduce Motion from Settings turns the movement off', () => {
    document.documentElement.dataset.motion = 'reduce';
    expect(motionAllowed()).toBe(false);
  });

  it('with no movement possible, a tap and a screen change leave no layer behind', () => {
    const z = setup();
    document.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.querySelector('.sh-page')!.innerHTML = '<p>Marks</p>';
    z.changed('/marks', false);
    expect(document.querySelectorAll('.sh-z-layer')).toHaveLength(0);
    expect(document.documentElement.dataset.zooming).toBeUndefined();
    expect(z.busy()).toBe(false);
    z.dispose();
  });

  it('opening adds layers that ignore taps, and they all go when it ends', async () => {
    const finished: Array<() => void> = [];
    const anim = () => ({ finished: new Promise<void>((r) => finished.push(r)), cancel: () => undefined }) as unknown as Animation;
    Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: vi.fn(anim) });
    const z = setup();
    document.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    z.changed('/marks', false);
    const layers = document.querySelectorAll<HTMLElement>('.sh-z-layer');
    expect(layers).toHaveLength(1);
    expect(layers[0]!.inert).toBe(true);
    expect(layers[0]!.getAttribute('aria-hidden')).toBe('true');
    expect(layers[0]!.querySelector('[id]')).toBeNull();
    expect(z.busy()).toBe(true);
    finished.forEach((f) => f());
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelectorAll('.sh-z-layer')).toHaveLength(0);
    expect(document.documentElement.dataset.zooming).toBeUndefined();
    expect((document.querySelector('.sh-page') as HTMLElement).style.clipPath).toBe('');
    expect(z.busy()).toBe(false);
    z.dispose();
    delete (Element.prototype as unknown as { animate?: unknown }).animate;
  });

  it('a small control is not a card', () => {
    const z = setup();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      { top: 0, left: 0, width: 30, height: 30, right: 30, bottom: 30, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: vi.fn() });
    document.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    z.changed('/marks', false);
    expect(Element.prototype.animate).not.toHaveBeenCalled();
    z.dispose();
    delete (Element.prototype as unknown as { animate?: unknown }).animate;
  });
});
