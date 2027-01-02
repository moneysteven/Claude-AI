// V20 (owner, December 2026): "when you click the parent and you click back,
// it doesn't just go back automatically. When it goes back, it shows where I
// was coming from ... I need a back button for all [screens]."
// - A card opens its screen by growing out of it; the round back button shows;
//   back shrinks the screen into the card; nothing is left on top afterwards.
// - With Reduce Motion (the phone's or the app's own setting) nothing moves.
// - Every inner screen each role can open has the back button, and it works;
//   the tabs themselves have none. Fake demo accounts only; nothing is changed.
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';

const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true });
const title = (page: Page) => page.locator('[data-shell] #page-title');

/** Counts the moving layers that ever appear (a MutationObserver set up in the page). */
async function watchLayers(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __layers: number; __obs?: MutationObserver };
    w.__layers = 0;
    w.__obs?.disconnect();
    w.__obs = new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.classList.contains('sh-z-layer')) w.__layers += 1;
    });
    w.__obs.observe(document.body, { childList: true, subtree: true });
  });
}
const layersSeen = (page: Page) => page.evaluate(() => (window as unknown as { __layers: number }).__layers);

/** Nothing of the movement is left: no layer, no clip, no lock on taps, no sideways scroll. */
async function settled(page: Page) {
  await expect(page.locator('.sh-z-layer')).toHaveCount(0, { timeout: 3000 });
  const state = await page.evaluate(() => ({
    zooming: document.documentElement.hasAttribute('data-zooming'),
    clip: (document.querySelector('#main .sh-page') as HTMLElement | null)?.style.clipPath ?? '',
    wide: document.documentElement.scrollWidth > window.innerWidth + 1,
    // The middle of the screen is the page itself, not something on top of it.
    hit: (() => { const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!el && !el.closest('.sh-z-layer'); })(),
  }));
  expect(state).toEqual({ zooming: false, clip: '', wide: false, hit: true });
}

