// End-to-end: sign-up's code step, forgot password through the outbox, idle sign-out, and sign-out clearing the site's
// data (PHASE-1-BRIEF.md §9.4). Each runs at phone size (390 × 844) and desktop size (1440 × 900) in a real Chromium
// against the real server and database; any request to another host fails the test. The page's own timers run on
// Playwright's clock where a test needs to move time (the 30-second resend wait, the 30-minute idle limit); what the
// database enforces is moved with a test-only fixture update.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { startApp } from '../helpers/app.js';
import { launch, newContext, screenshotDir, SIZES } from '../helpers/browser.js';
import { waitForEmail, codeFrom, emailsTo } from '../helpers/outbox.js';
import { APP_ENV, PASSWORD, signUpVerified, session, fixture, linkToken, waitTagged } from '../helpers/flows.js';

let t, browser, su;
const shots = screenshotDir();
const NEW_PASSWORD = 'green turtles nap under the old pier';

before(async () => {
  t = await startApp({ env: APP_ENV });
  browser = await launch();
  su = await t.db.connect('postgres');
});
after(async () => {
  await browser?.close();
  await t?.close();
});

async function open(size, { clock = false } = {}) {
  const { context, offHost } = await newContext(browser, size);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (/Content Security Policy|Trusted Type/i.test(m.text())) errors.push(m.text()); });
  if (clock) await page.clock.install();
  return { context, page, offHost, errors };
}

async function done(o, name) {
  assert.deepEqual(o.offHost, [], `${name}: requests to other sites`);
  assert.deepEqual(o.errors, [], `${name}: script errors or policy violations`);
  await o.context.close();
}

async function signInThroughPage(page, email, password) {
  await page.goto(`${t.url}/sign-in`);
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: /^Welcome, / }).waitFor();
}

const businessName = (size) => (size === 'phone' ? 'Ocean Grill' : 'Harbour Cafe');

test('e2e.signup_email_code_step', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const o = await open(size, { clock: true });
      const { page } = o;
      const email = `owner.${size}.${Date.now()}@ocean.test`;
      try {
        await page.goto(`${t.url}/sign-up`);
        await page.getByRole('heading', { name: 'Tell us about your business' }).waitFor();
        assert.match(await page.locator('footer.small-print').innerText(), /Conroy CRM/, 'the product name in the small print');
        await page.getByLabel('Business name').fill(businessName(size));
        await page.getByLabel('Your name').fill('Ann Lee');
        await page.getByLabel('Email').fill(email);
        await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        await page.getByLabel('Country').selectOption('JM');
        assert.equal(await page.getByLabel('Currency').inputValue(), 'JMD', 'Jamaica fills the currency');
        assert.equal(await page.getByLabel('Time zone').inputValue(), 'America/Jamaica', 'and the time zone');
        await page.getByLabel('I agree to the Terms and Privacy policy').check();
        await page.getByRole('button', { name: 'Create my account' }).click();

        await page.getByRole('heading', { name: 'Check your email' }).waitFor();
        assert.match(await page.locator('[data-screen="code"]').innerText(), /We sent a 6-digit code to o•••@ocean\.test\. Type it here to carry on\./);
        const first = codeFrom(await waitForEmail(t.outboxDir, email, { timeout: 8000 }));
        const codeBox = page.getByLabel('6-digit code');

        // A wrong code.
        await codeBox.fill(first === '000000' ? '111111' : '000000');
        await page.getByRole('button', { name: 'Carry on' }).click();
        await page.getByText("That code didn't work. Check the newest email, or send a new code.").waitFor();
        await page.screenshot({ path: join(shots, `code-wrong-${size}.png`), fullPage: true });

        // Send a new code: possible after 30 seconds.
        const resend = page.getByRole('button', { name: 'Send a new code' });
        assert.equal(await resend.isDisabled(), true);
        await page.clock.runFor(31_000);   // the countdown ticks every second
        await page.waitForFunction(() => !document.querySelector('[data-action="resend"]').disabled);
        await resend.click();
        await page.getByText('We sent a new code. Only the newest one works.').waitFor();
        const fresh = codeFrom(await waitForEmail(t.outboxDir, email, { after: 1, timeout: 8000 }));

        // The old code fails; the new one works.
        if (fresh !== first) {
          await codeBox.fill(first);
          await page.getByRole('button', { name: 'Carry on' }).click();
          await page.getByText("That code didn't work. Check the newest email, or send a new code.").waitFor();
        }
        await codeBox.fill(fresh);
        await page.getByRole('button', { name: 'Carry on' }).click();
        // Build step 5: the code leads to the logo step (step 2 of 4), in the business's own name.
        await page.getByRole('heading', { name: 'Add your logo' }).waitFor();
        assert.match(await page.locator('[data-screen="logo"]').innerText(), /Step 2 of 4/);
        assert.equal(await page.title(), `Add your logo · ${businessName(size)}`);
        const { rows: [u] } = await su.query('SELECT email_verified_at FROM crm.users WHERE email_norm = $1', [email]);
        assert.ok(u.email_verified_at, 'the email is confirmed');
        assert.equal((await emailsTo(t.outboxDir, email)).length, 2);
        await done(o, 'signup');
      } catch (e) { await o.context.close(); throw e; }
    });
  }
});

