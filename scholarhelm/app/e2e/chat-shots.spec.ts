// Helm AI chat, Part 1 (Friday 1 January 2027): the pictures (device scale 2, iPhone 390 x 844 and desktop
// 1440 x 900, Day and Night) and the recordings (Playwright video, webm) of the message box, for
// docs/design/chat-part1/. Runs only with CHAT_SHOTS=1 (otherwise skipped). The real app, local Supabase with
// the demo, demo answers, no key. The photos are drawn in the page (a worksheet on a desk); nothing is real.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';
import { helmRoute } from './helm-route';
import { sql } from './s4-helpers';

const ON = process.env.CHAT_SHOTS === '1';
test.skip(!ON, 'pictures only when CHAT_SHOTS=1');
test.describe.configure({ mode: 'serial' });
test.setTimeout(300_000);
const dir = path.resolve(import.meta.dirname, '../../docs/design/chat-part1');
const tmp = path.resolve(import.meta.dirname, '../test-results/chat-video');
const started = sql(`select now()::text`);
test.beforeAll(() => { mkdirSync(dir, { recursive: true }); });
test.beforeEach(() => {
  sql(`delete from public.rate_limit_counters where bucket in ('api_writes', 'reads')
         and subject in (select id::text from auth.users where email like 'demo.%@demohigh.example')`);
});
test.afterAll(() => { sql(`delete from public.helm_questions where created_at >= '${started}'`); });

const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } } as const;
type Size = keyof typeof SIZES;
type Scheme = 'light' | 'dark';
const PARENT = 'demo.parent@demohigh.example';
const STUDENT = 'demo.student@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';

const DICTATION = () => {
  class FakeRec {
    lang = ''; interimResults = false; continuous = false;
    onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null;
    private t: number[] = [];
    start() {
      const words = ['Is', 'Kemar', 'on', 'the', 'bus', 'yet'];
      words.forEach((_, i) => this.t.push(window.setTimeout(() => this.onresult?.({ results: [[{ transcript: words.slice(0, i + 1).join(' ') }]] }), 350 * (i + 1))));
    }
    stop() { this.t.forEach((x) => window.clearTimeout(x)); window.setTimeout(() => this.onend?.(), 50); }
    abort() { this.stop(); }
  }
  (window as unknown as Record<string, unknown>).SpeechRecognition = FakeRec;
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRec;
};

async function app(browser: Browser, email: string, size: Size, opts: { video?: boolean; scheme?: Scheme; delay?: number } = {}) {
  const ctx = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: 2, isMobile: size === 'phone', hasTouch: size === 'phone', colorScheme: opts.scheme ?? 'light',
    ...(opts.video ? { recordVideo: { dir: tmp, size: SIZES[size] } } : {}) });
  await helmRoute(ctx, opts.delay ?? 0);
  await ctx.addInitScript(DICTATION);
  const page = await ctx.newPage();
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  await page.goto('/today');
  await page.locator('[data-helm-button]').click();
  await expect(page.locator('dialog[open][data-helm-immersive]')).toBeVisible();
  await page.waitForTimeout(1200);
  return { ctx, page };
}
async function keepVideo(page: Page, name: string) {
  const v = page.video();
  await page.context().close();
  if (v) { const p = await v.path(); copyFileSync(p, `${dir}/${name}.webm`); rmSync(p, { force: true }); }
}
const shot = async (page: Page, name: string) => { await page.waitForTimeout(600); await page.screenshot({ path: `${dir}/${name}.png` }); };

