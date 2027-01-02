// Checkpoint 3 of the owner's final locked design prompt (27 December 2026):
// SCREEN 1, the parent's Home. Every registration state with the browser's
// clock set and the day's register set in the demo database; switching child;
// every page the old parent tabs reached is still one or two taps away; the
// headline never touches the arc at 320, 390 and 430 px; Reduce Motion.
import { expect, test, type Page } from '@playwright/test';
import { at, clearParentLimits, homeAs, pickSchoolDay, PRIMARY_PARENT, restoreMarks, saturdayAfter, setMark } from './ck3-shared';

test.describe.configure({ mode: 'serial' });

let day = '';
test.beforeAll(() => { day = pickSchoolDay(); });
test.beforeEach(() => clearParentLimits());
test.afterEach(() => restoreMarks());

/** The pill, headline and tone the arc shows now. */
async function shown(page: Page) {
  const arc = page.locator('.sh-arc');
  return {
    kind: await arc.getAttribute('data-day-kind'),
    tone: await arc.getAttribute('data-tone'),
    pill: (await page.locator('[data-day-pill]').evaluate((el) => [...el.querySelectorAll('.sh-day-pill-word, .sh-day-pill-time')]
      .map((x) => (x as HTMLElement).innerText).join(' '))).replace(/\s+/g, ' ').trim(),
    head: await page.locator('[data-day-head]').innerText(),
  };
}

/** The pill dot's colour, and the colour the shared registration function names for that word. */
async function dotMatches(page: Page, band: 'good' | 'watch' | 'support') {
  return page.evaluate((b) => {
    const dot = document.querySelector('.sh-day-dot') as HTMLElement;
    const probe = document.createElement('i');
    probe.style.background = `var(--color-grade-${b})`;
    document.body.append(probe);
    const want = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return getComputedStyle(dot).backgroundColor === want;
  }, band);
}

/** True when every corner of the headline is inside the arc's inner edge (with a little air). */
async function headlineInsideArc(page: Page) {
  return page.evaluate(() => {
    const svg = document.querySelector('[data-arc]') as SVGSVGElement;
    const head = document.querySelector('[data-day-head]') as HTMLElement;
    const pill = document.querySelector('[data-day-pill]') as HTMLElement;
    const box = svg.getBoundingClientRect();
    const k = box.width / 360; // viewBox 360 x 200, centre (180, 186), track radius 150, track 14 wide
    const cx = box.left + 180 * k;
    const cy = box.top + 186 * k;
    const inner = (150 - 7 - 2) * k; // the track's inner edge, minus 2 units of air
    const out: { el: string; worst: number; inner: number }[] = [];
    for (const [name, el] of [['headline', head], ['pill', pill]] as const) {
      const r = el.getBoundingClientRect();
      // The text box, not the line box: measure the glyphs with a range.
      const range = document.createRange();
      range.selectNodeContents(el);
      const g = name === 'headline' ? range.getBoundingClientRect() : r;
      const corners = [[g.left, g.top], [g.right, g.top], [g.left, g.bottom], [g.right, g.bottom]];
      const worst = Math.max(...corners.map(([x, y]) => Math.hypot(x! - cx, Math.min(y!, cy) - cy)));
      out.push({ el: name, worst, inner });
    }
    return out;
  });
}

