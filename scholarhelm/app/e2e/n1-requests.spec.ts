// N+1 pass (owner, Tuesday 29 December 2026): the number of requests a main
// screen sends to the database must not grow with the number of rows.
//
// Each role opens its main screens twice and every Supabase request
// (/rest/v1/ tables and functions) is counted:
//   1. with the demo data plus a few extra FAKE rows (level 1), then
//   2. with many more FAKE rows (level 2): more children for the demo parent
//      (3 then 5), more pupils in 7A (+3 then +23), more notices, notifications,
//      conversations, messages and absence notes.
// The counts must be the same. Before this pass a parent's Attendance screen
// sent 4 requests per child, and Fees and Welfare 1 per child.
//
// Every extra row is marked ("N1-" pupils, "N1 test ..." titles) and removed
// afterwards, also before the run in case an earlier run was stopped.
import { execFileSync } from 'node:child_process';
import { expect, test, type Page, type Request } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim();

const PARENT = 'demo.parent@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';

/** Removes every extra row this file adds. */
function shrink() {
  sql(`
    delete from public.message_reports where message_id in (select m.id from public.messages m join public.conversations c on c.id = m.conversation_id where c.subject like 'N1 test conversation %');
    delete from public.messages where conversation_id in (select id from public.conversations where subject like 'N1 test conversation %');
    delete from public.conversations where subject like 'N1 test conversation %';
    delete from public.absence_notes where reason like 'N1 test note %';
    delete from public.notifications where kind = 'nplusone_test';
    delete from public.notice_reads where notice_id in (select id from public.notices where title like 'N1 test notice %');
    delete from public.notices where title like 'N1 test notice %';
    delete from public.guardian_links where student_id in (select id from public.students where student_number like 'N1-%');
    delete from public.students where student_number like 'N1-%';`);
}

/** Adds FAKE rows up to the totals of a level (level 2 adds to level 1). */
function grow(level: 1 | 2) {
  const n = level === 1
    ? { pupils: 3, kids: 1, notices: 5, notes: 3, convs: 3, msgs: 4 }
    : { pupils: 23, kids: 3, notices: 60, notes: 12, convs: 25, msgs: 60 };
  const from = level === 1
    ? { pupils: 1, kids: 1, notices: 1, notes: 1, convs: 1, msgs: 1 }
    : { pupils: 4, kids: 2, notices: 6, notes: 4, convs: 4, msgs: 5 };
  sql(`
    insert into public.students (school_id, student_number, first_name, last_name, class_id)
    select c.school_id, 'N1-' || lpad(g::text, 3, '0'), 'Extra', 'Pupil N1 ' || g, c.id
      from public.classes c join public.schools s on s.id = c.school_id, generate_series(${from.pupils}, ${n.pupils}) g
     where s.short_code = 'DHS' and s.is_demo and c.name = '7A' and c.deleted_at is null;
    insert into public.guardian_links (school_id, student_id, guardian_user_id, relationship)
    select st.school_id, st.id, u.id, 'mother' from public.students st, auth.users u
     where st.student_number in (select 'N1-' || lpad(g::text, 3, '0') from generate_series(${from.kids}, ${n.kids}) g) and u.email = '${PARENT}';
    insert into public.notices (school_id, title, body, audience, created_by, publish_at)
    select st.school_id, 'N1 test notice ' || g, 'Extra notice for the request count test.', 'everyone', a.id, now() - make_interval(mins => g)
      from (select school_id from public.students where student_number = 'N1-001') st, auth.users a, generate_series(${from.notices}, ${n.notices}) g
     where a.email = '${ADMIN}';
    insert into public.notifications (school_id, user_id, kind, title, body)
    select st.school_id, u.id, 'nplusone_test', 'N1 test notification ' || g, 'Extra.'
      from (select school_id from public.students where student_number = 'N1-001') st, auth.users u, generate_series(${from.notices}, ${n.notices}) g
     where u.email in ('${PARENT}', '${TEACHER}', '${ADMIN}');
    insert into public.absence_notes (school_id, student_id, submitted_by, from_date, to_date, reason)
    select g.school_id, g.student_id, g.guardian_user_id, current_date - d, current_date - d, 'N1 test note ' || d
      from public.guardian_links g join public.students st on st.id = g.student_id, generate_series(${from.notes}, ${n.notes}) d
     where st.student_number like 'N1-%' and g.deleted_at is null;
    insert into public.conversations (school_id, student_id, guardian_user_id, staff_membership_id, subject)
    select st.school_id, st.id, u.id, m.id, 'N1 test conversation ' || g
      from public.students st, auth.users u, auth.users tu, public.memberships m, generate_series(${from.convs}, ${n.convs}) g
     where st.student_number = 'N1-001' and u.email = '${PARENT}'
       and tu.email = '${TEACHER}' and m.user_id = tu.id and m.school_id = st.school_id and m.role = 'teacher' and m.deleted_at is null;
    insert into public.messages (school_id, conversation_id, sender_user_id, body, created_at)
    select c.school_id, c.id, case when g % 2 = 0 then c.guardian_user_id else m.user_id end, 'N1 test message ' || g, now() - make_interval(mins => 200 - g)
      from public.conversations c join public.memberships m on m.id = c.staff_membership_id,
           generate_series(case when c.subject in (select 'N1 test conversation ' || x from generate_series(${from.convs}, ${n.convs}) x) then 1 else ${from.msgs} end, ${n.msgs}) g
     where c.subject like 'N1 test conversation %';`);
}

