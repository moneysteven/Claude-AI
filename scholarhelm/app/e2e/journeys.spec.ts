// Keyboard-only journeys (docs/PHASES.md, step 1). Every step uses only
// Tab, Shift+Tab, Enter and Space, plus typing letters into a box. No
// clicks, no arrow keys, no jumping straight to an address after the
// first page. Each step also checks that the focused control is on screen.
// Run at computer size, where most keyboard users are.
import { expect, test, type Page } from '@playwright/test';
import { noSchoolToday } from './ck3-shared';
import { PASSWORD, totp } from './helpers';

test.use({
  viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36',
});
test.setTimeout(120_000);

type Focus = { role: string; name: string; group: string; tag: string };

async function focused(page: Page): Promise<Focus | null> {
  return (await page.evaluate(`(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const label = el.labels && el.labels[0] ? el.labels[0].textContent : '';
    const name = (el.getAttribute('aria-label') || label || el.innerText || el.textContent || el.getAttribute('placeholder') || '').replace(/\\s+/g, ' ').trim();
    const g = el.closest('[role="radiogroup"], [role="tablist"]');
    return { role: el.getAttribute('role') || el.tagName.toLowerCase(), name, group: g ? g.getAttribute('aria-label') || '' : '', tag: el.tagName.toLowerCase() };
  })()`)) as Focus | null;
}

/** Presses Tab (or Shift+Tab) until the focused control matches, then checks it is on screen. */
async function tabTo(page: Page, want: { name: RegExp; role?: RegExp; group?: RegExp }, opts: { back?: boolean; max?: number } = {}) {
  const seen: string[] = [];
  for (let i = 0; i < (opts.max ?? 150); i++) {
    await page.keyboard.press(opts.back ? 'Shift+Tab' : 'Tab');
    const f = await focused(page);
    if (!f) continue;
    seen.push(`${f.role} "${f.name.slice(0, 30)}"`);
    if (want.name.test(f.name) && (!want.role || want.role.test(f.role)) && (!want.group || want.group.test(f.group))) {
      await expect(page.locator(':focus')).toBeInViewport();
      return f;
    }
  }
  throw new Error(`Tab never reached ${want.name}; went through: ${seen.slice(-40).join(', ')}`);
}

/** The screens between "Sign in" and the app, answered with the keyboard. */
async function throughGate(page: Page) {
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15_000 }).catch(() => undefined);
  const inApp = page.locator('[data-shell] #page-title');
  for (let i = 0; i < 8; i++) {
    if (await inApp.isVisible().catch(() => false)) return;
    const code = page.getByLabel(/6-digit code/i);
    const buttons: [RegExp, ReturnType<Page['getByRole']>][] = [
      [/^I have read this$/, page.getByRole('button', { name: 'I have read this' })],
      [/^Skip the guide$/, page.getByRole('button', { name: 'Skip the guide' })],
      [/^Start using the app$/, page.getByRole('button', { name: 'Start using the app' })],
      [/^Not now$/, page.getByRole('button', { name: 'Not now' })],
    ];
    const which = await Promise.race([
      inApp.waitFor({ timeout: 8000 }).then(() => -2),
      code.waitFor({ timeout: 8000 }).then(() => -1),
      ...buttons.map(([, b], n) => b.waitFor({ timeout: 8000 }).then(() => n)),
    ]).catch(() => -3);
    if (which === -2) return;
    if (which === -1) {
      await tabTo(page, { name: /6-digit code/i });
      await page.keyboard.type(totp());
      await tabTo(page, { name: /^(confirm|verify|continue)/i, role: /button/ });
      await page.keyboard.press('Enter');
      await code.waitFor({ state: 'detached', timeout: 15_000 });
    } else if (which >= 0) {
      await tabTo(page, { name: buttons[which]![0], role: /button/ });
      await page.keyboard.press('Enter');
      await buttons[which]![1].waitFor({ state: 'detached', timeout: 10_000 }).catch(() => undefined);
    }
  }
  await expect(inApp).toBeVisible();
}

