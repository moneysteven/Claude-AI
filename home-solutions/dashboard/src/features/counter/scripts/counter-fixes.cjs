// Counter review fixes: phone layout, price change while in the cart, price change while a sale waited offline,
// unit copy. LOCAL ONLY. Needs sample items CTRFIX-TILE / CTRFIX-TAP (is_sample) with stock at mobay, and a build on :4406.
// Run from dashboard/:  node src/features/counter/scripts/counter-fixes.cjs
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..", "..", "..");
const BASE = process.env.BASE_URL || "http://localhost:4406";
const OUT = path.join(ROOT, "screenshots", "counter");
const PW = "Foundation-Test-2026";
const REP = "foundation-rep@test.local", OWNER = "foundation-owner@test.local";
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -At -F '|' -c "${q.replace(/"/g, '\\"')}"`, { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exitCode = 1; } else console.log("ok  ", m); };
const setPrice = (sku, v) => sql(`update stock_items set sell_price = ${v} where sku = '${sku}'`);

async function newPage(ctx, tag) {
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to fetch|ERR_INTERNET_DISCONNECTED|net::ERR|WebSocket|status of 400/.test(m.text())) errors.push(`[${tag}] ${m.text()}`); });
  p.on("pageerror", (e) => errors.push(`[${tag}] pageerror ${e.message}`));
  return p;
}
async function signIn(p, email) {
  await p.goto(`${BASE}/sign-in`);
  await p.getByLabel("Work email").fill(email);
  await p.locator('input[type="password"]').fill(PW);
  await p.getByRole("button", { name: /^Sign in$/ }).click();
  await p.waitForURL(/\/today/, { timeout: 20000 });
  await p.waitForSelector("[data-doors]", { state: "detached", timeout: 5000 }).catch(() => {});
}
const shot = (p, name, full = true) => p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: full });
const width = (p) => p.evaluate(() => document.documentElement.scrollWidth);
async function openCounter(p) { await p.goto(`${BASE}/counter`); await p.getByTestId("item-list").waitFor({ timeout: 20000 }); }