test.describe('V20: open from the card, close back into it', () => {
  test('parent: a row on a tab grows into its screen and back shrinks it into the row', async ({ page }) => {
    // Checkpoint 3 (owner's final locked design): the parent's Home has no cards that open inner screens
    // (its note card and bus strip open the Notes and Map tabs), so this runs from the Notes tab's rows.
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/notes');
    await expect(page).toHaveURL(/\/notes$/);
    await expect(title(page)).toBeVisible();
    await expect(back(page)).toHaveCount(0); // a tab has no back button
    // The Notices row: it opens an inner screen.
    const card = page.locator('#main .sh-page a[href="/notices"]').first();
    await expect(card).toBeVisible();
    const href = await card.getAttribute('href');
    await watchLayers(page);
    await card.click();
    await expect(page).not.toHaveURL(/\/notes$/);
    expect(await layersSeen(page), 'the screen grew out of the card').toBeGreaterThan(0);
    await expect(back(page)).toBeVisible();
    await settled(page);

    // Back: the screen shrinks into the row on Notes.
    await watchLayers(page);
    await back(page).click();
    await expect(page).toHaveURL(/\/notes$/);
    expect(await layersSeen(page), 'the screen shrank back into the card').toBeGreaterThan(0);
    await settled(page);
    await expect(back(page)).toHaveCount(0);
    await expect(page.locator(`#main .sh-page a[href="${href}"]`).first()).toBeInViewport();

    // The browser's own back closes the same way.
    await card.click();
    await expect(back(page)).toBeVisible();
    await settled(page);
    await watchLayers(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/notes$/);
    expect(await layersSeen(page)).toBeGreaterThan(0);
    await settled(page);
  });

  test('Reduce Motion (the phone): no movement, the back button stays', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/notes'); // Checkpoint 3: rows that open inner screens are on Notes, not Home
    await expect(title(page)).toBeVisible();
    await watchLayers(page);
    await page.locator('#main .sh-page a[href="/notices"]').first().click();
    await expect(back(page)).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL(/\/notes$/);
    expect(await layersSeen(page)).toBe(0);
    await settled(page);
  });

  test('Reduce Motion (Settings in the app): no movement either', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/settings');
    await page.getByRole('switch', { name: /Reduce motion/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
    await page.goto('/notes'); // Checkpoint 3: rows that open inner screens are on Notes, not Home
    await expect(title(page)).toBeVisible();
    await watchLayers(page);
    await page.locator('#main .sh-page a[href="/notices"]').first().click();
    await expect(back(page)).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL(/\/notes$/);
    expect(await layersSeen(page)).toBe(0);
    // Put it back as it was.
    await page.goto('/settings');
    await page.getByRole('switch', { name: /Reduce motion/ }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'reduce');
  });

  test('sign-in: the role card grows into the sign-in step, and back returns to "Who are you?"', async ({ page }) => {
    await page.goto('/sign-in');
    await page.evaluate(() => localStorage.removeItem('sh-signin-role'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
    await expect(back(page)).toHaveCount(0); // the first screen has none
    await watchLayers(page);
    await page.getByRole('button', { name: /^Student\b/ }).click();
    await expect(back(page)).toBeVisible();
    expect(await layersSeen(page)).toBeGreaterThan(0);
    await expect(page.locator('.sh-z-layer')).toHaveCount(0, { timeout: 3000 });
    await back(page).click();
    await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
    await expect(page.locator('.sh-z-layer')).toHaveCount(0, { timeout: 3000 });
    await expect(page.locator('[data-role-card="student"]')).toBeInViewport();
  });

  test('a sheet with only Done has the back button too', async ({ page }) => {
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    await page.goto('/timetable');
    await expect(title(page)).toBeVisible();
    // A lesson card today, or a lesson in the week view on a day with none.
    let lesson = page.locator('#main .sh-page button[data-tap]').first();
    if (!(await lesson.isVisible().catch(() => false))) {
      await page.getByRole('tab', { name: /week/i }).or(page.getByRole('button', { name: /^week$/i })).first().click();
      lesson = page.locator('#main .sh-page table button').first();
    }
    await lesson.click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });
});

// Every inner screen the role can open (no address parts to fill in), opened
// straight from its address: the back button shows, and it leads to a screen
// of the app (one step up, or the account page, or Today) with nothing left on top.
const INNER: Array<{ who: string; signIn: (p: Page) => Promise<void>; tabs: string[]; pages: string[] }> = [
  {
    who: 'parent', signIn: (p) => signInWithEmail(p, 'demo.parent@demohigh.example'),
    // Checkpoint 3: the parent's tabs are Home, Map, Progress, Notes; Attendance, Messages and More are inner screens now.
    tabs: ['/today', '/bus', '/marks', '/notes'],
    pages: ['/settings', '/settings/devices', '/settings/security', '/help', '/about', '/privacy', '/notifications', '/notices', '/timetable',
      '/attendance', '/messages', '/more', '/fees', '/welfare', '/progress', '/sba', '/study', '/merits', '/calendar', '/summary', '/slips', '/meetings', '/report', '/messages/new'],
  },
  {
    who: 'student', signIn: (p) => signInWithEmail(p, DEMO_STUDENT),
    tabs: ['/today', '/timetable', '/homework', '/notices', '/me'],
    pages: ['/settings', '/help', '/about', '/privacy', '/notifications', '/marks', '/bus', '/sba', '/study', '/merits', '/calendar', '/report', '/more'],
  },
  {
    who: 'teacher', signIn: (p) => signInWithEmail(p, 'demo.teacher@demohigh.example'),
    tabs: ['/today', '/register', '/classes', '/messages', '/more'],
    pages: ['/settings', '/help', '/notifications', '/notices', '/timetable', '/welfare', '/fees', '/progress', '/sba', '/study', '/merits',
      '/early-warning', '/calendar', '/slips', '/meetings', '/report', '/search', '/messages/new'],
  },
  {
    who: 'school admin', signIn: (p) => signInWithEmail(p, 'demo.admin@demohigh.example'),
    tabs: ['/today', '/attendance', '/people', '/alerts', '/more'],
    pages: ['/settings', '/help', '/notifications', '/register', '/notices', '/messages', '/fees', '/school-settings', '/school-settings/gate-pin', '/overview',
      '/people/invite', '/people/import', '/merits', '/early-warning', '/calendar', '/slips', '/report', '/search', '/alerts/broadcast'],
  },
];

for (const role of INNER) {
  test(`every inner screen has a working back button: ${role.who}`, async ({ page }) => {
    test.setTimeout(300_000);
    await role.signIn(page);
    await getThrough(page);
    for (const path of role.tabs) {
      await page.goto(path);
      await expect(title(page), path).toBeVisible();
      await expect(back(page), `${path} is a tab: no back button`).toHaveCount(0);
    }
    for (const path of role.pages) {
      await page.goto(path);
      await expect(title(page), path).toBeVisible();
      await expect(title(page), `${path} opens`).not.toHaveText('Page not found');
      await expect(back(page), `${path} has the back button`).toBeVisible();
      // The size it is laid out at (the button springs in, so a picture of it mid-way would be smaller).
      const box = await back(page).evaluate((b) => ({ w: (b as HTMLElement).offsetWidth, h: (b as HTMLElement).offsetHeight }));
      expect(box.w >= 44 && box.h >= 44, `${path}: 44 point tap area`).toBe(true);
      await back(page).click();
      await expect(page, `${path}: back leaves the screen`).not.toHaveURL(new RegExp(`${path}$`));
      await expect(title(page), `${path}: back lands on a screen`).toBeVisible();
      await settled(page);
    }
    // From a tab, into a page and back by the button: the last screen, not one up the address.
    await page.goto('/today');
    await expect(title(page)).toBeVisible();
    if (role.who === 'parent') { // Checkpoint 3: on the parent's Home the alerts open from the family sheet
      // GitHub once waited here for 5 minutes with no pill (2 January 2027, 04:40 in Jamaica) and kept no
      // picture: if the pill is missing, say what the screen shows instead.
      const pill = page.locator('[data-child-pill]');
      await pill.waitFor({ timeout: 30_000 }).catch(async () => {
        throw new Error(`No child pill on /today. The screen shows: ${(await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 600)}`);
      });
      await pill.click();
      await page.locator('[data-sheet-row="alerts"]').click();
    } else await page.locator('.sh-topbar a[href="/notifications"]').click();
    await expect(back(page)).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL(/\/today$/);
    await settled(page);
  });
}
