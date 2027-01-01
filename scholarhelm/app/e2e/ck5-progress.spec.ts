// Checkpoint 5 of the owner's final locked design prompt (Sunday 27 December 2026):
// SCREEN 3, Progress, and the grading system applied everywhere. Demo data only.
//  * the ring's one solid colour is the band of the percentage shown inside it,
//  * no gradient on the ring or on any bar,
//  * the legend is built from the school's own cut-offs, and changing them recolours,
//  * a subject opens its topics and coursework, weak topics flagged with the word,
//  * a word sits next to every colour,
//  * Reduce Motion: no draw, no count-up, no stagger,
//  * the teacher's mark entry, the register and attendance use the same colours and words.
import { expect, test, type Page } from '@playwright/test';
import { clearParentLimits, PARENT, sql } from './ck3-shared';
import { getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';

test.describe.configure({ mode: 'serial' });
test.beforeEach(() => clearParentLimits());

const SCHOOL = `(select id from public.schools where short_code = 'DHS' and is_demo)`;
const KEMAR = `(select id from public.students where student_number = 'DHS-0001')`;
function setCutoffs(good: number | null, watch = 55) {
  if (good == null) sql(`delete from public.grade_colour_cutoffs where school_id = ${SCHOOL}`);
  else sql(`insert into public.grade_colour_cutoffs (school_id, grade_good_from, grade_watch_from) values (${SCHOOL}, ${good}, ${watch})
            on conflict (school_id) do update set grade_good_from = excluded.grade_good_from, grade_watch_from = excluded.grade_watch_from`);
}
test.afterAll(() => setCutoffs(null));

async function openProgress(page: Page) {
  await signInWithEmail(page, PARENT);
  await getThrough(page);
  // Kemar (7A) is the demo parent's first child; choose him so the numbers are known.
  await page.evaluate((id) => localStorage.setItem('sh.child', id), sql(`select id from public.students where student_number = 'DHS-0001'`));
  await page.goto('/marks');
  await expect(page.locator('[data-progress-title]')).toBeVisible({ timeout: 15_000 });
}

/** The computed colour a grading token gives. */
async function tokenColour(page: Page, band: string, prop: 'stroke' | 'backgroundColor' = 'backgroundColor') {
  return page.evaluate(([b, p]) => {
    const probe = document.createElement('i');
    if (p === 'stroke') probe.style.color = `var(--color-grade-${b})`; else probe.style.background = `var(--color-grade-${b})`;
    document.body.append(probe);
    const c = p === 'stroke' ? getComputedStyle(probe).color : getComputedStyle(probe).backgroundColor;
    probe.remove();
    return c;
  }, [band, prop] as const);
}
const bandOf = (pct: number, good: number, watch: number) => (pct >= good ? 'good' : pct >= watch ? 'watch' : 'support');

test('Progress: header, ring in the band of its number, legend, the line, solid bars with words', async ({ page }) => {
  await openProgress(page);
  await expect(page.locator('[data-progress-title]')).toHaveText(/^Term \d+ · Kemar Demofamily$/);
  await expect(page.locator('[data-progress-school]')).toContainText('Demo High School');
  await expect(page.locator('.sh-demo-wrap')).toContainText(/Demo data/);

  // The ring: one solid colour, the band of the number inside it.
  const hero = page.locator('[data-hero]');
  const pct = Number(await hero.getAttribute('data-ring-pct'));
  expect(pct).toBeGreaterThan(0);
  await expect(hero.locator('.sh-hero-num .sr-only')).toHaveText(`${pct}%`);
  const band = bandOf(pct, 75, 55);
  await expect(hero).toHaveAttribute('data-band', band);
  const ring = await hero.locator('.sh-ring-fill').evaluate((el) => getComputedStyle(el).stroke);
  expect(ring).toBe(await tokenColour(page, band, 'stroke'));
  expect(ring).not.toContain('url(');
  await expect(hero.locator('.sh-prog-word')).toHaveText({ good: 'Good', watch: 'Watch', support: 'Support' }[band]);
  await expect(page.locator('svg linearGradient, svg radialGradient')).toHaveCount(0);

  // The legend comes from the school's cut-offs (the owner's 75 and 55 here).
  await expect(page.locator('[data-legend] li')).toHaveText(['Good · 75%+', 'Watch · 55–74%', 'Support · under 55%']);
  // Stage 2, Checkpoint 2 (owner's prompt, 1 January 2027): the one summary line became two stat pills,
  // "Attendance: N%" | "Term trend: +N%" (or "−N%", or "Steady"), from the data.
  const pills = page.locator('[data-progress-line] [data-stat-pill]');
  await expect(pills).toHaveCount(2);
  await expect(pills.nth(0).locator('.sh-stat-label')).toHaveText('Attendance:');
  await expect(pills.nth(0).locator('.sh-stat-value')).toHaveText(/^\d+%$/);
  await expect(pills.nth(1).locator('.sh-stat-label')).toHaveText('Term trend:');
  await expect(pills.nth(1).locator('.sh-stat-value')).toHaveText(/^(\+\d+%|\u2212\d+%|Steady)$/);

  // Every subject: one bar and its number in one solid colour, the word beside it, no gradient.
  const rows = page.locator('[data-subjects] [data-subject]');
  await expect(rows).toHaveCount(6);
  for (let i = 0; i < 6; i++) {
    const row = rows.nth(i);
    const n = Number((await row.locator('.sh-prog-pct').innerText()).match(/(\d+)%/)![1]);
    const b = bandOf(n, 75, 55);
    await expect(row).toHaveAttribute('data-band', b);
    const fill = await row.locator('.sh-prog-fill').evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, img: getComputedStyle(el).backgroundImage }));
    expect(fill.bg).toBe(await tokenColour(page, b));
    expect(fill.img).toBe('none');
    await expect(row.locator('.sh-prog-pct small')).toHaveText({ good: 'Good', watch: 'Watch', support: 'Support' }[b]);
  }

  // Teacher Spotlight: the latest comment on a Good mark, with the teacher and subject.
  const spot = page.locator('[data-spotlight]');
  await expect(spot).toContainText('Kemar read his poem aloud with real confidence today.');
  await expect(spot.locator('figcaption')).toHaveText('Devon Sampleton, English Language');
});