async function signInWithKeyboard(page: Page, tile: RegExp, email: string) {
  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
  await tabTo(page, { name: tile, role: /button/ });
  await page.keyboard.press('Enter');
  // Step 3 ("Computer sign-in"): on a computer the email and password boxes
  // are open at once, so there is no "Continue with Email" step to Tab to.
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Email' })).toHaveCount(0);
  await tabTo(page, { name: /^Email$/, role: /input/ });
  await page.keyboard.type(email);
  await tabTo(page, { name: /^Password$/, role: /input/ });
  await page.keyboard.type(PASSWORD);
  await tabTo(page, { name: /^Sign in$/, role: /button/ });
  await page.keyboard.press('Enter');
  await throughGate(page);
}

test.describe('journeys', () => {
  test('sign in and take the register with keyboard only', async ({ page }) => {
    await signInWithKeyboard(page, /^Teacher\b/, 'demo.teacher@demohigh.example');
    // The Today card says "Take the register", or "Change the register" (step 2b; "Register taken" before) once it is saved today.
    if (noSchoolToday()) {
      // Stage 1 Checkpoint 1: on a day with no school Home has no register to take; the Register tab, then 7A.
      await tabTo(page, { name: /^Register$/, role: /^(a|link)$/ });
      await page.keyboard.press('Enter');
      // Wait for the class list to load before tabbing (a keyboard user waits for it too): on a busy machine the
      // list can still be loading while Tab goes round the whole page.
      await expect(page.locator('[data-shell] #page-title')).toHaveText(/^Register/);
      await expect(page.getByRole('link', { name: /^7A\b/ })).toBeVisible({ timeout: 15_000 });
      await tabTo(page, { name: /^7A\b/, role: /^(a|link)$/ });
    } else {
      await tabTo(page, { name: /^((take|change) the register|register taken)/i, role: /^(a|link)$/ });
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-shell] #page-title')).toHaveText(/^Register /);
    // Mark the first pupil Absent with Space, see the count change, then
    // back to Present, so the register saved is the same as before.
    const absent = await tabTo(page, { name: /^Absent$/, role: /^radio$/ });
    await page.keyboard.press('Space');
    await expect(page.getByRole('radiogroup', { name: absent.group }).getByRole('radio', { name: 'Absent' })).toHaveAttribute('aria-checked', 'true');
    await tabTo(page, { name: /^Present$/, role: /^radio$/, group: new RegExp(`^${absent.group}$`) }, { back: true, max: 3 });
    await page.keyboard.press('Space');
    await expect(page.getByRole('radiogroup', { name: absent.group }).getByRole('radio', { name: 'Present' })).toHaveAttribute('aria-checked', 'true');
    await tabTo(page, { name: /^Save (register|changes)$/, role: /button/ });
    await page.keyboard.press('Enter');
    await expect(page.getByText('Register saved')).toBeVisible();
  });

  test('parent reads marks with keyboard only', async ({ page }) => {
    await signInWithKeyboard(page, /^Parent\b/, 'demo.parent@demohigh.example');
    // Checkpoint 3: the parent's marks are the Progress tab (was More, then Marks).
    await tabTo(page, { name: /^Progress$/, role: /^(a|link)$/ });
    await page.keyboard.press('Enter');
    // Checkpoint 5: the Progress screen replaced the Marks page; its title is "Term N · Child's name".
    const title = page.locator('[data-shell] #page-title');
    await expect(title).toHaveText(/^Term \d+ · /);
    const firstName = await title.innerText();
    // The child switcher (the glass pill) with the keyboard: Arrow Down picks the next child.
    await tabTo(page, { name: /^Child$/, role: /^select$/ });
    await page.keyboard.press('ArrowDown');
    await expect(title).not.toHaveText(firstName);
    await expect(title).toHaveText(/^Term \d+ · /);
    await expect(page.getByRole('main')).toContainText(/%|\/\s*\d+|Mark|Grade/);
  });
});
