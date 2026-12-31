// Checkpoint 3: helpers for the parent Home tests and pictures. The clock is
// set in the browser (page.clock) and the register for that day is set in the
// local demo database, so every registration state can be shown without any
// test-only code in the app. Everything a test adds is put back afterwards.
import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();

export const PARENT = 'demo.parent@demohigh.example';
export const PRIMARY_PARENT = 'demo.primary.parent@demoprimary.example';

/**
 * True when today in Jamaica is not a school day at Demo High School (a weekend, a holiday or between
 * terms). Stage 1 Checkpoint 1 (31 December 2026): on such a day Teacher Home shows "No school today"
 * and no register to take, so tests that start from the register reach it from the Register tab instead.
 */
export function noSchoolToday(): boolean {
  return sql(`select private.ck3_no_school((select id from public.schools where short_code = 'DHS' and is_demo),
                (now() at time zone 'America/Jamaica')::date) is not null`) === 't';
}

/**
 * A past school day (a Wednesday, 30 to 200 days ago, in term, not a holiday) for Demo High
 * School. In the past, so the sign-in token still looks fresh to the browser's moved clock.
 * Seeded registers only cover the last three weeks, so the day starts with no register.
 */
export function pickSchoolDay(): string {
  const d = sql(`select d::date from generate_series(current_date - 200, current_date - 30, interval '1 day') d
                  where extract(isodow from d) = 3
                    and private.ck3_no_school((select id from public.schools where short_code = 'DHS' and is_demo), d::date) is null
                  order by d desc limit 1`);
  if (!d) throw new Error('no past school day found for the demo school');
  return d;
}

/** The Saturday after the school day. */
export function saturdayAfter(day: string): string {
  return sql(`select ('${day}'::date + 3)::text`);
}

const KEMAR = `(select id from public.students where student_number = 'DHS-0001')`;
let created: { day: string; register: string; existed: boolean; status: string | null }[] = [];

/** Sets Kemar's register mark for `day` (null: no mark). Put back by restoreMarks(). */
export function setMark(day: string, status: 'present' | 'late' | 'absent' | null, minutesLate: number | null = null, takenAt = '07:52', markedAt = '07:52') {
  const existing = sql(`select r.id from public.attendance_registers r join public.students s on s.class_id = r.class_id
                         where s.student_number = 'DHS-0001' and r.register_date = '${day}' and r.session = 'day'`);
  if (!created.some((c) => c.day === day)) {
    const was = existing ? sql(`select status from public.attendance_marks where register_id = '${existing}' and student_id = ${KEMAR}`) : '';
    created.push({ day, register: existing, existed: !!existing, status: was || null });
  }
  if (status === null) {
    if (existing) sql(`delete from public.attendance_marks where register_id = '${existing}' and student_id = ${KEMAR}`);
    return;
  }
  const reg = existing || sql(`insert into public.attendance_registers (school_id, class_id, register_date, session, taken_by, taken_at)
    select s.school_id, s.class_id, '${day}', 'day', m.user_id, ('${day} ${takenAt}'::timestamp at time zone 'America/Jamaica')
      from public.students s join public.classes c on c.id = s.class_id join public.memberships m on m.id = c.form_teacher_id
     where s.student_number = 'DHS-0001' returning id`);
  const entry = created.find((c) => c.day === day)!;
  if (!entry.register) entry.register = reg;
  sql(`update public.attendance_registers set taken_at = ('${day} ${takenAt}'::timestamp at time zone 'America/Jamaica') where id = '${reg}'`);
  sql(`insert into public.attendance_marks (school_id, register_id, student_id, status, minutes_late, updated_by)
       select s.school_id, '${reg}', s.id, '${status}', ${minutesLate ?? 'null'}, r.taken_by
         from public.students s, public.attendance_registers r where s.student_number = 'DHS-0001' and r.id = '${reg}'
       on conflict (register_id, student_id) do update set status = excluded.status, minutes_late = excluded.minutes_late`);
  // The table's trigger stamps updated_at with now(); set the day's time with triggers off (local test database only).
  sql(`set session_replication_role = replica; update public.attendance_marks set updated_at = ('${day} ${markedAt}'::timestamp at time zone 'America/Jamaica')
        where register_id = '${reg}' and student_id = ${KEMAR}`);
}

/** Puts every register touched by setMark back as it was. */
/**
 * These tests sign the demo parents in and reload Home many times a minute, more than the
 * per-person request limit allows (signin.spec.ts and v23-shots.spec.ts clear it the same way).
 */
export function clearParentLimits() {
  sql(`delete from public.rate_limit_counters where subject in (
         select id::text from auth.users where email in ('${PARENT}', '${PRIMARY_PARENT}'))`);
}

export function restoreMarks() {
  for (const c of created) {
    if (!c.register) continue;
    if (!c.existed) sql(`delete from public.attendance_registers where id = '${c.register}'`);
    else if (c.status) sql(`update public.attendance_marks set status = '${c.status}', minutes_late = ${c.status === 'late' ? 10 : 'null'} where register_id = '${c.register}' and student_id = ${KEMAR}`);
  }
  created = [];
}

/**
 * Moves the browser's clock to a Jamaica time on a day ("10:15"). Home follows the clock when the
 * app comes back to the front (the same as every 30 seconds), and loads the new day when the date
 * changes. `fresh` reloads the page, for a register changed in the database on the same day.
 * `kind` waits for that state on the arc.
 */
export async function at(page: Page, day: string, hhmm: string, opts: { fresh?: boolean; kind?: string } = {}) {
  await page.clock.setFixedTime(new Date(`${day}T${hhmm}:00-05:00`));
  if (!page.url().includes('/today')) return;
  if (opts.fresh) await page.reload();
  else await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('[data-day-head]')).toBeVisible({ timeout: 15_000 });
  if (opts.kind) await expect(page.locator('.sh-arc')).toHaveAttribute('data-day-kind', opts.kind);
}

/** Signs in as the parent (with the real clock: the server checks the time), shows Home, picks the child. */
export async function homeAs(page: Page, email = PARENT, child: string | null = 'Kemar') {
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-child-pill]')).toBeVisible({ timeout: 15_000 });
  if (child) {
    const pill = page.locator('[data-child-pill]');
    if (!(await pill.innerText()).includes(child)) {
      await pill.click();
      await page.locator(`[data-switch-child="${child}"]`).click();
    }
    await expect(pill).toContainText(child);
  }
  await expect(page.locator('[data-day-head]')).toBeVisible({ timeout: 15_000 });
}
