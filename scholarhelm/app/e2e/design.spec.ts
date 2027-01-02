/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// Step 2b acceptance tests (docs/PHASES.md, "Roll out the chosen direction").
// The names match the plan exactly. Q29, Q30 and Q34 are off, so their
// tests (school accent, header tint, welcome video) are not written.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { enterCode, getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';

const APP = path.join(import.meta.dirname, '..');
const DOCS = path.join(APP, '..', 'docs');

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* sourceFiles(p);
    else if (/\.(tsx?|css)$/.test(name)) yield p;
  }
}

const ROLES: Record<string, (p: Page) => Promise<void>> = {
  parent: (p) => signInWithEmail(p, 'demo.parent@demohigh.example'),
  student: (p) => signInWithEmail(p, DEMO_STUDENT),
  teacher: (p) => signInWithEmail(p, 'demo.teacher@demohigh.example'),
  admin: async (p) => {
    await signInWithEmail(p, 'demo.admin@demohigh.example');
    await enterCode(p);
  },
};

async function signIn(page: Page, role: keyof typeof ROLES) {
  await ROLES[role]!(page);
  await getThrough(page);
}

/** Wait until Home has drawn its hero card (or an empty state). */
async function homeReady(page: Page) {
  await expect(page.locator('[data-hero], [data-empty]').first()).toBeVisible();
}

