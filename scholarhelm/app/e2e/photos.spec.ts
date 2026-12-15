// Absence-note photos are SWITCHED OFF until the attorney has reviewed
// them. Owner decision: school by school, and only the school admin can
// switch them on, after the attorney's sign-off is recorded. This test
// records a pretend sign-off, has the demo admin switch photos on, checks
// the whole path (parent sends a photo, teacher opens it), then resets.
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';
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

// A plain PNG of any size (8-bit RGB), made here so the test needs no picture file.
function bigPng(w: number, h: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows = Buffer.alloc((w * 3 + 1) * h, 0x80);
  for (let y = 0; y < h; y++) rows[y * (w * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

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

  test('upload › a large photo is shrunk to 2 megapixels on the phone before it is sent', async ({ page }) => {
    // Photos are on from the test before. A 6-megapixel picture would cost the server more CPU to re-encode.
    // Note the picture size the phone sends to the inbox (the browser does
    // not show a Blob body to the test any other way).
    await page.addInitScript(() => {
      const w = window as unknown as { __sent?: { w: number; h: number }; fetch: typeof fetch };
      const real = w.fetch.bind(window);
      w.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url.includes('/storage/v1/object/inbox/') && init?.body instanceof Blob) {
          const b = new Uint8Array(await init.body.arrayBuffer());
          const v = new DataView(b.buffer);
          if (b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) w.__sent = { w: v.getUint32(16), h: v.getUint32(20) }; // PNG
          else for (let i = 2; i + 9 < b.length; ) { // JPEG: find the frame header
            if (b[i] !== 0xff) break;
            const m = b[i + 1]!;
            if (m >= 0xc0 && m <= 0xc2) { w.__sent = { w: v.getUint16(i + 7), h: v.getUint16(i + 5) }; break; }
            i += 2 + v.getUint16(i + 2);
          }
        }
        return real(input, init);
      };
    });
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/attendance');
    const kemar = page.getByRole('region', { name: /Kemar Demofamily/ });
    await kemar.getByLabel('Reason').fill('Big photo of the note (DEMO)');
    await kemar.getByLabel(/Photo of a note/).setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: bigPng(3000, 2000) });
    await kemar.getByRole('button', { name: 'Send absence note' }).click();
    await expect(kemar.getByText('Note sent')).toBeVisible();
    const s = await page.evaluate(() => (window as unknown as { __sent?: { w: number; h: number } }).__sent);
    expect(s).toBeTruthy();
    if (!s) return;
    expect(s.w * s.h).toBeLessThanOrEqual(2_000_000);
    expect(Math.abs(s.w / s.h - 1.5)).toBeLessThan(0.01);
  });
});
