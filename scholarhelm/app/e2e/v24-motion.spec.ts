// Stage 3 of the owner's master prompt (25 December 2026): "MOTION AND
// MICRO-INTERACTIONS. Make motion feel smooth and expensive, never busy."
// Checks, in a real browser, with the fake demo accounts only:
// - every animation that runs uses only transform and opacity (clip-path only
//   for the V20 open-from-card movement) and only the owner's named curves (master fix Checkpoint 3, decision 477);
// - list parts arrive in order, then the delays are gone;
// - numbers count up once and end on the right number;
// - a sheet slides up from the bottom and a swipe down closes it;
// - Reduce Motion (the phone's, and Settings > Reduce Motion, turned on and
//   off while the app is open) shows the final state; the only thing allowed is the owner's crisp 150 ms
//   opacity fade (master fix Checkpoint 3), and after it nothing is moving;
// - nothing moves while the app is in the background.
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

// Immersive Checkpoint 1 (owner prompt, 30 December 2026): the owner's ease replaced cubic-bezier(0.32, 0.72, 0, 1).
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SPRING = 'cubic-bezier(0.34, 1.36, 0.64, 1)';
const MOVING = new Set(['transform', 'opacity', 'translate', 'scale', 'rotate']);
// Master fix Checkpoint 3 (owner, Saturday 2 January 2027, decision 477): the owner named these curves too.
const NAMED = new Set([EASE, SPRING, 'ease-out', 'cubic-bezier(0.32, 0.72, 0, 1)', 'cubic-bezier(0.25, 1, 0.5, 1)', 'cubic-bezier(0.4, 0, 0.2, 1)']);

/** Records every animation the page starts: its kind, properties, curves and target. */
const RECORD = `(() => {
  const R = window.__anims = {};
  const desc = (el) => !el || el.nodeType !== 1 ? '?' : el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '');
  function note(a) {
    try {
      const ef = a.effect; if (!ef) return;
      const props = new Set(); const eas = new Set([ef.getTiming().easing]);
      (ef.getKeyframes ? ef.getKeyframes() : []).forEach((k) => {
        Object.keys(k).forEach((p) => { if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) props.add(p); });
        if (k.easing) eas.add(k.easing);
      });
      const key = [a.constructor.name, a.animationName || a.transitionProperty || '', [...props].sort().join(','), [...eas].sort().join(';'), desc(ef.target) + (ef.pseudoElement || '')].join('|');
      R[key] = (R[key] || 0) + 1;
    } catch (e) {}
  }
  const tick = () => { try { document.getAnimations().forEach(note); } catch (e) {} };
  setInterval(tick, 40);
  ['animationstart', 'transitionrun'].forEach((ev) => document.addEventListener(ev, tick, true));
  const a0 = Element.prototype.animate;
  Element.prototype.animate = function (...args) { const a = a0.apply(this, args); note(a); return a; };
})();`;

/** What is wrong with the recorded animations (an empty list when all is well). */
function judge(anims: Record<string, number>): string[] {
  const bad = new Set<string>();
  for (const key of Object.keys(anims)) {
    const [kind, name, props, eas, target] = key.split('|') as [string, string, string, string, string];
    const ps = props ? props.split(',') : [];
    for (const p of ps) {
      if (MOVING.has(p)) continue;
      if (p === 'clipPath' && /sh-page|sh-z-under/.test(target)) continue; // V20 open-from-card (decision recorded)
      if (p === 'strokeDashoffset' && /sh-ring/.test(target)) continue; // immersive Checkpoint 1: the grade ring's draw-in (owner, decision 341)
      bad.add(`animates ${p}: ${kind} ${name} on ${target}`);
    }
    const curves = eas.split(';').filter((e) => e && e !== 'linear');
    for (const e of curves) if (!NAMED.has(e)) bad.add(`curve ${e}: ${kind} ${name} on ${target}`);
    // linear is allowed where the owner asked for it (the 1.2 s shimmer sweep, the hold ring); no curve at all is not.
    if (!eas.split(';').filter(Boolean).length && ps.length) bad.add(`no curve: ${kind} ${name} on ${target}`);
  }
  return [...bad];
}

const recorded = (page: Page) => page.evaluate(() => (window as unknown as { __anims: Record<string, number> }).__anims);
/** With Reduce Motion: anything still running is only the owner's crisp opacity fade of at most 150 ms. */
const onlyCrispFades = (page: Page) => page.evaluate(() => document.getAnimations()
  .filter((a) => a.playState === 'running')
  .filter((a) => { const ef = a.effect as KeyframeEffect | null; const d = Number(ef?.getComputedTiming().duration); const props = new Set((ef?.getKeyframes() ?? []).flatMap((k) => Object.keys(k).filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)))); return d > 150 || [...props].some((p) => p !== 'opacity'); })
  .map((a) => `${a.constructor.name} ${(a as CSSAnimation).animationName ?? ''}`));
