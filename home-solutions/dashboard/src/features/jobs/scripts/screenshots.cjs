// Jobs screenshots (Playwright). Needs a build served on BASE_URL (default :4405), local Supabase, the test users
// (scripts/create-test-users.sh) and some is_sample jobs to look at.
// Run: NODE_PATH=$(npm root -g) node src/features/jobs/scripts/screenshots.cjs
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://localhost:4405";
const OUT = path.join(__dirname, "..", "..", "..", "..", "screenshots", "jobs");
const OWNER = { email: "foundation-owner@test.local", password: "Foundation-Test-2026" };
const INSTALLER = { email: "foundation-installer@test.local", password: "Foundation-Test-2026" };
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
async function signIn(page, who) {
  await page.goto(`${BASE}/sign-in`);
  await page.getByLabel("Work email").fill(who.email);
  await page.locator('input[type="password"]').fill(who.password);
  await page.getByRole("button", { name: /^Sign in$/ }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"), { timeout: 15000 });
  await wait(1200);
}
const shot = async (page, name, full = false) => { await page.screenshot({ path: path.join(OUT, name), fullPage: full }); console.log("saved", name); };
const only = (process.env.ONLY || "").split(",").filter(Boolean);
const want = (k) => !only.length || only.includes(k);

(async () => {
  const browser = await chromium.launch();
  for (const w of [1440, 390]) {
    const { ctx, page } = await newPage(browser, w);
    await signIn(page, OWNER);
    // All branches
    await page.evaluate(() => localStorage.setItem("hs:branch-scope", "all"));
    if (want("board")) {
      await page.goto(`${BASE}/jobs`); await page.waitForLoadState("networkidle"); await wait(1200);
      await shot(page, `jobs-board-${w}.png`);
      await shot(page, `jobs-board-${w}-full.png`, true);
    }
    if (want("detail")) {
      await page.goto(`${BASE}/jobs/HS-JS-0703`); await page.waitForLoadState("networkidle"); await wait(1200);
      await shot(page, `job-detail-${w}.png`);
      await shot(page, `job-detail-${w}-full.png`, true);
    }
    if (want("pay")) {
      await page.goto(`${BASE}/jobs/HS-JS-0701`); await page.waitForLoadState("networkidle"); await wait(1000);
      await page.getByRole("button", { name: "Take payment" }).first().click(); await wait(500);
      await page.getByLabel("Amount (JMD)").fill("15000");
      await page.getByLabel("Cash handed over").fill("20000");
      await wait(300);
      await shot(page, `job-payment-form-${w}.png`);
      await page.getByRole("button", { name: /^Record JMD/ }).click();
      await wait(180); await shot(page, `job-payment-check-${w}.png`);
      await wait(1100); await shot(page, `job-payment-receipt-${w}.png`);
      await page.getByRole("button", { name: "Done" }).click(); await wait(800);
      await shot(page, `job-after-payment-${w}.png`, true);
    }
    if (want("sign") && w === 1440) {
      await page.goto(`${BASE}/jobs/HS-JS-0705`); await page.waitForLoadState("networkidle"); await wait(1000);
      const c = page.getByRole("img", { name: "Customer signature box" });
      await c.scrollIntoViewIfNeeded();
      const b = await c.boundingBox();
      await page.mouse.move(b.x + 30, b.y + 120); await page.mouse.down();
      for (let i = 0; i <= 40; i++) await page.mouse.move(b.x + 30 + i * 7, b.y + 110 + Math.sin(i / 3) * 40, { steps: 2 });
      await page.mouse.up();
      await shot(page, `job-signature-pad-${w}.png`);
      await page.getByRole("button", { name: "Mark installed and sign off" }).click(); await wait(2500);
      await page.getByRole("heading", { name: "Customer signature" }).scrollIntoViewIfNeeded(); await wait(400);
      await shot(page, `job-signed-${w}.png`);
      await page.getByRole("heading", { name: "Audit trail" }).scrollIntoViewIfNeeded(); await wait(600);
      await shot(page, `job-audit-${w}.png`);
    }
    if (want("drag") && w === 1440) {
      await page.goto(`${BASE}/jobs`); await page.waitForLoadState("networkidle"); await wait(1000);
      const card = page.locator('[data-job]').filter({ hasText: "HS-JS-0702" }).locator("div").first();
      const target = page.locator('section[data-stage="production"]');
      const cb = await card.boundingBox(); const tb = await target.boundingBox();
      await page.mouse.move(cb.x + 60, cb.y + 90); await page.mouse.down();
      await page.mouse.move(cb.x + 120, cb.y + 100, { steps: 5 });
      await page.mouse.move(tb.x + tb.width / 2, tb.y + 200, { steps: 12 });
      await wait(200); await shot(page, `jobs-drag-${w}.png`);
      await page.mouse.up(); await wait(700);
      await shot(page, `jobs-after-drag-${w}.png`);
    }
    if (want("convert") && w === 1440) {
      await page.goto(`${BASE}/jobs`); await page.waitForLoadState("networkidle"); await wait(800);
      await page.getByRole("button", { name: "Convert accepted quote" }).click(); await wait(1200);
      await shot(page, `jobs-convert-drawer-${w}.png`);
      await page.keyboard.press("Escape");
    }
    if (want("dark") && w === 1440) {
      await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      await page.goto(`${BASE}/jobs/HS-JS-0707`); await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      await page.waitForLoadState("networkidle"); await wait(1200);
      await shot(page, `job-detail-dark-${w}.png`);
      await page.evaluate(() => { document.documentElement.dataset.theme = "light"; try { localStorage.removeItem("hs:theme"); } catch {} });
    }
    await ctx.close();
  }
  if (want("installer")) {
    const { ctx, page } = await newPage(browser, 390);
    await signIn(page, INSTALLER);
    await page.goto(`${BASE}/jobs`); await wait(1500);
    console.log("installer at /jobs ->", page.url());
    await shot(page, `installer-jobs-blocked-390.png`);
    await page.goto(`${BASE}/installer/jobs`); await page.waitForLoadState("networkidle"); await wait(1200);
    await shot(page, `installer-own-installs-390.png`);
    await ctx.close();
  }
  await browser.close();
  console.log(errors.length ? "CONSOLE ERRORS:\n" + errors.join("\n") : "no console errors");
})().catch((e) => { console.error(e); process.exit(1); });