test('e2e.forgot_password_via_outbox', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const acct = await signUpVerified(t, { businessName: businessName(size) });
      assert.equal((await session(t, acct.token)).status, 200, 'signed in elsewhere');
      const o = await open(size);
      const { page } = o;
      try {
        await page.goto(`${t.url}/sign-in`);
        await page.getByRole('link', { name: 'Forgot your password?' }).click();
        await page.getByRole('heading', { name: 'Forgot your password?' }).waitFor();
        await page.getByLabel('Email').fill(acct.email);
        await page.getByRole('button', { name: 'Send the link' }).click();
        await page.getByText("If that email has an account, we've sent a link. It works for 30 minutes.").waitFor();

        const mail = await waitTagged(t, acct.email, 'password_reset');
        const link = `${t.url}/reset#t=${linkToken(mail)}`;
        assert.ok(mail.text.includes(`/reset#t=${linkToken(mail)}`));
        await page.goto(link);
        await page.getByRole('heading', { name: 'Choose a new password' }).waitFor();
        await page.getByLabel('New password').fill(NEW_PASSWORD);
        await page.getByRole('button', { name: 'Save new password' }).click();
        await page.getByText("Password changed. You've been signed out on your other devices.").waitFor();
        assert.equal(new URL(page.url()).hash, '', 'the link token is gone from the address bar');
        assert.equal((await session(t, acct.token)).status, 401, 'signed out elsewhere');

        await page.getByRole('link', { name: 'Sign in' }).click();
        await page.getByLabel('Email').fill(acct.email);
        await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await page.getByRole('heading', { name: `Welcome, Ann. This is ${businessName(size)}'s CRM.` }).waitFor();
        await done(o, 'forgot');
      } catch (e) { await o.context.close(); throw e; }
    });
  }
});

test('e2e.idle_sign_out', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const acct = await signUpVerified(t, { businessName: businessName(size) });
      const o = await open(size, { clock: true });
      const { page, context } = o;
      try {
        await signInThroughPage(page, acct.email, PASSWORD);
        const cookie = (await context.cookies()).find((c) => c.name === '__Host-crm_s');
        assert.ok(cookie, 'signed in');

        // One minute before the 30-minute limit: the warning. Stay signed in works.
        await page.clock.fastForward('29:00');
        await page.getByText("You'll be signed out in 60 seconds to keep your data safe.").waitFor();
        await page.screenshot({ path: join(shots, `idle-warning-${size}.png`), fullPage: true });
        await Promise.all([
          page.waitForResponse((r) => r.url().endsWith('/api/session') && r.request().headers()['x-crm-passive'] === undefined),
          page.getByRole('button', { name: 'Stay signed in' }).click(),
        ]);
        await page.locator('[data-screen="idle-warning"]').waitFor({ state: 'detached' });
        assert.equal(await page.getByRole('heading', { name: /^Welcome, / }).count(), 1, 'still on Home');

        // Then nothing more: the warning comes back, the server's limit passes, and the page signs out.
        await page.clock.fastForward('29:00');
        await page.getByText("You'll be signed out in 60 seconds to keep your data safe.").waitFor();
        await fixture(su, "UPDATE crm.sessions SET last_activity_at = now() - interval '31 minutes' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [cookie.value]);
        await page.clock.fastForward('01:00');
        await page.getByRole('heading', { name: "You've been signed out" }).waitFor();
        assert.match(await page.locator('[data-screen="signed-out"]').innerText(),
          new RegExp(`You were signed out after 30 minutes without activity, to keep ${businessName(size)}'s data safe\\. Please sign in again\\.`));
        assert.equal(await page.getByText(`Welcome, Ann`).count(), 0, 'the page content is gone');
        await page.screenshot({ path: join(shots, `signed-out-idle-${size}.png`), fullPage: true });
        assert.equal((await session(t, cookie.value)).status, 401, 'the old cookie no longer works');
        await done(o, 'idle');
      } catch (e) { await o.context.close(); throw e; }
    });
  }
});

