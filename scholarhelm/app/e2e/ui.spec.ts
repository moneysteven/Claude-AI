// Small layout rules that the check script also covers, kept as their own
// named tests so a fix can never quietly come undone.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB_URL = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

test.describe('ui', () => {
  test('report button 44px', async ({ page }) => {
    // The demo conversation the check script uses (one message from the teacher).
    const fx = spawnSync('psql', ['-X', '-q', DB_URL, '-f', path.join(import.meta.dirname, 'fixtures/audit-extra.sql')], { encoding: 'utf8' });
    expect(fx.status, fx.stderr).toBe(0);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/messages');
    await page.getByRole('link', { name: /Homework question \(DEMO check\)/ }).click();
    const report = page.getByRole('button', { name: 'Report' }).first();
    await expect(report).toBeVisible();
    // V20: the screen grows out of the row it was opened from; measure once it has settled.
    await expect(page.locator('.sh-z-layer')).toHaveCount(0);
    const box = await report.boundingBox();
    expect(box, 'Report button has no size').not.toBeNull();
    expect(box!.height, `Report button is ${box!.height}px tall`).toBeGreaterThanOrEqual(44);
    expect(box!.width, `Report button is ${box!.width}px wide`).toBeGreaterThanOrEqual(44);
  });
});
