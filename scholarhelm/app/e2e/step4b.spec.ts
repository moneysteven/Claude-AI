// Step 4b (docs/PHASES.md), end to end with the demo accounts. Run on a
// fresh demo load; anything a test adds is taken away at the end.
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';
import { freshPage, noSeriousA11yProblems, showMonthOf, signSlip, sql } from './step4-shared';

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
    // Today is chosen when the calendar opens; tapping a chosen day closes it, so tap only if it is not chosen.
    await showMonthOf(page, '2026-12-16');
    const day = page.locator('[data-day="2026-12-16"]');
    if ((await day.getAttribute('aria-pressed')) !== 'true') await day.click();
    await expect(page.locator('[data-day-panel]')).toContainText('Science fair (e2e)');

    await freshPage(page);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/calendar');
    await showMonthOf(page, '2026-12-16');
    const day2 = page.locator('[data-day="2026-12-16"]');
    await expect(day2).toBeVisible();
    if ((await day2.getAttribute('aria-pressed')) !== 'true') await day2.click();
    await expect(page.locator('[data-day-panel]')).toContainText('Science fair (e2e)');
    await noSeriousA11yProblems(page);
  });

  test('calendar › dot on days with events', async ({ page }) => {
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    await page.goto('/calendar');
    await showMonthOf(page, '2026-12-25');
    await expect(page.getByRole('heading', { name: 'December 2026', exact: true })).toBeVisible();
    // 25 December (Christmas Day, in the Christmas holiday) and 17 December (concert) have dots; 15 December has none.
    await expect(page.locator('[data-day="2026-12-25"] [data-dot]')).toBeVisible();
    await expect(page.locator('[data-day="2026-12-17"] [data-dot]')).toBeVisible();
    await expect(page.locator('[data-day="2026-12-15"] [data-dot]')).toHaveCount(0);
    await expect(page.locator('[data-day="2026-12-25"]')).toHaveAttribute('aria-label', /Friday 25 December 2026, 2 things/);
    // On 25 December itself the day is already open (it is today), so only tap it if it is not.
    const xmas = page.locator('[data-day="2026-12-25"]');
    if ((await xmas.getAttribute('aria-pressed')) !== 'true') await xmas.click();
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
    // Step 4c: the answer is not sent until it is signed.
    await signSlip(page, card, 'Andrea Demofamily');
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
    // Step 4c: each signed answer shows the drawn signature, the name and the time.
    const row = page.locator('[data-signed-row]').first();
    await expect(row.getByRole('img', { name: 'Signature of Andrea Demofamily' })).toBeVisible();
    await expect(row).toContainText(/Signed by Andrea Demofamily, \w+day \d{1,2} \w+ \d{4}, \d{1,2}:\d{2} (am|pm)/);
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Send one reminder' }).click();
    await expect(page.getByText(`Reminder sent to the families of ${pupils - 1} children.`)).toBeVisible();
    // A new slip to the class.
    // V20: the round back button in the bar does what "Back to slips" does (that button is hidden behind it).
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByLabel('Trip or activity', { exact: true }).fill('Museum visit (e2e)');
    const d = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel('Day of the trip or activity').fill(d);
    await page.getByLabel('Answer by', { exact: true }).fill(d);
    await page.getByRole('button', { name: 'Send to parents' }).click();
    await expect(page.getByText('The slip is sent. Each parent is told in the app.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Museum visit \(e2e\)/ })).toBeVisible();
  });

  test('slips › keyboard only: typed name signs', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/slips');
    const card = page.getByRole('region', { name: /Trip to Hope Gardens \(DEMO\) · Kemar/ });
    await expect(card.locator('[data-answer="yes"]')).toBeVisible();
    // Change the answer with the keyboard only: No, then sign with the typed name alone.
    await card.getByLabel('Note for the teacher (optional)').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(card.getByRole('button', { name: /^No, .* may not go$/ })).toBeFocused();
    await page.keyboard.press('Enter');
    const section = card.locator('[data-sign-section]');
    await expect(section.getByRole('heading', { name: 'Sign' })).toBeFocused();
    await expect(section).toContainText('your typed full name then counts as your signature');
    await page.keyboard.press('Tab');
    await expect(section.getByLabel('Your full name')).toBeFocused();
    await page.keyboard.type('Andrea Demofamily');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(section.getByLabel(/I am the parent or guardian of Kemar/)).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(section.getByRole('button', { name: 'Sign and send' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(card.locator('[data-answer="no"]')).toBeVisible();
    await expect(card).toContainText('Signed with the typed name (no drawing)');
    await noSeriousA11yProblems(page);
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

test.describe.serial('step 4b summary and report', () => {
  test('summary › weekly card per child', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /Weekly summary/ }).click();
    const kids = Number(sql(`select count(*) from public.guardian_links g join auth.users u on u.id = g.guardian_user_id where u.email = 'demo.parent@demohigh.example' and g.deleted_at is null`));
    await expect(page.locator('[data-week-card]')).toHaveCount(kids);
    const first = page.locator('[data-week-card]').first();
    for (const label of ['Attendance', 'Homework', 'Merit points', 'Marks']) await expect(first.getByText(label, { exact: true })).toBeVisible();
    // The unanswered DEMO permission slip needs the parent.
    await expect(page.getByRole('link', { name: 'A permission slip is waiting for your answer' }).first()).toBeVisible();
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Previous week' }).click();
    await expect(page.locator('[data-week-card]')).toHaveCount(kids);
  });

  test('summary › teacher sends progress to parent', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /Send progress to parents/ }).click();
    const before = Number(sql(`select count(*) from public.progress_reports`));
    await page.getByRole('button', { name: /^Send .*'s report$/ }).first().click();
    await page.getByRole('button', { name: 'Yes, send' }).click();
    await expect(page.getByText(/^Sent to .*'s parents\.$/)).toBeVisible();
    expect(Number(sql(`select count(*) from public.progress_reports`))).toBe(before + 1);
    expect(Number(sql(`select count(*) from public.notifications where kind = 'progress_report' and created_at > now() - interval '2 minutes'`))).toBeGreaterThan(0);
  });

  test('report › parent reads the released report with a print view', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/report');
    await page.getByLabel('Child').selectOption({ label: 'Kemar Demofamily' }).catch(() => undefined);
    const report = page.locator('[data-report]');
    await expect(report).toContainText('Report for Christmas term');
    await expect(report).toContainText('A steady term (DEMO comment)');
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
    await noSeriousA11yProblems(page);
    // The other child's report is not released: the family sees "not ready".
    if (await page.getByLabel('Child').isVisible()) {
      const other = (await page.getByLabel('Child').locator('option').allTextContents()).find((x) => !x.startsWith('Kemar'))!;
      await page.getByLabel('Child').selectOption({ label: other });
      await expect(page.getByText("This term's report is not ready yet. The school will tell you when it is.")).toBeVisible();
    }
  });
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test.describe.serial('step 4b hand-in', () => {
  test.afterAll(() => {
    sql(`delete from public.homework_completions c using public.homework h where h.id = c.homework_id and h.title = 'Fractions practice sheet' and c.file_path is not null`);
  });

  test('handin › attachment goes through upload checks', async ({ page }) => {
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    await page.goto('/homework');
    const row = page.locator('li').filter({ hasText: 'Fractions practice sheet' }).first();
    await expect(row).toBeVisible();
    // A file that only pretends to be a picture is refused by the upload checks.
    // The visible "Add your work" button opens the file picker.
    const choose = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
      const chooser = page.waitForEvent('filechooser');
      await row.getByRole('button', { name: /^Add your work: a photo or PDF for / }).click();
      await (await chooser).setFiles(file);
    };
    await choose({ name: 'work.png', mimeType: 'image/png', buffer: Buffer.from('not really a picture') });
    await expect(page.getByText(/could not be read|cannot be sent/)).toBeVisible({ timeout: 20_000 });
    await choose({ name: 'work.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('Your work is handed in. Your teacher can see it.')).toBeVisible({ timeout: 20_000 });
    await expect(row.locator('[data-handed-in]')).toBeVisible();
    await expect(row.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
    expect(sql(`select count(*) from private.uploads where purpose = 'handin' and created_at > now() - interval '5 minutes'`)).not.toBe('0');
    await noSeriousA11yProblems(page);
  });

  test('handin › student marks done and teacher sees it', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/classes');
    await page.getByRole('link', { name: /7A.*Mathematics|Mathematics.*7A/ }).first().click();
    const item = page.locator('li').filter({ hasText: 'Fractions practice sheet' }).first();
    await item.getByRole('button', { name: 'Who handed in' }).click();
    const list = page.locator('[data-handins]');
    await expect(list).toContainText(/Handed in: [1-9]\d* of \d+/);
    await expect(list.getByRole('button', { name: /^Open .*Kemar.*'s work$/ })).toBeVisible();
    await noSeriousA11yProblems(page);
  });
});

test.describe('step 4b search', () => {
  test('search › staff find student by name (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/more');
    await page.getByRole('link', { name: /Find a student or class/ }).click();
    await page.getByLabel('Name, student number or class').fill('Kemar');
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.locator('[data-found-students]')).toContainText('Demofamily, Kemar');
    await page.getByLabel('Name, student number or class').fill('7A');
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.locator('[data-found-classes]')).toContainText('7A');
    await noSeriousA11yProblems(page);
    expect(Number(sql(`select count(*) from public.audit_log where action = 'list_open' and new_data ->> 'fn' = 'staff_search' and at > now() - interval '5 minutes'`))
      + Number(sql(`select count(*) from public.audit_log where action = 'list_open' and note like '%staff_search%' and at > now() - interval '5 minutes'`))).toBeGreaterThan(0);
  });

  test('search › families cannot open search', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/search');
    await expect(page.getByLabel('Name, student number or class')).toHaveCount(0);
  });
});

test.describe.serial('step 4b primary', () => {
  test.afterAll(() => {
    sql(`delete from public.permission_slip_replies r using public.permission_slips s where s.id = r.slip_id and s.title = 'Visit to the fire station (DEMO)'`);
    sql(`delete from public.meeting_bookings b using public.meeting_slots s where s.id = b.slot_id and s.place = '3 Blue classroom (DEMO)'`);
  });

  test('primary › new features work for primary schools', async ({ page }) => {
    await signInWithEmail(page, 'demo.primary.parent@demoprimary.example');
    await getThrough(page);
    await page.goto('/more');
    for (const name of ['School calendar', 'Weekly summary', 'Permission slips', 'Parent and teacher meetings', 'Term report']) {
      await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
    }
    // Weekly summary: one card per child, with the school's own class names.
    await page.goto('/summary');
    await expect(page.locator('[data-week-card]')).toHaveCount(2);
    await expect(page.getByRole('region', { name: /· 1 Blue$/ })).toBeVisible();
    await expect(page.getByRole('region', { name: /· 3 Blue$/ })).toBeVisible();
    // Permission slip for 1 Blue.
    await page.goto('/slips');
    const card = page.getByRole('region', { name: /Visit to the fire station \(DEMO\)/ });
    await card.getByRole('button', { name: /^Yes, .* may go$/ }).click();
    await signSlip(page, card, 'Demo Primaryparent');
    await expect(card.locator('[data-answer="yes"]')).toBeVisible();
    // A meeting with the 3 Blue teacher.
    await page.goto('/meetings');
    await page.getByRole('button', { name: /^Book / }).first().click();
    await expect(page.getByText(/^Booked with /)).toBeVisible();
    // Calendar.
    await page.goto('/calendar');
    await expect(page.locator('[data-calendar]')).toBeVisible();
    await noSeriousA11yProblems(page);
  });
});
