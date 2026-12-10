// Absence-note photos are SWITCHED OFF until the attorney has reviewed
// them. Owner decision: school by school, and only the school admin can
// switch them on, after the attorney's sign-off is recorded. This test
// records a pretend sign-off, has the demo admin switch photos on, checks
// the whole path (parent sends a photo, teacher opens it), then resets.
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q]);
const reset = () => {
  sql(`update public.school_settings set feature_absence_photos = false where school_id = (select id from public.schools where name = 'Demo High School')`);
  sql(`update public.app_settings set absence_photos_attorney_signoff_at = null, absence_photos_attorney_signoff_by = null`);
};
// A tiny valid PNG (1 x 1 pixel).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test.describe.serial('absence-note photos (off by default)', () => {
  test.afterAll(() => reset());

  test('while off, the parent sees no photo field', async ({ page }) => {
    reset();
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/attendance');
    const kemar = page.getByRole('region', { name: /Kemar Demofamily/ });
    await expect(kemar.getByLabel('Reason')).toBeVisible();
    await expect(kemar.getByLabel(/Photo of a note/)).toHaveCount(0);
  });

  test('the admin cannot switch photos on before the attorney signs off', async ({ page }) => {
    reset();
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/school-settings');
    await expect(page.getByText("Waiting for the attorney's review")).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Allow photos with absence notes' })).toHaveCount(0);
  });

  test('after the sign-off the admin switches it on: the parent sends a photo, the teacher opens it', async ({ page, browser }) => {
    sql(`update public.app_settings set absence_photos_attorney_signoff_at = now(), absence_photos_attorney_signoff_by = 'Attorney (DEMO test)'`);
    const actx = await browser.newContext();
    const admin = await actx.newPage();
    await signInWithEmail(admin, 'demo.admin@demohigh.example');
    await getThrough(admin);
    await admin.goto('/school-settings');
    const sw = admin.getByRole('switch', { name: 'Allow photos with absence notes' });
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await actx.close();

    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/attendance');
    const kemar = page.getByRole('region', { name: /Kemar Demofamily/ });
    await kemar.getByLabel('Reason').fill('Doctor visit, note attached (DEMO)');
    await kemar.getByLabel(/Photo of a note/).setInputFiles({ name: 'note.png', mimeType: 'image/png', buffer: PNG });
    await kemar.getByRole('button', { name: 'Send absence note' }).click();
    await expect(kemar.getByText('Note sent')).toBeVisible();

    const ctx = await browser.newContext();
    const teacher = await ctx.newPage();
    await signInWithEmail(teacher, 'demo.teacher@demohigh.example');
    await getThrough(teacher);
    await teacher.goto('/register');
    const note = teacher.getByRole('listitem').filter({ hasText: 'Doctor visit, note attached (DEMO)' });
    await note.getByRole('button', { name: 'Open photo' }).click();
    await expect(note.getByRole('img', { name: 'Photo sent with the absence note' })).toBeVisible();
    await ctx.close();
  });
});
