// e2e.layout_checks (PHASE-1-BRIEF.md §9.4, UI.md §0, §18, §20): every phase-1 screen built so far, at phone size
// (390 × 844) and desktop size (1440 × 900), in a real Chromium against the real server: no sideways scroll, tap
// targets of at least 44 px, text in boxes of at least 16 px, readable accent buttons, every control reachable by
// keyboard, nothing loaded from another site, no Content Security Policy violation, and Trusted Types enforced.
// Screenshots go to CRM_SCREENSHOT_DIR (default: the temp directory) for review and for the guide.
//
// Screens so far (steps 1 to 4): the server's 404 page, the loading shell, "Something went wrong" with its support
// code, "You're offline" (which tries again by itself), the in-app "We couldn't find that", sign-up step 1 and its
// code step, the neutral sign-in page (with and without "Your accounts on this device"), the business's own sign-in
// page, forgot password, choose a new password, confirm a new email, Home in the signed-in frame (with the phone's
// More list), the idle warning, signed out and paused. Step 5 adds sign-up steps 2 to 4 ("Add your logo" with a
// picture and with initials, "Your colour", "You're all set"), Settings › Business and branding, the code panel and
// the business's sign-in page with its logo. Step 7 adds My account (with its email and password forms open, and the
// "Open another account" question) and the country, currency and time zone on the settings page; step 8 adds Help
// with search results and with nothing found. Step 9 (the gate) adds the states left: the logo step's file messages,
// the colour step's "We darkened it a little", Settings after a save, a new password and a new email once done, the
// business's sign-in page after a wrong password, and the sign-in page, Home and Settings in dark mode.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { startApp } from '../helpers/app.js';
import { launch, newContext, layoutProblems, keyboardReach, screenshotDir, SIZES } from '../helpers/browser.js';
import { APP_ENV, PASSWORD, signUp, signUpVerified, signIn, tenantOf, addPerson, fixture, tagged, waitTagged, linkToken, nextIp, fromIp } from '../helpers/flows.js';
import { fixturesDir, fixtureFile, uploadLogo } from '../helpers/brand.js';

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

