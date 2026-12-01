// Quotes screens: screenshots at 1440 and 390 + a few interaction checks.
// Needs a preview build (BASE_URL, default http://localhost:4403) and the local test users.
// Run: NODE_PATH=$(npm root -g) node src/features/quotes/scripts/quotes-e2e.cjs
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.env.BASE_URL || "http://localhost:4403";
const OUT = path.join(__dirname, "..", "..", "..", "..", "screenshots", "quotes");
const OWNER = { email: "foundation-owner@test.local", password: "Foundation-Test-2026" };
const REP = { email: "foundation-rep@test.local", password: "Foundation-Test-2026" };
const ONLY = process.env.ONLY || "";
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(browser, width, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width <= 430 ? 844 : 900 }, deviceScaleFactor: width <= 430 ? 2 : 1, acceptDownloads: true, ...opts });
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
  await page.waitForURL(/\/today|\/quotes/, { timeout: 20000 });
  await wait(1200);
}
const shot = async (page, name, full = false) => { await page.screenshot({ path: path.join(OUT, name), fullPage: full }); console.log("saved", name); };

(async () => {
  const browser = await chromium.launch();
  for (const w of [1440, 390]) {
    if (ONLY && !ONLY.split(",").includes(String(w))) continue;
    const { ctx, page } = await newPage(browser, w);
    await signIn(page, OWNER);
    await page.goto(`${BASE}/quotes`);
    await page.getByRole("region", { name: "Quotes board" }).waitFor();
    await wait(900);
    await shot(page, `board-${w}.png`);
    if (w === 1440) await shot(page, `board-${w}-full.png`, true);

    // open the first New card (shared-element morph) -> editor
    const card = page.getByRole("link", { name: /HS-QS-0013/ });
    await card.click();
    await page.waitForURL(/\/quotes\/[0-9a-f-]{36}/);
    await page.getByRole("heading", { name: /HS-QS-0013/ }).waitFor();
    await wait(1200);
    await shot(page, `editor-${w}.png`);
    await shot(page, `editor-${w}-full.png`, true);

    if (w === 1440) {
      // resize a line -> smooth redraw; change finish -> cross-fade
      const width = page.getByLabel("Width (in)").first();
      await width.fill("72");
      await wait(180);
      await shot(page, `editor-redraw-mid-${w}.png`);
      await wait(700);
      await page.locator("label", { hasText: "Black" }).first().click();
      await wait(90);
      await shot(page, `editor-finish-xfade-${w}.png`);
      await wait(400);
      await shot(page, `editor-finish-done-${w}.png`);
      // PDF download (no save: reload discards draft)
      await page.reload();
      await page.getByRole("heading", { name: /HS-QS-0013/ }).waitFor();
      await wait(800);
      const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^PDF$/ }).click()]);
      const pdfPath = path.join(OUT, "quote-HS-QS-0013.pdf");
      await dl.saveAs(pdfPath);
      console.log("pdf", pdfPath, fs.statSync(pdfPath).size, "bytes");
      // priced sample (steel doors) PDF too
      await page.goto(`${BASE}/quotes/HS-QS-0017`);
      await page.getByRole("heading", { name: /HS-QS-0017/ }).waitFor();
      await wait(900);
      await shot(page, `editor-priced-${w}.png`, true);
      const [dl2] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^PDF$/ }).click()]);
      await dl2.saveAs(path.join(OUT, "quote-HS-QS-0017.pdf"));

      // new quote page
      await page.goto(`${BASE}/quotes/new`);
      await page.getByRole("heading", { name: "New quote" }).waitFor();
      await page.getByLabel("Add an item").selectOption("upvc-casement");
      await page.getByRole("button", { name: "Add item" }).click();
      await wait(600);
      await shot(page, `new-${w}.png`, true);
      await page.getByRole("button", { name: "Save quote" }).click();
      await wait(400);
      await shot(page, `new-errors-${w}.png`);

      // board: keyboard move (Alt+→) on HS-QS-0014 then undo
      await page.goto(`${BASE}/quotes`);
      await page.getByRole("region", { name: "Quotes board" }).waitFor();
      await wait(800);
      const link = page.getByRole("link", { name: /HS-QS-0014/ });
      await link.focus();
      await page.keyboard.press("Alt+ArrowRight");
      await wait(500);
      await shot(page, `board-moved-toast-${w}.png`);
      await page.getByRole("button", { name: "Undo" }).click();
      await wait(1200);

      // drag HS-QS-0015 New -> Pricing, capture mid-drag lift
      const src = page.locator("li", { has: page.getByRole("link", { name: /HS-QS-0015/ }) }).locator("> div").first();
      const target = page.locator('section[data-column="pricing"]');
      const sb = await src.boundingBox(); const tb = await target.boundingBox();
      await page.mouse.move(sb.x + sb.width / 2, sb.y + 30);
      await page.mouse.down();
      await page.mouse.move(sb.x + sb.width / 2 + 40, sb.y + 40, { steps: 5 });
      await page.mouse.move(tb.x + tb.width / 2, tb.y + 120, { steps: 12 });
      await wait(250);
      await shot(page, `board-drag-${w}.png`);
      await page.mouse.up();
      await wait(700);
      await shot(page, `board-dropped-${w}.png`);
      const undo = page.getByRole("button", { name: "Undo" });
      if (await undo.count()) { await undo.first().click(); await wait(1000); }

      // dark mode board
      await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      await wait(300);
      await shot(page, `board-dark-${w}.png`);
    } else {
      await page.goto(`${BASE}/quotes/new`);
      await page.getByRole("heading", { name: "New quote" }).waitFor();
      await page.getByLabel("Add an item").selectOption("alu-slider");
      await page.getByRole("button", { name: "Add item" }).click();
      await wait(700);
      await shot(page, `new-${w}.png`, true);
    }
    await ctx.close();
  }

  // sales rep: Montego Bay only, discount locked
  if (!ONLY || ONLY.includes("rep")) {
    const { ctx, page } = await newPage(browser, 1440);
    await signIn(page, REP);
    await page.goto(`${BASE}/quotes`);
    await page.getByRole("region", { name: "Quotes board" }).waitFor();
    await wait(900);
    await shot(page, `board-rep-1440.png`);
    await page.goto(`${BASE}/quotes/HS-QS-0018`);
    await page.getByRole("heading", { name: /HS-QS-0018/ }).waitFor().catch(() => {});
    await wait(900);
    await shot(page, `editor-rep-1440.png`, true);
    await ctx.close();
  }
  await browser.close();
  console.log(errors.length ? "CONSOLE ERRORS:\n" + errors.join("\n") : "no console errors");
})().catch((e) => { console.error(e); console.log(errors.join("\n")); process.exit(1); });
