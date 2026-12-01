// Reports + Settings screenshots and the branch-hours end-to-end check (Playwright).
// Needs the dashboard preview (BASE, default :4409), the website dev server (SITE, default :44091)
// and local Supabase with the test users (scripts/create-test-users.sh).
// Run: NODE_PATH=$(npm root -g) node src/features/settings/scripts/shots.cjs
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://localhost:4409";
const SITE = process.env.SITE_URL || "http://localhost:44091";
const OUT = path.join(__dirname, "..", "..", "..", "..", "screenshots", "reports-settings");
const OWNER = { email: "foundation-owner@test.local", password: "Foundation-Test-2026" };
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;

async function ownerPage(browser, width, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width <= 430 ? 844 : 900 }, deviceScaleFactor: width <= 430 ? 2 : 1, acceptDownloads: true, ...extra });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errors.push(`[${width}] ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`[${width}] pageerror ${e.message}`));
  await page.goto(`${BASE}/sign-in`);
  await page.getByLabel("Work email").fill(OWNER.email);
  await page.locator('input[type="password"]').fill(OWNER.password);
  await page.getByRole("button", { name: /^Sign in$/ }).click();
  await page.waitForURL(/\/today/, { timeout: 20000 });
  await wait(1200);
  return { ctx, page };
}

async function go(page, url) {
  await page.goto(`${BASE}${url}`);
  await page.waitForLoadState("networkidle");
  await wait(900);
}
async function shot(page, name, full = true) {
  // Scroll through so every ChartDrawIn has drawn before a full-page shot.
  if (full) {
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
    await wait(900);
  }
  await page.screenshot({ path: path.join(OUT, name), fullPage: full });
  console.log("saved", name);
}

(async () => {
  const browser = await chromium.launch();
  const want = (k) => !ONLY || ONLY.includes(k);

  for (const w of [1440, 390]) {
    const { ctx, page } = await ownerPage(browser, w);
    if (want("reports")) {
      await go(page, "/reports?range=30d");
      await shot(page, `reports-${w}.png`);
      await page.getByRole("tab", { name: "Quotes created" }).click().catch(() => {});
      await wait(800);
      if (w === 1440) await shot(page, `reports-top-${w}.png`, false);
      if (w === 1440) {
        const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export PDF" }).click()]);
        const p1 = path.join(OUT, "report-export.pdf"); await dl.saveAs(p1);
        const [dl2] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export CSV" }).click()]);
        const p2 = path.join(OUT, "report-export.csv"); await dl2.saveAs(p2);
        console.log("exports", fs.statSync(p1).size, fs.statSync(p2).size);
      }
    }
    if (want("settings")) {
      await go(page, "/settings");
      await shot(page, `settings-${w}.png`);
      const sections = w === 1440
        ? ["business", "branches", "price-rules", "gct", "quote-terms", "receipts", "whatsapp", "staff", "reviews", "sample-data", "backups"]
        : ["business", "branches", "price-rules", "staff", "sample-data", "backups"];
      for (const s of sections) { await go(page, `/settings/${s}`); await shot(page, `settings-${s}-${w}.png`); }
      if (w === 1440) {
        await go(page, "/settings/staff");
        const edit = page.getByRole("button", { name: /^Edit$/ }).first();
        if (await edit.count()) { await edit.click(); await wait(600); await shot(page, `settings-staff-drawer-${w}.png`, false); await page.keyboard.press("Escape"); }
        await page.getByRole("button", { name: "Reset PIN" }).first().click(); await wait(500);
        await shot(page, `settings-staff-pin-confirm-${w}.png`, false);
        await page.getByRole("button", { name: /^Cancel$/ }).click();
      }
    }
    await ctx.close();
  }

  // Branch-hours end-to-end: edit Lucea's hours in the dashboard, reload the website, read its OPEN NOW badge.
  if (want("e2e")) {
    const { ctx, page } = await ownerPage(browser, 1440);
    const dow = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(new Date().toLocaleString("en-US", { timeZone: "America/Jamaica" })).getDay()];
    const dayName = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" }[dow];
    const site = await ctx.newPage();
    const badge = async () => {
      await site.goto(`${SITE}/#branches`); await site.waitForLoadState("networkidle"); await wait(2500);
      return site.locator('[data-br-card="lucea"] [data-br-status]').first().textContent();
    };
    const before = await badge();
    console.log("website Lucea badge before:", before);

    const setLucea = async (mutate, label) => {
      await go(page, "/settings/branches");
      await page.getByRole("button", { name: "Lucea" }).click();
      await mutate();
      await page.getByRole("button", { name: /Save changes/ }).click();
      await page.getByText(/Lucea saved/).waitFor({ timeout: 8000 });
      const b = await badge();
      console.log(`website Lucea badge after ${label}:`, b);
      return b;
    };
    // 1) Own hours, today closed.
    const closed = await setLucea(async () => {
      const own = page.getByLabel("This branch has its own hours");
      if (!(await own.isChecked())) await own.check();
      const box = page.locator("fieldset", { hasText: "Lucea hours" }).locator("div", { hasText: dayName }).locator('input[type="checkbox"]').first();
      if (await box.isChecked()) await box.uncheck();
      await shot(page, "settings-branches-edit-1440.png", false);
    }, "today closed");
    // 2) Today open 00:00 – 23:45.
    const open = await setLucea(async () => {
      const row = page.locator("fieldset", { hasText: "Lucea hours" }).locator("div", { hasText: dayName }).first();
      await row.locator('input[type="checkbox"]').first().check();
      await page.getByLabel(`${dayName} opens`).fill("00:00");
      await page.getByLabel(`${dayName} closes`).fill("23:45");
    }, "today open 00:00-23:45");
    await site.screenshot({ path: path.join(OUT, "website-lucea-open-after-edit-1440.png") });
    // 3) Back to the business hours.
    const back = await setLucea(async () => { await page.getByLabel("This branch has its own hours").uncheck(); }, "restored");
    console.log("E2E", JSON.stringify({ before, closed, open, back, pass: /^Closed/.test(closed ?? "") && /closes 11:45 PM/.test(open ?? "") && back === before }));
    await ctx.close();
  }

  await browser.close();
  console.log(errors.length ? `CONSOLE ERRORS:\n${errors.join("\n")}` : "no console errors");
})().catch((e) => { console.error(e); process.exit(1); });