test('Subject sheet: coursework, topics and grades, weak topics in orange or red with the word; Back closes it', async ({ page }) => {
  await openProgress(page);
  await page.getByRole('button', { name: /^Mathematics/ }).click();
  const sheet = page.locator('[data-subject-sheet]');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Mathematics' })).toBeVisible();
  const weak = sheet.locator('[data-weak-topics] [data-topic]');
  expect(await weak.count()).toBeGreaterThan(0);
  for (let i = 0; i < await weak.count(); i++) {
    const row = weak.nth(i);
    const b = (await row.getAttribute('data-band'))!;
    expect(['watch', 'support']).toContain(b);
    await expect(row.locator('.sh-subj-topic-word')).toHaveText(b === 'watch' ? 'Watch' : 'Support');
    const n = Number((await row.locator('.sh-subj-topic-pct').innerText()).replace('%', ''));
    expect(bandOf(n, 75, 55)).toBe(b);
    expect(await row.locator('.sh-prog-fill').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(await tokenColour(page, b));
  }
  await expect(sheet.locator('[data-topic="Number patterns"]')).toContainText('Support');
  // Every piece of released work, with its score, percentage and letter, and the word.
  const work = sheet.locator('[data-coursework] li');
  expect(await work.count()).toBeGreaterThanOrEqual(4);
  await expect(work.first().locator('.sh-subj-item-word')).toHaveText(/^(Good|Watch|Support)$/);
  await expect(sheet.getByText('Mid-term Mathematics test')).toBeVisible();
  // No unreleased work (the demo Mathematics SBA is not released).
  await expect(sheet.getByText(/SBA: our school survey/)).toHaveCount(0);
  await sheet.getByTestId('back-button').click();
  await expect(sheet).toBeHidden();
});

test('An admin cut-off change recolours the ring, the bars and the legend', async ({ page }) => {
  setCutoffs(92, 60);
  try {
    await openProgress(page);
    await expect(page.locator('[data-legend] li')).toHaveText(['Good · 92%+', 'Watch · 60–91%', 'Support · under 60%']);
    const pct = Number(await page.locator('[data-hero]').getAttribute('data-ring-pct'));
    await expect(page.locator('[data-hero]')).toHaveAttribute('data-band', bandOf(pct, 92, 60));
    // Social Studies (87%) was Good; at this school it is now Watch.
    await expect(page.locator('[data-subject="Social Studies"]')).toHaveAttribute('data-band', 'watch');
    await expect(page.locator('[data-subject="Social Studies"] .sh-prog-pct small')).toHaveText('Watch');
  } finally {
    setCutoffs(null);
  }
});

test('Reduce Motion: no draw, no count-up, no stagger', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await openProgress(page);
  await page.waitForTimeout(250);
  const moving = await page.evaluate(() => document.getAnimations()
    .filter((a) => a.playState === 'running' && (a.effect?.getComputedTiming().duration as number) > 50).length);
  expect(moving).toBe(0);
  const label = await page.locator('[data-hero] .sh-hero-num .sr-only').textContent();
  const shownNow = await page.locator('[data-hero] .sh-hero-num span[aria-hidden="true"]').first().textContent();
  expect(`${shownNow}%`).toBe(label);
  await expect(page.locator('[data-hero] mask')).toHaveCount(0);
  await ctx.close();
});

