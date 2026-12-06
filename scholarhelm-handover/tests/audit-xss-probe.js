const { chromium, devices } = require("playwright");
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices["iPhone 13"] }); const p = await ctx.newPage();
  const W = (t = 400) => p.waitForTimeout(t); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(() => { try { const t = Date.now() + 864e6; localStorage.setItem("sc-trust", JSON.stringify({ "admin:sf1": t, "teacher:dean": t })); } catch (_) {} });
  const PAY = 'Paul <img src=x onerror="window.__xss=(window.__xss||0)+1">';
  const hit = async (where) => console.log(where, "xss fired:", await p.evaluate(() => window.__xss || 0));
  const out = async () => { await p.click("#role-btn"); await W(300); await p.click("#sign-out"); await W(400); };
  await p.goto("file://" + process.cwd() + "/../source/ScholarHelm-JA.html"); await W(900);
  // gate
  await p.click('[data-role="security"]'); await p.fill("[name=sid]", "GATE-DHS-01"); await p.fill("[name=pin]", "1470"); await p.click("#auth-form button[type=submit]"); await W(600);
  await p.selectOption("#gate-form [name=idType]", "nid"); await p.fill("#gate-form [name=name]", PAY); await p.fill("#gate-form [name=idNo]", "1234567"); await p.check("#gate-form [name=photoOk]"); await p.check("#gate-form [name=notExpired]"); await p.fill("#gate-form [name=whom]", PAY); await p.fill("#gate-form textarea", PAY); await p.click("#gate-form button[type=submit]"); await W(600);
  await p.click('.tab[data-tab="gatelog"]'); await W(400); await hit("gate log");
  await out();
  // admin: staff notice + lost and found + support
  await p.click('[data-role="admin"]'); await p.fill("[name=sid]", "ADM-DHS-01"); await p.fill("[name=pin]", "9753"); await p.click("#auth-form button[type=submit]"); await W(700);
  await p.locator('.life-sec [data-tool="snotice"]').click(); await W(400); await p.fill("#sn-form [name=title]", PAY); await p.fill("#sn-form textarea", PAY); await p.click("#sn-form button[type=submit]"); await W(500); await hit("staff notice");
  await p.click("[data-panel-close]"); await W(300);
  await p.locator('.life-sec [data-tool="lost"]').click(); await W(400); await p.fill("#lf-form [name=what]", PAY); await p.click("#lf-form button[type=submit]"); await W(500); await hit("lost & found");
  await p.click("[data-panel-close]"); await W(300);
  await p.locator('.life-sec [data-tool="surveys"]').click(); await W(400); await p.fill("#sv-form [name=q]", PAY); await p.fill("#sv-form [name=opts]", "a, b"); await p.click("#sv-form button[type=submit]"); await W(500); await hit("survey");
  await p.click("[data-panel-close]"); await W(300);
  await p.locator('.shortcut-tiles [data-tool="security"]').click(); await W(400); await p.click('.seg[data-seg="secview"] button[data-v="log"]'); await W(500); await hit("activity log");
  await p.click("[data-panel-close]"); await W(300);
  await p.click(".search-bar"); await W(300); await p.fill("#q-input", PAY); await W(400); await hit("search");
  console.log("errors:", errs.slice(0, 3)); await b.close();
})();