/** Opens a screen fresh and lists every Supabase request it sends until it is settled. */
async function requestsFor(page: Page, path: string): Promise<string[]> {
  await page.goto('/more');
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  await page.waitForLoadState('networkidle');
  const seen: string[] = [];
  const on = (r: Request) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith('/rest/v1/')) seen.push(`${r.method()} ${u.pathname.slice('/rest/v1/'.length)}`);
  };
  page.on('request', on);
  try {
    await page.goto(path);
    await expect(page.locator('[data-shell] #page-title')).toBeVisible({ timeout: 15_000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);
    await page.waitForLoadState('networkidle');
  } finally {
    page.off('request', on);
  }
  return seen.sort();
}

/**
 * Each screen is opened once to settle, then counted. The first visit after a
 * family's children change can send one extra request (Notes starts loading
 * the child remembered on the phone, then the list decides); that is once per
 * change, not per row, so the count is taken on the second visit.
 */
async function countAll(page: Page, paths: string[]): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const p of paths) {
    await requestsFor(page, p);
    out[p] = await requestsFor(page, p);
  }
  return out;
}

function expectSame(small: Record<string, string[]>, large: Record<string, string[]>) {
  console.log(Object.keys(small).map((p) => `${p}: ${small[p]!.length} -> ${large[p]!.length}`).join('\n'));
  for (const p of Object.keys(small)) {
    expect.soft(large[p]!.length, `${p}: ${small[p]!.length} requests with fewer rows, ${large[p]!.length} with more\n` +
      `fewer: ${small[p]!.join(', ')}\nmore:  ${large[p]!.join(', ')}`).toBe(small[p]!.length);
  }
}

const ids = () => ({
  class7a: sql(`select c.id from public.classes c join public.schools s on s.id = c.school_id where s.short_code = 'DHS' and s.is_demo and c.name = '7A' and c.deleted_at is null`),
  marks: sql(`select a.class_subject_id || '/' || a.id from public.assessments a join public.class_subjects cs on cs.id = a.class_subject_id
               join public.classes c on c.id = cs.class_id join public.memberships m on m.id = cs.teacher_id join auth.users u on u.id = m.user_id
              where u.email = '${TEACHER}' and c.name = '7A' and a.deleted_at is null order by a.created_at limit 1`),
  conv: sql(`select id from public.conversations where subject = 'N1 test conversation 1'`),
});

test.describe.serial('N+1: requests per screen do not grow with the rows', () => {
  test.beforeAll(() => shrink());
  test.afterAll(() => shrink());

  test('parent: Home, Progress, Notes, Messages, Notices, Attendance, Fees, Welfare and the rest', async ({ page }) => {
    test.setTimeout(600_000);
    try {
      grow(1);
      await signInWithEmail(page, PARENT);
      await getThrough(page);
      const paths = () => ['/today', '/marks', '/progress', '/notes', '/messages', `/messages/${ids().conv}`, '/notices', '/attendance', '/fees',
        '/welfare', '/notifications', '/children', '/sba', '/merits', '/slips', '/report', '/privacy'];
      const small = await countAll(page, paths());
      grow(2);
      const large = await countAll(page, paths());
      expectSame(small, large);
      // The screens that asked once per child before this pass now ask once for all.
      expect(large['/attendance']!.filter((r) => /\/(attendance_summary|open_student_record|absence_notes)$/.test(r))).toEqual([]);
      expect(large['/attendance']!.filter((r) => r.endsWith('/absence_photos_enabled'))).toHaveLength(1);
      expect(large['/fees']!.filter((r) => r.endsWith('/fee_statement'))).toEqual([]);
      expect(large['/welfare']!.filter((r) => r.endsWith('/parent_incident_summaries'))).toEqual([]);
    } finally {
      shrink();
    }
  });

  test('teacher: Today, the register, class marks, Progress, Messages, Notices and early warning', async ({ page }) => {
    test.setTimeout(600_000);
    try {
      grow(1);
      const { class7a, marks } = ids();
      await signInWithEmail(page, TEACHER);
      await getThrough(page);
      const paths = () => ['/today', '/register', `/register/${class7a}`, '/classes', `/classes/${marks}`, '/progress', '/messages',
        `/messages/${ids().conv}`, '/notices', '/early-warning', '/welfare', '/report', '/notifications'];
      const small = await countAll(page, paths());
      grow(2);
      const large = await countAll(page, paths());
      expectSame(small, large);
    } finally {
      shrink();
    }
  });

  test('admin: Today, Overview, People, Alerts, early warning, the register, Notices, the map', async ({ page }) => {
    test.setTimeout(600_000);
    try {
      grow(1);
      const { class7a } = ids();
      await signInWithEmail(page, ADMIN);
      await getThrough(page);
      const paths = ['/today', '/overview', '/people', '/alerts', '/early-warning', '/register', `/register/${class7a}`, '/notices', '/messages',
        '/merits', '/report', '/fees', '/bus', '/buses', '/notifications'];
      const small = await countAll(page, paths);
      grow(2);
      const large = await countAll(page, paths);
      expectSame(small, large);
    } finally {
      shrink();
    }
  });
});
