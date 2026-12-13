// End-to-end: settings, My account and Help (build steps 7 and 8), PHASE-1-BRIEF.md §9.4. Each test runs at phone size
// (390 × 844) and desktop size (1440 × 900) in a real Chromium against the real server and database. Any request to
// another host fails the test, and so does any script error, policy violation or dialog.
//   e2e.settings_change_asks_code_once     the first settings change asks for the emailed code; a second within
//                                          10 minutes does not; after 10 minutes it asks again
//   e2e.open_another_account_and_switch    Account → Open another account → sign-up with a second email; the neutral
//                                          sign-in page lists both businesses; tapping one opens its branded page;
//                                          clearing the list works
//   e2e.xss_payloads_render_as_text        markup in a business name and a person's name shows as text everywhere
//                                          (header, title, sign-in page, settings, account, emails); no dialog
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { startApp } from '../helpers/app.js';
import { launch, newContext, screenshotDir, SIZES, layoutProblems } from '../helpers/browser.js';
import { codeFrom } from '../helpers/outbox.js';
import { APP_ENV, PASSWORD, signUpVerified, signIn, csrfOf, endSettingsWindow, tenantOf, waitTagged, tagged, nextIp, fromIp } from '../helpers/flows.js';

let t, browser, su;
const shots = screenshotDir();

before(async () => {
  t = await startApp({ env: APP_ENV });
  browser = await launch();
  su = await t.db.connect('postgres');
});
after(async () => {
  await su?.end();
  await browser?.close();
  await t?.close();
});

// ---- Helpers ------------------------------------------------------------------------------------------------------------

async function open(size, { token } = {}) {
  const { context, offHost } = await newContext(browser, size);
  await context.setExtraHTTPHeaders(fromIp(nextIp()));
  if (token) {
    await context.addCookies([{ name: '__Host-crm_s', value: token, domain: new URL(t.url).hostname, path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  }
  const page = await context.newPage();
  const errors = [], dialogs = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (/Content Security Policy|Trusted Type/i.test(m.text())) errors.push(m.text()); });
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss().catch(() => {}); });
  return { context, page, offHost, errors, dialogs };
}

function clean(o, name) {
  assert.deepEqual(o.offHost, [], `${name}: requests to other sites`);
  assert.deepEqual(o.errors, [], `${name}: script errors or policy violations`);
  assert.deepEqual(o.dialogs, [], `${name}: dialogs`);
}

async function withPage(size, opts, fn) {
  const o = await open(size, opts);
  try { return await fn(o); } finally { await o.context.close().catch(() => {}); }
}

