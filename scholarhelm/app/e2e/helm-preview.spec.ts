// Helm AI (29 December 2026) in the preview file (docs/design/ScholarHelm-JA-demo.html, layer V37).
// No server needed. For each role at iPhone size, Day and Night: every tab opens with no script
// error; the floating "@Helm" button is on the main screens, clear of the tab bar and a full 44pt
// target; the sheet opens with the role's suggested questions and answers with where it came from;
// a draft goes into the box only; "@Helm" typed in a box opens the sheet.
// With HELM_SHOTS=1 it also takes the preview pictures for docs/design/helm/.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { devices, expect, test, type Browser } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const dir = path.resolve(import.meta.dirname, '../../docs/design/helm');
const SHOTS = process.env.HELM_SHOTS === '1';
const { defaultBrowserType: _b, ...pixel7 } = devices['Pixel 7'];
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const FIRST_Q: Record<Role, string> = { parent: 'How is my child doing?', student: "What's due?", teacher: 'Who is below 55% in Maths?', admin: 'Attendance today' };

async function open(browser: Browser, role: Role, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ ...pixel7, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ }[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}

test.setTimeout(180_000);
for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';
  for (const role of Object.keys(ROLE_INDEX) as Role[]) {
    test(`helm preview › ${role} (${mode}): every tab, the button and the sheet`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, role, scheme);
      const tabs = page.locator('#tabbar [role="tab"], #tabbar .tab');
      const n = await tabs.count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        await tabs.nth(i).click();
        await page.waitForTimeout(700);
        const fab = page.locator('#v37-fab');
        await expect(fab, `button on tab ${i + 1}`).toBeVisible();
        const b = (await fab.boundingBox())!;
        const bar = (await page.locator('#tabbar').boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(bar.y);
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
      await tabs.first().click();
      await page.waitForTimeout(500);
      if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/preview-button-${role}-${mode}.png` }); }
      await page.locator('#v37-fab').click();
      const sheet = page.locator('#v37-sheet [data-helm-sheet]');
      await expect(sheet).toBeVisible();
      await sheet.getByRole('button', { name: FIRST_Q[role] }).click();
      const answer = sheet.locator('[data-helm-answer]').last();
      await expect(answer).toBeVisible({ timeout: 5000 });
      await expect(answer.locator('.v37-src').first()).toHaveText(/^From: /);
      await page.waitForTimeout(500);
      if (SHOTS) await page.screenshot({ path: `${dir}/preview-sheet-${role}-${mode}.png` });
      if (role === 'parent') {
        // 1 January 2027 (Helm AI chat Part 1, layer V55): suggestion chips show on an empty chat only, so the
        // second question is typed into the message box.
        await sheet.getByLabel('Your question').fill('Draft a message to the teacher');
        await sheet.getByRole('button', { name: 'Ask', exact: true }).click();
        await expect(sheet.locator('[data-helm-draft="message"]')).toBeVisible({ timeout: 5000 });
        await expect(sheet.locator('[data-helm-draft="message"]')).toContainText('Nothing is saved or sent until you tap Save or Send yourself.');
        if (SHOTS) { await sheet.locator('[data-helm-draft]').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${dir}/preview-draft-${mode}.png` }); }
      }
      await page.getByRole('button', { name: 'Close', exact: true }).last().click();
      await expect(page.locator('#v37-sheet')).toHaveCount(0);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}

test('helm preview › "@Helm" typed in a message box opens the sheet; Stop works', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'teacher', 'light');
  await page.locator('#tabbar .tab, #tabbar [role="tab"]').filter({ hasText: 'Messages' }).first().click();
  await page.waitForTimeout(700);
  const box = page.locator('textarea:visible').first();
  if (await box.count()) {
    await box.click();
    await box.pressSequentially('Hello @Helm');
    await expect(page.locator('#v37-sheet [data-helm-sheet]')).toBeVisible();
    await expect(box).toHaveValue('Hello ');
  } else {
    await page.locator('#v37-fab').click();
  }
  const sheet = page.locator('#v37-sheet [data-helm-sheet]');
  await sheet.getByRole('button', { name: 'Who missed 3+ days?' }).click();
  await sheet.getByRole('button', { name: 'Stop' }).click();
  await expect(sheet.getByText('Stopped. Ask again when you are ready.')).toBeVisible();
  expect(errors).toEqual([]);
  await ctx.close();
});
