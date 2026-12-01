// Counter (POS): offline proof + screenshots (Playwright). LOCAL ONLY.
// Needs: local Supabase, the test users (scripts/create-test-users.sh), counter stock with SKUs CTRTEST-* at
// mobay + negril (see the report), and a build served by
//   npx vite build --outDir /tmp/hs-counter-dist && npx vite preview --outDir /tmp/hs-counter-dist --port 4406 --strictPort
// Run from dashboard/:  NODE_PATH=$(npm root -g) node src/features/counter/scripts/counter-e2e.cjs
// Proves brief §8: two sales made OFFLINE, then reconnect (two tabs open, both try to sync) ⇒ both recorded once,
// no duplicates, stock down at the seller's branch only. Writes screenshots/counter/*.png.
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
const levels = () => sql("select i.sku||'@'||b.slug||'='||l.qty::numeric(12,0) from stock_levels l join stock_items i on i.id=l.stock_item_id join branches b on b.id=l.branch_id where i.sku like 'CTRTEST-%' and i.sku<>'CTRTEST-SINK' order by 1").split("\n");
const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exitCode = 1; } else console.log("ok  ", m); };

async function context(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: width <= 430 ? 844 : 900 }, deviceScaleFactor: width <= 430 ? 2 : 1 });
  return ctx;
}
async function newPage(ctx, tag) {
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to fetch|ERR_INTERNET_DISCONNECTED|net::ERR|WebSocket/.test(m.text())) errors.push(`[${tag}] ${m.text()}`); });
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
const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
async function openCounter(p) {
  await p.goto(`${BASE}/counter`);
  await p.getByTestId("item-list").waitFor({ timeout: 20000 });
}
const addItem = (p, re) => p.getByRole("button", { name: re }).first().click();
async function pay(p, how) {
  await p.getByTestId("take-payment").click();
  await p.getByRole("dialog", { name: "Take payment" }).waitFor();
  if (how === "cash") await p.getByRole("button", { name: "Exact" }).click();
  if (how === "split") {
    await p.getByRole("radio", { name: "Split" }).click();
    const amounts = p.getByLabel("Amount");
    await amounts.nth(0).fill("2000");
    const due = Number((await p.getByTestId("record-sale").innerText()).replace(/[^0-9.]/g, ""));
    await amounts.nth(1).fill(String(due - 2000));
  }
  if (how === "card") await p.getByRole("radio", { name: "Card terminal" }).click();
  await p.getByTestId("record-sale").click();
}

