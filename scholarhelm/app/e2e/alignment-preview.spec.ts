// The alignment pass in the preview file (docs/design/ScholarHelm-JA-demo.html, layer v45; owner, Thursday 31
// December 2026): "Add a visual test that screenshots iPhone (390x844), small Android (360x740) and desktop
// (1440x900) for all 4 roles and fails if any avatar, icon or pill content is more than 1 px off centre."
// No server needed. For each role and size it opens every tab of the role and Settings, takes a picture
// (attached to the test results; ALIGN_SPEC_SHOTS=1 also keeps them in test-results/alignment), and measures
// with e2e/align-measure.ts (the method is written out there):
//  1. every initials avatar (the top bar's account button, the child pill, Settings, lists): letters in
//     the exact middle of the circle;
//  2. every icon or number in a circle or tile (school building, tab bar icons, quick actions, badges and
//     counts, the grade ring number, checkmarks, toggle knobs, close buttons): in the exact middle;
//  3. every pill and chip: icon and text vertically centred, equal room left and right, 8 px from an icon
//     to its text (the "ScholarHelm JA" cap pill keeps its locked 6 px and 12 px sides, decision 352, and
//     is checked by cap-mark-preview.spec.ts); the family Home's header pills equal height on one centre
//     line, and the top bar's controls on one centre line;
//  4. the "Demo data – not real" pill centred across the screen.
// Anything more than 1 px off fails, with the thing named.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { alignAudit, fontOverride, type PillTarget, type RowTarget, type Target } from './align-measure';

// ALIGN_FONT="DejaVu Sans" runs the same checks with every screen in another installed font, to show the
// centring does not depend on one font's measurements (the trims use each font's own capital height).
const FONT = process.env.ALIGN_FONT;

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const KEEP = process.env.ALIGN_SPEC_SHOTS === '1';
const shots = path.resolve(import.meta.dirname, '../test-results/alignment');
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };
const SIZES = { iphone: [390, 844], 'small-android': [360, 740], desktop: [1440, 900] } as const;
type Size = keyof typeof SIZES;
// A Wednesday in Term 2, so every Home shows a school day (the day pill, the register, the lesson).
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00';

const AVATARS = '.v27-av, .v29-av, .avatar, .v12-av, .set-av, .role-btn.me-btn:not(.gear)';
export const PREVIEW_CENTRES: Target[] = [
  { name: 'initials avatar', sel: AVATARS, content: 'text' },
  { name: 'school building', sel: '.v36-badge, .v27-crest, .lv-crest', content: 'icon' },
  { name: 'icon in a circle or tile', sel: '.ico, .tile-ico, .tool-ico, .v13-qc, .v13-tic, .v36-hw-icon, .icon-btn, .v28-ctl, .role-btn.me-btn.gear, .note-btn, .v43-helm-icon, .z-back', content: 'icon' },
  { name: 'checkmark', sel: '.v13-done, .radio', content: 'icon' },
  { name: 'tab bar icon over its label', sel: '#tabbar .tab', content: 'icon', axes: 'x' },
  { name: 'tab bar label', sel: '#tabbar .tab', content: { text: ':scope > span' }, axes: 'x' },
  { name: 'badge or count', sel: '.badge, .v13-count, .note-btn > i', content: 'text' },
  { name: 'grade ring number', sel: '.v29-hero', box: '.v29-ring', content: { text: '.v29-centre' } },
  { name: 'toggle knob', sel: 'input.switch', content: { pseudo: '::after' }, axes: 'y' },
  { name: '"Demo data – not real" pill across the screen', sel: '#navbar .nav-right:has(.demo-pill)', content: { child: '.demo-pill' }, axes: 'x' },
];
export const PREVIEW_PILLS: PillTarget[] = [
  { name: 'header pill', sel: '.v27-top' },
  { name: 'Helm AI pill', sel: '#v37-fab.v43-helm-pill:not(.v43-helm-icon)' },
  { name: 'child switcher pill', sel: '.v13-switch' },
  { name: '"Demo data – not real" pill', sel: '.demo-pill' },
  { name: 'chip', sel: 'button.chip' },
  { name: 'day pill', sel: '.v27-pill' },
  { name: 'tag', sel: '.v28-tag, .v13-now' },
];
export const PREVIEW_ROWS: RowTarget[] = [
  { name: 'family Home header pills', sels: ['.v27-top.v27-school', '.v27-headrow #v37-fab', '.v27-top.v27-kid'], equalHeight: true },
  { name: 'top bar', sels: ['#navbar .me-btn', '#navbar .v36-badge', '#navbar .nav-school', '#navbar #v37-fab', '#navbar .note-btn'] },
];

async function open(browser: Browser, role: Role, size: Size) {
  const [width, height] = SIZES[size];
  const mobile = width < 800;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: 'light', reducedMotion: 'reduce' });
  if (FONT) await ctx.addInitScript(fontOverride, FONT);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(SCHOOL_DAY));
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(900);
  return { ctx, page };
}
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };

test.describe.configure({ timeout: 240_000 });

for (const role of Object.keys(ROLE_INDEX) as Role[]) {
  test(`preview alignment: every avatar, icon and pill within 1 px of centre (${role}, iPhone, small Android, desktop)`, async ({ browser }) => {
    const problems: string[] = [];
    let measured = 0;
    for (const size of Object.keys(SIZES) as Size[]) {
      const { ctx, page } = await open(browser, role, size);
      const tabs = [...new Set([...(await page.$$eval('#tabbar [data-tab]', (a) => a.map((x) => (x as HTMLElement).dataset.tab!))), 'settings'])];
      for (const tab of tabs) {
        await go(page, tab);
        const pic = await page.screenshot();
        await test.info().attach(`${role}-${size}-${tab}.png`, { body: pic, contentType: 'image/png' });
        if (KEEP) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/preview-${role}-${size}-${tab}.png` }); }
        const a = await page.evaluate(alignAudit, { targets: PREVIEW_CENTRES, pills: PREVIEW_PILLS, rows: PREVIEW_ROWS, tol: 1 });
        measured += a.centres + a.pills + a.rows;
        for (const m of a.misses) problems.push(`${size} #${tab} · ${m.name}: ${m.detail}`);
      }
      await ctx.close();
    }
    expect(measured, 'something was measured').toBeGreaterThan(20);
    expect(problems, problems.join('\n')).toEqual([]);
  });
}