async function worksheet(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 900;
    const g = c.getContext('2d')!;
    g.fillStyle = '#5a4634'; g.fillRect(0, 0, 1200, 900);
    g.save(); g.translate(600, 450); g.rotate(-0.08); g.translate(-600, -450);
    g.fillStyle = '#f4f1e8'; g.fillRect(230, 90, 740, 720);
    g.fillStyle = '#1f2328'; g.font = 'bold 34px sans-serif'; g.fillText('Maths worksheet (DEMO)', 290, 170);
    g.font = '30px sans-serif';
    ['1.  3x + 5 = 20', '2.  2(x - 4) = 10', '3.  x/3 + 2 = 7', '4.  5x - 7 = 3x + 9'].forEach((l, i) => g.fillText(l, 300, 260 + i * 110));
    g.restore();
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]!;
  });
  return Buffer.from(b64, 'base64');
}
function docx(lines: string[]): Buffer {
  const xml = `<w:document><w:body>${lines.map((l) => `<w:p><w:r><w:t>${l}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`;
  const le = (n: number, b: number) => Array.from({ length: b }, (_, i) => (n >>> (8 * i)) & 0xff);
  const name = Buffer.from('word/document.xml'); const raw = Buffer.from(xml); const body = deflateRawSync(raw);
  const local = [...le(0x04034b50, 4), ...le(20, 2), 0, 0, ...le(8, 2), 0, 0, 0, 0, 0, 0, 0, 0, ...le(body.length, 4), ...le(raw.length, 4), ...le(name.length, 2), 0, 0, ...name, ...body];
  const central = [...le(0x02014b50, 4), 20, 0, 20, 0, 0, 0, ...le(8, 2), 0, 0, 0, 0, 0, 0, 0, 0, ...le(body.length, 4), ...le(raw.length, 4), ...le(name.length, 2), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(0, 4), ...name];
  return Buffer.from([...local, ...central, ...le(0x06054b50, 4), 0, 0, 0, 0, 1, 0, 1, 0, ...le(central.length, 4), ...le(local.length, 4), 0, 0]);
}

for (const size of ['phone', 'desktop'] as Size[]) {
  for (const scheme of ['light', 'dark'] as Scheme[]) {
    test(`pictures (${size}, ${scheme})`, async ({ browser }) => {
      const s = `${size}-${scheme}`;
      const { ctx, page } = await app(browser, TEACHER, size, { scheme });
      await shot(page, `01-empty-chat-chips-${s}`);
      const box = page.getByLabel('Your question');
      await box.focus();
      await box.fill('Make a 5 question quiz on linear equations\nfor Grade 9, with the answers\nat the end');
      await shot(page, `02-typing-focus-ring-${s}`);
      await box.fill('');
      await page.getByRole('button', { name: 'Add a photo or file' }).click();
      await shot(page, `03-plus-menu-${s}`);
      await page.keyboard.press('Escape');
      await page.locator('[data-helm-scan]').setInputFiles({ name: 'worksheet.jpg', mimeType: 'image/jpeg', buffer: await worksheet(page) });
      await page.locator('[data-helm-file]').setInputFiles({ name: 'booklist.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        buffer: docx(['Grade 9 Booklist (DEMO)', '- Maths exercise book', '- Geometry set', '- Scientific calculator']) });
      await expect(page.locator('[data-helm-chip="image"]')).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
      await box.fill('Make a quiz from this worksheet');
      await shot(page, `04-attachments-${s}`);
      await page.locator('[data-helm-chip="image"] .sh-cmp-thumb').click();
      await shot(page, `05-scan-preview-${s}`);
      await page.locator('dialog[data-helm-preview]').getByRole('button', { name: 'Close' }).click();
      await ctx.close();
    });
  }

  test(`pictures (${size}): dictating, answering (Stop), student menu`, async ({ browser }) => {
    const a = await app(browser, PARENT, size, { delay: 6000 });
    await a.page.getByRole('button', { name: 'Dictate' }).click();
    await a.page.waitForTimeout(2400);
    await shot(a.page, `06-dictating-${size}`);
    await a.page.getByRole('button', { name: 'Stop dictating' }).click();
    await a.page.getByRole('button', { name: 'Ask', exact: true }).click();
    await a.page.waitForTimeout(700);
    await shot(a.page, `07-answering-stop-${size}`);
    await a.ctx.close();
    const b = await app(browser, STUDENT, size);
    await b.page.getByRole('button', { name: 'Add a photo or file' }).click();
    await shot(b.page, `08-student-menu-${size}`);
    await b.ctx.close();
  });

  test(`recording (${size}): scan a worksheet, attach a Word file, send, Stop, dictate`, async ({ browser }) => {
    const { page } = await app(browser, TEACHER, size, { video: true, delay: 3500 });
    const box = page.getByLabel('Your question');
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Add a photo or file' }).click();
    await page.waitForTimeout(1200);
    await page.keyboard.press('Escape');
    await page.locator('[data-helm-scan]').setInputFiles({ name: 'worksheet.jpg', mimeType: 'image/jpeg', buffer: await worksheet(page) });
    await page.waitForTimeout(1500);
    await page.locator('[data-helm-chip="image"] .sh-cmp-thumb').click();
    await page.waitForTimeout(2200);
    await page.locator('dialog[data-helm-preview]').getByRole('button', { name: 'Close' }).click();
    await page.locator('[data-helm-file]').setInputFiles({ name: 'booklist.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: docx(['Grade 9 Booklist (DEMO)', '- Maths exercise book', '- Geometry set']) });
    await page.waitForTimeout(1200);
    await box.pressSequentially('Make a checklist from the booklist', { delay: 45 });
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Stop' }).click();
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Dictate' }).click();
    await page.waitForTimeout(2600);
    await page.getByRole('button', { name: 'Stop dictating' }).click();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(page.locator('[data-helm-answer]').last()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(2000);
    await keepVideo(page, `rec-composer-${size}`);
  });
}
