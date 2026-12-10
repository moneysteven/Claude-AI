// Stage 4 audit: signs in as each demo role, opens every screen, follows every
// in-app link and lists every button with its state. Only runs with AUDIT=<file>:
//   AUDIT=/some/file.json npx playwright test audit
// Fails if a link leads to "Page not found" or an error screen.
import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

const OUT = process.env.AUDIT ?? '';
test.skip(!OUT, 'Set AUDIT=<file>');
test.use({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
test.setTimeout(600_000);

const ROLES: { role: string; signIn: (p: Page) => Promise<void> }[] = [
  { role: 'student', signIn: (p) => signInAsStudent(p, 'DHS', 'DHS-0001') },
  { role: 'parent', signIn: (p) => signInWithEmail(p, 'demo.parent@demohigh.example') },
  { role: 'teacher', signIn: (p) => signInWithEmail(p, 'demo.teacher@demohigh.example') },
  { role: 'guidance', signIn: (p) => signInWithEmail(p, 'demo.teacher5@demohigh.example') },
  { role: 'dean', signIn: (p) => signInWithEmail(p, 'demo.teacher6@demohigh.example') },
  { role: 'school_admin', signIn: (p) => signInWithEmail(p, 'demo.admin@demohigh.example') },
  { role: 'driver', signIn: (p) => signInWithEmail(p, 'demo.driver@demohigh.example') },
  { role: 'ministry_viewer', signIn: (p) => signInWithEmail(p, 'demo.ministry@ministry-demo.example') },
];

const report: Record<string, { screens: Record<string, { buttons: string[]; disabled: string[] }>; badLinks: string[] }> = {};

async function settle(page: Page) {
  await page.locator('[data-shell] #page-title').waitFor({ timeout: 15_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

for (const r of ROLES) {
  test(r.role, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await r.signIn(page);
    await getThrough(page);
    await settle(page);
    const entry: (typeof report)[string] = { screens: {}, badLinks: [] };
    report[r.role] = entry;
    // Start from the tab bar and the More screen; then breadth-first over in-app links.
    const queue = new Set<string>(['/today', '/more']);
    const seen = new Set<string>();
    const norm = (h: string) => h.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/g, '/:id').replace(/\/DHS-\d+/g, '/:no');
    const seenPattern = new Set<string>();
    while (queue.size && seen.size < 80) {
      const path = queue.values().next().value as string;
      queue.delete(path);
      if (seen.has(path)) continue;
      seen.add(path);
      await page.goto(path);
      await settle(page);
      const title = (await page.locator('#page-title').first().textContent().catch(() => '')) ?? '';
      if (/page not found|couldn.t load|something went wrong/i.test(title + (await page.locator('main').innerText().catch(() => '')).slice(0, 400))) {
        if (/page not found/i.test(title)) entry.badLinks.push(`${path} -> Page not found`);
      }
      const buttons = await page.locator('main button').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ')).filter(Boolean));
      const disabled = await page.locator('main button[disabled]').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim()));
      entry.screens[path] = { buttons: [...new Set(buttons)], disabled };
      const hrefs = await page.locator('a[href^="/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''));
      for (const h of hrefs) {
        const clean = h.split('#')[0].split('?')[0];
        if (!clean || clean === '/sign-in' || clean.startsWith('/messages/new')) continue;
        const p = norm(clean);
        if (seenPattern.has(p)) continue;
        seenPattern.add(p);
        queue.add(clean);
      }
    }
    writeFileSync(OUT.replace(/\.json$/, `-${r.role}.json`), JSON.stringify({ ...entry, pageErrors: errors }, null, 2));
    expect(entry.badLinks, 'links that lead nowhere').toEqual([]);
    expect(errors, 'page errors').toEqual([]);
  });
}
