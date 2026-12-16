// Step 4c (owner, Wednesday 16 December 2026): "whats not done yet do
// them". End to end with the demo accounts; anything a test adds is taken
// away at the end. The signed permission slip tests are in step4b.spec.ts
// beside the other slip tests.
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';
import { noSeriousA11yProblems, removeE2eAccounts, sql } from './step4-shared';
import { makeXlsx } from '../src/test/xlsxFixture';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Relative brightness of an "rgb(r, g, b)" colour (WCAG). */
function lum(rgb: string): number {
  const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

async function dotColours(page: Page) {
  return page.evaluate(() => {
    const dot = document.querySelector('[data-day="2026-12-25"] [data-dot]') as HTMLElement;
    let el: HTMLElement | null = dot.parentElement;
    let bg = 'rgba(0, 0, 0, 0)';
    while (el && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(el).backgroundColor; el = el.parentElement; }
    const probe = document.createElement('span');
    probe.className = 'bg-accent';
    document.body.append(probe);
    const accent = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { dot: getComputedStyle(dot).backgroundColor, bg, accent };
  });
}

test.describe('step 4c calendar', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`calendar › dots are the brand green (${scheme === 'light' ? 'Day' : 'Night'})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await signInAsStudent(page, 'DHS', 'DHS-0001');
      await getThrough(page);
      await page.goto('/calendar');
      await expect(page.locator('[data-day="2026-12-25"] [data-dot]')).toBeVisible();
      const c = await dotColours(page);
      expect(c.dot).toBe(c.accent);
      // Green, not grey: more green than red or blue.
      const [r, g, b] = (c.dot.match(/\d+/g) ?? []).map(Number);
      expect(g!).toBeGreaterThan(r! + 40);
      expect(g!).toBeGreaterThan(b! + 20);
      // A small shape needs 3:1 against the card behind it (WCAG 1.4.11).
      expect(ratio(c.dot, c.bg)).toBeGreaterThanOrEqual(3);
    });
  }
});

test.describe.serial('step 4c import', () => {
  test.beforeAll(removeE2eAccounts);
  test.afterAll(removeE2eAccounts);

  test('admin › import people from xlsx', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people/import');
    await expect(page.getByText('Choose an Excel (.xlsx) or CSV file')).toBeVisible();
    const n = Date.now() % 100000;
    const head = ['Kind', 'First name', 'Last name', 'Student number', 'Class'];
    // A formula cell: the whole file is refused on this computer, before anything is sent.
    const withFormula = makeXlsx([head, ['student', 'Ackee', 'f:HYPERLINK("http://x")', `E2E-${n}1`, '7A']]);
    await page.getByLabel('Choose an Excel or CSV file').setInputFiles({ name: 'people.xlsx', mimeType: XLSX_TYPE, buffer: Buffer.from(withFormula) });
    await expect(page.getByRole('alert').filter({ hasText: 'This file has a formula (in cell C2)' })).toBeVisible();
    // A clean file: the preview, then the accounts and codes.
    const clean = makeXlsx([head, ['student', 'Ackee', 'Xlsxpupil', `E2E-${n}1`, '7A'], ['student', 'Bammy', 'Xlsxpupil', `E2E-${n}2`, '8A']]);
    await page.getByLabel('Choose an Excel or CSV file').setInputFiles({ name: 'people.xlsx', mimeType: XLSX_TYPE, buffer: Buffer.from(clean) });
    await expect(page.getByRole('heading', { name: '2 people to add' })).toBeVisible();
    await expect(page.locator('[data-from-xlsx]')).toHaveText('Read from people.xlsx (the first sheet).');
    await expect(page.getByText('Ackee Xlsxpupil')).toBeVisible();
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Make accounts and codes' }).click();
    await expect(page.getByText('2 set-up codes are ready. They are shown once: print the slips now.')).toBeVisible({ timeout: 30_000 });
    expect(sql(`select count(*) from public.students where student_number like 'E2E-${n}%'`)).toBe('2');
  });

  test('admin › import parents and their children in one file', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people/import');
    await expect(page.getByText(/Parents and their children can be in the same file/)).toBeVisible();
    const n = Date.now() % 100000;
    // The parent comes first in the file; the server makes the student first all the same.
    const csv = [
      'Kind,First name,Last name,Email,Student number,Class,Children,Relationship',
      `parent,Opal,Onefile,opal.e2e${n}@demo.example,,,E2E-${n}5,mother`,
      `student,Omar,Onefile,,E2E-${n}5,7A,,`,
    ].join('\n');
    await page.getByLabel('Or paste the cells here').fill(csv);
    await page.getByRole('button', { name: 'Read the list' }).click();
    await expect(page.getByRole('heading', { name: '2 people to add' })).toBeVisible();
    await expect(page.getByText(`Parent · Children: E2E-${n}5`)).toBeVisible();
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Make accounts and codes' }).click();
    await expect(page.getByText('2 set-up codes are ready. They are shown once: print the slips now.')).toBeVisible({ timeout: 30_000 });
    expect(sql(`select count(*) from public.guardian_links g join public.students s on s.id = g.student_id join auth.users u on u.id = g.guardian_user_id
                where s.student_number = 'E2E-${n}5' and u.email = 'opal.e2e${n}@demo.example'`)).toBe('1');
  });
});

test.describe('step 4c report download', () => {
  test('report › parent downloads the term report as a PDF', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/report');
    await page.getByLabel('Child').selectOption({ label: 'Kemar Demofamily' }).catch(() => undefined);
    await expect(page.locator('[data-report]')).toContainText('Report for Christmas term');
    // The print view stays.
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
    const before = Number(sql(`select count(*) from public.audit_log where action = 'export' and table_name = 'report_cards'`));
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()]);
    expect(download.suggestedFilename()).toBe('Term report - Kemar Demofamily - Christmas term.pdf');
    const file = await readFile((await download.path())!, 'latin1');
    expect(file.startsWith('%PDF-1.4')).toBe(true);
    // Real text in the file, not a picture of it.
    expect(file).toContain('(Report for Christmas term) Tj');
    expect(file).toContain('(Demo data - not real) Tj');
    expect(file).not.toContain('/Image');
    await expect(page.locator('[data-downloaded]')).toHaveText('The report is saved as a PDF.');
    expect(Number(sql(`select count(*) from public.audit_log where action = 'export' and table_name = 'report_cards'`))).toBe(before + 1);
    await noSeriousA11yProblems(page);
  });

  test('report › a student reads and prints but has no download', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await page.goto('/report');
    await expect(page.locator('[data-report]')).toContainText('Report for Christmas term');
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download PDF' })).toHaveCount(0);
  });
});
