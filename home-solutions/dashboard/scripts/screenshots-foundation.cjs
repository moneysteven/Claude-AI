// Foundation screenshots (Playwright). Needs `npm run build && npm run preview` on :4174 and local Supabase
// with the test users created as described in README ("Local test users").
// Run: NODE_PATH=$(npm root -g) node scripts/screenshots-foundation.cjs
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://localhost:4174";
const OUT = path.join(__dirname, "..", "screenshots", "foundation");
const OWNER = { email: "foundation-owner@test.local", password: "Foundation-Test-2026" };
const WAITING = { email: "foundation-waiting@test.local", password: "Foundation-Test-2026" };
const INSTALLER = { email: "foundation-installer@test.local", password: "Foundation-Test-2026" };
const REP = { email: "foundation-rep@test.local", password: "Foundation-Test-2026" };
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(browser, width, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width <= 430 ? 844 : 900 }, deviceScaleFactor: width <= 430 ? 2 : 1, ...opts });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errors.push(`[${width}] ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`[${width}] pageerror ${e.message}`));
  return { ctx, page };
}

async function signIn(page, who, { pauseDoors } = {}) {
  await page.goto(`${BASE}/sign-in`);
  await page.getByLabel("Work email").fill(who.email);
  await page.locator('input[type="password"]').fill(who.password);
  if (pauseDoors) {
    // Freeze the opening doors mid-way when they appear.
    await page.evaluate(() => {
      const tick = () => {
        const el = document.querySelector('[data-doors="open"]');
        const anims = el ? document.getAnimations().filter((a) => el.contains(a.effect && a.effect.target)) : [];
        if (anims.length >= 2) { anims.forEach((a) => { a.pause(); a.currentTime = 180 + 90; }); window.__doorsPaused = true; return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  await page.getByRole("button", { name: /^Sign in$/ }).click();
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: false });
  const m = await page.evaluate(() => [Math.round(window.scrollY), Math.round(document.querySelector("main h1")?.getBoundingClientRect().top ?? -1)]).catch(() => []);
  console.log("saved", name, process.env.DEBUG_SHOTS ? JSON.stringify(m) : "");
}

(async () => {
  const browser = await chromium.launch();

  // 1. Sign-in screen
  for (const w of [1440, 390]) {
    const { ctx, page } = await newPage(browser, w);
    await page.goto(`${BASE}/sign-in`);
    await page.waitForLoadState("networkidle");
    await wait(500);
    await shot(page, `01-sign-in-${w}.png`);
    await ctx.close();
  }

  // 2. Door transition: closing mid-way, opening mid-way, end (tiles risen)
  {
    const { ctx, page } = await newPage(browser, 1440);
    await signIn(page, OWNER, { pauseDoors: true });
    await page.waitForFunction(() => window.__doorsPaused === true, null, { timeout: 15000 });
    await wait(400); // let the (paused) page behind the doors finish rendering
    await shot(page, "02-doors-midway-1440.png");
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
    await page.waitForSelector('[data-doors]', { state: "detached", timeout: 5000 });
    await wait(700);
    await shot(page, "03-doors-end-today-1440.png");

    // 3. Shell at other widths (same session)
    for (const w of [1280, 1024, 768]) {
      await page.setViewportSize({ width: w, height: 900 });
      await wait(400);
      await shot(page, `04-today-${w}.png`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // 4. Collapsed sidebar
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await wait(500);
    await shot(page, "05-sidebar-collapsed-1440.png");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await wait(400);

    // 5. Branch switcher + command palette + user menu
    await page.getByRole("button", { name: /Branch/ }).first().click();
    await wait(300);
    await shot(page, "06-branch-switcher-1440.png");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+k");
    await page.keyboard.type("visits today mand");
    await wait(400);
    await shot(page, "07-command-palette-1440.png");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Account:/ }).click();
    await wait(300);
    await shot(page, "08-user-menu-1440.png");

    // 6. Dark mode
    await page.getByRole("menuitemcheckbox", { name: /Dark mode/ }).click();
    await page.keyboard.press("Escape");
    await wait(400);
    await shot(page, "09-dark-today-1440.png");
    await page.goto(`${BASE}/quotes`);
    await wait(800);
    await shot(page, "10-dark-quotes-1440.png");
    await page.evaluate(() => { localStorage.setItem("hs:theme", "light"); document.documentElement.dataset.theme = "light"; });

    // 7. Other screens (light)
    for (const [route, name] of [["/settings", "11-settings-1440.png"], ["/counter?lock=1", "12-counter-pin-lock-1440.png"], ["/customers?q=Marsha", "13-customers-search-1440.png"]]) {
      await page.goto(`${BASE}${route}`);
      await wait(900);
      await shot(page, name);
    }
    await ctx.close();
  }

  // 8. Phone: bottom tab bar, More sheet, dark mode
  {
    const { ctx, page } = await newPage(browser, 390, { isMobile: true, hasTouch: true });
    await signIn(page, OWNER);
    await page.waitForURL(/\/today/, { timeout: 15000 });
    await page.waitForSelector('[data-doors]', { state: "detached", timeout: 5000 }).catch(() => {});
    await wait(800);
    await shot(page, "14-phone-today-390.png");
    await page.getByRole("button", { name: "More" }).click();
    await wait(500);
    await shot(page, "15-phone-more-sheet-390.png");
    await page.keyboard.press("Escape");
    await page.evaluate(() => { localStorage.setItem("hs:theme", "dark"); });
    await page.goto(`${BASE}/visits`);
    await wait(900);
    await shot(page, "16-phone-dark-visits-390.png");
    await page.evaluate(() => { localStorage.setItem("hs:theme", "light"); });
    await ctx.close();
  }

  // 9. Waiting for activation
  for (const w of [1440, 390]) {
    const { ctx, page } = await newPage(browser, w);
    await signIn(page, WAITING);
    await page.getByText("Your account is waiting for the owner to activate it").waitFor({ timeout: 15000 });
    await page.waitForSelector('[data-doors]', { state: "detached", timeout: 5000 }).catch(() => {});
    await wait(400);
    await shot(page, `17-waiting-activation-${w}.png`);
    await ctx.close();
  }

  // 10. Installer phone-first shell
  {
    const { ctx, page } = await newPage(browser, 390, { isMobile: true, hasTouch: true });
    await signIn(page, INSTALLER);
    await page.waitForURL(/\/installer/, { timeout: 15000 });
    await page.waitForSelector('[data-doors]', { state: "detached", timeout: 5000 }).catch(() => {});
    await wait(700);
    await shot(page, "18-installer-today-390.png");
    await page.goto(`${BASE}/quotes`); // installers are redirected to their own shell
    await wait(700);
    await shot(page, "19-installer-redirect-390.png");
    await ctx.close();
  }

  // 11. Sales rep: branch locked, no Jobs/Catalogue/Reports/Settings
  {
    const { ctx, page } = await newPage(browser, 1440);
    await signIn(page, REP);
    await page.waitForURL(/\/today/, { timeout: 15000 });
    await page.waitForSelector('[data-doors]', { state: "detached", timeout: 5000 }).catch(() => {});
    await wait(700);
    await shot(page, "20-sales-rep-locked-branch-1440.png");
    await page.goto(`${BASE}/reports`);
    await wait(700);
    await shot(page, "21-sales-rep-no-access-1440.png");
    await ctx.close();
  }
  await browser.close();
  console.log(errors.length ? `CONSOLE ERRORS:\n${errors.join("\n")}` : "No console errors.");
})().catch((e) => { console.error(e); process.exit(1); });