test('The student sees their own Progress (from Me)', async ({ page }) => {
  await signInWithEmail(page, DEMO_STUDENT);
  await getThrough(page);
  await page.goto('/marks');
  await expect(page.locator('[data-progress-title]')).toHaveText(/^Term \d+ · Kemar Demofamily$/, { timeout: 15_000 });
  await expect(page.locator('[data-subjects] [data-subject]')).toHaveCount(6);
});

test('Unreleased marks never show on Progress', async ({ page }) => {
  // A demo test for Kemar's class that the teacher has not released.
  const id = sql(`insert into public.assessments (school_id, class_subject_id, term_id, title, kind, max_score, created_by, topic)
    select a.school_id, a.class_subject_id, a.term_id, 'Unreleased check (DEMO)', 'test', 10, a.created_by, 'Hidden topic'
      from public.assessments a where a.title = 'Mid-term Mathematics test' and a.class_subject_id = (select class_subject_id from public.assessments x
        join public.class_subjects cs on cs.id = x.class_subject_id join public.classes c on c.id = cs.class_id where c.name = '7A' and x.title = 'Mid-term Mathematics test' limit 1)
     limit 1 returning id`);
  sql(`insert into public.marks (school_id, assessment_id, student_id, score, updated_by)
       select school_id, id, ${KEMAR}, 1, created_by from public.assessments where id = '${id}'`);
  try {
    await openProgress(page);
    await page.getByRole('button', { name: /^Mathematics/ }).click();
    await expect(page.locator('[data-subject-sheet]')).toBeVisible();
    await expect(page.getByText('Unreleased check (DEMO)')).toHaveCount(0);
    await expect(page.getByText('Hidden topic')).toHaveCount(0);
  } finally {
    sql(`delete from public.marks where assessment_id = '${id}'; delete from public.assessments where id = '${id}'`);
  }
});

test('Teacher: mark entry and the register use the shared colours, always with a word', async ({ page }) => {
  test.setTimeout(120_000); // the authenticator code may need to wait for the next 30-second step
  await signInWithEmail(page, 'demo.teacher@demohigh.example');
  await getThrough(page);
  // The register (no save): Present green, Late orange, Absent red, each with its word.
  await page.goto(`/register/${sql(`select c.id from public.classes c where c.school_id = ${SCHOOL} and c.name = '7A'`)}`);
  // The first pupil with the three choices (an earlier test may have excused Kemar's day).
  const kemar = page.getByRole('radiogroup').first();
  for (const [word, band] of [['Present', 'good'], ['Late', 'watch'], ['Absent', 'support']] as const) {
    const r = kemar.getByRole('radio', { name: word });
    await r.click();
    await expect(r).toHaveAttribute('data-band', band);
    await expect(r).toHaveText(word);
    const border = await r.evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(border).toBe(await tokenColour(page, band));
  }
  // Mark entry (nothing saved): the percentage shows its band colour and word as it is typed.
  await page.goto('/classes');
  await page.getByRole('link', { name: '7A · Mathematics' }).click();
  await page.getByRole('link', { name: /Mid-term Mathematics test/ }).click();
  const box = page.getByLabel(/Kemar Demofamily/);
  const pct = page.locator('li', { has: box }).locator('[data-mark-pct] [data-band]').or(page.locator('tr', { has: box }).locator('[data-band]')).first();
  for (const [score, band, word] of [['45', 'good', 'Good'], ['30', 'watch', 'Watch'], ['10', 'support', 'Support']] as const) {
    await box.fill(score);
    await expect(pct).toHaveAttribute('data-band', band);
    await expect(pct).toContainText(word);
  }
});
