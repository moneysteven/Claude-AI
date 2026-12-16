// Step 4b (docs/PHASES.md), end to end with the demo accounts. Run on a
// fresh demo load; anything a test adds is taken away at the end.
import { expect, test } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';
import { freshPage, noSeriousA11yProblems, sql } from './step4-shared';

test.describe.serial('step 4b calendar', () => {
  test.afterAll(() => { sql(`delete from public.calendar_events where title like '%(e2e)'`); });

  test('calendar › admin adds event and families see it', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /School calendar/ }).click();
    await expect(page.getByRole('heading', { name: 'School calendar' })).toBeVisible();
    await page.getByLabel('What is it?').fill('Science fair (e2e)');
    await page.getByLabel('Kind').selectOption('event');
    await page.getByLabel('First day').fill('2026-12-16');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Added to the calendar.')).toBeVisible();
    await page.locator('[data-day="2026-12-16"]').click();
    await expect(page.locator('[data-day-panel]')).toContainText('Science fair (e2e)');

    await freshPage(page);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/calendar');
    await page.locator('[data-day="2026-12-16"]').click();
    await expect(page.locator('[data-day-panel]')).toContainText('Science fair (e2e)');
    await noSeriousA11yProblems(page);
  });

  test('calendar › dot on days with events', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/calendar');
    await expect(page.getByRole('heading', { name: 'December 2026', exact: true })).toBeVisible();
    // 25 December (Christmas Day, in the Christmas holiday) and 17 December (concert) have dots; 15 December has none.
    await expect(page.locator('[data-day="2026-12-25"] [data-dot]')).toBeVisible();
    await expect(page.locator('[data-day="2026-12-17"] [data-dot]')).toBeVisible();
    await expect(page.locator('[data-day="2026-12-15"] [data-dot]')).toHaveCount(0);
    await expect(page.locator('[data-day="2026-12-25"]')).toHaveAttribute('aria-label', /Friday 25 December 2026, 2 things/);
    await page.locator('[data-day="2026-12-25"]').click();
    await expect(page.locator('[data-day-panel]')).toContainText('Christmas Day');
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page.getByRole('heading', { name: 'January 2027', exact: true })).toBeVisible();
    await expect(page.locator('[data-day="2027-01-06"] [data-dot]')).toBeVisible();
  });
});

test.describe.serial('step 4b permission slips', () => {
  test.afterAll(() => {
    sql(`delete from public.permission_slips where title like '%(e2e)'`);
    sql(`delete from public.permission_slip_replies r using public.permission_slips s where s.id = r.slip_id and s.title = 'Trip to Hope Gardens (DEMO)'`);
    sql(`update public.permission_slips set reminded_at = null where title = 'Trip to Hope Gardens (DEMO)'`);
  });

  test('consent › parent answers for own child (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /Permission slips/ }).click();
    const card = page.getByRole('region', { name: /Trip to Hope Gardens \(DEMO\) · Kemar/ });
    await expect(card).toBeVisible();
    await noSeriousA11yProblems(page);
    await card.getByLabel('Note for the teacher (optional)').fill('Packed lunch, no nuts.');
    await card.getByRole('button', { name: /^Yes, .* may go$/ }).click();
    await expect(card.locator('[data-answer="yes"]')).toBeVisible();
  });

  test('consent › teacher sees who has not answered', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/slips');
    await page.getByRole('button', { name: /Trip to Hope Gardens \(DEMO\) · 7A/ }).click();
    const waiting = page.locator('[data-waiting]');
    await expect(waiting).toBeVisible();
    const pupils = Number(sql(`select count(*) from public.students s join public.classes c on c.id = s.class_id where c.name = '7A' and c.school_id = (select id from public.schools where short_code = 'DHS') and s.deleted_at is null and s.status = 'enrolled'`));
    await expect(waiting.getByRole('heading')).toHaveText(`Still waiting (${pupils - 1})`);
    await expect(page.getByText('Packed lunch, no nuts.')).toBeVisible();
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Send one reminder' }).click();
    await expect(page.getByText(`Reminder sent to the families of ${pupils - 1} children.`)).toBeVisible();
    // A new slip to the class.
    await page.getByRole('button', { name: 'Back to slips' }).click();
    await page.getByLabel('Trip or activity', { exact: true }).fill('Museum visit (e2e)');
    const d = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel('Day of the trip or activity').fill(d);
    await page.getByLabel('Answer by', { exact: true }).fill(d);
    await page.getByRole('button', { name: 'Send to parents' }).click();
    await expect(page.getByText('The slip is sent. Each parent is told in the app.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Museum visit \(e2e\)/ })).toBeVisible();
  });
});

test.describe.serial('step 4b meetings', () => {
  test.afterAll(() => {
    sql(`delete from public.meeting_bookings b using public.meeting_slots s where s.id = b.slot_id and s.place like '%(DEMO)'`);
    sql(`delete from public.meeting_slots where place = 'Library (e2e)'`);
  });

  test('meetings › parent books and cancels', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /Parent and teacher meetings/ }).click();
    const book = page.getByRole('button', { name: /^Book .*, / }).first();
    await expect(book).toBeVisible();
    const free = await page.getByRole('button', { name: /^Book / }).count();
    await noSeriousA11yProblems(page);
    await book.click();
    await expect(page.getByText(/^Booked with /)).toBeVisible();
    await expect(page.locator('[data-bookings] li')).toHaveCount(1);
    // That teacher's other times are no longer offered for the same child.
    await expect.poll(() => page.getByRole('button', { name: /^Book / }).count()).toBeLessThan(free);
    await page.getByRole('button', { name: /^Cancel the meeting with / }).click();
    await expect(page.getByText('The meeting is cancelled. The other side is told.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Book / })).toHaveCount(free);
  });

  test('meetings › teacher opens times and sees bookings', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/meetings');
    const d = new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel('Day', { exact: true }).fill(d);
    await page.getByLabel('First time').fill('16:00');
    await page.getByLabel('How many times').selectOption('2');
    await page.getByLabel('Where (optional)').fill('Library (e2e)');
    await page.getByRole('button', { name: 'Open times' }).click();
    await expect(page.getByText('2 times are open for parents to book.')).toBeVisible();
    await expect(page.locator('[data-teacher-slots]')).toContainText('4:00 pm');
    await expect(page.locator('[data-teacher-slots]')).toContainText('4:15 pm');
    await noSeriousA11yProblems(page);
  });
});
