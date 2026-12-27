// The school bus. Checkpoint 4 (Sunday 27 December 2026): the Bus Driver role
// was removed (hardware GPS trackers replace drivers), so the driver's roster
// test and the old "map of the school until trackers are fitted" test were
// replaced. The Live Map itself is tested in ck4-live-map.spec.ts.
import { expect, test } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

test.describe('school bus', () => {
  test('a student opens the Live Map from Me', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /School bus/ }).click();
    await expect(page.locator('[data-live-map]')).toBeVisible();
    await expect(page.getByTestId('lm-credits')).toContainText('OpenStreetMap');
  });

  test('the old driver roster is gone', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/roster');
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Page not found');
  });
});