const running = (page: Page) => page.evaluate(() => document.getAnimations()
  .filter((a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 1)
  .map((a) => `${a.constructor.name} ${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? ''}`));

async function signInParent(page: Page) {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await expect(page.locator('[data-hero], [data-empty]').first()).toBeVisible();
}

test.describe('Stage 3: motion', () => {
  test('only transform and opacity move, on the two curves only', async ({ page }) => {
    await page.addInitScript(RECORD);
    await signInParent(page);
    await page.waitForTimeout(900);
    // Tabs, an inner screen out of a card and back, a sheet, a press.
    const tabs = page.locator('.sh-tabbar a');
    const n = await tabs.count();
    for (let i = 1; i < n; i++) { await tabs.nth(i).click(); await page.waitForTimeout(700); }
    await tabs.nth(0).click();
    await page.waitForTimeout(700);
    // An inner screen (it has a Back button). Since 1 January 2027 Home also links the Progress tab
    // (/marks) from its glance tile, and a tab has no Back, so the card is the attendance tile.
    const card = page.locator('#main .sh-page a[href="/attendance"]').first();
    if (await card.count()) {
      await card.click();
      await page.waitForTimeout(900);
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await page.waitForTimeout(900);
    }
    await page.goto('/settings/devices');
    await page.getByRole('button', { name: 'Sign out of all devices' }).click();
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const anims = await recorded(page);
    expect(Object.keys(anims).length, 'animations were seen').toBeGreaterThan(3);
    expect(judge(anims)).toEqual([]);
  });

  test('a new screen rises in, its parts arrive in order, then the delays are gone', async ({ page }) => {
    await signInParent(page);
    await page.waitForTimeout(900);
    await page.locator('.sh-tabbar a').nth(1).click();
    const during = await page.evaluate(() => {
      const p = document.querySelector('#main .sh-page')!;
      return { name: getComputedStyle(p).animationName, dir: p.getAttribute('data-dir'),
        delays: [...p.children].slice(0, 8).map((c) => getComputedStyle(c).animationDelay) };
    });
    expect(during.name).toBe('sh-page-in');
    expect(during.dir).toBe('new');
    const ms = during.delays.map((d) => Math.round(parseFloat(d) * 1000));
    expect(ms[0]).toBe(0);
    if (ms.length > 1) expect(ms[1]).toBe(50);
    for (const d of ms) expect(d).toBeLessThanOrEqual(250); // at most 6 staggered
    await expect(page.locator('#main .sh-page')).toHaveAttribute('data-entered', '', { timeout: 2000 });
    const after = await page.evaluate(() => [...document.querySelectorAll('#main .sh-page *')]
      .map((c) => getComputedStyle(c).animationDelay).filter((d) => d !== '0s'));
    expect(after, 'no delays after the entrance').toEqual([]);
    // Going back reverses it: the screen settles down instead of rising.
    await page.goBack();
    await expect(page.locator('#main .sh-page')).toHaveAttribute('data-dir', 'back');
  });

  // Checkpoint 3 (owner's final locked design): the parent's Home is the School Day Arc, with no number
  // that counts up; the parent's big number is now the average on the Progress tab (/marks).
  test('the hero number counts up once and ends on the right number', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await page.evaluate(() => {
      const w = window as unknown as { __seen: string[] };
      w.__seen = [];
      new MutationObserver(() => {
        const el = document.querySelector('[data-hero] .sh-hero-num span[aria-hidden="true"]');
        if (el) w.__seen.push(el.textContent ?? '');
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await getThrough(page);
    await page.locator('.sh-tabbar a[href="/marks"]').click();
    const num = page.locator('[data-hero] .sh-hero-num span[aria-hidden="true"]').first();
    await expect(num).toBeVisible();
    const final = await num.getAttribute('data-count');
    test.skip(final == null, 'no average for this account');
    await expect(num).toHaveText(final!, { timeout: 2000 });
    const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
    if (Number(final) > 1) expect(new Set(seen).size, 'it counted through other numbers first').toBeGreaterThan(2);
    expect(seen.map(Number).every((v) => v <= Number(final) + 1e-9), 'it never passes the number').toBe(true);
    // A second visit does not count again.
    await page.locator('.sh-tabbar a').nth(0).click();
    await page.waitForTimeout(700);
    await page.locator('.sh-tabbar a[href="/marks"]').click();
    await expect(num).toHaveText(final!);
  });

  test('a sheet slides up from the bottom and a swipe down closes it', async ({ page }) => {
    await signInParent(page);
    await page.goto('/settings/devices');
    await page.getByRole('button', { name: 'Sign out of all devices' }).click();
    const sheet = page.locator('dialog[open]');
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(500);
    const box = (await sheet.boundingBox())!;
    const vh = page.viewportSize()!.height;
    expect(Math.round(box.y + box.height), 'it sits on the bottom edge').toBe(vh);
    const anim = await sheet.evaluate((d) => getComputedStyle(d).animationName);
    expect(anim).toBe('sh-sheet-in');
    // A short drag springs back.
    const grab = page.locator('dialog[open] .sh-sheet-bar');
    const g = (await grab.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + 40, { steps: 4 });
    expect(await sheet.evaluate((d) => (d as HTMLElement).style.transform)).toBe('translateY(40px)');
    await page.mouse.up();
    await page.waitForTimeout(500);
    await expect(sheet).toBeVisible();
    expect(await sheet.evaluate((d) => (d as HTMLElement).style.transform)).toBe('');
    // A long drag closes it, without signing anyone out.
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + 260, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('dialog[open]')).toHaveCount(0, { timeout: 2000 });
    await expect(page).toHaveURL(/\/settings\/devices$/);
  });

  test('Reduce Motion on the phone, turned on while the app is open: final states, nothing moving', async ({ page }) => {
    await signInParent(page);
    await page.locator('.sh-tabbar a').nth(1).click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(100);
    expect(await running(page)).toEqual([]);
    await page.locator('.sh-tabbar a').nth(0).click();
    await page.waitForTimeout(60);
    expect(await onlyCrispFades(page)).toEqual([]); // the new screen may fade in (150 ms), nothing else
    await page.waitForTimeout(200);
    expect(await running(page)).toEqual([]);
    const opacities = await page.evaluate(() => [...document.querySelectorAll('#main .sh-page, #main .sh-page > *')].map((e) => getComputedStyle(e).opacity));
    expect(opacities.every((o) => o === '1')).toBe(true);
    // Turned off again, screens move again.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('.sh-tabbar a').nth(1).click();
    expect((await running(page)).length).toBeGreaterThan(0);
  });

  test('Settings > Reduce Motion, turned on and off: final states, nothing moving', async ({ page }) => {
    await signInParent(page);
    await page.goto('/settings');
    const sw = page.getByRole('switch', { name: /Reduce motion/ });
    await sw.click();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
    await page.waitForTimeout(100);
    expect(await running(page)).toEqual([]);
    await page.locator('.sh-tabbar a').nth(0).click();
    await page.waitForTimeout(60);
    expect(await onlyCrispFades(page)).toEqual([]); // the new screen may fade in (150 ms), nothing else
    await page.waitForTimeout(200);
    expect(await running(page)).toEqual([]);
    const num = page.locator('[data-hero] .sh-hero-num span[aria-hidden="true"]').first();
    if (await num.count()) expect(await num.textContent()).toBe(await num.getAttribute('data-count'));
    await page.goto('/settings');
    await sw.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'reduce');
    await page.locator('.sh-tabbar a').nth(0).click();
    expect((await running(page)).length).toBeGreaterThan(0);
  });

  test('in the background nothing moves; back in front it carries on', async ({ page }) => {
    await signInParent(page);
    await page.evaluate(() => {
      const s = document.createElement('div');
      s.className = 'sh-skeleton';
      s.id = 'loop-css';
      s.style.cssText = 'width:40px;height:10px';
      document.getElementById('main')!.appendChild(s);
      const w = document.createElement('div');
      w.id = 'loop-waapi';
      document.getElementById('main')!.appendChild(w);
      w.animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 1000, iterations: Infinity });
    });
    const states = () => page.evaluate(() => document.getAnimations()
      .filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest?.('#loop-css, #loop-waapi'))
      .map((a) => a.playState));
    expect((await states()).includes('running')).toBe(true);
    const hide = (hidden: boolean) => page.evaluate((h) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await hide(true);
    await expect(page.locator('html')).toHaveClass(/sh-hidden/);
    expect((await states()).filter((s) => s === 'running')).toEqual([]);
    await hide(false);
    await expect(page.locator('html')).not.toHaveClass(/sh-hidden/);
    expect((await states()).filter((s) => s === 'running').length).toBe(2);
  });

  test('a pressed row goes grey and presses to 0.97; a pressed button scales to 0.97 (master fix Checkpoint 3, replaced 0.98 and rows that did not shrink)', async ({ page }) => {
    await signInParent(page);
    await page.goto('/more');
    const row = page.locator('#main .sh-row').first();
    await expect(row).toBeVisible();
    const r = (await row.boundingBox())!;
    await page.mouse.move(r.x + 20, r.y + r.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    const pressed = await row.evaluate((e) => ({ scale: getComputedStyle(e).scale, overlay: getComputedStyle(e, '::after').opacity }));
    await page.mouse.up();
    expect(pressed).toEqual({ scale: '0.97', overlay: '1' });
    await page.goto('/settings/devices');
    // Wait for the device list: arriving after the scroll, it would push the button off the screen.
    await expect(page.getByRole('list', { name: 'Devices signed in' }).getByRole('listitem').first()).toBeVisible();
    const btn = page.getByRole('button', { name: 'Sign out of all devices' });
    await btn.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    const b = (await btn.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    expect(await btn.evaluate((e) => getComputedStyle(e).scale)).toBe('0.97');
    await page.mouse.move(2, 2);
    await page.mouse.up();
  });
});