const stamp = () => `${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
const tenantRow = async (email) => {
  const { tenant_id: id } = await tenantOf(su, email);
  return (await su.query('SELECT id, name, accent_color, country, currency, time_zone, signin_link FROM crm.tenants WHERE id = $1', [id])).rows[0];
};

// The code panel: the code was just emailed; type it and carry on.
async function typeEmailedCode(page, email, before) {
  const panel = page.locator('[data-screen="code-panel"]');
  await panel.getByRole('heading', { name: 'Type the code from your email' }).waitFor();
  const code = codeFrom(await waitTagged(t, email, 'email_code', { after: before }));
  await panel.getByText(/To keep your business safe, we sent a 6-digit code to .+\. Type it here\./).waitFor();
  await panel.getByLabel('6-digit code').fill(code);
  await panel.getByRole('button', { name: 'Carry on' }).click();
  await panel.waitFor({ state: 'detached' });
}

// A menu link (the bottom bar on phones, the side menu on desktop).
const menu = (page, name) => page.locator('nav.bottom-bar:visible, nav.side-menu:visible').getByRole('link', { name, exact: true });

// ---- e2e.settings_change_asks_code_once ----------------------------------------------------------------------------------

test('e2e.settings_change_asks_code_once', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const businessName = size === 'phone' ? 'Saffron Kitchen' : 'Nutmeg Bakehouse';
      const a = await signUpVerified(t, { businessName });
      await endSettingsWindow(su, a.token);   // as if 10 minutes had passed since sign-up's code
      await withPage(size, { token: a.token }, async (o) => {
        const { page } = o;
        await page.goto(`${t.url}/home`);
        await page.getByRole('heading', { name: /^Welcome, Ann/ }).waitFor();
        await menu(page, 'Settings').click();
        await page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        const place = page.locator('[data-section="place"]');
        assert.equal(await place.getByLabel('Country').inputValue(), 'JM');
        assert.equal(await place.getByLabel('Time zone').inputValue(), 'America/Jamaica');

        // 1. The first change: the code panel, then the change goes ahead.
        let codes = (await tagged(t, a.email, 'email_code')).length;
        await place.getByLabel('Country').selectOption('CA');
        assert.equal(await place.getByLabel('Currency').inputValue(), 'CAD', 'the country fills in its currency');
        await place.getByLabel('Time zone').selectOption('America/Toronto');
        await place.getByRole('button', { name: 'Save country, currency and time zone' }).click();
        await page.locator('[data-screen="code-panel"]').waitFor();
        assert.deepEqual(await layoutProblems(page), [], 'code panel layout');
        await typeEmailedCode(page, a.email, codes);
        await place.getByText(`Saved. Everyone in ${businessName} sees this now.`).waitFor();
        let row = await tenantRow(a.email);
        assert.deepEqual([row.country.trim(), row.currency.trim(), row.time_zone], ['CA', 'CAD', 'America/Toronto']);

        // 2. Within 10 minutes: two more changes, no code.
        codes = (await tagged(t, a.email, 'email_code')).length;
        await place.getByLabel('Time zone').selectOption('America/Vancouver');
        await place.getByRole('button', { name: 'Save country, currency and time zone' }).click();
        await place.getByText(`Saved. Everyone in ${businessName} sees this now.`).waitFor();
        const colour = page.locator('[data-section="colour"]');
        await colour.getByRole('button', { name: 'Teal' }).click();
        const saved = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/brand' && r.request().method() === 'PUT' && r.status() === 200);
        await colour.getByRole('button', { name: 'Save colour' }).click();
        await saved;
        assert.equal(await page.locator('[data-screen="code-panel"]').count(), 0, 'no code panel');
        assert.equal((await tagged(t, a.email, 'email_code')).length, codes, 'no new code was sent');
        row = await tenantRow(a.email);
        assert.equal(row.time_zone, 'America/Vancouver');
        await page.screenshot({ path: join(shots, `settings-code-once-${size}.png`), fullPage: true });

        // 3. After 10 minutes: it asks again (here for a new email on My account).
        await endSettingsWindow(su, a.token);
        await menu(page, 'Account').click();
        await page.getByRole('heading', { name: 'My account' }).waitFor();
        await page.getByRole('button', { name: 'Change email' }).click();
        const moved = `moved.${stamp()}@harbour.test`;
        await page.getByLabel('New email').fill(moved);
        codes = (await tagged(t, a.email, 'email_code')).length;
        await page.getByRole('button', { name: 'Send the link' }).click();
        await typeEmailedCode(page, a.email, codes);
        await page.getByText(/We sent a link to .+\. It works for 30 minutes\./).waitFor();
        await waitTagged(t, moved, 'security_notice');
        clean(o, 'settings');
      });
    });
  }
});

// ---- e2e.open_another_account_and_switch ----------------------------------------------------------------------------------

test('e2e.open_another_account_and_switch', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const firstName = size === 'phone' ? 'Ginger Grocers' : 'Cinnamon Cycles';
      const secondName = size === 'phone' ? 'Pepper Painters' : 'Clove Cleaners';
      const a = await signUpVerified(t, { businessName: firstName });
      const aRow = await tenantRow(a.email);
      await withPage(size, { token: a.token }, async (o) => {
        const { page } = o;
        await page.goto(`${t.url}/home`);
        await page.getByRole('heading', { name: `Welcome, Ann. This is ${firstName}'s CRM.` }).waitFor();

        // My account → Open another account → the sign-up page.
        await menu(page, 'Account').click();
        await page.getByRole('heading', { name: 'My account' }).waitFor();
        const another = page.locator('[data-section="another"]');
        await another.getByRole('button', { name: 'Open another account' }).click();
        await another.getByText(`This signs you out of ${firstName} on this device`).waitFor();
        await another.getByRole('button', { name: 'Sign out and open another account' }).click();
        await page.getByRole('heading', { name: 'Tell us about your business' }).waitFor();
        assert.equal(new URL(page.url()).pathname, '/sign-up');
        assert.equal((await signIn(t, a.email, PASSWORD)).res.status, 200, 'the first account still works');

        // Sign-up with a second email, through the page.
        const email = `second.${stamp()}@pepper.test`;
        await page.getByLabel('Business name').fill(secondName);
        await page.getByLabel('Your name').fill('Ann Lee');
        await page.getByLabel('Email').fill(email);
        await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        await page.getByLabel('Country').selectOption('JM');
        await page.getByLabel('I agree to the Terms and Privacy policy').check();
        await page.getByRole('button', { name: 'Create my account' }).click();
        await page.getByRole('heading', { name: 'Check your email' }).waitFor();
        await page.getByLabel('6-digit code').fill(codeFrom(await waitTagged(t, email, 'email_code')));
        await page.getByRole('button', { name: 'Carry on' }).click();
        await page.getByRole('heading', { name: 'Add your logo' }).waitFor();
        const bRow = await tenantRow(email);
        assert.notEqual(bRow.id, aRow.id, 'a second business');

        // The neutral sign-in page lists both businesses.
        await page.goto(`${t.url}/sign-in`);
        const box = page.locator('[data-block="accounts"]');
        await box.getByRole('heading', { name: 'Your accounts on this device' }).waitFor();
        const names = await box.locator('.account-item > span:last-child').allInnerTexts();
        assert.deepEqual(names.map((n) => n.trim()).sort(), [firstName, secondName].sort());
        assert.deepEqual(await layoutProblems(page), [], 'sign-in with both accounts');
        await page.screenshot({ path: join(shots, `another-account-list-${size}.png`), fullPage: true });

        // Tapping one opens its own sign-in page; signing in there switches to it.
        await box.getByRole('link', { name: firstName }).click();
        await page.waitForURL(`${t.url}/s/${aRow.signin_link}`);
        await page.getByRole('heading', { name: firstName }).waitFor();
        assert.equal(await page.title(), `Sign in · ${firstName}`);
        await page.getByLabel('Email').fill(a.email);
        await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        await page.getByRole('button', { name: 'Sign in' }).click();
        await page.getByRole('heading', { name: `Welcome, Ann. This is ${firstName}'s CRM.` }).waitFor();
        assert.equal(await page.title(), `Home · ${firstName}`);

        // Clearing the list. (A signed-in page puts its own business back, so the list is checked once this device is
        // signed out: here its session ends on the server, as the idle limit would end it.)
        await page.goto(`${t.url}/sign-in`);
        await box.getByRole('link', { name: secondName }).waitFor();
        await box.getByRole('button', { name: 'Clear this list' }).click();
        await page.getByText('The list is cleared on this device.').waitFor();
        assert.equal(await page.evaluate(() => localStorage.getItem('crm.accounts')), null, 'nothing kept on the device');
        const cookie = (await o.context.cookies()).find((c) => c.name === '__Host-crm_s');
        const ended = await su.query("DELETE FROM crm.sessions WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [cookie.value]);
        assert.equal(ended.rowCount, 1, 'the session on this device ended');
        await page.reload();
        await page.getByRole('heading', { name: 'Sign in' }).waitFor();
        assert.equal(await page.locator('[data-block="accounts"]').count(), 0, 'the list is gone after a reload');
        clean(o, 'another account');
      });
    });
  }
});

