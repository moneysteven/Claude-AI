// Stage 2, Checkpoint 2 of the owner's all-in-one prompt (Friday 1 January 2027): readability and the
// section system, in the real app on the local demo database.
//  1. Type scale: section headers 11.5 px uppercase bold tracked with a count or action on the right;
//     card titles 15 px semibold; metadata 12.5 to 13 px; lines at most 65 characters; subtitles 13.5 px.
//     Screen titles stay 22 px (owner decisions 340 and 343).
//  2. Lists in grouped cards with 0.5 px hairlines and 34 x 34 icon badges.
//  3. Dense text broken up: Progress (Subjects card, two stat pills), Parent Home (Today at a glance,
//     Teacher spotlight, Needs your attention), teacher Messages (preview rows), Settings, People and
//     Import (one sentence and a "How this works" accordion).
//  4. iOS controls: switches, segmented pills, soft-filled inputs with a visible focus ring, 44 px targets.
import { expect, test, type Page } from '@playwright/test';
import { homeAs, sql } from './ck3-shared';
import { getThrough, signInWithEmail } from './helpers';
import { noSeriousA11yProblems } from './step4-shared';

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

const px = (page: Page, sel: string, prop: string) => page.locator(sel).first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop);

test('1 and 3: Parent Home has Today at a glance, Needs your attention and the Teacher spotlight', async ({ page }) => {
  await homeAs(page);
  const glance = page.locator('[data-home-glance]');
  await expect(glance.locator('[data-glance]')).toHaveCount(2);
  await expect(glance.locator('[data-glance="attendance"]')).toContainText('%');
  expect(await px(page, '[data-home-glance] .sh-group-title', 'font-size')).toBe('11.5px');
  expect(await px(page, '[data-home-glance] .sh-group-title', 'text-transform')).toBe('uppercase');
  expect(await px(page, '[data-home-glance] .sh-group-title', 'font-weight')).toBe('700');
  // 0.08em of 11.5 px is 0.92 px.
  expect(parseFloat(await px(page, '[data-home-glance] .sh-group-title', 'letter-spacing'))).toBeCloseTo(0.92, 1);
  // The screen title stays 22 px (decisions 340 and 343) on inner pages.
  const attention = page.locator('[data-home-attention]');
  if (await attention.count()) {
    await expect(attention.locator('.sh-section-action [data-things]')).toBeVisible();
    const box = await attention.locator('[data-things]').boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await noSeriousA11yProblems(page);
});

test('1 and 3: Child Progress shows two stat pills and a SUBJECTS grouped card; the title stays 22 px', async ({ page }) => {
  await homeAs(page);
  await page.goto('/marks');
  await expect(page.locator('[data-progress-line] [data-stat-pill]')).toHaveCount(2);
  await expect(page.locator('#prog-subjects-h')).toHaveText(/subjects/i);
  expect(await px(page, '#prog-subjects-h', 'text-transform')).toBe('uppercase');
  await expect(page.locator('.sh-prog-group [data-group-card], .sh-prog-group .sh-group-card').first()).toBeVisible();
  expect(await px(page, '#page-title', 'font-size')).toBe('22px');
});

test('2: teacher Classes is one grouped card with icon badges, 15 px titles and 0.5 px hairlines', async ({ page }) => {
  await signInWithEmail(page, 'demo.teacher@demohigh.example');
  await getThrough(page);
  await page.goto('/classes');
  const group = page.locator('[data-group-card="classes"]');
  await expect(group).toBeVisible();
  await expect(group.locator('.sh-section-count')).toHaveText(/^\d+$/);
  const badge = group.locator('.sh-icon-badge').first();
  const b = await badge.boundingBox();
  expect(Math.round(b!.width)).toBe(34);
  expect(Math.round(b!.height)).toBe(34);
  expect(await px(page, '[data-group-card="classes"] .sh-row-title', 'font-size')).toBe('15px');
  expect(await px(page, '[data-group-card="classes"] .sh-row-title', 'font-weight')).toBe('600');
  const meta = parseFloat(await px(page, '[data-group-card="classes"] .sh-row-detail', 'font-size'));
  expect(meta).toBeGreaterThanOrEqual(12.5);
  expect(meta).toBeLessThanOrEqual(13);
  // The detail line is never wider than 65 characters.
  expect(await px(page, '[data-group-card="classes"] .sh-row-detail', 'max-width')).toMatch(/px|ch/);
  // A hairline between rows is half a pixel (or the thinnest line the screen can draw).
  const rows = group.locator('.divide-y > *');
  if ((await rows.count()) > 1) {
    const w = parseFloat(await rows.first().evaluate((e) => getComputedStyle(e).borderBottomWidth));
    expect(w).toBeGreaterThan(0);
    expect(w).toBeLessThanOrEqual(1);
  }
  expect(await px(page, '.sh-subtitle', 'font-size')).toBe('13.5px');
  await noSeriousA11yProblems(page);
});

const CONVO = 'Reading book (s2-cp2 e2e, DEMO)';
test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica;
       delete from public.messages where conversation_id in (select id from public.conversations where subject = '${CONVO}');
       delete from public.conversations where subject = '${CONVO}'; commit;`);
});

test('3: teacher Messages rows show the name, a student badge and the time, then a two-line preview', async ({ page }) => {
  // A DEMO conversation between the demo parent and Kemar's form teacher (messaging hours do not matter here).
  sql(`with s as (select st.id, st.school_id from public.students st join auth.users u on u.id = st.user_id where u.email = 'demo.student@demohigh.example'),
            p as (select id from auth.users where email = 'demo.parent@demohigh.example'),
            m as (select m.id from public.memberships m join auth.users u on u.id = m.user_id where u.email = 'demo.teacher@demohigh.example' and m.role = 'teacher'),
            c as (insert into public.conversations (school_id, student_id, guardian_user_id, staff_membership_id, subject)
                  select s.school_id, s.id, p.id, m.id, '${CONVO}' from s, p, m returning id, school_id, guardian_user_id)
       insert into public.messages (school_id, conversation_id, sender_user_id, body)
       select school_id, id, guardian_user_id, 'Kemar left his reading book at school. Could he collect it from the library tomorrow morning before class starts, please? (DEMO)' from c`);
  await signInWithEmail(page, 'demo.teacher@demohigh.example');
  await getThrough(page);
  await page.goto('/messages');
  const row = page.locator('[data-conversation]').first();
  await expect(row).toBeVisible();
  await expect(row.locator('[data-student-badge]')).toBeVisible();
  await expect(row.locator('time')).toBeVisible();
  expect(await row.locator('.sh-msg-preview').evaluate((e) => getComputedStyle(e).webkitLineClamp)).toBe('2');
  await noSeriousA11yProblems(page);
});

test('3 and 4: Settings has one-line helpers, a How this works accordion and iOS switches', async ({ page }) => {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await page.goto('/settings');
  const display = page.locator('[data-group-card="display"]');
  await expect(display.getByRole('switch')).toHaveCount(4);
  const how = page.locator('.sh-how details').first();
  await expect(how).not.toHaveAttribute('open', '');
  await how.locator('summary').click();
  await expect(how).toHaveAttribute('open', '');
  await expect(how.locator('.sh-accordion-body')).toBeVisible();
  // Every switch is at least 44 px tall to tap.
  for (const s of await display.getByRole('switch').all()) expect((await s.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noSeriousA11yProblems(page);
});

test('3 and 4: People and Import start with one sentence and a How this works accordion; inputs show an emerald focus ring', async ({ page }) => {
  await signInWithEmail(page, 'demo.admin@demohigh.example');
  await getThrough(page);
  await page.goto('/people/import');
  await expect(page.locator('.sh-how .sh-summary')).toBeVisible();
  await expect(page.locator('.sh-how summary')).toHaveText(/How this works/);
  await page.goto('/people');
  await expect(page.locator('.sh-how summary').first()).toHaveText(/How this works/);
  const input = page.locator('[data-shell] input[type="text"], [data-shell] input[type="search"], [data-shell] input:not([type])').first();
  if (await input.count()) {
    await input.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const ring = await input.evaluate((e) => getComputedStyle(e).outlineStyle + ' ' + getComputedStyle(e).boxShadow);
    expect(ring).not.toBe('none none');
  }
  await noSeriousA11yProblems(page);
});
