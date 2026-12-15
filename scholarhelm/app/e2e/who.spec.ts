import { expect, test } from '@playwright/test';
import { chooseRole } from './helpers';
test('first screen is only "Who are you?"', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Continue with/ })).toHaveCount(0);
  await expect(page.getByText(/Text Me a Code|Try the demo/)).toHaveCount(0);
  await page.screenshot({ path: '/tmp/claude-0/s/563647900979/scratchpad/app-who.png' });
  await chooseRole(page, 'Parent');
  // Apple and Google stay hidden until switched on (owner decision 19, step 2b).
  await expect(page.getByRole('button', { name: 'Continue with Email' })).toBeVisible();
  await page.screenshot({ path: '/tmp/claude-0/s/563647900979/scratchpad/app-parent.png' });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue with Email' })).toBeVisible();
  await page.getByRole('button', { name: 'Change role' }).click();
  await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
});
