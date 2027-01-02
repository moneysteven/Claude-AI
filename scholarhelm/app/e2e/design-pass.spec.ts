// The app-wide design pass (owner, Wednesday 30 December 2026: "Start design pass"; the 27 December
// physical craft addendum in SPEC.md; decision 339), in the real app at iPhone size, Day and Night:
//  - one type scale: every word on the key screens of each launch role is one of the four roles
//    (Hero 44 or 36, Title 22, Body 16 or 15, Caption 13 or 12); the Home status line may be smaller
//    on a narrow phone (it shrinks to fit one line) but never above 44;
//  - "Larger text" scales the words (sizes are in rem);
//  - one press: a button pressed is at 0.97 (master fix Checkpoint 3, replaced 0.98 from decision 341);
//  - one card corner (24 px) with the thin specular rim on cards.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

// Stage 2, Checkpoint 2 (owner's all-in-one prompt, 1 January 2027) added two steps to the scale: the
// section header (11.5 px, uppercase, tracked) and the subtitle under a screen title (13.5 px).
const ROLES = new Set([44, 36, 22, 16, 15, 13.5, 13, 12, 11.5]);
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
test.describe.configure({ timeout: 180_000 });

async function ready(page: Page, p: string) {
  await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, p, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(600);
}
async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: 'reduce' });
  await ctx.route(/tiles\.openfreemap\.org|\.pbf(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  return { ctx, page: await ctx.newPage() };
}
/** Every visible piece of text on the screen whose size is not one of the four roles. */
async function offScale(page: Page): Promise<string[]> {
  return page.evaluate((roles) => {
    const out: string[] = [];
    let checked = 0;
    for (const el of document.querySelectorAll<HTMLElement>('#main *, [data-shell] header *, .sh-tabbar *')) {
      if (!el.getClientRects().length) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!own || el.closest('.sr-only, svg, [aria-hidden="true"], .maplibregl-map, .sh-lm-map')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const size = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10;
      if (el.closest('.sh-day-head')) { if (size > 44) out.push(`${size}px status line`); continue; }
      checked++;
      if (!roles.includes(size)) out.push(`${size}px "${el.textContent!.trim().slice(0, 30)}" (${el.className || el.tagName})`);
    }
    if (checked < 8) out.push(`only ${checked} pieces of text were checked`);
    return [...new Set(out)];
  }, [...ROLES]);
}

const ACCOUNTS: { email: string; routes: string[] }[] = [
  { email: 'demo.parent@demohigh.example', routes: ['/today', '/progress', '/bus', '/settings', '/notices', '/notes', '/attendance', '/fees'] },
  { email: DEMO_STUDENT, routes: ['/today', '/homework', '/timetable', '/progress'] },
  { email: 'demo.teacher@demohigh.example', routes: ['/today', '/register', '/classes', '/messages'] },
  { email: 'demo.admin@demohigh.example', routes: ['/today', '/people', '/school-settings', '/alerts'] },
];

for (const scheme of ['light', 'dark'] as const) {
  for (const a of ACCOUNTS) {
    test(`one type scale on ${a.email}'s screens (${scheme})`, async ({ browser }) => {
      const { ctx, page } = await phone(browser, scheme);
      await signInWithEmail(page, a.email);
      await getThrough(page);
      const faults: string[] = [];
      for (const route of a.routes) {
        await page.goto(route);
        await ready(page, route);
        for (const f of await offScale(page)) faults.push(`${route}: ${f}`);
      }
      expect(faults).toEqual([]);
      await ctx.close();
    });
  }
}

test('Larger text scales the type, a pressed button is at 0.97, cards have one corner and a specular rim', async ({ browser }) => {
  const { ctx, page } = await phone(browser, 'light');
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await page.goto('/notices');
  await ready(page, '/notices');
  const title = page.locator('#page-title');
  expect(await title.evaluate((e) => getComputedStyle(e).fontSize)).toBe('22px');
  const card = page.locator('#main .sh-card.bg-white').first();
  const look = await card.evaluate((e) => { const s = getComputedStyle(e); return { r: s.borderTopLeftRadius, rim: s.borderTopColor }; });
  expect(look).toEqual({ r: '24px', rim: 'rgba(255, 255, 255, 0.88)' }); // immersive Checkpoint 1: the owner's --rim (was 0.75)
  await page.evaluate(() => document.documentElement.setAttribute('data-text', 'large'));
  expect(await title.evaluate((e) => getComputedStyle(e).fontSize)).toBe('27.5px');
  await page.evaluate(() => document.documentElement.removeAttribute('data-text'));
  await page.goto('/settings/devices');
  await expect(page.getByRole('list', { name: 'Devices signed in' }).getByRole('listitem').first()).toBeVisible();
  const btn = page.getByRole('button', { name: 'Sign out of all devices' });
  await btn.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const box = (await btn.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  expect(await btn.evaluate((e) => getComputedStyle(e).scale)).toBe('0.97');
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await ctx.close();
});