test.describe('design', () => {
  test('owner approved direction recorded', () => {
    const text = readFileSync(path.join(DOCS, 'OWNER-DECISIONS.md'), 'utf8');
    expect(text).toMatch(/Q28 answered \w+day \d{1,2} \w+ 20\d\d: .*mix B And C/);
  });

  test('owner approved home before other screens', () => {
    // A dated row about Home in the owner's decisions: either the owner's
    // yes to Home, or the owner's own instruction (Q28, "and continue") that
    // the Home check runs alongside the other screens instead of blocking them.
    const text = readFileSync(path.join(DOCS, 'OWNER-DECISIONS.md'), 'utf8');
    const row = text.split('\n').find((l) => /\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d/.test(l)
      && /Home/.test(l) && /(approved|runs alongside)/.test(l));
    expect(row, 'no dated Home row in OWNER-DECISIONS.md').toBeTruthy();
  });

  test('before and after pictures for every redesigned screen', () => {
    const dir = path.join(DOCS, 'design', 'step2b');
    const files = existsSync(dir) ? readdirSync(dir) : [];
    const after = files.filter((f) => f.startsWith('after-'));
    expect(after.length, 'no after pictures in docs/design/step2b').toBeGreaterThan(0);
    const missing = after.filter((f) => !files.includes(f.replace(/^after-/, 'before-')));
    expect(missing, 'after pictures without a before picture').toEqual([]);
  });

  for (const size of [{ width: 375, height: 667 }, { width: 390, height: 844 }]) {
    test(`home above the fold has at most one hero and four groups (${size.width}px)`, async ({ page }) => {
      await page.setViewportSize(size);
      for (const role of Object.keys(ROLES) as (keyof typeof ROLES)[]) {
        await page.context().clearCookies();
        await page.goto('/sign-in');
        await page.evaluate(() => localStorage.clear());
        await signIn(page, role);
        await homeReady(page);
        const seen = await page.evaluate(() => {
          const inView = (el: Element) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight && r.bottom > 0; };
          return {
            heroes: [...document.querySelectorAll('[data-hero]')].filter(inView).length,
            groups: [...document.querySelectorAll('[data-group]')].filter(inView).length,
          };
        });
        expect(seen.heroes, `${role}: hero cards above the fold`).toBeLessThanOrEqual(1);
        expect(seen.groups, `${role}: groups above the fold`).toBeLessThanOrEqual(4);
      }
    });
  }

  test('tokens are the only source of colour', () => {
    const r = spawnSync('node', [path.join(APP, 'scripts/check-tokens.mjs')], { encoding: 'utf8' });
    expect(r.status, r.stdout).toBe(0);
  });

  test('blur only in the frosted bar, the Liquid Glass and the frosted warm surface', async ({ page }) => {
    // Checkpoint 2 (owner's final locked design prompt, 26 December 2026) brings back Liquid Glass for
    // the dock, the top pills and the map sheet, with the owner's exact recipe (blur 26 px, saturate 1.7),
    // replacing the Stage 2 "one blur only" rule. Two rules in styles.css may blur: the iOS frosted bar
    // (the top bar once scrolled, a sheet's title bar) and the one .sh-glass rule. No card, sheet body or
    // picture may be blurred.
    // Immersive Checkpoint 1 (owner prompt, 30 December 2026; decision 341) replaces "no card may be
    // blurred": surfaces are the owner's frosted warm surface, backdrop-filter saturate(180%) blur(24px).
    // That blur is one token (--surface-blur); a rule may blur a surface only through it.
    const found: string[] = [];
    for (const f of sourceFiles(path.join(APP, 'src'))) {
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (/backdrop-filter|backdropFilter|blur\(|backdrop-blur/.test(line)) found.push(`${path.relative(APP, f)}:${i + 1}`);
      });
    }
    const lines = readFileSync(path.join(APP, 'src', 'styles.css'), 'utf8').split('\n').map((line, i) => ({ line, at: `src/styles.css:${i + 1}` }));
    const bar = lines.filter(({ line }) => /^\s+background: var\(--color-bar\); -webkit-backdrop-filter: saturate\(180%\) blur\(22px\); backdrop-filter: saturate\(180%\) blur\(22px\);$/.test(line)).map(({ at }) => at);
    const glass = lines.filter(({ line }) => /^\s+background: var\(--ck2-glass-bg\); -webkit-backdrop-filter: blur\(26px\) saturate\(1\.7\); backdrop-filter: blur\(26px\) saturate\(1\.7\);$/.test(line)).map(({ at }) => at);
    const glassOff = lines.filter(({ line }) => /^html\[data-contrast="high"\] \.sh-glass \{.*backdrop-filter: none;/.test(line)).map(({ at }) => at);
    const surface = lines.filter(({ line }) => /^\s*--surface-blur: (saturate\(180%\) blur\(24px\)|blur\(8px\)|none);$/.test(line)
      || /^\s*(?:\S.*\{\s*)?-webkit-backdrop-filter: var\(--surface-blur\); backdrop-filter: var\(--surface-blur\);(?:\s*\}?)?$/.test(line)).map(({ at }) => at);
    // Master fix Checkpoint 3 (owner, Saturday 2 January 2027; decision 476): a sheet rises over "a dimming and soft
    // blur scrim". That is one rule, dialog::backdrop at 6 px; lines that only switch a blur off are fine.
    const scrim = lines.filter(({ line }) => /^dialog::backdrop \{ -webkit-backdrop-filter: blur\(6px\); backdrop-filter: blur\(6px\); \}$/.test(line)).map(({ at }) => at);
    const off = lines.filter(({ line }) => /backdrop-filter/.test(line) && !/blur\(/.test(line) && /\{ -webkit-backdrop-filter: none; backdrop-filter: none; \}$/.test(line)).map(({ at }) => at);
    expect(scrim.length, 'the one sheet scrim rule').toBe(1);
    expect(surface.length, 'the surface blur token and the rules that use it').toBeGreaterThanOrEqual(3);
    expect(bar.length, 'the one frosted-bar rule').toBe(1);
    expect(glass.length, 'the one Liquid Glass rule').toBe(1);
    expect(found.filter((f) => ![...bar, ...glass, ...glassOff, ...surface, ...scrim, ...off].includes(f)), 'blur in the source').toEqual([]);
    await signIn(page, 'parent');
    await homeReady(page);
    const blurred = await page.evaluate(() => [...document.querySelectorAll('*')]
      .filter((el) => { const s = getComputedStyle(el); return (s.backdropFilter && s.backdropFilter !== 'none') || /blur/.test(s.filter); })
      .filter((el) => !el.matches('.sh-tabbar, .sh-topbar, .sh-frost, .sh-glass')
        && !(el.matches('.sh-chunky, .sh-card.bg-white, .sh-hw-item, .sh-prog-disc, .sh-crest') && /blur\(24px\)/.test(getComputedStyle(el).backdropFilter)))
      .map((el) => el.tagName.toLowerCase() + (el.className ? `.${String(el.className).split(' ')[0]}` : '')));
    expect(blurred, 'elements drawn with blur').toEqual([]);
    // The dock is the Liquid Glass pill.
    const dock = await page.evaluate(() => { const d = document.querySelector('.sh-tabbar')!; const s = getComputedStyle(d); return { bf: s.backdropFilter, r: parseFloat(s.borderTopLeftRadius), img: s.backgroundImage }; });
    expect(dock.bf).toContain('blur(26px)');
    expect(dock.r).toBeGreaterThan(20);
    expect(dock.img).toContain('linear-gradient');
  });

  // Owner, 28 December 2026: the shield with the school's first letter is replaced by a small school
  // building on a rounded tile, named for the person's own school (e2e/life-dec28.spec.ts has more).
  test('school badge shown in top bar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, 'teacher');
    await expect(page.locator('header [data-school-badge]').filter({ visible: true }).first()).toBeVisible();
    await expect(page.locator('header [data-school-badge]').filter({ visible: true }).first()).toHaveAccessibleName(/School: Demo High School/);
  });

  test('computer layout uses side bar at 1440px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, 'parent');
    await homeReady(page);
    const navs = page.getByRole('navigation', { name: 'Main' });
    await expect(navs.filter({ visible: true })).toHaveCount(1);
    const box = await navs.filter({ visible: true }).boundingBox();
    expect(box!.x, 'side bar on the left').toBeLessThan(400);
    expect(box!.height, 'side bar runs down the page').toBeGreaterThan(500);
    await expect(page.locator('.sh-tabbar')).toBeHidden();
  });

  test('reduce motion turns animations off', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signIn(page, 'parent');
    await homeReady(page);
    await page.waitForTimeout(300);
    const moving = await page.evaluate(() => document.getAnimations()
      .filter((a) => a.playState === 'running' && (a.effect?.getComputedTiming().duration as number) > 50)
      .map((a) => (a as CSSAnimation).animationName ?? 'transition'));
    expect(moving, 'animations still running with reduce motion').toEqual([]);
    // The hero number shows its final value straight away (no count up). Checkpoint 3: the parent's
    // number is the average on Progress (/marks); Home is the School Day Arc.
    await page.goto('/marks');
    await page.waitForTimeout(300);
    const num = page.locator('[data-hero] .sh-hero-num').first();
    const label = await num.locator('.sr-only').textContent();
    expect(label).toMatch(/%$/);
    const shown = await num.locator('span[aria-hidden="true"]').first().textContent();
    expect(`${shown}%`).toBe(label);
  });

  test('empty screens show illustration', async ({ page }) => {
    // The demo school admin has no conversations, so Messages is empty and
    // shows the "No messages" drawing.
    await signIn(page, 'admin');
    await page.goto('/messages');
    const empty = page.locator('[data-empty]').first();
    await expect(empty).toBeVisible();
    await expect(empty.locator('svg[data-illustration]')).toBeVisible();
  });
});

test.describe('ui', () => {
  test('school name shown on phones', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    for (const role of ['teacher', 'parent'] as const) {
      await page.context().clearCookies();
      await page.goto('/sign-in');
      await page.evaluate(() => localStorage.clear());
      await signIn(page, role);
      await homeReady(page);
      await expect(page.locator('[data-school-name]').filter({ visible: true }).first()).toHaveText(/Demo High School/);
    }
  });

  // Owner, 27 December 2026: Google, Apple and email for everyone (this test
  // used to check that Google and Apple were hidden). Text-message codes stay
  // hidden: no text message provider is chosen.
  test('Google, Apple and email shown; unavailable text codes hidden', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /^Parent\b/ }).click();
    await expect(page.getByRole('button', { name: 'Continue with Email' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue with Apple/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue with Google/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Text me a code/i })).toHaveCount(0);
  });
});

test.describe('pwa', () => {
  test('manifest has no portrait lock', async ({ page, request }) => {
    await page.goto('/sign-in');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href, 'no manifest link').toBeTruthy();
    const manifest = await (await request.get(new URL(href!, page.url()).toString())).json();
    expect(manifest.orientation ?? 'any').not.toMatch(/portrait|landscape/);
  });
});
