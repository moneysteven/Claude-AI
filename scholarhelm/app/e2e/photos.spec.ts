// Absence-note photos are SWITCHED OFF until the attorney has reviewed
// them. This test switches them on for the demo school only, checks the
// whole path (parent sends a photo, teacher opens it), then switches them
// off again.
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const setPhotos = (on: boolean) => execFileSync('psql', [DB, '-qAtc',
  `update public.school_settings set feature_absence_photos = ${on} where school_id = (select id from public.schools where name = 'Demo High School')`]);
// A tiny valid PNG (1 x 1 pixel).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test.describe.serial('absence-note photos (off by default)', () => {
  test.afterAll(() => setPhotos(false));

  test('while off, the parent sees no photo field', async ({ page }) => {
    setPhotos(false);
    await signInWithEmail(page, 'demo.parent@example.com');
    await getThrough(page);
    await page.goto('/attendance');
    const kemar = page.getByRole('region', { name: /Kemar Demofamily/ });
    await expect(kemar.getByLabel('Reason')).toBeVisible();
    await expect(kemar.getByLabel(/Photo of a note/)).toHaveCount(0);
  });

  test('once the owner switches it on: the parent sends a photo, the teacher opens it', async ({ page, browser }) => {
    setPhotos(true);
    await signInWithEmail(page, 'demo.parent@example.com');
    await getThrough(page);
    await page.goto('/attendance');
    const kemar = page.getByRole('region', { name: /Kemar Demofamily/ });
    await kemar.getByLabel('Reason').fill('Doctor visit, note attached (DEMO)');
    await kemar.getByLabel(/Photo of a note/).setInputFiles({ name: 'note.png', mimeType: 'image/png', buffer: PNG });
    await kemar.getByRole('button', { name: 'Send absence note' }).click();
    await expect(kemar.getByText('Note sent')).toBeVisible();

    const ctx = await browser.newContext();
    const teacher = await ctx.newPage();
    await signInWithEmail(teacher, 'demo.teacher@example.com');
    await getThrough(teacher);
    await teacher.goto('/register');
    const note = teacher.getByRole('listitem').filter({ hasText: 'Doctor visit, note attached (DEMO)' });
    await note.getByRole('button', { name: 'Open photo' }).click();
    await expect(note.getByRole('img', { name: 'Photo sent with the absence note' })).toBeVisible();
    await ctx.close();
  });
});