test('Present: green pill with the register time, "Safe in class", the lesson now', async ({ page }) => {
  setMark(day, 'present', null, '07:52');
  await homeAs(page);
  await at(page, day, '10:15', { kind: 'present' });
  const s = await shown(page);
  expect(s.kind).toBe('present');
  expect(s.pill).toBe('PRESENT · ON TIME 7:52 AM');
  expect(s.head).toBe('Safe in class');
  expect(await dotMatches(page, 'good')).toBe(true);
  await expect(page.locator('.sh-day-line1')).toContainText('·');
  await expect(page.locator('.sh-day-line2')).toContainText('All clear today');
  await expect(page.locator('[data-orb-label]')).toHaveText('10:15 AM');
  await expect(page.locator('[data-arc-start]')).toHaveText('8:00 AM');
  await expect(page.locator('[data-arc-end]')).toHaveText('12:45 PM');
  // The orb sits where 10:15 falls between 8:00 and 12:45 (135 of 285 minutes).
  expect(Number(await page.locator('[data-orb]').getAttribute('data-orb'))).toBeCloseTo(135 / 285, 2);
  expect(Number(await page.locator('[data-arc-fill]').getAttribute('data-arc-fill'))).toBeCloseTo(135 / 285, 2);
  // The header pills: the child's school and the child's first name (master fix Checkpoint 2, decision 467,
  // replaced "Kemar · Gr N"); the full name is still read out.
  await expect(page.locator('[data-home-school]')).toContainText('Demo High School');
  await expect(page.locator('[data-child-pill] .truncate')).toHaveText('Kemar');
  await expect(page.locator('[data-child-pill]')).toHaveAccessibleName(/^Kemar Demofamily, Kemar\s*\. Switch child, settings and more$/);
  // The note card. Owner, 28 December 2026: no bus line on Home until real GPS trackers are connected
  // (Kemar rides Bus 1, but the strip stays hidden).
  await expect(page.locator('[data-note-card]')).toBeVisible();
  await expect(page.locator('[data-bus-strip]')).toHaveCount(0);
  await expect(page.getByText('Demo data - not real')).toBeVisible();
});

test('Late: orange pill with the time the mark was saved', async ({ page }) => {
  setMark(day, 'late', 12, '07:52', '08:12');
  await homeAs(page);
  await at(page, day, '10:15', { kind: 'late' });
  const s = await shown(page);
  expect(s.kind).toBe('late');
  expect(s.pill).toBe('LATE · 12 MIN 8:12 AM');
  expect(s.head).toBe('Arrived late');
  expect(await dotMatches(page, 'watch')).toBe(true);
  await expect(page.locator('.sh-day-line2')).toContainText('Marked 12 minutes late at registration');
});

test('Absent: red pill, and the absence note link', async ({ page }) => {
  setMark(day, 'absent', null, '07:52');
  await homeAs(page);
  await at(page, day, '10:15', { kind: 'absent' });
  const s = await shown(page);
  expect(s.kind).toBe('absent');
  expect(s.pill).toBe('ABSENT');
  expect(s.head).toBe('Not in school today');
  expect(await dotMatches(page, 'support')).toBe(true);
  await expect(page.locator('[data-arc-fill]')).toHaveCount(0); // nothing filled: the child is not there
  await page.getByRole('link', { name: 'Send an absence note' }).click();
  await expect(page).toHaveURL(/\/attendance$/);
});

test('Before arrival, register not taken, checked out and no school: calm neutral states', async ({ page }) => {
  setMark(day, null);
  await homeAs(page);
  await at(page, day, '07:00', { kind: 'before' });
  let s = await shown(page);
  expect([s.kind, s.tone, s.head]).toEqual(['before', 'neutral', 'Not at school yet']);
  expect(s.pill).toBe('BEFORE SCHOOL 8:00 AM'); // the time school starts
  await expect(page.locator('[data-orb-label]')).toHaveCount(0);

  await at(page, day, '09:00', { kind: 'waiting' });
  s = await shown(page);
  expect([s.kind, s.tone, s.head]).toEqual(['waiting', 'neutral', 'School has started']);

  setMark(day, 'present', null, '07:52');
  await at(page, day, '14:00', { fresh: true, kind: 'after' });
  s = await shown(page);
  expect([s.kind, s.head]).toEqual(['after', "School's out"]);
  expect(s.pill).toBe("SCHOOL'S OUT 12:45 PM");
  await expect(page.locator('.sh-day-line1')).toContainText('Dismissed at 12:45 PM');
  expect(Number(await page.locator('[data-arc-fill]').getAttribute('data-arc-fill'))).toBe(1);

  await at(page, saturdayAfter(day), '10:15', { kind: 'no_school' });
  s = await shown(page);
  expect([s.kind, s.tone, s.head]).toEqual(['no_school', 'neutral', 'No school today']);
  await expect(page.locator('.sh-day-line1')).toContainText("It's the weekend");
  await expect(page.locator('[data-arc-start]')).toHaveText('');
});