test('e2e.sign_out_clears_site_data', async (tt) => {
  for (const size of Object.keys(SIZES)) {
    await tt.test(size, async () => {
      const name = businessName(size);
      const acct = await signUpVerified(t, { businessName: name, ownerName: 'Marcia Brown' });
      const o = await open(size);
      const { page, context } = o;
      try {
        // Two pages of the business in this tab's history: the one after signing in, and a fresh load of Home.
        await signInThroughPage(page, acct.email, PASSWORD);
        await page.goto(`${t.url}/home?again=1`);
        await page.getByRole('heading', { name: `Welcome, Marcia. This is ${name}'s CRM.` }).waitFor();
        const cookie = (await context.cookies()).find((c) => c.name === '__Host-crm_s');
        assert.ok(cookie);
        assert.ok(await page.evaluate(() => localStorage.getItem('crm.accounts')), 'the accounts list was kept on the device');

        if (size === 'phone') await page.getByRole('button', { name: 'More' }).click();
        const [res] = await Promise.all([
          page.waitForResponse((r) => r.url().endsWith('/api/auth/sign-out')),
          page.getByRole('button', { name: 'Sign out' }).click(),
        ]);
        assert.equal(res.status(), 204);
        // The cached pages go (findings WEB-08, S3, S4: not "cookies" or "storage", which also took the device cookie
        // and "Your accounts on this device").
        assert.equal((await res.allHeaders())['clear-site-data'], '"cache"');
        await page.getByRole('heading', { name: "You've been signed out" }).waitFor();
        assert.match(await page.locator('[data-screen="signed-out"]').innerText(), /You've signed out\. See you next time\./);
        const left = await context.cookies();
        assert.equal(left.filter((c) => c.name === '__Host-crm_s').length, 0, 'the session cookie is gone');
        assert.deepEqual(left.filter((c) => c.name.startsWith('__Host-crm')).map((c) => c.name), ['__Host-crm_dev'], 'the device cookie stays');
        assert.equal(await page.evaluate(() => sessionStorage.length), 0, 'nothing kept for the tab');
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['crm.accounts'], 'only the accounts list is kept');
        assert.equal((await session(t, cookie.value)).status, 401);

        // The back button shows nothing from the business: the page before is loaded again, finds no session, and
        // shows the sign-in page, where "Your accounts on this device" still offers the way back (UI.md §3.2).
        await page.goBack();
        assert.equal(new URL(page.url()).pathname, '/home');
        await page.getByRole('heading', { name: 'Sign in' }).waitFor();
        const accounts = page.locator('[data-block="accounts"]');
        assert.equal(await accounts.count(), 1, 'the accounts list survives signing out');
        assert.match(await accounts.innerText(), new RegExp(name));
        const text = await page.evaluate(() => {
          const copy = document.body.cloneNode(true);
          copy.querySelector('[data-block="accounts"]')?.remove();
          return copy.innerText + document.title;
        });
        assert.ok(!text.includes(name), 'no business name outside the accounts list');
        assert.ok(!(await page.evaluate(() => document.body.innerText)).includes('Marcia'), "no person's name");

        // Signing in again on the same browser is not a "new sign-in" (finding S3): still the one notice from the
        // first sign-in on this browser.
        const notices = async () => (await emailsTo(t.outboxDir, acct.email)).filter((m) => m.tag === 'security_notice' && /^New sign-in/.test(m.subject)).length;
        await waitTagged(t, acct.email, 'security_notice');
        assert.equal(await notices(), 1);
        await signInThroughPage(page, acct.email, PASSWORD);
        await new Promise((r) => setTimeout(r, 1500));
        assert.equal(await notices(), 1, 'no second "New sign-in" email for the same browser');
        await done(o, 'sign-out');
      } catch (e) { await o.context.close(); throw e; }
    });
  }
});