// Opens a page in a fresh context and collects everything that must stay empty.
async function open(size, { colorScheme = 'light', setup } = {}) {
  const { context, offHost } = await newContext(browser, size);
  await context.emulateMedia?.({ colorScheme });
  const page = await context.newPage();
  await page.emulateMedia({ colorScheme });
  const cspViolations = [];
  const pageErrors = [];
  page.on('console', (m) => { if (/Content Security Policy|Trusted Type/i.test(m.text())) cspViolations.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  if (setup) await setup(page, context);
  return { context, page, offHost, cspViolations, pageErrors };
}

// productName: the one screen that shows APP_NAME (sign-up step 1 and its code step), only in the small print.
async function checkScreen(name, size, o, { allowMissingModules = false, productName = false, tabs = 12 } = {}) {
  const { page } = o;
  const problems = await layoutProblems(page);
  assert.deepEqual(problems, [], `${name} at ${size}: layout`);
  const unreached = await keyboardReach(page, tabs);
  assert.deepEqual(unreached, [], `${name} at ${size}: controls the keyboard cannot reach`);
  // Focus is visible on the main button when reached by keyboard (the one in front: an open dialog's, not the inert
  // page's behind it).
  const focusStyle = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.btn-main')].find((b) => !b.closest('[inert]'));
    if (!el) return null;
    el.focus();
    const cs = getComputedStyle(el);
    return { outline: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
  });
  if (focusStyle) assert.ok(focusStyle.outline !== 'none' && focusStyle.width >= 2, `${name} at ${size}: visible focus ring`);
  assert.deepEqual(o.offHost, [], `${name} at ${size}: requests to other sites`);
  assert.deepEqual(o.cspViolations, [], `${name} at ${size}: CSP violations`);
  if (!allowMissingModules) assert.deepEqual(o.pageErrors, [], `${name} at ${size}: script errors`);
  // Nothing on any screen uses the word the owner ruled out, and the product name stays off these screens.
  const text = await page.evaluate(() => document.body.innerText + ' ' + document.title);
  assert.ok(!/\bfree\b/i.test(text), `${name}: the word "free"`);
  if (productName) {
    const small = await page.evaluate(() => {
      const f = document.querySelector('footer.small-print');
      return f ? { text: f.innerText, size: parseFloat(getComputedStyle(f).fontSize), body: parseFloat(getComputedStyle(document.body).fontSize) } : null;
    });
    assert.ok(small && /Conroy CRM/.test(small.text), `${name}: the product name in the small print`);
    assert.ok(small.size < small.body, `${name}: the small print is smaller than the body text (${small.size}px)`);
    assert.ok(!/Conroy CRM/.test(text.replace(small.text, '')), `${name}: the product name only in the small print`);
  } else {
    assert.ok(!/Conroy CRM/.test(text), `${name}: the product name`);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.screenshot({ path: join(shots, `${name}-${size}.png`), fullPage: true });
}

// A signed-in (or code-step) browser: the session cookie as the server sets it.
function withCookie(context, token) {
  return context.addCookies([{ name: '__Host-crm_s', value: token, domain: new URL(t.url).hostname, path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
}

const SERVER_ERROR = { error: 'server_error', message: 'Something went wrong on our side. Please try again.', requestId: '7f3e92ad5a6b4c3d2e1f0a9b8c7d6e5f' };

test('e2e.layout_checks', async (t2) => {
  for (const size of Object.keys(SIZES)) {
    await t2.test(`the 404 page (${size})`, async () => {
      const o = await open(size);
      try {
        const r = await o.page.goto(`${t.url}/nothing-here`);
        assert.equal(r.status(), 404);
        await o.page.getByRole('heading', { name: "We couldn't find that page" }).waitFor();
        assert.equal(await o.page.title(), 'Page not found');
        // Its stylesheet loaded (the card has its border radius), with no script on the page at all.
        assert.equal(await o.page.locator('.card').evaluate((el) => getComputedStyle(el).borderTopLeftRadius), '16px');
        assert.equal(await o.page.locator('script').count(), 0);
        await checkScreen('404-page', size, o);
        await o.page.getByRole('link', { name: 'Go to the sign-in page' }).click();
        await o.page.waitForURL(`${t.url}/sign-in`);
      } finally { await o.context.close(); }
    });

    await t2.test(`the loading shell (${size})`, async () => {
      // Hold the session call so the loading placeholder stays on screen.
      let release;
      const held = new Promise((r) => { release = r; });
      const o = await open(size, {
        setup: (page) => page.route('**/api/session', async (route) => { await held; await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify(SERVER_ERROR) }); }),
      });
      try {
        await o.page.goto(`${t.url}/sign-in`);
        await o.page.locator('.loading').waitFor();
        assert.equal(await o.page.locator('[aria-busy="true"]').count(), 1);
        await checkScreen('loading', size, o);
      } finally { release(); await o.context.close(); }
    });

    await t2.test(`"Something went wrong" with its support code (${size})`, async () => {
      let calls = 0;
      const o = await open(size, {
        setup: (page) => page.route('**/api/session', (route) => { calls++; return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify(SERVER_ERROR) }); }),
      });
      try {
        await o.page.goto(`${t.url}/home`);
        await o.page.getByRole('heading', { name: 'Something went wrong' }).waitFor();
        assert.equal(await o.page.title(), 'Something went wrong');
        const body = await o.page.locator('[data-screen="problem"]').innerText();
        assert.match(body, /Something went wrong on our side\. Please try again\./);
        assert.match(body, /If it keeps happening, tell your owner this code: 7F3E-92AD\./);
        // Focus moves to the heading so a screen reader reads the new screen.
        assert.equal(await o.page.evaluate(() => document.activeElement?.tagName), 'H1');
        await checkScreen('problem', size, o);
        await Promise.all([o.page.waitForResponse('**/api/session'), o.page.getByRole('button', { name: 'Try again' }).click()]);
        await o.page.getByRole('heading', { name: 'Something went wrong' }).waitFor();
        assert.ok(calls >= 2, 'Try again asks the server again');
      } finally { await o.context.close(); }
    });

    await t2.test(`"Something went wrong" in dark mode (${size})`, async () => {
      const o = await open(size, {
        colorScheme: 'dark',
        setup: (page) => page.route('**/api/session', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify(SERVER_ERROR) })),
      });
      try {
        await o.page.goto(`${t.url}/home`);
        await o.page.getByRole('heading', { name: 'Something went wrong' }).waitFor();
        const bg = await o.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        assert.equal(bg, 'rgb(15, 18, 22)', 'dark background');
        await checkScreen('problem-dark', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`"You're offline", then back by itself (${size})`, async () => {
      let offline = true;
      let calls = 0;
      const o = await open(size, {
        setup: (page) => page.route('**/api/session', (route) => {
          calls++;
          if (offline) return route.abort('internetdisconnected');
          return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify(SERVER_ERROR) });
        }),
      });
      try {
        await o.page.goto(`${t.url}/settings/business`);
        await o.page.getByRole('heading', { name: "You're offline" }).waitFor();
        assert.match(await o.page.locator('[data-screen="offline"]').innerText(), /You're offline\. We'll try again when you're back\./);
        await checkScreen('offline', size, o);
        // The connection comes back: the page tries again without being asked.
        offline = false;
        const before = calls;
        await o.page.evaluate(() => window.dispatchEvent(new Event('online')));
        await o.page.getByRole('heading', { name: 'Something went wrong' }).waitFor();
        assert.ok(calls > before, 'asked the server again when back online');
      } finally { await o.context.close(); }
    });

    await t2.test(`the in-app "We couldn't find that" (${size})`, async () => {
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/sign-in`);
        await o.page.getByRole('heading', { name: 'Sign in' }).waitFor();
        await o.page.evaluate(() => { history.pushState(null, '', '/no-such-screen'); window.dispatchEvent(new PopStateEvent('popstate')); });
        await o.page.getByRole('heading', { name: "We couldn't find that" }).waitFor();
        assert.match(await o.page.locator('[data-screen="not-found"]').innerText(), /It may have been deleted\./);
        assert.equal(await o.page.title(), 'Not found');
        await checkScreen('not-found', size, o);
        // Its button moves within the app, without a reload.
        await o.page.evaluate(() => { window.__sameDocument = true; });
        await o.page.getByRole('link', { name: 'Go to the sign-in page' }).click();
        await o.page.getByRole('heading', { name: 'Sign in' }).waitFor();
        assert.equal(await o.page.evaluate(() => window.__sameDocument), true);
        assert.equal(new URL(o.page.url()).pathname, '/sign-in');
      } finally { await o.context.close(); }
    });

    await t2.test(`sign-up, step 1 (${size})`, async () => {
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/sign-up`);
        await o.page.getByRole('heading', { name: 'Tell us about your business' }).waitFor();
        assert.equal(await o.page.title(), 'Create your account');
        assert.equal(await o.page.locator('.step').innerText(), 'Step 1 of 4');
        // Every box has a visible label, and the password box says what it wants before anything is typed.
        for (const label of ['Business name', 'Your name', 'Email', 'Country', 'Currency', 'Time zone']) {
          assert.equal(await o.page.getByLabel(label, { exact: true }).count(), 1, label);
        }
        const hint = await o.page.evaluate(() => {
          const ids = document.querySelector('input[name="password"]').getAttribute('aria-describedby').split(' ');
          return document.getElementById(ids[0]).textContent;
        });
        assert.match(hint, /characters or more/);
        await checkScreen('sign-up', size, o, { productName: true, tabs: 20 });
        // Sending it empty: each problem beside its box, in plain words, and the first box gets the focus.
        await o.page.getByRole('button', { name: 'Create my account' }).click();
        await o.page.getByText('Please tick the box to agree before you carry on.').waitFor();
        assert.equal(await o.page.evaluate(() => document.activeElement?.name), 'businessName');
        await checkScreen('sign-up-problems', size, o, { productName: true, tabs: 20 });
      } finally { await o.context.close(); }
    });

    await t2.test(`sign-up, the code step (${size})`, async () => {
      const s1 = await signUp(t);
      assert.equal(s1.res.status, 202);
      const o = await open(size, { setup: (page, context) => withCookie(context, s1.token) });
      try {
        await o.page.goto(`${t.url}/sign-up`);
        await o.page.getByRole('heading', { name: 'Check your email' }).waitFor();
        // With the cookie alone the server names no address (a decoy cookie could not: findings T1 and WEB-04).
        assert.match(await o.page.locator('[data-screen="code"]').innerText(), /We sent a 6-digit code to your email address\./);
        // A reload in the tab that signed up: the tab kept the address sign-up's reply gave.
        assert.equal(s1.res.json.sentTo, 'a•••@ocean.test');
        await o.page.evaluate((to) => sessionStorage.setItem('crm.signup.to', to), s1.res.json.sentTo);
        await o.page.reload();
        await o.page.getByRole('heading', { name: 'Check your email' }).waitFor();
        assert.match(await o.page.locator('[data-screen="code"]').innerText(), /We sent a 6-digit code to a•••@ocean\.test\./);
        const box = o.page.getByLabel('6-digit code');
        assert.equal(await box.getAttribute('inputmode'), 'numeric');
        assert.equal(await box.getAttribute('autocomplete'), 'one-time-code');
        assert.equal(await o.page.getByRole('button', { name: 'Send a new code' }).isDisabled(), true);
        await checkScreen('sign-up-code', size, o, { productName: true });
      } finally { await o.context.close(); }
    });

    await t2.test(`sign-in, neutral (${size})`, async () => {
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/sign-in`);
        await o.page.getByRole('heading', { name: 'Sign in' }).waitFor();
        assert.equal(await o.page.locator('[data-block="accounts"]').count(), 0, 'no accounts list on a new device');
        assert.match(await o.page.locator('footer.small-print').innerText(), /Secured sign-in/);
        await checkScreen('sign-in', size, o);
        // A wrong password: one plain message, the password box emptied and focused.
        await o.page.getByLabel('Email').fill('nobody@ocean.test');
        await o.page.getByLabel('Password', { exact: true }).fill('not the right one at all');
        await o.page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await o.page.getByText("That email and password don't match. Please try again.").waitFor();
        assert.equal(await o.page.getByLabel('Password', { exact: true }).inputValue(), '');
        await checkScreen('sign-in-wrong', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`sign-in with "Your accounts on this device" (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Mandeville Coffee' });
      const link = acct.me.business.signinLink;
      const o = await open(size, {
        setup: (page) => page.addInitScript(([l]) => {
          if (!localStorage.getItem('crm.accounts')) localStorage.setItem('crm.accounts', JSON.stringify([{ link: l, name: 'Mandeville Coffee', accent: '#0f766e' }]));
        }, [link]),
      });
      try {
        await o.page.goto(`${t.url}/sign-in`);
        await o.page.getByRole('heading', { name: 'Your accounts on this device' }).waitFor();
        assert.equal(await o.page.getByRole('link', { name: 'Mandeville Coffee' }).getAttribute('href'), `/s/${link}`);
        await checkScreen('sign-in-accounts', size, o, { tabs: 16 });
        await o.page.getByRole('button', { name: 'Clear this list' }).click();
        await o.page.getByText('The list is cleared on this device.').waitFor();
        assert.equal(await o.page.evaluate(() => localStorage.getItem('crm.accounts')), null);
      } finally { await o.context.close(); }
    });

    await t2.test(`the business's own sign-in page (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Negril Dive Shop' });
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/s/${acct.me.business.signinLink}`);
        await o.page.locator('[data-screen="branded-sign-in"]').waitFor();
        await checkScreen('branded-sign-in', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`forgot password (${size})`, async () => {
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/reset`);
        await o.page.getByRole('heading', { name: 'Forgot your password?' }).waitFor();
        await checkScreen('forgot', size, o);
        await o.page.getByLabel('Email').fill(`nobody.${size}@ocean.test`);
        await o.page.getByRole('button', { name: 'Send the link' }).click();
        await o.page.getByText("If that email has an account, we've sent a link. It works for 30 minutes.").waitFor();
        await checkScreen('forgot-sent', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`choose a new password (${size})`, async () => {
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/reset#t=${'A'.repeat(86)}`);
        await o.page.getByRole('heading', { name: 'Choose a new password' }).waitFor();
        await checkScreen('reset', size, o);
        // A link that does not work: said plainly, with the way to ask for a new one.
        await o.page.getByLabel('New password').fill('green turtles nap under the old pier');
        await o.page.getByRole('button', { name: 'Save new password' }).click();
        await o.page.getByText('This link has expired or was already used. Please ask for a new one.').waitFor();
        await checkScreen('reset-bad-link', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`confirm a new email (${size})`, async () => {
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/email-change#t=${'B'.repeat(86)}`);
        await o.page.getByRole('heading', { name: 'Confirm your new email' }).waitFor();
        await checkScreen('email-change', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`Home in the signed-in frame, then signed out (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Ocho Rios Tours', ownerName: 'Keisha Grant' });
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/home`);
        await o.page.getByRole('heading', { name: "Welcome, Keisha. This is Ocho Rios Tours's CRM." }).waitFor();
        assert.equal(await o.page.title(), 'Home · Ocho Rios Tours');
        assert.equal(await o.page.locator('.topbar .brand-name').innerText(), 'Ocho Rios Tours');
        const bars = await o.page.evaluate(() => ({
          bottom: getComputedStyle(document.querySelector('.bottom-bar')).display !== 'none',
          side: getComputedStyle(document.querySelector('.side-menu')).display !== 'none',
        }));
        assert.deepEqual(bars, size === 'phone' ? { bottom: true, side: false } : { bottom: false, side: true });
        await checkScreen('home', size, o, { tabs: 24 });
        if (size === 'phone') {
          await o.page.getByRole('button', { name: 'More' }).click();
          await o.page.locator('#more-sheet').waitFor();
          await checkScreen('home-more', size, o, { tabs: 24 });
        }
        await o.page.getByRole('button', { name: 'Sign out' }).click();
        await o.page.getByRole('heading', { name: "You've been signed out" }).waitFor();
        assert.equal(await o.page.title(), 'Signed out');
        await checkScreen('signed-out', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`the idle warning (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Treasure Beach Inn' });
      const o = await open(size, { setup: async (page, context) => { await withCookie(context, acct.token); await page.clock.install(); } });
      try {
        await o.page.goto(`${t.url}/home`);
        await o.page.getByRole('heading', { name: /^Welcome, / }).waitFor();
        await o.page.clock.fastForward('29:00');
        await o.page.locator('[data-screen="idle-warning"]').waitFor();
        assert.equal(await o.page.evaluate(() => document.activeElement?.textContent), 'Stay signed in', 'the button has the focus');
        await checkScreen('idle-warning', size, o, { tabs: 16 });
      } finally { await o.context.close(); }
    });

    await t2.test(`paused (${size})`, async () => {
      // A member of staff the owner paused (an owner cannot be paused).
      const acct = await signUpVerified(t, { businessName: 'Montego Bakery' });
      const owner = await tenantOf(su, acct.email);
      const sam = await addPerson(t, owner.tenant_id);
      const s = await signIn(t, sam.email, sam.password);
      assert.equal(s.res.status, 200, s.res.text);
      await fixture(su, "UPDATE crm.memberships SET status = 'paused', paused_reason = 'owner', paused_at = now(), paused_by = $3 WHERE tenant_id = $1 AND user_id = $2",
        [owner.tenant_id, sam.userId, owner.user_id]);
      const o = await open(size, { setup: (page, context) => withCookie(context, s.token) });
      try {
        const r = await Promise.all([o.page.waitForResponse('**/api/session'), o.page.goto(`${t.url}/home`)]);
        assert.equal(r[0].status(), 423);
        await o.page.getByRole('heading', { name: 'Your account has been paused' }).waitFor();
        assert.match(await o.page.locator('[data-screen="paused"]').innerText(), /Please contact your business's owner\./);
        await checkScreen('paused', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`sign-up steps 2 to 4 (${size})`, async () => {
      // The full session the email code gives; the steps carry on from the logo (nothing saved yet).
      const acct = await signUpVerified(t, { businessName: 'Ocho Rios Grill' });
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/sign-up`);
        await o.page.getByRole('heading', { name: 'Add your logo' }).waitFor();
        assert.equal(await o.page.title(), 'Add your logo · Ocho Rios Grill');
        await checkScreen('signup-logo', size, o, { productName: true, tabs: 20 });
        await o.page.locator('[data-input="logo-file"]').setInputFiles(join(fixturesDir, 'logo.png'));
        await o.page.locator('[data-block="logo-fitted"]').waitFor({ state: 'visible' });
        await checkScreen('signup-logo-chosen', size, o, { productName: true, tabs: 24 });
        await o.page.getByRole('button', { name: 'Back' }).click();
        await o.page.getByRole('button', { name: 'Skip: make a logo from my initials' }).click();
        await o.page.getByRole('heading', { name: 'A logo from your initials' }).waitFor();
        await checkScreen('signup-logo-initials', size, o, { productName: true, tabs: 40 });
        await o.page.getByRole('button', { name: 'Save logo' }).click();
        await o.page.getByRole('heading', { name: 'Your colour' }).waitFor();
        await checkScreen('signup-colour', size, o, { productName: true, tabs: 40 });
        await o.page.getByRole('button', { name: 'Use this colour' }).click();
        await o.page.getByRole('heading', { name: "You're all set" }).waitFor();
        await checkScreen('signup-all-set', size, o, { tabs: 24 });
      } finally { await o.context.close(); }
    });

    await t2.test(`Settings › Business and branding, and the code panel (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Lucea Fish Fry' });
      assert.equal((await uploadLogo(t, acct, fixtureFile('logo.png'))).status, 200);
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/settings/business`);
        await o.page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        assert.equal(await o.page.title(), 'Business and branding · Lucea Fish Fry');
        await checkScreen('settings-business', size, o, { tabs: 70 });
        await fixture(su, "UPDATE crm.sessions SET settings_fresh_until = now() - interval '1 minute' WHERE token_hash = sha256(convert_to($1, 'UTF8'))", [acct.token]);
        await o.page.getByRole('button', { name: 'Save colour' }).click();
        await o.page.locator('[data-screen="code-panel"]').waitFor();
        await o.page.getByText(/we sent a 6-digit code to/).waitFor();
        assert.equal(await o.page.evaluate(() => document.getElementById('app').inert), true, 'the page behind is inert');
        await checkScreen('code-panel', size, o, { tabs: 10 });
        await o.page.keyboard.press('Escape');
        await o.page.locator('[data-screen="code-panel"]').waitFor({ state: 'detached' });
        assert.equal(await o.page.evaluate(() => document.getElementById('app').inert), false, 'usable again');
      } finally { await o.context.close(); }
    });

    await t2.test(`My account (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Montego Pottery', ownerName: 'Keisha Grant' });
      await signIn(t, acct.email, PASSWORD);   // another device, for the list
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/account`);
        await o.page.getByRole('heading', { name: 'My account' }).waitFor();
        await o.page.locator('[data-device="other"]').waitFor();
        assert.equal(await o.page.title(), 'My account · Montego Pottery');
        assert.equal(await o.page.getByLabel('Your name').inputValue(), 'Keisha Grant');
        await checkScreen('account', size, o, { tabs: 40 });
        await o.page.getByRole('button', { name: 'Change email' }).click();
        await o.page.getByRole('button', { name: 'Change password' }).click();
        await o.page.getByRole('button', { name: 'Sign out all other devices' }).click();
        await o.page.getByRole('button', { name: 'Open another account' }).click();
        await o.page.getByLabel('New password').fill('short');
        await checkScreen('account-open-forms', size, o, { tabs: 50 });
        await o.page.getByLabel('Phone').fill('call me');
        await o.page.getByRole('button', { name: 'Save my details' }).click();
        await o.page.getByText('Please use only numbers, spaces and + ( ) - . in the phone number.').waitFor();
        await checkScreen('account-phone-problem', size, o, { tabs: 50 });
      } finally { await o.context.close(); }
    });

    await t2.test(`Help, with search results and with nothing found (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Falmouth Florist' });
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/help`);
        await o.page.getByRole('heading', { name: 'Help', exact: true }).waitFor();
        assert.equal(await o.page.title(), 'Help · Falmouth Florist');
        for (const title of ['Getting started', 'Signing in', 'Your sign-in link', 'Changing your name, logo and colour', 'Your account and password', 'Opening another account']) {
          await o.page.getByRole('heading', { name: title, exact: true, level: 2 }).waitFor();
        }
        await checkScreen('help', size, o, { tabs: 30 });
        await o.page.getByLabel('Search the guide').fill('change my logo');
        await o.page.getByRole('button', { name: 'Search', exact: true }).click();
        const first = o.page.locator('.guide-hit').first();
        await first.waitFor();
        assert.match(await first.innerText(), /Your logo/);
        await checkScreen('help-results', size, o, { tabs: 30 });
        // A result moves to its place in the guide, on the same screen.
        await o.page.evaluate(() => { window.__sameScreen = 'yes'; });
        await first.click();
        await o.page.waitForURL(`${t.url}/help#your-logo`);
        await o.page.waitForFunction(() => { const r = document.getElementById('your-logo').getBoundingClientRect(); return r.top >= 0 && r.top < 200; });
        assert.equal(await o.page.evaluate(() => window.__sameScreen), 'yes');
        assert.equal(await o.page.getByLabel('Search the guide').inputValue(), 'change my logo', 'the search stays');
        await o.page.getByLabel('Search the guide').fill('zzqq');
        await o.page.getByText('Nothing in the guide matches "zzqq".', { exact: false }).waitFor();
        await checkScreen('help-nothing-found', size, o, { tabs: 30 });
        // Opening at a place (the "?" links).
        await o.page.goto(`${t.url}/help#your-account-and-password`);
        await o.page.waitForFunction(() => { const r = document.getElementById('your-account-and-password').getBoundingClientRect(); return r.top >= 0 && r.top < 200; });
      } finally { await o.context.close(); }
    });

    await t2.test(`the business's sign-in page with its logo (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Negril Snacks' });
      assert.equal((await uploadLogo(t, acct, fixtureFile('logo.png'))).status, 200);
      const { rows: [b] } = await su.query('SELECT signin_link FROM crm.tenants WHERE id = $1', [(await tenantOf(su, acct.email)).tenant_id]);
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/s/${b.signin_link}`);
        await o.page.locator('img.signin-logo').waitFor();
        assert.equal(await o.page.title(), 'Sign in · Negril Snacks');
        await checkScreen('signin-branded-logo', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`sign-up step 2: the file messages (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Runaway Bay Cafe' });
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/sign-up`);
        await o.page.getByRole('heading', { name: 'Add your logo' }).waitFor();
        const input = o.page.locator('[data-input="logo-file"]');
        await input.setInputFiles(join(fixturesDir, 'too-big.png'));
        await o.page.getByText('This file is 2.1 MB. Please choose one under 2 MB.').waitFor();
        await checkScreen('signup-logo-too-big', size, o, { productName: true, tabs: 20 });
        await input.setInputFiles(join(fixturesDir, 'logo.gif'));
        await o.page.getByText('Please choose a PNG, JPG or SVG picture.').waitFor();
        await checkScreen('signup-logo-wrong-type', size, o, { productName: true, tabs: 20 });
      } finally { await o.context.close(); }
    });

    await t2.test(`sign-up step 3: a light colour, darkened (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Oracabessa Gifts' });
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/sign-up`);
        await o.page.getByRole('button', { name: 'Skip: make a logo from my initials' }).click();
        await o.page.getByRole('heading', { name: 'A logo from your initials' }).waitFor();
        await o.page.locator('[data-input="more-colours"]').fill('#fde68a');
        await o.page.getByRole('button', { name: 'Save logo' }).click();
        await o.page.getByRole('heading', { name: 'Your colour' }).waitFor();
        await o.page.locator('[data-block="darkened"]').waitFor({ state: 'visible' });
        await checkScreen('signup-colour-darkened', size, o, { productName: true, tabs: 40 });
      } finally { await o.context.close(); }
    });

    await t2.test(`Settings › Business and branding, saved (${size})`, async () => {
      // The sign-up code opened the 10-minute settings window, so the change goes straight through.
      const acct = await signUpVerified(t, { businessName: 'Lucea Bakery' });
      const o = await open(size, { setup: (page, context) => withCookie(context, acct.token) });
      try {
        await o.page.goto(`${t.url}/settings/business`);
        await o.page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        const place = o.page.locator('[data-section="place"]');
        await place.getByLabel('Time zone').selectOption('America/Toronto');
        await place.getByRole('button', { name: 'Save country, currency and time zone' }).click();
        await place.getByText('Saved. Everyone in Lucea Bakery sees this now.').waitFor();
        await checkScreen('settings-business-saved', size, o, { tabs: 70 });
      } finally { await o.context.close(); }
    });

    await t2.test(`choose a new password, done (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Bluefields Books' });
      const before = (await tagged(t, acct.email, 'password_reset')).length;
      const f = await t.request('POST', '/api/auth/forgot', { json: { email: acct.email }, headers: fromIp(nextIp()) });
      assert.equal(f.status, 202);
      const token = linkToken(await waitTagged(t, acct.email, 'password_reset', { after: before }));
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/reset#t=${token}`);
        await o.page.getByRole('heading', { name: 'Choose a new password' }).waitFor();
        await o.page.getByLabel('New password').fill(`green turtles nap under the old pier ${size}`);
        await o.page.getByRole('button', { name: 'Save new password' }).click();
        await o.page.getByText("Password changed. You've been signed out on your other devices.").waitFor();
        await checkScreen('reset-done', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`confirm a new email, done (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Hellshire Fish' });
      const newEmail = `moved.${size}.${Date.now()}@hellshire.test`;
      const r = await t.request('POST', '/api/me/email', { json: { newEmail }, cookie: `__Host-crm_s=${acct.token}`, csrf: acct.csrf, headers: fromIp(nextIp()) });
      assert.equal(r.status, 202, r.text);
      const token = linkToken(await waitTagged(t, newEmail, 'security_notice'));
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/email-change#t=${token}`);
        await o.page.getByRole('heading', { name: 'Confirm your new email' }).waitFor();
        await o.page.getByRole('button', { name: 'Confirm my new email' }).click();
        await o.page.getByText('Your email is changed. Please sign in again with your new email.').waitFor();
        await checkScreen('email-change-done', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`the business's sign-in page after a wrong password (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Discovery Bay Diving' });
      const o = await open(size);
      try {
        await o.page.goto(`${t.url}/s/${acct.me.business.signinLink}`);
        await o.page.locator('[data-screen="branded-sign-in"]').waitFor();
        await o.page.getByLabel('Email').fill(acct.email);
        await o.page.getByLabel('Password', { exact: true }).fill('not the right one at all');
        await o.page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await o.page.getByText("That email and password don't match. Please try again.").waitFor();
        await checkScreen('branded-sign-in-wrong', size, o);
      } finally { await o.context.close(); }
    });

    await t2.test(`dark mode: sign-in, Home and Settings (${size})`, async () => {
      const acct = await signUpVerified(t, { businessName: 'Annotto Bay Plants' });
      assert.equal((await uploadLogo(t, acct, fixtureFile('logo.png'))).status, 200);
      const o = await open(size, { colorScheme: 'dark' });
      try {
        await o.page.goto(`${t.url}/sign-in`);
        await o.page.getByRole('heading', { name: 'Sign in' }).waitFor();
        assert.equal(await o.page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(15, 18, 22)', 'dark background');
        await checkScreen('sign-in-dark', size, o);
        await withCookie(o.context, acct.token);
        await o.page.goto(`${t.url}/home`);
        await o.page.getByRole('heading', { name: /^Welcome, / }).waitFor();
        await checkScreen('home-dark', size, o, { tabs: 24 });
        await o.page.goto(`${t.url}/settings/business`);
        await o.page.getByRole('heading', { name: 'Business and branding' }).waitFor();
        await checkScreen('settings-business-dark', size, o, { tabs: 70 });
      } finally { await o.context.close(); }
    });
  }

  // No CSP report reached the server while the screens above were drawn.
  const reports = async () => (await su.query("SELECT detail FROM crm.platform_log WHERE event = 'csp.violation' ORDER BY id")).rows.map((r) => r.detail);
  assert.deepEqual(await reports(), []);

  await t2.test('the policy is enforced and reported: no HTML written as text', async () => {
    const o = await open('phone');
    try {
      await o.page.goto(`${t.url}/sign-in`);
      await o.page.locator('#app').waitFor();
      const sink = await o.page.evaluate(() => { try { document.body.insertAdjacentHTML('beforeend', '<b>x</b>'); return 'allowed'; } catch (e) { return e.name; } });
      assert.equal(sink, 'TypeError', 'Trusted Types refuse HTML strings');
      // (eval and new Function are refused too, for the page's own scripts; Playwright's evaluate runs with DevTools
      // rights that bypass that one check, so it is proved by the policy itself in headers.csp_nonce_and_trusted_types.)
      // The browser reports the refusal to /api/csp-report, which keeps only the directive, the blocked kind and
      // the page.
      let got = [];
      for (let i = 0; i < 50 && got.length < 1; i++) { got = await reports(); await new Promise((r) => setTimeout(r, 100)); }
      assert.ok(got.length >= 1, `reports received: ${JSON.stringify(got)}`);
      for (const d of got) {
        assert.deepEqual(Object.keys(d).sort().filter((k) => d[k] !== undefined), ['blocked', 'directive', 'page'].filter((k) => d[k] !== undefined));
        assert.equal(d.page, '/sign-in');
      }
      assert.ok(got.some((d) => /trusted-types/.test(d.directive)), 'the Trusted Types refusal was reported');
    } finally { await o.context.close(); }
  });
});