test('switching child: the child pill opens the sheet, a child switches with the pill and the arc', async ({ page }) => {
  await homeAs(page);
  const pill = page.locator('[data-child-pill]');
  await pill.click();
  const sheet = page.locator('[data-family-sheet]');
  await expect(sheet).toBeVisible();
  const others = sheet.locator('[data-switch-child]');
  expect(await others.count()).toBeGreaterThan(1);
  const names = await others.evaluateAll((els) => els.map((e) => e.getAttribute('data-switch-child')!));
  const other = names.find((n) => n !== 'Kemar')!;
  await sheet.locator(`[data-switch-child="${other}"]`).click();
  await expect(sheet).toBeHidden();
  await expect(pill).toContainText(other);
  await expect(page.locator('[data-day-head]')).toBeVisible();
  // and back
  await pill.click();
  await page.locator('[data-switch-child="Kemar"]').click();
  await expect(pill).toContainText('Kemar');
});

test('the dock is Home, Map, Progress, Notes; every page the old tabs reached is one or two taps away', async ({ page }) => {
  test.setTimeout(120_000);
  await homeAs(page);
  const dock = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(dock.getByRole('link')).toHaveText(['Home', 'Map', 'Progress', 'Notes']);
  const fromSheet: [string, RegExp][] = [
    ['attendance', /\/attendance$/], ['marks', /\/marks$/], ['timetable', /\/timetable$/], ['report', /\/report$/],
    ['fees', /\/fees$/], ['messages', /\/messages$/], ['alerts', /\/notifications$/], ['more', /\/more$/],
  ];
  for (const [row, url] of fromSheet) {
    await page.goto('/today');
    await page.locator('[data-child-pill]').click();
    await page.locator(`[data-sheet-row="${row}"]`).click();
    await expect(page, row).toHaveURL(url);
    await expect(page.locator('#page-title')).toBeVisible();
  }
  // Settings and Sign out are in More (and Sign out in the sheet too).
  await page.goto('/more');
  await expect(page.getByRole('link', { name: /Display and data saver/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Sign out/ }).first()).toBeVisible();
  // Notes: teacher notes, Messages, Notices, Alerts.
  await page.goto('/today');
  await dock.getByRole('link', { name: 'Notes' }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.locator('[data-notes-list]')).toContainText('Great improvement on fractions');
  for (const [name, url] of [['Messages', /\/messages$/], ['Notices', /\/notices$/], ['Alerts', /\/notifications$/]] as const) {
    await page.goto('/notes');
    await page.locator("#main").getByRole("link", { name: new RegExp(`^${name}`) }).last().click();
    await expect(page, name).toHaveURL(url);
  }
  // Map and Progress open the bus map and the marks.
  await page.goto('/today');
  await dock.getByRole('link', { name: 'Map' }).click();
  await expect(page).toHaveURL(/\/bus$/);
  await dock.getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveURL(/\/marks$/);
  // Things to do (consent, homework, SBA) open from the quiet row.
  await page.goto('/today');
  const things = page.locator('[data-things]');
  if (await things.count()) {
    await things.click();
    await expect(page.getByRole('dialog')).toBeVisible();
  }
  // The note card opens Notes. (The bus strip is hidden until real GPS trackers, owner 28 December 2026.)
  await page.goto('/today');
  await page.locator('[data-note]').click();
  await expect(page).toHaveURL(/\/notes$/);
  await page.goto('/today');
  await expect(page.locator('[data-bus-strip]')).toHaveCount(0);
  // Sign out from the sheet.
  await page.goto('/today');
  await page.locator('[data-child-pill]').click();
  await page.locator('[data-sheet-row="sign-out"]').click();
  await expect(page).toHaveURL(/\/(sign-in|welcome)?$/);
});

