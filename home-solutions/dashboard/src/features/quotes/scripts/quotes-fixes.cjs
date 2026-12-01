// Re-verification of the review fixes (closed quotes read-only, realtime draft kept, settings GCT is an unsaved change,
// no Undo out of Accepted for reps, card names full width, lifted card not clipped, price history folds board moves).
// Run: BASE_URL=http://localhost:4403 node src/features/quotes/scripts/quotes-fixes.cjs  (sample data loaded)
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const BASE = process.env.BASE_URL || "http://localhost:4403";
const OUT = path.join(__dirname, "..", "..", "..", "..", "screenshots", "quotes");
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const OWNER = { email: "foundation-owner@test.local", password: "Foundation-Test-2026" };
const REP = { email: "foundation-rep@test.local", password: "Foundation-Test-2026" };
const NEW_Q = process.env.NEW_Q || "HS-QS-0042", ACC_Q = process.env.ACC_Q || "HS-QS-0043", LOST_Q = process.env.LOST_Q || "HS-QS-0044";
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const results = [];
const ok = (name, cond, extra = "") => { results.push(`${cond ? "PASS" : "FAIL"} ${name}${extra ? " · " + extra : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`psql ${DB} -Atc ${JSON.stringify(q)}`).toString().trim();
async function ctxPage(browser, width, opts = {}) {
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
  await wait(1000);
}
const shot = async (page, name, full = false) => { await page.screenshot({ path: path.join(OUT, name), fullPage: full }); };
const openQuote = async (page, num) => { await page.goto(`${BASE}/quotes/${num}`); await page.getByRole("heading", { name: new RegExp(num) }).waitFor(); await wait(900); };

(async () => {
  const browser = await chromium.launch();
  const { ctx, page } = await ctxPage(browser, 1440);
  await signIn(page, OWNER);

  // 1. closed quotes are read-only for the owner too
  await openQuote(page, LOST_Q);
  ok("lost: no Save price", (await page.getByRole("button", { name: "Save price" }).count()) === 0);
  ok("lost: notes read-only", await page.getByLabel(/Notes on the quote/).evaluate((e) => e.readOnly));
  await openQuote(page, ACC_Q);
  const w0 = page.getByLabel("Width (in)").first();
  ok("accepted: width read-only/disabled", (await w0.count()) === 0 || (await w0.evaluate((e) => e.readOnly || e.disabled)));
  await shot(page, "fix-accepted-readonly-1440.png");

  // 2. realtime keeps a dirty draft and offers Reload; re-seeds when clean
  await openQuote(page, NEW_Q);
  const width = page.getByLabel("Width (in)").first();
  const orig = await width.inputValue();
  await width.fill("50");
  await wait(300);
  ok("dirty badge", await page.getByText("Unsaved changes").isVisible());
  sql(`update quotes set notes='Realtime test note' where number='${NEW_Q}'`);
  await page.getByText("This quote was changed by someone else").waitFor({ timeout: 8000 }).catch(() => {});
  ok("stale banner shown", await page.getByText("This quote was changed by someone else").isVisible());
  ok("draft kept (width 50)", (await width.inputValue()) === "50");
  await shot(page, "fix-stale-banner-1440.png");
  await page.getByRole("button", { name: "Reload" }).click();
  await wait(400);
  ok("reload re-seeds width", (await width.inputValue()) === orig, `width=${await width.inputValue()} orig=${orig}`);
  ok("reload shows new notes", (await page.getByLabel(/Notes on the quote/).inputValue()) === "Realtime test note");
  sql(`update quotes set notes=null where number='${NEW_Q}'`);
  await wait(2500);
  ok("clean editor re-seeds silently", (await page.getByLabel(/Notes on the quote/).inputValue()) === "" && !(await page.getByText("This quote was changed by someone else").isVisible()));

  // 3. Price history folds board moves
  await page.goto(`${BASE}/quotes`);
  await page.getByRole("region", { name: "Quotes board" }).waitFor();
  await wait(800);
  for (const label of ["Measuring", "Pricing", "New"]) {
    await page.getByRole("button", { name: `Move ${NEW_Q} to another column` }).click();
    await page.getByRole("menuitem", { name: `Move to ${label}` }).click();
    await wait(1200);
  }
  await openQuote(page, NEW_Q);
  const hist = await page.locator("#q-ver").locator("xpath=ancestor::section[1]").innerText();
  ok("price history folds moves", /moved \d+ times on the board, last to New|moved to Pricing, then New/.test(hist), hist.replace(/\n/g, " | ").slice(0, 200));
  await page.locator("#q-ver").scrollIntoViewIfNeeded();
  await shot(page, "fix-price-history-1440.png");

  // 4. Board: names full width at 1440; lifted card not clipped
  await page.goto(`${BASE}/quotes`);
  await page.getByRole("region", { name: "Quotes board" }).waitFor();
  await wait(900);
  await shot(page, "board-1440.png");
  const nameW = await page.getByRole("link", { name: new RegExp(NEW_Q) }).locator("span").nth(1).evaluate((e) => e.getBoundingClientRect().width);
  ok("card name spans the card (>= 120px, no Move button beside it)", nameW >= 120, `width=${Math.round(nameW)}`);
  const box = await page.getByRole("link", { name: new RegExp(NEW_Q) }).boundingBox();
  await page.mouse.move(box.x + 40, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 300, { steps: 10 });
  await page.mouse.move(box.x + 330, box.y + 420, { steps: 10 });
  await wait(250);
  await shot(page, "board-drag-1440.png");
  const overlay = await page.locator("body > div.fixed.z-\\[60\\]").count();
  ok("lifted copy rendered in a portal", overlay === 1);
  await page.mouse.up();
  await wait(1500);
  const st = sql(`select status from quotes where number='${NEW_Q}'`);
  ok("drop moved the quote", st !== "new", `status=${st}`);
  await shot(page, "board-dropped-1440.png");
  sql(`update quotes set status='new' where number='${NEW_Q}'`);

  // 5. Settings GCT not on the quote = unsaved change (settings response patched in the browser only)
  await page.route(/\/rest\/v1\/settings\?/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const patch = (o) => ({ ...o, gct_rate: 15 });
    await route.fulfill({ response: res, json: Array.isArray(body) ? body.map(patch) : patch(body) });
  });
  await openQuote(page, NEW_Q);
  ok("settings GCT marks unsaved", await page.getByText("Unsaved changes").isVisible());
  ok("PDF disabled until saved", await page.getByRole("button", { name: "PDF" }).isDisabled());
  ok("GCT hint shown", await page.getByText(/GCT at 15% from Settings is not on this quote yet/).isVisible());
  await shot(page, "fix-gct-unsaved-1440.png");
  await page.unroute(/\/rest\/v1\/settings\?/);
  await ctx.close();

  // 6. Sales rep: moving to Accepted has no Undo; accepted card has no Move control
  const r = await ctxPage(browser, 1440);
  await signIn(r.page, REP);
  await r.page.goto(`${BASE}/quotes`);
  await r.page.getByRole("region", { name: "Quotes board" }).waitFor();
  await wait(900);
  await r.page.getByRole("button", { name: `Move ${NEW_Q} to another column` }).click();
  await r.page.getByRole("menuitem", { name: "Move to Accepted" }).click();
  await r.page.getByText(`${NEW_Q} moved to Accepted`).waitFor({ timeout: 8000 });
  ok("rep toast has no Undo", (await r.page.getByRole("button", { name: "Undo" }).count()) === 0);
  await shot(r.page, "fix-rep-accepted-toast-1440.png");
  await wait(1500);
  ok("rep: accepted card has no Move", (await r.page.getByRole("button", { name: `Move ${NEW_Q} to another column` }).count()) === 0);
  await r.ctx.close();
  sql(`update quotes set status='new', accepted_at=null where number='${NEW_Q}'`);

  // 7. 390
  const m = await ctxPage(browser, 390);
  await signIn(m.page, OWNER);
  await m.page.goto(`${BASE}/quotes`);
  await m.page.getByRole("region", { name: "Quotes board" }).waitFor();
  await wait(900);
  await shot(m.page, "board-390.png");
  ok("390 board no page h-scroll", await m.page.evaluate(() => document.documentElement.scrollWidth <= 390));
  await openQuote(m.page, NEW_Q);
  await shot(m.page, "editor-390.png");
  ok("390 editor no page h-scroll", await m.page.evaluate(() => document.documentElement.scrollWidth <= 390));
  await m.ctx.close();

  await browser.close();
  console.log(results.join("\n"));
  console.log("console errors:", errors.length ? errors.join("\n") : "none");
})().catch((e) => { console.log(results.join("\n")); console.error(e); process.exit(1); });