(async () => {
  setPrice("CTRFIX-TILE", 4000); setPrice("CTRFIX-TAP", 6500);
  const browser = await chromium.launch();

  // ---------------- 390: no sideways scroll; + Add is tappable; Today's sales reachable ----------------
  const pc = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const pp = await newPage(pc, "rep-390");
  await signIn(pp, REP);
  await openCounter(pp);
  await pp.getByTestId("item-search").fill("CTRFIX");
  await wait(300);
  assert((await width(pp)) === 390, `390 sale tab: scrollWidth ${await width(pp)}`);
  await pp.getByRole("button", { name: /^Add .*floor tile/ }).click({ timeout: 5000 }); // a real tap: fails if covered
  await pp.getByRole("button", { name: /^Add .*mixer tap/ }).click({ timeout: 5000 });
  await wait(400);
  assert((await width(pp)) === 390, `390 with cart: scrollWidth ${await width(pp)}`);
  const listText = await pp.getByTestId("item-list").innerText();
  assert(!/per each/.test(listText) && /\beach\b/.test(listText) && /per box/.test(listText), "unit copy: 'each' and 'per box', never 'per each'");
  await shot(pp, "counter-390-cart", false);
  await shot(pp, "counter-390-cart-full");
  await pp.getByTestId("take-payment").click().catch(async () => { await pp.getByRole("button", { name: "Pay" }).click(); });
  await pp.getByRole("dialog", { name: "Take payment" }).waitFor();
  await pp.getByRole("button", { name: "Exact" }).click();
  await pp.getByTestId("record-sale").click();
  await pp.getByText(/^Receipt #\d+$/).first().waitFor({ timeout: 15000 });
  await wait(900);
  const rcpt = await pp.getByRole("dialog").innerText();
  assert(!/\beach ×/.test(rcpt) && /1 box ×/.test(rcpt), "receipt: '1 box ×' and no '1 each ×'");
  await shot(pp, "counter-390-receipt", false);
  await pp.getByRole("button", { name: "New sale" }).click();
  await pp.goto(`${BASE}/counter?tab=today`);
  await pp.getByTestId("today-list").waitFor({ timeout: 10000 });
  await wait(500);
  assert((await width(pp)) === 390, `390 today tab: scrollWidth ${await width(pp)}`);
  await shot(pp, "counter-390-today");
  await pp.getByRole("button", { name: /^Receipt #\d+/ }).first().click({ timeout: 5000 });
  await pp.getByRole("dialog").waitFor();
  await wait(600);
  await shot(pp, "counter-390-today-receipt", false);
  await pc.close();

  // ---------------- 1440: a price change while the item is in the cart ----------------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await newPage(ctx, "rep-1440");
  await signIn(p, REP);
  await openCounter(p);
  await p.getByTestId("item-search").fill("CTRFIX");
  await p.getByRole("button", { name: /^Add .*floor tile/ }).click();
  await p.getByTestId("cart").waitFor();
  const t0 = await p.getByTestId("take-payment").innerText();
  setPrice("CTRFIX-TILE", 4250); // realtime (stock_items now published) should reach the cart without a reload
  await p.waitForFunction((old) => document.querySelector('[data-testid="take-payment"]')?.textContent !== old, t0, { timeout: 10000 })
    .then(() => assert(true, "realtime: the cart picked up the new price without a reload"), () => assert(false, "realtime: cart total did not change"));
  console.log("   take-payment:", t0, "→", await p.getByTestId("take-payment").innerText());

  // Server refuses a stale total (realtime blocked on this page, so the cart keeps the old price)
  const p3 = await newPage(ctx, "rep-1440-norealtime");
  await p3.routeWebSocket(/realtime/, () => { /* never connects */ });
  await openCounter(p3);
  await p3.getByTestId("item-search").fill("CTRFIX");
  await wait(300);
  const before = Number(sql("select count(*) from sales"));
  await p3.getByTestId("take-payment").click();
  await p3.getByRole("dialog", { name: "Take payment" }).waitFor();
  setPrice("CTRFIX-TILE", 4400);
  await p3.getByRole("button", { name: "Exact" }).click();
  await p3.getByTestId("record-sale").click();
  const alert = p3.getByRole("alert").filter({ hasText: /price/i });
  await alert.waitFor({ timeout: 10000 });
  const msg = await alert.innerText();
  console.log("   message:", msg);
  assert(/The price of .*floor tile.* changed to JMD/.test(msg) && !/must add up/.test(msg), "stale price: friendly message names the item and new price");
  assert(Number(sql("select count(*) from sales")) === before, "stale price: nothing recorded");
  await p3.waitForFunction(() => /4,400/.test(document.querySelector('[data-testid="record-sale"]')?.textContent ?? ""), null, { timeout: 8000 })
    .then(() => assert(true, "cart refreshed to the new price after the refusal"), () => assert(false, "cart did not refresh"));
  await wait(400);
  await shot(p3, "counter-1440-price-changed", false);
  await p3.getByRole("button", { name: "Exact" }).click();
  await p3.getByTestId("record-sale").click();
  await p3.getByText(/^Receipt #\d+$/).first().waitFor({ timeout: 15000 });
  assert(Number(sql("select count(*) from sales")) === before + 1, "second try at the new price is recorded");
  await p3.getByRole("button", { name: "New sale" }).click();
  await p3.close();

  // ---------------- offline sale, price changes before it syncs ----------------
  await p.reload();
  await p.getByTestId("item-list").waitFor();
  await p.getByTestId("item-search").fill("CTRFIX");
  const cartEmpty = !(await p.getByTestId("cart").count());
  if (!cartEmpty) await p.getByRole("button", { name: "Clear" }).click();
  await ctx.setOffline(true);
  await p.getByRole("button", { name: /^Add .*mixer tap/ }).click();
  await p.getByTestId("take-payment").click();
  await p.getByRole("dialog", { name: "Take payment" }).waitFor();
  await p.getByRole("button", { name: "Exact" }).click();
  await p.getByTestId("record-sale").click();
  await p.getByText("Sale saved on this device").waitFor({ timeout: 10000 });
  await p.getByRole("button", { name: "New sale" }).click();
  setPrice("CTRFIX-TAP", 7000);
  const b2 = Number(sql("select count(*) from sales"));
  await ctx.setOffline(false);
  await p.getByText(/Ask a manager to record it at the price the customer paid/).waitFor({ timeout: 20000 });
  assert(Number(sql("select count(*) from sales")) === b2, "parked: nothing recorded at the wrong price");
  assert(!(await p.getByRole("button", { name: "Record at price charged" }).count()), "sales rep: no 'Record at price charged'");
  await wait(400);
  await shot(p, "counter-1440-parked-rep", false);

  // Manager / owner on the same device records it at the price charged
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("sb-") || k === "hs-command-auth") localStorage.removeItem(k); });
  await p.close();
  const m = await newPage(ctx, "owner-1440"); // same device (same IndexedDB queue), new sign-in
  await signIn(m, OWNER);
  await m.goto(`${BASE}/counter`);
  await wait(1500);
  if (await m.getByText(/Choose the branch you're selling at/).count()) await m.getByLabel("Branch").selectOption({ label: "Montego Bay" });
  const btn = m.getByRole("button", { name: "Record at price charged" });
  await btn.waitFor({ timeout: 15000 });
  await shot(m, "counter-1440-parked-manager", false);
  await btn.click();
  await m.getByText(/A price changed while this sale waited offline/).waitFor({ state: "detached", timeout: 15000 });
  const last = sql("select s.total||' '||b.slug||' '||si.unit_price from sales s join branches b on b.id=s.branch_id join sale_items si on si.sale_id=s.id order by s.created_at desc limit 1");
  console.log("   recorded:", last);
  assert(/^6500\.00 mobay 6500\.00$/.test(last), "manager retry recorded the parked sale at the price charged (6500) at Montego Bay");
  await ctx.close();

  // ---------------- lost reply: the server records the sale but the answer never arrives ----------------
  setPrice("CTRFIX-TILE", 4000); setPrice("CTRFIX-TAP", 6500);
  const lc = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const lp = await newPage(lc, "rep-lost-reply");
  await signIn(lp, REP);
  await openCounter(lp);
  let dropped = 0;
  await lp.route(/rpc\/record_counter_sale/, async (route) => {
    if (dropped++ === 0) { await route.fetch(); await route.abort("failed"); } else await route.continue();
  });
  await lp.getByTestId("item-search").fill("CTRFIX");
  await lp.getByRole("button", { name: /^Add .*floor tile/ }).click();
  const lb = Number(sql("select count(*) from sales"));
  await lp.getByTestId("take-payment").click();
  await lp.getByRole("dialog", { name: "Take payment" }).waitFor();
  await lp.getByRole("button", { name: "Exact" }).click();
  await lp.getByTestId("record-sale").click();
  await lp.getByText(/Couldn't reach the server\. It will sync by itself, once/).waitFor({ timeout: 10000 })
    .then(() => assert(true, "lost reply while online: 'Couldn't reach the server' note"), () => assert(false, "lost reply note missing"));
  await wait(500);
  await shot(lp, "counter-1440-lost-reply", false);
  await lp.getByRole("button", { name: "New sale" }).click();
  await lp.evaluate(() => window.dispatchEvent(new Event("online")));
  await lp.getByTestId("offline-pill").waitFor({ state: "detached", timeout: 40000 }).catch(() => undefined);
  await wait(1500);
  assert(Number(sql("select count(*) from sales")) === lb + 1, `lost reply: exactly one sale recorded (got ${Number(sql("select count(*) from sales")) - lb})`);
  await lc.close();

  await browser.close();
  console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "no console errors");
})().catch((e) => { console.error(e); process.exit(1); });