(async () => {
  const browser = await chromium.launch();
  const before = { sales: Number(sql("select count(*) from sales")), levels: levels() };
  console.log("before", before);

  // ---------------- Sales rep at Montego Bay, 1440 ----------------
  const ctx = await context(browser, 1440);
  const p = await newPage(ctx, "rep-1440");
  await signIn(p, REP);
  await openCounter(p);
  await shot(p, "counter-1440-empty-cart");

  // one ONLINE sale: tile ×2 by +, hinge by typed barcode + Enter (what a USB scanner does)
  await addItem(p, /^Add .*floor tile/);
  await addItem(p, /^Add .*floor tile/);
  await p.getByTestId("item-search").fill("0012345678905");
  await p.getByTestId("item-search").press("Enter");
  await p.getByTestId("cart").waitFor();
  await shot(p, "counter-1440-cart");
  await p.getByTestId("take-payment").click();
  await p.getByRole("dialog", { name: "Take payment" }).waitFor();
  await p.getByLabel("Cash given").fill("7000");
  await wait(300);
  await shot(p, "counter-1440-payment-cash-change");
  await p.getByTestId("record-sale").click();
  await p.getByText(/^Receipt #\d+$/).first().waitFor({ timeout: 15000 });
  await wait(900);
  await shot(p, "counter-1440-receipt");
  await p.getByRole("button", { name: "New sale" }).click();
  await wait(400);

  // ---------------- OFFLINE ×2, then reconnect with TWO tabs open ----------------
  const p2 = await newPage(ctx, "rep-1440-tab2");
  await p2.goto(`${BASE}/counter?tab=today`);
  await wait(1500);
  const salesBeforeOffline = Number(sql("select count(*) from sales"));
  const levelsBeforeOffline = levels();
  await ctx.setOffline(true);
  await p.getByTestId("offline-pill").waitFor({ timeout: 5000 });
  // sale A: tile ×3, cash
  for (let i = 0; i < 3; i++) await addItem(p, /^Add .*floor tile/);
  await pay(p, "cash");
  await p.getByText("Sale saved on this device").waitFor({ timeout: 10000 });
  await wait(700);
  await shot(p, "counter-1440-offline-receipt");
  await p.getByRole("button", { name: "New sale" }).click();
  // sale B: tap ×1 + hinge ×2, split cash + card
  await addItem(p, /^Add .*mixer tap/);
  await addItem(p, /^Add .*butt hinge/);
  await addItem(p, /^Add .*butt hinge/);
  await pay(p, "split");
  await p.getByText("Sale saved on this device").waitFor({ timeout: 10000 });
  await p.getByRole("button", { name: "New sale" }).click();
  await p.getByText("Offline – 2 sales waiting to sync").waitFor({ timeout: 5000 });
  await wait(300);
  await shot(p, "counter-1440-offline-pill-2-waiting");
  assert(Number(sql("select count(*) from sales")) === salesBeforeOffline, "offline: nothing reached the database yet");

  await ctx.setOffline(false); // both tabs get "online" at the same moment and both try to sync
  await p.getByTestId("offline-pill").waitFor({ state: "detached", timeout: 20000 });
  await wait(2500); // let any racing retry finish
  const after = Number(sql("select count(*) from sales"));
  assert(after === salesBeforeOffline + 2, `reconnect: exactly 2 new sales (got ${after - salesBeforeOffline})`);
  const dup = sql("select count(*) from (select client_id from sales group by client_id having count(*)>1) d");
  assert(dup === "0", "no duplicate client_id");
  const last2 = sql("select s.receipt_no||' '||b.slug||' '||s.total||' items='||(select string_agg(si.sku||'x'||si.quantity::numeric(12,0), ',' order by si.sku) from sale_items si where si.sale_id=s.id)||' pays='||(select count(*) from payments p where p.sale_id=s.id) from sales s join branches b on b.id=s.branch_id order by s.created_at desc limit 2").split("\n");
  console.log("synced sales:", last2);
  const moves = sql("select count(*) from stock_movements m join sale_items si on si.id=m.sale_item_id join sales s on s.id=si.sale_id where s.id in (select id from sales order by created_at desc limit 2)");
  assert(moves === "3", `3 stock movements for the 3 sale lines (got ${moves})`);
  const lv = levels();
  console.log("levels before offline", levelsBeforeOffline, "\nlevels after sync     ", lv);
  const get = (arr, k) => Number(arr.find((x) => x.startsWith(k + "=")).split("=")[1]);
  assert(get(lv, "CTRTEST-TILE@mobay") === get(levelsBeforeOffline, "CTRTEST-TILE@mobay") - 3, "tile at Montego Bay down by 3");
  assert(get(lv, "CTRTEST-TAP@mobay") === get(levelsBeforeOffline, "CTRTEST-TAP@mobay") - 1, "tap at Montego Bay down by 1");
  assert(get(lv, "CTRTEST-HINGE@mobay") === get(levelsBeforeOffline, "CTRTEST-HINGE@mobay") - 2, "hinge at Montego Bay down by 2");
  for (const s of ["TILE", "TAP", "HINGE"]) assert(get(lv, `CTRTEST-${s}@negril`) === get(levelsBeforeOffline, `CTRTEST-${s}@negril`), `${s} at Negril unchanged`);

  await p.goto(`${BASE}/counter?tab=today`);
  await p.getByRole("table").waitFor({ timeout: 10000 });
  await shot(p, "counter-1440-today-sales");
  await p.goto(`${BASE}/counter?tab=deposit`);
  await wait(800);
  await shot(p, "counter-1440-deposit");
  await p.goto(`${BASE}/counter`);
  await p.getByTestId("item-list").waitFor();
  await p.getByRole("button", { name: "Scan barcode with the camera" }).click();
  await wait(1500);
  await shot(p, "counter-1440-scanner-no-camera");
  await p.keyboard.press("Escape");
  await p.goto(`${BASE}/counter?lock=1`);
  await wait(800);
  await shot(p, "counter-1440-pin-lock");
  await ctx.close();

  // ---------------- Phone 390 (rep) ----------------
  const pc = await context(browser, 390);
  const pp = await newPage(pc, "rep-390");
  await signIn(pp, REP);
  await openCounter(pp);
  await addItem(pp, /^Add .*floor tile/);
  await addItem(pp, /^Add .*butt hinge/);
  await wait(400);
  await pp.screenshot({ path: path.join(OUT, "counter-390-cart.png") });
  await shot(pp, "counter-390-cart-full");
  await pp.getByTestId("take-payment").click();
  await pp.getByRole("dialog", { name: "Take payment" }).waitFor();
  await pp.getByRole("button", { name: "Exact" }).click();
  await wait(300);
  await pp.screenshot({ path: path.join(OUT, "counter-390-payment.png") });
  await pp.getByRole("button", { name: "Back to cart" }).click();
  await pp.getByRole("button", { name: "Clear" }).click();
  await pc.close();

  // ---------------- Owner at Negril: drawer + end-of-day close ----------------
  const oc = await context(browser, 1440);
  const op = await newPage(oc, "owner-1440");
  await signIn(op, OWNER);
  await op.goto(`${BASE}/counter`);
  await wait(1500);
  if (await op.getByText(/Choose the branch you're selling at/).count()) {
    await op.getByLabel("Branch").selectOption({ label: "Negril (Head Office)" });
  }
  await op.getByTestId("item-list").waitFor({ timeout: 20000 });
  if (await op.getByRole("button", { name: /^Open drawer/ }).count()) {
    await op.getByLabel("Opening float").fill("5000");
    await op.getByRole("button", { name: /^Open drawer/ }).click();
    await op.getByText("Drawer open").waitFor({ timeout: 10000 });
  }
  await addItem(op, /^Add .*mixer tap/);
  await pay(op, "cash");
  await op.getByText(/^Receipt #\d+$/).first().waitFor({ timeout: 15000 });
  await op.getByRole("button", { name: "New sale" }).click();
  await shot(op, "counter-1440-owner-negril-drawer-open");
  await op.goto(`${BASE}/counter/close`);
  await op.getByLabel("Cash counted in the drawer").waitFor({ timeout: 15000 });
  await wait(1200);
  await op.getByLabel("Cash counted in the drawer").fill("11300");
  await wait(300);
  await shot(op, "close-1440-count");
  const oc390 = await context(browser, 390);
  const op390 = await newPage(oc390, "owner-390");
  await signIn(op390, OWNER);
  await op390.goto(`${BASE}/counter/close`);
  await wait(1500);
  if (await op390.getByText(/Choose the branch you're closing at/).count()) await op390.getByLabel("Branch").selectOption({ label: "Negril (Head Office)" });
  await op390.getByLabel("Cash counted in the drawer").waitFor({ timeout: 15000 });
  await wait(1000);
  await shot(op390, "close-390-count");
  await oc390.close();
  await op.getByTestId("close-drawer").click();
  await op.getByText(/^Closed at/).waitFor({ timeout: 10000 });
  await wait(900);
  await shot(op, "close-1440-closed");
  console.log("drawer:", sql("select opening_float||' expected='||expected_cash||' counted='||counted_cash||' variance='||variance from cash_drawer_sessions order by closed_at desc nulls last limit 1"));
  await oc.close();

  await browser.close();
  console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "no console errors");
})().catch((e) => { console.error(e); process.exit(1); });
