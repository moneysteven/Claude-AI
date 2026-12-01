// Today screen: realtime proof + screenshots (Playwright). LOCAL ONLY.
// Needs: local Supabase, the test users (scripts/create-test-users.sh), a build served by
//   npx vite build --outDir /tmp/hs-today-dist && npx vite preview --outDir /tmp/hs-today-dist --port 4402 --strictPort
// Run from dashboard/:  NODE_PATH=$(npm root -g) node src/features/today/scripts/today-e2e.cjs
// Writes screenshots/today/*.png and prints the realtime timing (website submit_quote -> row on Today).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..", "..", "..");
const BASE = process.env.BASE_URL || "http://localhost:4402";
const OUT = path.join(ROOT, "screenshots", "today");
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const API = env.VITE_SUPABASE_URL, ANON = env.VITE_SUPABASE_ANON_KEY;
const PW = "Foundation-Test-2026";
const OWNER = "foundation-owner@test.local", REP = "foundation-rep@test.local";
const SAMPLE = process.argv.includes("--sample");
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const phone = () => `876-555-${String(Math.floor(1000 + Math.random() * 8999))}`;

async function rpc(fn, body, token) {
  const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${token || ANON}`, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}
async function token(email) {
  const r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: PW }) });
  return (await r.json()).access_token;
}
const submitQuote = (name, branch, lines) => rpc("submit_quote", { payload: { name, phone: phone(), branch, honeypot: "", lines } });

async function page(browser, width, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width <= 430 ? 844 : 900 }, deviceScaleFactor: width <= 430 ? 2 : 1, ...opts });
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error") errors.push(`[${width}] ${m.text()}`); });
  p.on("pageerror", (e) => errors.push(`[${width}] pageerror ${e.message}`));
  return { ctx, p };
}
async function signIn(p, email) {
  await p.goto(`${BASE}/sign-in`);
  await p.getByLabel("Work email").fill(email);
  await p.locator('input[type="password"]').fill(PW);
  await p.getByRole("button", { name: /^Sign in$/ }).click();
  await p.waitForURL(/\/today/, { timeout: 15000 });
  await p.getByRole("status").filter({ hasText: "Live" }).waitFor({ timeout: 15000 });
  await wait(900);
}
const shot = async (p, name, full = true) => { await p.screenshot({ path: path.join(OUT, name), fullPage: full }); console.log("saved", name); };

(async () => {
  const browser = await chromium.launch();
  const ownerToken = await token(OWNER);
  let loadedSample = false;
  if (SAMPLE) {
    const r = await rpc("load_sample_data", {}, ownerToken).catch((e) => ({ error: String(e) }));
    loadedSample = !r?.error;
    console.log("load_sample_data", JSON.stringify(r));
  }
  try {
    // 1. Owner, 1440: initial state.
    const { ctx, p } = await page(browser, 1440);
    await signIn(p, OWNER);
    await p.evaluate(() => localStorage.setItem("hs:branch-scope", "all"));
    await p.reload(); await p.getByRole("status").filter({ hasText: "Live" }).waitFor(); await wait(900);
    await shot(p, `01-owner-${SAMPLE ? "sample" : "start"}-1440.png`);

    // 2. Realtime proof: the website's public RPC (anon key), nothing touches this page.
    const tileBefore = await p.locator('a[aria-label^="New quote requests"]').getAttribute("aria-label");
    const name = `Marsha${String.fromCharCode(65 + (Date.now() % 26))}${Date.now() % 1000} Brown`;
    const t0 = Date.now();
    const res = await submitQuote(name, "mobay", [{ product: "upvc-casement", material: "uPVC", finish: "White", width_in: 36, height_in: 48, quantity: 2, size_to_confirm: false }]);
    const tSaved = Date.now();
    const row = p.locator("[data-feed-id]").filter({ hasText: `Quote from ${name.split(" ")[0]}` }).first();
    await row.waitFor({ timeout: 5000 });
    const tShown = Date.now();
    const text = (await row.innerText()).replace(/\s+/g, " ");
    const ripple = await p.locator('[data-branch-pin="montegobay"] [data-ripple]').count();
    await wait(250);
    await shot(p, "02-owner-realtime-highlight-1440.png", false);
    await wait(500);
    const tileAfter = await p.locator('a[aria-label^="New quote requests"]').getAttribute("aria-label");
    const fresh = await row.getAttribute("data-fresh");
    console.log(`REALTIME ${res.quote_number}: rpc ${tSaved - t0} ms, visible on Today ${tShown - t0} ms after submit (no reload)`);
    console.log(`  feed row: "${text}"`);
    console.log(`  tile: "${tileBefore}" -> "${tileAfter}"; MoBay pin ripple elements: ${ripple}; highlighted: ${fresh}`);
    if (tShown - t0 > 2000) errors.push(`realtime too slow: ${tShown - t0} ms`);
    await wait(2200);
    console.log(`  highlight after 2s: ${await row.getAttribute("data-fresh")}`);

    // 3. Realtime must survive branch-scope changes, navigation and offline/online (test quotes: "Ztd<N> Tester").
    let n = 0;
    const live = (pg) => pg.getByRole("status").filter({ hasText: /^\s*Live\s*$/ }).waitFor({ timeout: 8000 });
    async function expectQuote(pg, label, branch, product, shouldShow = true) {
      const first = `Ztd${++n}${Date.now() % 1000}`;
      const t0 = Date.now();
      await submitQuote(`${first} Tester`, branch, [product]);
      const row = pg.locator("[data-feed-id]").filter({ hasText: `Quote from ${first}` }).first();
      const shown = await row.waitFor({ timeout: shouldShow ? 5000 : 2500 }).then(() => true, () => false);
      const ms = Date.now() - t0;
      const ok = shown === shouldShow && (!shown || ms <= 2000);
      console.log(`  ${label}: ${shown ? `SEEN in ${ms} ms` : "not seen"} -> ${ok ? "OK" : "FAIL"}${shown ? ` | "${(await row.innerText()).replace(/\s+/g, " ")}"` : ""}`);
      if (!ok) errors.push(`realtime: ${label}`);
    }
    const door = { product: "steel-6p-32w", quantity: 1 };
    const win = { product: "upvc-casement", material: "uPVC", finish: "White", width_in: 36, height_in: 48, quantity: 1, size_to_confirm: false };

    await p.locator('[data-branch-pin="montegobay"]').click(); await live(p);
    await wait(600);
    await shot(p, "03-owner-scope-montegobay-1440.png");
    await expectQuote(p, "scoped MoBay, MoBay quote", "mobay", win);
    await expectQuote(p, "scoped MoBay, Negril quote (must NOT show)", "negril", door, false);
    await p.locator('[data-branch-pin="lucea"]').click(); await live(p);
    await expectQuote(p, "scoped Lucea, Lucea quote", "lucea", door);
    await p.getByRole("button", { name: "Show all branches" }).click(); await live(p);
    await expectQuote(p, "back on All branches, Negril quote (steel door text)", "negril", door);
    // quick toggle without waiting for the join
    await p.locator('[data-branch-pin="falmouth"]').click(); await wait(60);
    await p.getByRole("button", { name: "Show all branches" }).click(); await live(p);
    await expectQuote(p, "after quick toggle", "falmouth", win);
    // Today -> Quotes -> Today (SPA navigation)
    await p.locator('nav a[href="/quotes"]').first().click(); await p.waitForURL(/\/quotes/); await wait(800);
    await p.locator('nav a[href="/today"]').first().click(); await p.waitForURL(/\/today/); await live(p);
    await expectQuote(p, "after Today -> Quotes -> Today", "ochorios", win);
    // offline / online
    await ctx.setOffline(true); await wait(500);
    const pillOff = (await p.getByRole("status").filter({ hasText: /Offline|Reconnecting|Connecting|Live/ }).first().innerText()).trim();
    console.log(`  offline pill: "${pillOff}" -> ${pillOff === "Offline" ? "OK" : "FAIL"}`);
    if (pillOff !== "Offline") errors.push("pill not Offline");
    await shot(p, "09-owner-offline-pill-1440.png", false);
    await ctx.setOffline(false);
    const tBack = Date.now(); await live(p); console.log(`  back online: Live after ${Date.now() - tBack} ms`);
    await expectQuote(p, "after offline -> online", "mobay", win);
    await wait(2400);

    // dark mode
    await p.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await wait(300);
    await shot(p, "04-owner-dark-1440.png", false);
    await p.evaluate(() => document.documentElement.removeAttribute("data-theme"));
    for (const w of [1280, 1024, 768]) { await p.setViewportSize({ width: w, height: 900 }); await wait(400); await shot(p, `05-owner-${w}.png`); }
    await ctx.close();

    // 4. Owner phone.
    { const { ctx, p } = await page(browser, 390); await signIn(p, OWNER); await shot(p, "06-owner-390.png");
      await submitQuote("Marsha Phone", "ochorios", [{ product: "upvc-casement", finish: "Black", width_in: 24, height_in: 36, quantity: 1 }]);
      await p.locator("[data-feed-id]").filter({ hasText: "Quote from Marsha" }).first().waitFor({ timeout: 5000 });
      await wait(300); await shot(p, "07-owner-realtime-390.png", false); await ctx.close(); }

    // 5. Sales rep (Montego Bay): own branch only, no cost/profit anywhere.
    for (const w of [1440, 390]) {
      const { ctx, p } = await page(browser, w);
      await signIn(p, REP);
      const body = await p.locator("main").innerText();
      const otherBranch = await p.locator("[data-branch-pin]").evaluateAll((els) => els.map((e) => e.getAttribute("data-branch-pin")));
      console.log(`REP ${w}: pins=${JSON.stringify(otherBranch)} cost/profit words=${/\b(cost|profit|margin)\b/i.test(body)}`);
      await shot(p, `08-rep-${w}.png`);
      await ctx.close();
    }

    // 6. Reduced motion: a new quote still appears (opacity only), no errors.
    { const { ctx, p } = await page(browser, 1440, { reducedMotion: "reduce" }); await signIn(p, OWNER);
      const t0 = Date.now(); await submitQuote("Reduced Motion", "falmouth", [{ product: "steel-6p-32w", quantity: 2 }]);
      await p.locator("[data-feed-id]").filter({ hasText: "Quote from Reduced" }).first().waitFor({ timeout: 5000 });
      console.log(`REDUCED MOTION: visible after ${Date.now() - t0} ms`); await ctx.close(); }
  } finally {
    if (loadedSample) console.log("clear_sample_data", JSON.stringify(await rpc("clear_sample_data", {}, ownerToken).catch((e) => String(e))));
    await browser.close();
  }
  console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "No console errors.");
})().catch((e) => { console.error(e); process.exit(1); });
