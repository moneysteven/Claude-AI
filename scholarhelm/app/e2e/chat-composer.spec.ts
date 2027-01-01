// Helm AI chat, Part 1 (owner's "HELM AI CHAT SCREEN" prompt, Friday 1 January 2027): the message box.
// Runs against the local Supabase with the demo loaded and the `helm` Edge Function served. Demo answers
// only: no AI provider, no key. Nothing a test adds is kept.
//   chat › the bar grows to 6 lines then scrolls, with the emerald focus ring; chips on an empty chat only
//   chat › "+" menu; a text file and a Word document are read on the phone and sent with the question
//   chat › a photo: location and camera details (EXIF) are removed; it is not sent (needs the AI service)
//   chat › Scan document: the page is found, cropped and straightened; the original can be used instead
//   chat › limits: 5 files, 20 MB, only photos, PDFs, Word and text; old .doc refused
//   chat › paste a picture, and drop files on a computer
//   chat › tap the microphone to dictate into the box; the waveform starts voice mode
//   chat › Send turns into Stop while Helm AI answers; Stop stops it
//   chat › students: no photos yet (face blurring first), files are fine
import { deflateRawSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';
import { helmRoute } from './helm-route';
import { sql } from './s4-helpers';

const started = sql(`select now()::text`);
const PARENT = 'demo.parent@demohigh.example';
const STUDENT = 'demo.student@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const dlg = (p: Page) => p.locator('dialog[open][data-helm-immersive]');
const bar = (p: Page) => p.locator('[data-helm-composer] .sh-cmp-bar');

async function signedIn(page: Page, email: string, delay = 0) {
  await helmRoute(page.context(), delay);
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
}
async function openHelm(page: Page) {
  await page.goto('/today');
  await page.locator('[data-helm-button]').click();
  await expect(dlg(page)).toBeVisible();
}

// A .docx made here (a zip holding word/document.xml).
function docx(xml: string): Buffer {
  const le = (n: number, b: number) => Array.from({ length: b }, (_, i) => (n >>> (8 * i)) & 0xff);
  const name = Buffer.from('word/document.xml');
  const raw = Buffer.from(xml);
  const body = deflateRawSync(raw);
  const local = [...le(0x04034b50, 4), ...le(20, 2), 0, 0, ...le(8, 2), 0, 0, 0, 0, 0, 0, 0, 0, ...le(body.length, 4), ...le(raw.length, 4), ...le(name.length, 2), 0, 0, ...name, ...body];
  const central = [...le(0x02014b50, 4), 20, 0, 20, 0, 0, 0, ...le(8, 2), 0, 0, 0, 0, 0, 0, 0, 0, ...le(body.length, 4), ...le(raw.length, 4), ...le(name.length, 2), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(0, 4), ...name];
  return Buffer.from([...local, ...central, ...le(0x06054b50, 4), 0, 0, 0, 0, 1, 0, 1, 0, ...le(central.length, 4), ...le(local.length, 4), 0, 0]);
}
const W = (t: string) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`;

/** A picture drawn in the page: a dark desk with a bright, tilted page on it (JPEG or PNG bytes). */
async function deskPhoto(page: Page, type: 'image/jpeg' | 'image/png', tilted = true): Promise<Buffer> {
  const b64 = await page.evaluate(async ({ type, tilted }) => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600;
    const g = c.getContext('2d')!;
    g.fillStyle = '#3c3a36'; g.fillRect(0, 0, 800, 600);
    g.fillStyle = '#f2f0ea'; g.beginPath();
    if (tilted) { g.moveTo(140, 90); g.lineTo(660, 140); g.lineTo(620, 540); g.lineTo(100, 490); } else { g.rect(100, 80, 600, 440); }
    g.closePath(); g.fill();
    g.fillStyle = '#222'; g.font = '28px sans-serif'; g.fillText('Worksheet: 3x + 5 = 20', 200, 260);
    return c.toDataURL(type, 0.9).split(',')[1]!;
  }, { type, tilted });
  return Buffer.from(b64, 'base64');
}
/** Puts a camera EXIF block (with a GPS pointer) right after the JPEG's start marker. */
function withExif(jpeg: Buffer): Buffer {
  const tiff = [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0x1a, 0, 0, 0, 0];
  const payload = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = payload.length + 2;
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1, len >> 8, len & 0xff, ...payload]), jpeg.subarray(2)]);
}
/** The bytes behind a chip's picture, fetched inside the page. */
// The app's CSP does not let the page fetch blob: addresses, so the test keeps each Blob as it is made.
const KEEP_BLOBS = () => {
  const made = new Map<string, Blob>();
  (window as unknown as { __blobs: Map<string, Blob> }).__blobs = made;
  const real = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b: Blob | MediaSource) => { const u = real(b); if (b instanceof Blob) made.set(u, b); return u; };
};
async function blobBytes(page: Page, src: string): Promise<number[]> {
  return page.evaluate(async (u) => Array.from(new Uint8Array(await (window as unknown as { __blobs: Map<string, Blob> }).__blobs.get(u)!.arrayBuffer())), src);
}
const exifIn = (b: number[]) => {
  for (let i = 0; i + 8 < b.length && i < 64 * 1024; i++) if (b[i] === 0xff && b[i + 1] === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) return true;
  return false;
};

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);
test.beforeEach(() => {
  sql(`delete from public.rate_limit_counters where bucket in ('api_writes', 'reads')
         and subject in (select id::text from auth.users where email like 'demo.%@demohigh.example')`);
});
test.afterAll(() => { sql(`delete from public.helm_questions where created_at >= '${started}'`); });

test('chat › the bar grows to 6 lines then scrolls, with the emerald focus ring; chips on an empty chat only', async ({ page }) => {
  await signedIn(page, PARENT);
  await openHelm(page);
  const box = page.getByLabel('Your question');
  await expect(box).toHaveJSProperty('tagName', 'TEXTAREA');
  const chips = page.locator('[data-helm-chips] .sh-helm-chip');
  expect(await chips.count()).toBeGreaterThanOrEqual(3);
  expect(await chips.count()).toBeLessThanOrEqual(6);
  // No words yet: the waveform sits where Send goes.
  await expect(dlg(page).getByRole('button', { name: 'Voice mode', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ask', exact: true })).toHaveCount(0);
  const one = (await box.boundingBox())!.height;
  await box.fill('one\ntwo\nthree');
  const three = (await box.boundingBox())!.height;
  expect(three).toBeGreaterThan(one + 30);
  await box.fill(Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join('\n'));
  const six = (await box.boundingBox())!.height;
  const lh = await box.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  expect(six).toBeLessThanOrEqual(lh * 6 + 24);
  expect(six).toBeGreaterThanOrEqual(lh * 6);
  await expect(box).toHaveCSS('overflow-y', 'auto');
  // The ring: shown while the box has focus.
  const ring = () => bar(page).evaluate((el) => getComputedStyle(el, '::after').opacity);
  await box.focus();
  await expect.poll(ring).toBe('1');
  await box.fill('');
  await page.locator('[data-helm-chips] .sh-helm-chip').first().click();
  await expect(page.locator('[data-helm-answer]').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-helm-chips]')).toHaveCount(0);
});

test('chat › "+" menu; a text file and a Word document are read on the phone and sent with the question', async ({ page }) => {
  await signedIn(page, TEACHER);
  await openHelm(page);
  await page.getByRole('button', { name: 'Add a photo or file' }).click();
  const menu = page.getByRole('menu', { name: 'Add to your message' });
  await expect(menu.getByRole('menuitem')).toHaveText([/Take photo/, /Photo library/, /Upload file/, /Scan document/]);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(dlg(page)).toBeVisible();
  await page.locator('[data-helm-file]').setInputFiles([
    { name: 'trip.txt', mimeType: 'text/plain', buffer: Buffer.from('Trip to Hope Gardens\nOn Friday 12 March 2027.\n- packed lunch\n- water bottle') },
    { name: 'booklist.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: docx(`<w:document><w:body>${W('Grade 7 Booklist')}${W('- exercise book')}${W('- ruler')}</w:body></w:document>`) },
  ]);
  const chips = page.locator('[data-helm-chip]');
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(0)).toHaveAttribute('data-state', 'ready');
  await expect(chips.nth(1)).toHaveAttribute('data-state', 'ready');
  await chips.nth(1).locator('.sh-cmp-thumb').click();
  const pv = page.locator('dialog[data-helm-preview]');
  await expect(pv).toContainText('Grade 7 Booklist');
  await expect(pv).toContainText('Words read on your phone: 6.');
  await pv.getByRole('button', { name: 'Close' }).click();
  await expect(pv).toHaveCount(0);
  await page.getByLabel('Your question').fill('Make a checklist from these');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(chips).toHaveCount(0);
  await expect(page.locator('.sh-helm-me').last()).toContainText('Make a checklist from these (trip.txt, booklist.docx)');
  const c = page.locator('[data-helm-card="checklist"]').last();
  await expect(c).toBeVisible({ timeout: 20_000 });
  await expect(c).toContainText('packed lunch');
  await expect(c).toContainText('ruler');
  // The words were sent once and not saved.
  expect(sql(`select count(*) from public.helm_questions where created_at >= '${started}' and question_text like '%packed lunch%'`)).toBe('0');
});

test('chat › a photo: location and camera details (EXIF) are removed; it is not sent (needs the AI service)', async ({ page }) => {
  await page.addInitScript(KEEP_BLOBS);
  await signedIn(page, PARENT);
  await openHelm(page);
  const jpeg = withExif(await deskPhoto(page, 'image/jpeg', false));
  expect(exifIn(Array.from(jpeg))).toBe(true);
  await page.locator('[data-helm-library]').setInputFiles({ name: 'notice.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  const chip = page.locator('[data-helm-chip="image"]');
  await expect(chip).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('[data-helm-doc-note]')).toContainText('needs the AI service, which is not switched on yet');
  const src = (await chip.locator('img').getAttribute('src'))!;
  const bytes = await blobBytes(page, src);
  expect(bytes.slice(0, 2)).toEqual([0xff, 0xd8]);
  expect(exifIn(bytes)).toBe(false);
  await chip.locator('.sh-cmp-thumb').click();
  await expect(page.locator('[data-helm-preview-note]')).toContainText('Location and camera details were removed from this photo on your phone.');
  await page.locator('dialog[data-helm-preview]').getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Your question').fill('What does this notice say?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.locator('.sh-helm-note').filter({ hasText: 'Not sent: notice.jpg.' })).toBeVisible();
  await expect(page.locator('[data-helm-answer]').last()).toBeVisible({ timeout: 20_000 });
});

test('chat › Scan document: the page is found, cropped and straightened; the original can be used instead', async ({ page }) => {
  await signedIn(page, TEACHER);
  await openHelm(page);
  const photo = await deskPhoto(page, 'image/png', true);
  await page.locator('[data-helm-scan]').setInputFiles({ name: 'worksheet.png', mimeType: 'image/png', buffer: photo });
  const chip = page.locator('[data-helm-chip="image"]');
  await expect(chip).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
  await chip.locator('.sh-cmp-thumb').click();
  const pv = page.locator('dialog[data-helm-preview]');
  await expect(pv.locator('[data-helm-preview-note]')).toContainText('Scanned: page found, cropped and straightened.');
  const img = pv.locator('[data-helm-preview-img]');
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const scan = await img.evaluate((i: HTMLImageElement) => {
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
    const g = c.getContext('2d')!; g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let dark = 0;
    // Round the edge, where the desk was: a straightened page has no desk left on it.
    for (let x = 4; x < c.width - 4; x += 4) for (const y of [3, c.height - 4]) { const o = (y * c.width + x) * 4; if (d[o]! < 120) dark++; }
    return { w: c.width, h: c.height, dark };
  });
  expect(scan.w).toBeGreaterThan(scan.h);
  expect(scan.w).toBeLessThan(800);
  expect(scan.dark).toBeLessThan(6);
  await pv.getByRole('button', { name: 'Use the original photo' }).click();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(800);
  await expect(pv.getByRole('button', { name: 'Use the scan' })).toBeVisible();
  await pv.getByRole('button', { name: 'Remove file' }).click();
  await expect(chip).toHaveCount(0);
});

test('chat › limits: 5 files, 20 MB, only photos, PDFs, Word and text; old .doc refused', async ({ page }) => {
  await signedIn(page, TEACHER);
  await openHelm(page);
  const txt = (n: number) => ({ name: `note${n}.txt`, mimeType: 'text/plain', buffer: Buffer.from(`Note number ${n} for the class.`) });
  await page.locator('[data-helm-file]').setInputFiles([1, 2, 3, 4, 5, 6].map(txt));
  await expect(page.locator('[data-helm-chip]')).toHaveCount(5);
  await expect(page.locator('[data-helm-attach-error]')).toHaveText('You can add up to 5 files to one message.');
  await expect(page.getByRole('button', { name: 'Add a photo or file' })).toBeDisabled();
  await page.getByRole('button', { name: 'Remove note1.txt' }).click();
  await expect(page.locator('[data-helm-chip]')).toHaveCount(4);
  await page.locator('[data-helm-file]').setInputFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(20 * 1024 * 1024 + 1) });
  await expect(page.locator('[data-helm-attach-error]')).toHaveText('big.pdf is over 20 MB. Choose a smaller file.');
  await page.locator('[data-helm-file]').setInputFiles({ name: 'old.doc', mimeType: 'application/msword', buffer: Buffer.from('xx') });
  await expect(page.locator('[data-helm-attach-error]')).toContainText('old.doc is an old Word file (.doc)');
  await page.locator('[data-helm-file]').setInputFiles({ name: 'run.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') });
  await expect(page.locator('[data-helm-attach-error]')).toContainText('run.exe cannot be added.');
  await expect(page.locator('[data-helm-chip]')).toHaveCount(4);
  // A PDF is taken (20 MB exactly is allowed); reading it needs the AI service.
  await page.locator('[data-helm-file]').setInputFiles({ name: 'quiz.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(20 * 1024 * 1024) });
  await expect(page.locator('[data-helm-chip="pdf"]')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('[data-helm-doc-note]')).toContainText('needs the AI service');
});

test('chat › paste a picture, and drop files on a computer', async ({ page }) => {
  await signedIn(page, PARENT);
  await openHelm(page);
  const png = await deskPhoto(page, 'image/png', false);
  await page.getByLabel('Your question').evaluate((el, b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'pasted.png', { type: 'image/png' }));
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, png.toString('base64'));
  await expect(page.locator('[data-helm-chip="image"]')).toHaveCount(1);
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['Sports day is on Friday 5 February 2027. Bring water.'], 'sports.txt', { type: 'text/plain' }));
    window.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.locator('[data-helm-drop]')).toHaveText('Drop files to add them');
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['Sports day is on Friday 5 February 2027. Bring water.'], 'sports.txt', { type: 'text/plain' }));
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.locator('[data-helm-drop]')).toHaveCount(0);
  await expect(page.locator('[data-helm-chip="text"]')).toHaveAttribute('data-state', 'ready');
});

const DICTATION_MOCK = () => {
  class FakeRec {
    lang = ''; interimResults = false; continuous = false;
    onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null;
    private timer = 0;
    start() {
      (window as unknown as { __recs: FakeRec[] }).__recs.push(this);
      this.timer = window.setTimeout(() => this.onresult?.({ results: [[{ transcript: 'what homework is due' }]] }), 200);
    }
    stop() { window.clearTimeout(this.timer); window.setTimeout(() => this.onend?.(), 50); }
    abort() { this.stop(); }
  }
  (window as unknown as { __recs: unknown[] }).__recs = [];
  (window as unknown as Record<string, unknown>).SpeechRecognition = FakeRec;
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRec;
};

test('chat › tap the microphone to dictate into the box; the waveform starts voice mode', async ({ page }) => {
  await page.addInitScript(DICTATION_MOCK);
  await signedIn(page, PARENT);
  await openHelm(page);
  const box = page.getByLabel('Your question');
  await box.fill('Please tell me');
  const mic = page.getByRole('button', { name: 'Dictate' });
  await mic.click();
  await expect(page.getByRole('button', { name: 'Stop dictating' })).toHaveAttribute('aria-pressed', 'true');
  await expect(box).toHaveValue('Please tell me what homework is due');
  expect(await page.evaluate(() => (window as unknown as { __recs: Array<{ continuous: boolean; interimResults: boolean }> }).__recs[0])).toMatchObject({ continuous: true, interimResults: true });
  await page.getByRole('button', { name: 'Stop dictating' }).click();
  await expect(page.getByRole('button', { name: 'Dictate' })).toHaveAttribute('aria-pressed', 'false');
  await expect(box).toHaveValue('Please tell me what homework is due');
  await box.fill('');
  await dlg(page).getByRole('button', { name: 'Voice mode', exact: true }).click();
  await expect(page.locator('[data-helm-voice]')).toBeVisible();
  await page.locator('[data-helm-voice-end]').click();
  await expect(page.locator('[data-helm-voice]')).toHaveCount(0);
});

test('chat › Send turns into Stop while Helm AI answers; Stop stops it', async ({ page }) => {
  await signedIn(page, PARENT);
  await page.context().unroute('**/functions/v1/helm');
  await helmRoute(page.context(), 4000);
  await openHelm(page);
  await page.getByLabel('Your question').fill('How is my child doing?');
  const send = page.locator('.sh-cmp-send');
  await expect(send).toHaveAttribute('data-state', 'send');
  await expect(send).toHaveAccessibleName('Ask');
  await send.click();
  await expect(send).toHaveAttribute('data-state', 'stop');
  await expect(send).toHaveAccessibleName('Stop');
  // The same button: the stop layer shows, the send layer has faded.
  await expect.poll(() => send.locator('.sh-cmp-stop-bg').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  await expect(page.locator('[data-helm-thinking]')).toBeVisible();
  await send.click();
  await expect(page.locator('.sh-helm-note').filter({ hasText: 'Stopped. Ask again when you are ready.' })).toBeVisible();
  await expect(page.locator('[data-helm-answer]')).toHaveCount(0);
});

test('chat › students: no photos yet (face blurring first), files are fine', async ({ page }) => {
  await signedIn(page, STUDENT);
  await openHelm(page);
  await page.getByRole('button', { name: 'Add a photo or file' }).click();
  const menu = page.getByRole('menu', { name: 'Add to your message' });
  await expect(menu.getByRole('menuitem', { name: 'Take photo' })).toBeDisabled();
  await expect(menu.getByRole('menuitem', { name: 'Photo library' })).toBeDisabled();
  await expect(menu.getByRole('menuitem', { name: /Scan document/ })).toBeDisabled();
  await expect(menu.getByRole('menuitem', { name: /Upload file/ })).toBeEnabled();
  await expect(page.locator('[data-helm-student-photos]')).toHaveText('Photos for students come once face blurring is switched on.');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-helm-file]')).not.toHaveAttribute('accept', /image/);
  const png = await deskPhoto(page, 'image/png', false);
  await page.locator('[data-helm-file]').setInputFiles({ name: 'selfie.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('[data-helm-attach-error]')).toContainText('Students cannot add photos yet.');
  await expect(page.locator('[data-helm-chip]')).toHaveCount(0);
  await page.locator('[data-helm-file]').setInputFiles({ name: 'maths.txt', mimeType: 'text/plain', buffer: Buffer.from('Solve 3x + 5 = 20 and show your steps.') });
  await expect(page.locator('[data-helm-chip="text"]')).toHaveAttribute('data-state', 'ready');
});
