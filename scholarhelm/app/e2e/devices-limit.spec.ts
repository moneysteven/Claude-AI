// "Devices signed in" lists at most the 50 most recent devices (29 December 2026). The limit
// itself is checked in the database tests (39_devices_limit); here, the note the screen shows.
import { test, expect } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const row = (i: number, mine = false) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, user_agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
  signed_in_at: '2026-12-01T12:00:00Z', last_used_at: '2026-12-29T12:00:00Z', this_device: mine, unlock: false,
});

for (const [n, shown] of [[50, true], [3, false]] as const) {
  test(`devices › ${n} devices: the "50 most recent" note is ${shown ? 'shown' : 'not shown'}`, async ({ page }) => {
    await page.route('**/rest/v1/rpc/my_devices*', (r) => r.fulfill({ json: Array.from({ length: n }, (_, i) => row(i + 1, i === 0)) }));
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/settings/devices');
    await expect(page.getByRole('list', { name: 'Devices signed in' }).getByRole('listitem')).toHaveCount(n);
    if (shown) await expect(page.locator('[data-devices-limit]')).toHaveText('Showing your 50 most recent devices. Sign out of all devices covers every one.');
    else await expect(page.locator('[data-devices-limit]')).toHaveCount(0);
  });
}
