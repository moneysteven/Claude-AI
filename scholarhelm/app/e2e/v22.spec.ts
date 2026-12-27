// V22 (26 December 2026): the pieces the preview was missing, checked in the
// real app end to end with the demo accounts. Run on a fresh demo load;
// anything a test adds is taken away at the end.
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';
import { sql } from './step4-shared';

test.describe.serial('v22 teacher pieces', () => {
  test.afterAll(() => {
    sql(`delete from public.sba_stage_done d using public.sba_stages s, public.assessments a where d.stage_id = s.id and s.assessment_id = a.id and a.title = 'River study (e2e)'`);
    sql(`delete from public.sba_stages s using public.assessments a where s.assessment_id = a.id and a.title = 'River study (e2e)'`);
    sql(`delete from public.assessments where title = 'River study (e2e)'`);
    sql(`delete from public.report_cards where form_teacher_comment = 'Released on its own (e2e).'`);
  });

  test('sba › teacher creates a new SBA with its own stages', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/sba');
    await page.getByRole('button', { name: 'New SBA' }).click();
    await page.getByLabel('SBA title').fill('River study (e2e)');
    await page.getByLabel('Stage 1', { exact: true }).fill('Plan the walk');
    await page.getByRole('button', { name: 'Add a stage' }).click();
    const last = page.getByLabel(/^Stage \d$/).last();
    await last.fill('Field notes (e2e)');
    await page.getByRole('button', { name: 'Save SBA' }).click();
    await page.getByRole('link', { name: /River study \(e2e\)/ }).click();
    await expect(page.getByRole('button', { name: 'Stage 1', exact: true })).toBeVisible();
    const stages = Number(sql(`select count(*) from public.sba_stages s join public.assessments a on a.id = s.assessment_id where a.title = 'River study (e2e)'`));
    expect(stages).toBeGreaterThanOrEqual(2);
    await expect(page.getByRole('button', { name: /^Stage \d$/ })).toHaveCount(stages);
  });

  test('report › teacher releases one pupil only; the others stay as they were', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/report');
    const list = page.getByRole('list', { name: 'Pupils' });
    await expect(list.getByRole('button').first()).toBeVisible();
    const before = await list.getByText('Released', { exact: true }).count();
    const row = list.getByRole('button').filter({ hasText: 'Not started' }).first();
    const name = (await row.locator('span').first().textContent())!.trim();
    await row.click();
    await page.getByLabel("Form teacher's comment").fill('Released on its own (e2e).');
    await page.getByRole('button', { name: 'Release to the family' }).click();
    await expect(page.getByText('Released. The family is told it is ready.')).toBeVisible();
    // V20: the round back button in the bar does what "Back to the class" does.
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(list.getByRole('button').filter({ hasText: name })).toContainText('Released');
    await expect(list.getByText('Released', { exact: true })).toHaveCount(before + 1);
  });
});

test.describe.serial('v22 primary pieces', () => {
  test.afterAll(() => {
    sql(`delete from public.absence_notes where reason = 'Tummy ache, stayed home (e2e)'`);
  });

  test('primary › parent sends an absence note from Attendance', async ({ page }) => {
    await signInWithEmail(page, 'demo.primary.parent@demoprimary.example');
    await getThrough(page);
    // Checkpoint 3: Attendance is in the family sheet behind the child pill on Home (no longer a tab).
    await page.locator('[data-child-pill]').click();
    await page.locator('[data-sheet-row="attendance"]').click();
    const caleb = page.getByRole('region', { name: /Caleb Primfamily/ });
    await caleb.getByLabel('Reason').fill('Tummy ache, stayed home (e2e)');
    await caleb.getByRole('button', { name: 'Send absence note' }).click();
    await expect(caleb.getByText('Note sent')).toBeVisible();
  });

  test('primary › the class teacher approves the note', async ({ page }) => {
    await signInWithEmail(page, 'demo.primary.teacher@demoprimary.example');
    await getThrough(page);
    await page.getByRole('navigation', { name: 'Main' }).last().getByRole('link', { name: 'Register' }).click();
    await expect(page.getByText('Tummy ache, stayed home (e2e)')).toBeVisible();
    await page.getByRole('listitem').filter({ hasText: 'Tummy ache, stayed home (e2e)' }).getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText('Tummy ache, stayed home (e2e)')).toHaveCount(0);
    expect(sql(`select status from public.absence_notes where reason = 'Tummy ache, stayed home (e2e)'`)).toBe('approved');
  });

  test('primary › the admin has People and Alerts tabs, and Alerts has no bus section', async ({ page }) => {
    await signInWithEmail(page, 'demo.primary.admin@demoprimary.example');
    await getThrough(page);
    const nav = page.getByRole('navigation', { name: 'Main' }).last();
    await nav.getByRole('link', { name: 'People' }).click();
    await expect(page.locator('[data-shell] #page-title')).toHaveText('People');
    await nav.getByRole('link', { name: 'Alerts' }).click();
    await expect(page.locator('[data-shell] #page-title')).toHaveText('Alerts');
    await expect(page.getByText(/Reported messages/).first()).toBeVisible();
    await expect(page.getByText(/Bus SOS/)).toHaveCount(0);
  });
});
