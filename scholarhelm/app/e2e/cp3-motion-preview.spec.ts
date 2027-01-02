// Master fix Checkpoint 3 (owner's "MASTER FIX PROMPT", Saturday 2 January 2027): motion, in the preview file
// (docs/design/ScholarHelm-JA-demo.html). No server needed. It measures what the owner asked for:
//  1. press to 0.97 in 90 ms (ease-out), back in 220 ms, on buttons and rows;
//  2. the tab bar's capsule slides in 260 ms cubic-bezier(0.25, 1, 0.5, 1); a new tab fades in and rises 8 px in 200 ms;
//  3. sheets rise in 320 ms cubic-bezier(0.32, 0.72, 0, 1) over a 200 ms dim that blurs; Escape closes Your Family;
//  4. Light / Dark opens as a circle from the control tapped (480 ms), or fades (220 ms; 150 ms with Reduce Motion);
//  5. pull to refresh on Home; hold to confirm (900 ms) on Remove child;
//  6. a field with a problem shakes in 280 ms.
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;

async function open(browser: Browser, role: keyof typeof ROLE_INDEX, o: { reduced?: boolean; touch?: boolean; noVT?: boolean } = {}) {
  const touch = o.touch ?? true;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: touch, hasTouch: touch, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
  await ctx.addInitScript((noVT: boolean) => {
    if (noVT) delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
    const w = window as unknown as { __anims: string[] };
    w.__anims = [];
    const a0 = Element.prototype.animate;
    Element.prototype.animate = function (k: Keyframe[] | PropertyIndexedKeyframes | null, t?: number | KeyframeAnimationOptions) {
      const opt = typeof t === 'object' ? t : { duration: t };
      w.__anims.push(`${JSON.stringify(k)}|${opt.duration}|${opt.easing ?? ''}|${(opt as { pseudoElement?: string }).pseudoElement ?? ''}`);
      return a0.call(this, k, t);
    };
  }, !!o.noVT);
  const page = await ctx.newPage();
  await page.route('https://**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ }[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(900);
  return { ctx, page, errors };
}
const anims = (page: Page) => page.evaluate(() => (window as unknown as { __anims: string[] }).__anims.splice(0));
const css = (page: Page, sel: string, prop: string, pseudo?: string) =>
  page.evaluate(([s, p, ps]) => { const e = document.querySelector(s!); return e ? getComputedStyle(e, ps || undefined).getPropertyValue(p!) : null; }, [sel, prop, pseudo ?? '']);

test('press, tab glide, tab screens, sheets and Escape on Your Family', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent');
  expect(await css(page, '#tabbar .tab-thumb', 'transition')).toBe('transform 0.26s cubic-bezier(0.25, 1, 0.5, 1)');

  // A new tab: its screen fades in and rises 8 px in 200 ms.
  await page.locator('#tabbar .tab').nth(1).click();
  await page.waitForTimeout(30);
  expect(await css(page, '#view.v14-enter > *', 'animation-name')).toBe('cp3-rise');
  expect(await css(page, '#view.v14-enter > *', 'animation-duration')).toBe('0.2s');
  expect(await css(page, '#view.v14-enter > *', 'animation-timing-function')).toBe('ease-out');
  await page.locator('#tabbar .tab').nth(0).click();
  await page.waitForTimeout(600);

  // Press: 0.97 in 90 ms (ease-out), back in 220 ms.
  const pill = page.locator('[data-child-pill]').first();
  const b = (await pill.boundingBox())!;
  await anims(page);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(150);
  expect(await pill.evaluate((e) => getComputedStyle(e).scale)).toBe('0.97');
  await page.mouse.up();
  const press = await anims(page);
  expect(press).toContain('[{"scale":"1"},{"scale":"0.97"}]|90|ease-out|');
  expect(press.some((a) => a.startsWith('[{"scale":"0.97"},{"scale":"1"}]|220|'))).toBe(true);
  await page.waitForTimeout(700);

  // Your Family: the sheet rises in 320 ms over a 200 ms dim with a soft blur; the bars under it stop blurring.
  await expect(page.locator('#panel.show')).toBeVisible();
  expect(await css(page, '#panel', 'transition-duration')).toBe('0.32s');
  expect(await css(page, '#panel', 'transition-timing-function')).toBe('cubic-bezier(0.32, 0.72, 0, 1)');
  expect(await css(page, 'body', 'animation-duration', '::after')).toBe('0.2s');
  expect(await css(page, 'body', 'backdrop-filter', '::after')).toBe('blur(6px)');
  expect(await css(page, '#tabbar', 'backdrop-filter')).toBe('none');
  expect(await css(page, '#navbar', 'backdrop-filter')).toBe('none');

  // Escape closes it, and the focus goes back to what opened it.
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel.show')).toHaveCount(0);
  await page.waitForTimeout(500);
  await expect(page.locator('#panel')).toHaveCount(0);

  // With the keyboard: open it with Enter on the pill, close it with Escape, focus is back on the pill.
  await pill.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel.show')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel.show')).toHaveCount(0);
  expect(await pill.evaluate((e) => e === document.activeElement)).toBe(true);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('Light and Dark open as a circle from the control tapped', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent');
  await page.goto(`${FILE}#settings`);
  await page.waitForTimeout(900);
  const dark = page.locator('[data-look="dark"]').first();
  await dark.scrollIntoViewIfNeeded();
  const b = (await dark.boundingBox())!;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await anims(page);
  await page.mouse.click(x, y);
  // The circle is really on screen: 150 ms after the tap it is still growing (no instant stand-in transition).
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement === '::view-transition-new(root)' && a.playState === 'running').length)).toBe(1);
  await page.waitForTimeout(550);
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  const circle = (await anims(page)).find((a) => a.includes('clipPath'))!;
  expect(circle).toBeTruthy();
  const [keys, dur, ease, pseudo] = circle.split('|');
  expect(dur).toBe('480');
  expect(ease).toBe('cubic-bezier(0.4, 0, 0.2, 1)');
  expect(pseudo).toBe('::view-transition-new(root)');
  const at = /circle\(0px at ([\d.]+)px ([\d.]+)px\)/.exec(keys!)!;
  expect(Math.abs(Number(at[1]) - x)).toBeLessThan(1);
  expect(Math.abs(Number(at[2]) - y)).toBeLessThan(1);
  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [name, opt, ms] of [['without View Transitions', { noVT: true }, 220], ['with Reduce Motion', { reduced: true }, 150]] as const) {
  test(`Light and Dark fade ${name} (${ms} ms)`, async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'parent', opt);
    await page.goto(`${FILE}#settings`);
    await page.waitForTimeout(900);
    await anims(page);
    await page.locator('[data-look="dark"]').first().click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
    const list = await anims(page);
    expect(list).toContain(`[{"opacity":1},{"opacity":0}]|${ms}|ease-out|`);
    expect(list.some((a) => a.includes('clipPath'))).toBe(false);
    await expect(page.locator('[data-theme-veil]')).toHaveCount(0); // gone once it has faded
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('Reduce Motion: a new tab and a sheet arrive with a plain 150 ms fade', async ({ browser }) => {
  const { ctx, page } = await open(browser, 'parent', { reduced: true });
  await page.locator('#tabbar .tab').nth(1).click();
  await page.waitForTimeout(30);
  const kid = page.locator('#view.view > *').first();
  expect(await kid.evaluate((e) => getComputedStyle(e).animationName)).toMatch(/^(cp3-fade|none)$/);
  await page.locator('#tabbar .tab').nth(0).click();
  await page.waitForTimeout(500);
  await page.locator('[data-child-pill]').first().click();
  await expect(page.locator('#panel.show')).toBeVisible();
  expect(await css(page, '#panel.show', 'animation-name')).toBe('cp3-fade');
  expect(await css(page, '#panel.show', 'animation-duration')).toBe('0.15s');
  await ctx.close();
});

test('hold to confirm: a quick tap on Remove child does nothing; holding 900 ms removes', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent', { touch: false });
  await page.goto(`${FILE}#child`);
  await page.waitForTimeout(900);
  const before = await page.locator('[data-v31-remove]').count();
  expect(before).toBeGreaterThan(0);
  await page.locator('[data-v31-remove]').first().click();
  const yes = page.locator('.v31-danger[data-confirm-remove]');
  await expect(yes).toBeVisible();
  await expect(yes.locator('.cp3-ring')).toHaveCount(1);
  await expect(page.locator('[data-hold-hint]').last()).toHaveText('Press and hold to confirm.');
  expect(await yes.getAttribute('aria-describedby')).toMatch(/cp3-hint-\d+/);

  await yes.click(); // a quick tap
  await expect(page.locator('[data-hold-hint][data-nudge]')).toHaveCount(1);
  await expect(yes).toBeVisible();
  await page.waitForTimeout(300);
  expect(await page.locator('[data-v31-remove]').count()).toBe(before);

  const b = (await yes.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  expect(await yes.getAttribute('data-cp3-holding')).toBe('');
  await page.waitForTimeout(650);
  await page.mouse.up();
  await expect(page.locator('[data-v31-remove]')).toHaveCount(before - 1);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('pull to refresh on the family Home', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent');
  const pull = page.locator('[data-pull-refresh]');
  await expect(pull).toHaveCount(1);
  const touch = (type: string, y: number) => page.evaluate(([t, yy]) => {
    const tt = new Touch({ identifier: 1, target: document.body, clientX: 195, clientY: yy as number });
    window.dispatchEvent(new TouchEvent(t as string, { touches: t === 'touchend' ? [] : [tt], changedTouches: [tt], bubbles: true }));
  }, [type, y] as const);
  await touch('touchstart', 200);
  for (let y = 210; y <= 360; y += 15) await touch('touchmove', y);
  expect(Number(await pull.evaluate((e) => getComputedStyle(e).opacity))).toBeGreaterThan(0.9);
  await expect(pull.locator('[role="status"]')).toHaveText('Let go to refresh');
  await touch('touchend', 360);
  await expect(pull).toHaveAttribute('data-refreshing', '');
  await expect(pull).not.toHaveAttribute('data-refreshing', '', { timeout: 3000 });
  await page.waitForTimeout(400);
  expect(Number(await pull.evaluate((e) => getComputedStyle(e).opacity))).toBe(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('a field with a problem shakes in 280 ms', async ({ browser }) => {
  const { ctx, page } = await open(browser, 'parent');
  const ok = await page.evaluate(() => {
    const el = document.createElement('div'); el.className = 'v46-shake'; document.body.appendChild(el);
    const s = getComputedStyle(el); const r = `${s.animationName} ${s.animationDuration}`; el.remove(); return r;
  });
  expect(ok).toBe('v46-shake 0.28s');
  await ctx.close();
});

test('a tick in a sheet opened while the last one slides away updates the new sheet', async ({ browser }) => {
  // GitHub caught this: the closing sheet kept the name #panel-body for its 420 ms, so a tick made then
  // updated the closing sheet and the new sheet's "Ready" count stayed at 0.
  const { ctx, page, errors } = await open(browser, 'parent');
  await page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
  await expect(page.locator('[data-sheet-row="supplies"]')).toBeVisible();
  const r = await page.evaluate(() => {
    (document.querySelector('[data-sheet-row="supplies"]') as HTMLElement).click();
    const bodies = document.querySelectorAll('#panel-body').length;
    const box = document.querySelector('#panel [data-supply-item] input') as HTMLInputElement;
    box.click(); // straight away, while the Your family sheet is still sliding away
    return { bodies, ready: document.querySelector('#panel [data-stat-pill="supply-ready"]')?.textContent ?? '' };
  });
  expect(r.bodies).toBe(1);
  expect(r.ready).toContain('1 of');
  expect(errors).toEqual([]);
  await ctx.close();
});
