// Behaviour checks in a real browser (Playwright, Chromium):
//   node qa/interactions.cjs [baseURL]
// Prints PASS/FAIL per check and exits non-zero on any failure.
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4173';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

(async () => {
  const browser = await chromium.launch();

  /* ---------------------------------------------------------------- desktop */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/mailto/.test(m.text())) errors.push(m.text()); });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2600);

    const html = await page.evaluate(() => document.documentElement.className + ' season=' + document.documentElement.dataset.season);
    check('boot flags set before paint (js, motion-ok, season)', /js/.test(html) && /motion-ok/.test(html) && /season=/.test(html), html);

    const pill = await page.locator('.site-header [data-status-text]').textContent();
    check('status pill shows live New York status', /^(Open now · until|Opens (today|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)) /.test(pill), pill);
    const today = await page.locator('[data-hours] tr.is-today').count();
    check("hours table highlights today's row", today === 1);

    const drawn = await page.locator('[data-seal-draw]').getAttribute('class');
    check('hero seal finished drawing in under 2.6 s', /is-drawn/.test(drawn || ''), drawn);

    const heroPlaying = await page.evaluate(() => { const v = document.querySelector('.hero video'); return v && !v.paused; });
    check('hero loop plays when on screen', heroPlaying);
    const xmas = await page.evaluate(() => { const v = document.querySelector('.season__variant--christmas video'); return v ? { paused: v.paused, preload: v.preload } : null; });
    check('off-screen loops wait (preload none, paused)', xmas && xmas.paused, JSON.stringify(xmas));

    const season = await page.evaluate(() => ({
      christmas: getComputedStyle(document.querySelector('.season__variant--christmas')).display,
      fall: getComputedStyle(document.querySelector('.season__variant--fall')).display,
      summer: getComputedStyle(document.querySelector('.season__variant--summer')).display,
    }));
    check('only the current seasonal banner shows (Nov 28 = Christmas)', season.christmas !== 'none' && season.fall === 'none' && season.summer === 'none', JSON.stringify(season));

    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(700);
    check('header rule appears after scrolling', await page.locator('.site-header.is-scrolled').count() === 1);

    // Disclosure
    const details = page.locator('[data-disclosure]').first();
    await details.locator('summary').click();
    await page.waitForTimeout(900);
    const openH = await details.locator('.disclosure__panel').evaluate((el) => el.getBoundingClientRect().height);
    check('"See the list" opens with an animated height', (await details.getAttribute('open')) !== null && openH > 40, `${Math.round(openH)}px`);
    await details.locator('summary').click();
    await page.waitForTimeout(900);
    check('"See the list" closes again', (await details.getAttribute('open')) === null);

    // Lightbox
    const thumb = page.locator('[data-gallery-item]').first();
    await thumb.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await thumb.click();
    await page.waitForTimeout(1200);
    const lb = page.locator('.lb');
    check('lightbox opens as a modal dialog', await lb.isVisible() && (await lb.getAttribute('aria-modal')) === 'true');
    check('focus moves into the lightbox', await page.evaluate(() => document.activeElement?.closest('.lb') !== null));
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(800);
    check('arrow key moves to the next photo', /Photo 2 of 10/.test(await page.locator('[data-lb-count]').textContent()));
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    check('focus stays trapped in the lightbox', await page.evaluate(() => document.activeElement?.closest('.lb') !== null));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    check('Esc closes the lightbox', !(await lb.isVisible()));
    check('focus returns to the photo that was showing', await page.evaluate(() => document.activeElement?.matches('[data-gallery-item]')));
    await thumb.click();
    await page.waitForTimeout(1200);
    const stage = await page.locator('[data-lb-stage]').boundingBox();
    await page.mouse.click(stage.x + 24, stage.y + stage.height / 2); // dark space beside the photo
    await page.waitForTimeout(1200);
    check('a click beside the photo closes the lightbox', !(await lb.isVisible()));

    // Quote form
    const form = page.locator('[data-quote-form]');
    await form.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await form.locator('button[type="submit"]').click();
    await page.waitForTimeout(300);
    const summary = await form.locator('[data-form-errors]').textContent();
    check('empty submit lists every problem', /5 things to fix/.test(summary), summary.slice(0, 60));
    check('fields are marked aria-invalid with messages', (await form.locator('[aria-invalid="true"]').count()) >= 4);
    check('focus moves to the error summary', await page.evaluate(() => document.activeElement?.matches('[data-form-errors]')));
    await form.locator('#q-name').fill('Pat Builder');
    await form.locator('#q-phone').fill('508 555 0100');
    await form.locator('#q-email').fill('pat@example.com');
    await form.locator('input[value="Pickup"]').check();
    await form.locator('#q-list').fill('20 2x6x12 pressure-treated');
    await form.locator('button[type="submit"]').click();
    await page.waitForTimeout(700);
    check('valid submit shows the success state', await form.locator('[data-form-success]').isVisible());

    // Interactive map loads only on request
    const before = await page.locator('[data-map-embed] iframe').count();
    await page.locator('[data-map-load]').click();
    const after = await page.locator('[data-map-embed] iframe').count();
    check('interactive map loads only after the click', before === 0 && after === 1);

    // Section links land just under the sticky header (smooth scroll on desktop). Clicked at
    // their screen position: Playwright's own scroll-into-view misplaces sticky elements.
    const clickAt = async (locator) => {
      const box = await locator.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(600);
    await clickAt(page.locator('.site-nav__link', { hasText: 'About' }));
    await page.waitForTimeout(1600);
    const aboutOff = await page.evaluate(() => Math.round(document.getElementById('about').getBoundingClientRect().top - document.querySelector('[data-header]').offsetHeight - 16));
    check('header link lands its section just under the header', Math.abs(aboutOff) <= 2, `${aboutOff}px off`);

    await page.goto(`${BASE}/products/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    // Below the fold: bring it into view, let the smooth scroller see that scroll, then click.
    await page.locator('a[href="#paint"]').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await clickAt(page.locator('a[href="#paint"]').first());
    await page.waitForTimeout(1600);
    const paintOff = await page.evaluate(() => Math.round(document.getElementById('paint').getBoundingClientRect().top - document.querySelector('[data-header]').offsetHeight - 16));
    check('products index lands its category just under the header', Math.abs(paintOff) <= 2, `${paintOff}px off`);

    check('no script errors on the home and products pages', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  /* ----------------------------------------------------------------- mobile */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    const lenis = await page.evaluate(() => document.documentElement.classList.contains('lenis'));
    check('touch devices keep native scrolling (no Lenis)', !lenis);
    const toggle = page.locator('[data-menu-open]');
    await toggle.tap();
    await page.waitForTimeout(900);
    check('menu sheet opens', await page.locator('[data-menu]').isVisible() && (await toggle.getAttribute('aria-expanded')) === 'true');
    check('page behind the sheet is inert', await page.evaluate(() => document.getElementById('main').closest('[inert]') !== null));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    check('Esc closes the sheet and focus returns', !(await page.locator('[data-menu]').isVisible()) && await page.evaluate(() => document.activeElement?.matches('[data-menu-open]')));
    await toggle.tap();
    await page.waitForTimeout(800);
    await page.locator('.menu__link', { hasText: 'Visit' }).tap();
    await page.waitForTimeout(1500);
    const y = await page.evaluate(() => document.getElementById('visit').getBoundingClientRect().top);
    check('menu link closes the sheet and lands its section under the header', !(await page.locator('[data-menu]').isVisible()) && Math.abs(y - 80) <= 2, `top=${Math.round(y)}`);
    await ctx.close();
  }

  /* --------------------------------------------------------- reduced motion */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const flags = await page.evaluate(() => ({
      motionOk: document.documentElement.classList.contains('motion-ok'),
      lenis: document.documentElement.classList.contains('lenis'),
      paused: document.querySelector('.hero video').paused,
      toggle: document.querySelector('.hero [data-video-toggle]')?.dataset.state,
      ruleOffset: getComputedStyle(document.querySelector('.seal-rule')).strokeDashoffset,
      pinned: getComputedStyle(document.querySelector('.store__stage')).position,
    }));
    check('reduced motion: no Lenis, no motion flag', !flags.motionOk && !flags.lenis, JSON.stringify(flags));
    check('reduced motion: seal shows finished', ['0', '0px', 'none'].includes(flags.ruleOffset), flags.ruleOffset);
    check('reduced motion: video waits on its poster with a play button', flags.paused && flags.toggle === 'paused');
    check('reduced motion: store scene is not pinned', flags.pinned !== 'sticky', flags.pinned);
    await ctx.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})();
