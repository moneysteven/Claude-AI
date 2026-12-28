// Scale audit (28 December 2026): the morning rush. Saving a whole class's
// register is ONE request, and with no signal the save is kept on the
// phone, shown as "Not saved yet", and sent by itself when the signal is
// back. (The demo 7A class is smaller than 40 pupils; the 40-pupil save is
// checked in the database by pgTAP test 35 and in the unit test
// src/lib/registerSave.test.ts.) Kemar is left alone: attendance.spec.ts
// uses him.
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

function countSaves(page: Page) {
  const seen = { n: 0 };
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('/rest/v1/rpc/submit_register')) seen.n += 1;
  });
  return seen;
}

const others = (page: Page) => page.locator('[role="radiogroup"][aria-label^="Mark for"]:not([aria-label*="Kemar"])');

async function openRegister(page: Page) {
  await page.goto('/register');
  await page.getByRole('link', { name: /7A/ }).click();
  await expect(page.locator('[data-shell] #page-title')).toHaveText('Register 7A');
  await expect(others(page).first()).toBeVisible();
}

test.describe.serial('register save in the morning rush', () => {
  test('the whole class is saved with one request', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await openRegister(page);
    const pupils = await others(page).count();
    expect(pupils).toBeGreaterThan(3);
    const saves = countSaves(page);
    await others(page).nth(0).getByRole('radio', { name: 'Absent' }).click();
    await others(page).nth(1).getByRole('radio', { name: 'Late' }).click();
    await others(page).nth(2).getByRole('radio', { name: 'Absent' }).click();
    await page.getByRole('button', { name: /Save (register|changes)/ }).click();
    await expect(page.getByText('Register saved')).toBeVisible();
    expect(saves.n).toBe(1);
  });

  test('with no signal the save waits, says so, and goes when the signal is back', async ({ page, context }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await openRegister(page);
    const saves = countSaves(page);
    await context.setOffline(true);
    await others(page).nth(0).getByRole('radio', { name: 'Present' }).click();
    await others(page).nth(1).getByRole('radio', { name: 'Present' }).click();
    await others(page).nth(2).getByRole('radio', { name: 'Present' }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    const waiting = page.getByRole('status').filter({ hasText: 'Not saved yet' });
    await expect(waiting).toBeVisible();
    await expect(waiting).toContainText("Will retry when you're back online");
    await expect(page.getByText('Register saved')).toHaveCount(0);
    expect(saves.n).toBe(0);
    await context.setOffline(false);
    await expect(page.getByText('Register saved')).toBeVisible({ timeout: 15_000 });
    await expect(waiting).toHaveCount(0);
    expect(saves.n).toBe(1);
    // The server has the new marks.
    await page.reload();
    await expect(others(page).first()).toBeVisible();
    for (const i of [0, 1, 2]) await expect(others(page).nth(i).getByRole('radio', { name: 'Present' })).toBeChecked();
  });
});
