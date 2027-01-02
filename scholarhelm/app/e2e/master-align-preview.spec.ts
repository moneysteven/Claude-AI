// Master fix Checkpoint 2 (owner, Saturday 2 January 2027): "Add a Playwright test script that scans all 4 roles
// (light & dark) and computes exact bounding-box + canvas glyph ink-bounds offsets for every avatar,
// icon-in-circle/tile, pill, badge, and row accessory, and FAILS if ANY element is > 1.0 px off-centre."
// No server needed. For each role, in Day and Night, at iPhone 390 x 844, small Android 360 x 740 and desktop
// 1440 x 900, it opens every tab, Settings and (for a family) the Your family sheet, and runs:
//  - the checks in e2e/align-measure.ts (avatars, icons in circles and tiles, pills, badges, the top bar);
//  - the checks in e2e/align-master.ts (avatar letters on their real ink within 0.5 px, the gold ring,
//    row accessories, the family sheet's leading column, 44 px header controls, the quick actions centred,
//    the Home card numbers on one line).
// Anything more than 1 px off (0.5 px for avatar letters) fails, with the thing named.
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { alignAudit } from './align-measure';
import { masterAudit } from './align-master';
import { PREVIEW_CENTRES, PREVIEW_PILLS, PREVIEW_ROWS } from './align-preview-targets';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };
const SIZES = { iphone: [390, 844], 'small-android': [360, 740], desktop: [1440, 900] } as const;
type Size = keyof typeof SIZES;
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00';
const EXTRA_CENTRES = [
  { name: 'parish badge', sel: '.parish-badge', content: 'text' as const },
  { name: 'status pill', sel: '.v13-pill, .v49-pill', content: 'text' as const },
  { name: 'grade letter', sel: '.grade', content: 'text' as const },
  { name: 'day button', sel: '.v13-day', content: 'text' as const, axes: 'x' as const },
];

async function open(browser: Browser, role: Role, size: Size, scheme: 'light' | 'dark') {
  const [width, height] = SIZES[size];
  const mobile = width < 800;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: scheme, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(SCHOOL_DAY));
  await page.route('https://**', (r) => r.abort('blockedbyclient'));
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
const audit = async (page: Page) => {
  const a = await page.evaluate(alignAudit, { targets: [...PREVIEW_CENTRES, ...EXTRA_CENTRES], pills: PREVIEW_PILLS, rows: PREVIEW_ROWS, tol: 1 });
  const m = await page.evaluate(masterAudit, { tol: 1, avatarTol: 0.5 });
  return { measured: a.centres + a.pills + a.rows + m.measured, misses: [...a.misses, ...m.misses] };
};

test.describe.configure({ timeout: 420_000 });

for (const role of Object.keys(ROLE_INDEX) as Role[]) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`master alignment: nothing more than 1 px off centre (${role}, ${scheme}, iPhone, small Android, desktop)`, async ({ browser }) => {
      const problems: string[] = [];
      let measured = 0;
      for (const size of Object.keys(SIZES) as Size[]) {
        const { ctx, page } = await open(browser, role, size, scheme);
        const tabs = [...new Set([...(await page.$$eval('#tabbar [data-tab]', (a) => a.map((x) => (x as HTMLElement).dataset.tab!))), 'settings'])];
        for (const tab of tabs) {
          await go(page, tab);
          const r = await audit(page);
          measured += r.measured;
          for (const m of r.misses) problems.push(`${size} #${tab} · ${m.name}: ${m.detail}`);
        }
        if (role === 'parent' || role === 'student') {
          await go(page, (await page.$$eval('#tabbar [data-tab]', (a) => (a[0] as HTMLElement).dataset.tab!)));
          const pill = page.locator('[data-child-pill]').first();
          if (await pill.isVisible()) {
            await pill.click();
            await page.waitForTimeout(700);
            const r = await audit(page);
            measured += r.measured;
            for (const m of r.misses) problems.push(`${size} Your family · ${m.name}: ${m.detail}`);
          }
        }
        await ctx.close();
      }
      expect(measured, 'something was measured').toBeGreaterThan(40);
      expect(problems, problems.join('\n')).toEqual([]);
    });
  }
}