for (const width of [320, 390, 430]) {
  test(`the headline and pill never touch the arc at ${width} px (every state)`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 844 });
    await homeAs(page);
    // Grouped by register, so the page reloads only when the register changes (fewer reads).
    const cases: [('present' | 'late' | 'absent' | null), string, string, string][] = [
      ['present', day, '10:15', 'present'], ['present', day, '14:00', 'after'], ['late', day, '10:15', 'late'], ['absent', day, '10:15', 'absent'],
      [null, day, '07:00', 'before'], [null, day, '09:00', 'waiting'], [null, saturdayAfter(day), '10:15', 'no_school'],
    ];
    let last: string | undefined = 'start';
    for (const [mark, d, time, kind] of cases) {
      const changed = String(mark) !== last;
      if (changed) setMark(day, mark, mark === 'late' ? 12 : null, '07:52', '08:12');
      await at(page, d, time, { fresh: changed && last !== 'start', kind });
      last = String(mark);
      await page.waitForTimeout(500);
      for (const r of await headlineInsideArc(page)) {
        expect(r.worst, `${r.el} at ${width}px, ${mark ?? 'no mark'} ${d} ${time}`).toBeLessThan(r.inner);
      }
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(sideways).toBeLessThanOrEqual(0);
    }
  });
}

test('the tap targets on Home are at least 44 points', async ({ page }) => {
  await homeAs(page);
  for (const sel of ['[data-child-pill]', '[data-note]', '[data-bus-strip]', '[data-things]']) {
    const el = page.locator(sel);
    if (!(await el.count())) continue;
    const b = (await el.boundingBox())!;
    expect(b.height, sel).toBeGreaterThanOrEqual(44);
  }
});

test.describe('Reduce Motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('nothing animates on Home and the state still reads correctly', async ({ page }) => {
    setMark(day, 'late', 12, '07:52', '08:12');
    await homeAs(page);
    await at(page, day, '10:15', { kind: 'late' });
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && Number(a.effect?.getTiming().duration) > 1).length);
    expect(moving).toBe(0);
    expect((await shown(page)).head).toBe('Arrived late');
  });
});

test('a primary parent gets the same Home', async ({ page }) => {
  await homeAs(page, PRIMARY_PARENT, null);
  await expect(page.locator('.sh-arc')).toBeVisible();
  await expect(page.locator('[data-home-school]')).toContainText(/Primary/);
  await expect(page.locator('[data-child-pill]')).toContainText(/Gr \d|·|\w/);
  const dock = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(dock.getByRole('link')).toHaveText(['Home', 'Map', 'Progress', 'Notes']);
  await dock.getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveURL(/\/progress$/);
});

test('the family sheet opened again while it is still sliding away is shown and works (29 December 2026)', async ({ page }) => {
  await homeAs(page);
  const pill = page.locator('[data-child-pill]');
  const sheet = page.locator('[data-family-sheet]');
  await pill.click();
  await expect(sheet).toBeVisible();
  // Close it and tap the pill again at once, inside the 0.3 s slide: one script, no waiting between.
  await page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const done = [...(d?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === 'Done') as HTMLButtonElement | undefined;
    done!.click();
    window.setTimeout(() => (document.querySelector('[data-child-pill]') as HTMLButtonElement).click(), 60);
  });
  await page.waitForTimeout(700);
  const dlg = page.locator('dialog[open]').filter({ has: sheet });
  await expect(dlg).not.toHaveAttribute('data-closing', /.*/);
  await expect(sheet).toBeVisible();
  await sheet.locator('[data-switch-child="Jaheim"]').click();
  await expect(sheet).toBeHidden();
  await expect(pill).toContainText('Jaheim');
});
