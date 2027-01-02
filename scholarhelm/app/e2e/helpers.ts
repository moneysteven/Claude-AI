import crypto from 'node:crypto';
import { expect, type Locator, type Page } from '@playwright/test';

export const PASSWORD = 'Demo-only-2027-JA';
export const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXP'; // DEMO only, seeded for the fake admin, Ministry and teacher accounts

function base32(s: string): Buffer {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of s.replace(/=+$/, '')) bits += a.indexOf(c).toString(2).padStart(5, '0');
  const out: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}

/** The 6-digit code an authenticator app would show right now. */
export function totp(secret = DEMO_TOTP_SECRET, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = crypto.createHmac('sha1', base32(secret)).update(counter).digest();
  const o = (h[19] ?? 0) & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** The first screen asks "Who are you?"; a remembered role skips it, and "Change role" brings it back. */
export async function chooseRole(page: Page, label: string) {
  const who = page.getByRole('heading', { name: 'Who are you?' });
  const change = page.getByRole('button', { name: 'Change role' });
  await expect(who.or(change).first()).toBeVisible();
  if (!(await who.isVisible())) await change.click();
  await page.getByRole('button', { name: new RegExp(`^${label}\\b`) }).click();
}

/** The DEMO student. Owner, 27 December 2026: students sign in with an email like everyone else. */
export const DEMO_STUDENT = 'demo.student@demohigh.example';

function roleFor(email: string): string {
  if (/student/.test(email)) return 'Student';
  if (/teacher|dean|guidance|counsellor/.test(email)) return 'Teacher';
  if (/admin|principal|office/.test(email)) return 'School admin';
  // Owner, 14 December 2026: no Ministry tile on "Who are you?"; that account
  // still signs in by email. The Bus Driver role was removed (Checkpoint 4).
  if (/ministry/.test(email)) return 'School admin';
  return 'Parent';
}

export async function signInWithEmail(page: Page, email: string, password = PASSWORD) {
  await page.goto('/sign-in');
  await chooseRole(page, roleFor(email));
  // Phones open the email form with a button; computers show it first (step 3).
  if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export async function enterCode(page: Page) {
  const box = page.getByLabel(/6-digit code/i);
  await expect(box).toBeVisible();
  for (let attempt = 0; ; attempt++) {
    await box.fill(totp());
    await page.getByRole('button', { name: /confirm|verify|continue/i }).click();
    // Wait for the code screen to close, so nothing types the code twice.
    const closed = await box.waitFor({ state: 'detached', timeout: 15_000 }).then(() => true, () => false);
    if (closed) return;
    // The server takes each code once: if another sign-in just used this
    // one (same demo key), wait for a later code, as a person would. Two
    // test runs side by side may wait different numbers of steps.
    if (attempt >= 3) throw new Error('the authenticator code was refused four times');
    await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 1000 + 30_000 * Math.floor(Math.random() * 3));
  }
}

/** Accept the privacy notice, type the authenticator code when asked (admins and teachers), and skip the guide. */
export async function getThrough(page: Page) {
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15_000 });
  const inApp = page.locator('[data-shell] #page-title');
  for (let i = 0; i < 8; i++) {
    if (await inApp.isVisible().catch(() => false)) return;
    const read = page.getByRole('button', { name: 'I have read this' });
    const skipGuide = page.getByRole('button', { name: 'Skip the guide' });
    const start = page.getByRole('button', { name: 'Start using the app' });
    const notNow = page.getByRole('button', { name: 'Not now' });
    const code = page.getByLabel(/6-digit code/i);
    const which = await Promise.race([
      read.waitFor({ timeout: 8000 }).then(() => 'read'),
      skipGuide.waitFor({ timeout: 8000 }).then(() => 'guide'),
      start.waitFor({ timeout: 8000 }).then(() => 'start'),
      notNow.waitFor({ timeout: 8000 }).then(() => 'mfa'),
      code.waitFor({ timeout: 8000 }).then(() => 'code'),
      inApp.waitFor({ timeout: 8000 }).then(() => 'done'),
    ]).catch(() => 'none');
    const target = { read, guide: skipGuide, start, mfa: notNow }[which as 'read'];
    if (which === 'done') return;
    if (which === 'code') {
      await enterCode(page);
      continue;
    }
    if (target) {
      await target.click({ timeout: 5000 }).catch(() => undefined);
      await target.waitFor({ state: 'detached', timeout: 10_000 }).catch(() => undefined);
    }
  }
}

/** Master fix Checkpoint 3: press and hold a hold-to-confirm button (900 ms) until it confirms, then let go. */
export async function hold(loc: Locator): Promise<void> {
  await loc.scrollIntoViewIfNeeded();
  await expect(loc).toBeEnabled();
  const b = (await loc.boundingBox())!;
  const page = loc.page();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
}