// ---- e2e.xss_payloads_render_as_text ----------------------------------------------------------------------------------

test('e2e.xss_payloads_render_as_text', async (tt) => {
  const businessName = '<img src=x onerror=alert(1)>';
  const ownerName = '"><script>alert(2)</script>';
  const renamed = '"><svg onload=alert(3)>';
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const a = await signUpVerified(t, { businessName, ownerName });
      const row = await tenantRow(a.email);
      assert.equal(row.name, businessName, 'stored as typed');
      const other = await signIn(t, a.email, PASSWORD);
      const notice = await waitTagged(t, a.email, 'security_notice');   // "New sign-in", sent before any rename below

      // No markup ever runs or becomes an element: no injected image, script or svg, and the text is the text.
      const noMarkup = async (page, where) => {
        const found = await page.evaluate(() => ({
          img: document.querySelectorAll('img[src="x"], img[onerror]').length,
          script: [...document.scripts].filter((s) => !s.src).length,
          svg: document.querySelectorAll('svg[onload]').length,
          handlers: [...document.querySelectorAll('*')].filter((el) => [...el.attributes].some((at) => at.name.startsWith('on'))).length,
        }));
        assert.deepEqual(found, { img: 0, script: 0, svg: 0, handlers: 0 }, `${where}: no markup from the names`);
      };

      await withPage(size, { token: a.token }, async (o) => {
        const { page } = o;
        await page.goto(`${t.url}/home`);
        await page.getByRole('heading', { name: `Welcome, ${ownerName}. This is ${businessName}'s CRM.` }).waitFor();
        assert.equal(await page.title(), `Home · ${businessName}`);
        assert.equal(await page.locator('[data-brand-name]:visible').first().innerText(), businessName, 'the header');
        await noMarkup(page, 'home');

        await menu(page, 'Settings').click();
        await page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        assert.equal(await page.getByLabel('Business name').inputValue(), businessName);
        assert.equal(await page.title(), `Business and branding · ${businessName}`);
        await noMarkup(page, 'settings');

        await menu(page, 'Account').click();
        await page.getByRole('heading', { name: 'My account' }).waitFor();
        assert.equal(await page.getByLabel('Your name').inputValue(), ownerName);
        await noMarkup(page, 'account');

        await menu(page, 'Help').click();
        await page.getByRole('heading', { name: 'Help', exact: true }).waitFor();
        await page.getByLabel('Search the guide').fill(ownerName);
        await page.getByText(/Nothing in the guide matches/).waitFor();
        assert.ok((await page.locator('.guide-none').innerText()).includes(ownerName), 'the search words shown as text');
        await noMarkup(page, 'help');
        clean(o, 'signed in');
      });

      // The business's sign-in page, and the neutral one with "Your accounts on this device".
      await withPage(size, {}, async (o) => {
        const { page } = o;
        await page.goto(`${t.url}/s/${row.signin_link}`);
        await page.getByRole('heading', { name: businessName }).waitFor();
        assert.equal(await page.title(), `Sign in · ${businessName}`);
        await noMarkup(page, 'branded sign-in');
        await page.getByLabel('Email').fill(a.email);
        await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        await page.getByRole('button', { name: 'Sign in' }).click();
        await page.getByRole('heading', { name: /^Welcome, / }).waitFor();
        await page.goto(`${t.url}/sign-in`);
        await page.locator('[data-block="accounts"]').getByRole('link', { name: businessName }).waitFor();
        await noMarkup(page, 'accounts list');

        // A live rename to another payload reaches a second open page as text.
        await withPage(size, { token: other.token }, async (two) => {
          await two.page.goto(`${t.url}/home`);
          await two.page.getByRole('heading', { name: /^Welcome, / }).waitFor();
          const r = await t.request('PUT', '/api/brand', { json: { name: renamed }, cookie: `__Host-crm_s=${a.token}`, csrf: await csrfOf(t, a.token), headers: fromIp(nextIp()) });
          assert.equal(r.status, 200, r.text);
          await two.page.waitForFunction((n) => document.title === `Home · ${n}`, renamed, { timeout: 3000 });
          assert.equal(await two.page.locator('[data-brand-name]:visible').first().innerText(), renamed);
          await noMarkup(two.page, 'after a live rename');
          clean(two, 'second page');
        });
        clean(o, 'sign-in pages');
      });

      // Emails: the HTML part escapes the names; the plain-text part has them as typed. The sign-up code email, sent
      // before the email is confirmed, carries neither name at all (finding WEB-06), so the names are checked in the
      // "New sign-in" notice the first sign-in sent.
      const code = await waitTagged(t, a.email, 'email_code');
      const unescape = (html) => html.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      for (const n of [businessName, ownerName, 'alert(', 'onerror']) {
        assert.ok(![unescape(code.html), code.text, code.subject].some((part) => part.includes(n)), `the code email has no ${n}`);
      }
      const mail = notice;
      assert.ok(!mail.html.includes('<img src=x') && !mail.html.includes('<script>alert') && !mail.html.includes('onerror=alert(1)>'), 'escaped in the HTML');
      const decoded = mail.html.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      assert.ok(decoded.includes(businessName), 'shown as text in the HTML (escaped, then read back)');
      assert.ok(mail.text.includes(businessName), 'as typed in the plain text');
      assert.ok(!/[\r\n]/.test(mail.subject));
    });
  }
});
