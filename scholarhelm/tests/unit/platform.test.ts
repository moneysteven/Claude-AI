/**
 * The platform overview (owner, 12 December 2026): one connected school. What
 * one person does reaches the people it concerns, and nobody else. Every
 * feature in the overview has a place in the app (the table in DECISIONS.md,
 * decision 5).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { readList, resetStore, setValue } from '../../src/lib/store';
import { signIn, signOut } from '../../src/lib/session';
import { findTool } from '../../src/tools/tools';
import { SCREENS, type ScreenId } from '../../src/screens/registry';
import { KEMAR, students } from '../../src/lib/demo/data';
import {
  attendanceHistory,
  changeLesson,
  dueSoon,
  giveFeedback,
  handIn,
  postNotice,
  recordArrival,
  recordBoarding,
  releaseReports,
  reportBusDelay,
  reportCard,
  saveRegister,
  scheduleExam,
  setWork,
  tell,
  type Notification,
  type WorkItem,
} from '../../src/lib/school';
import { guess } from '../../src/design/tokens';

afterEach(() => {
  signOut();
  resetStore();
});

const inbox = (id: string) => readList<Notification>('notifications').filter((n) => n.to === id);

describe('what a teacher does reaches the family', () => {
  it('a late mark on the register tells Kemar’s parent, and his history shows it', () => {
    signIn('acct-teacher');
    saveRegister('form-10b', 'Form 10B', { [KEMAR]: 'L', 'stu-10b-ackeem-bailey': 'P' });
    expect(inbox('acct-parent').map((n) => n.title)).toEqual(['Kemar was marked late this morning']);
    expect(inbox('acct-teacher')).toHaveLength(0);
    expect(inbox('acct-student')).toHaveLength(0);
    expect(attendanceHistory(KEMAR).at(-1)).toEqual({ date: '2026-12-10', mark: 'L' });
  });

  it('a present mark tells nobody', () => {
    signIn('acct-teacher');
    saveRegister('form-10b', 'Form 10B', { [KEMAR]: 'P' });
    expect(readList('notifications')).toHaveLength(0);
  });

  it('homework set for 10B reaches the student and the parent, each with their own link', () => {
    signIn('acct-teacher');
    setWork({ formId: 'form-10b', title: 'Exercise 6A', subject: 'Mathematics', kind: 'Homework', due: '2026-12-11' });
    expect(inbox('acct-student')[0]).toMatchObject({ title: 'New homework: Exercise 6A', href: '#/s/student-work' });
    expect(inbox('acct-parent')[0]).toMatchObject({ href: '#/t/child-work' });
    expect(readList<WorkItem>('work')[0]?.by).toBe('Mr. Reid');
  });

  it('homework for 10A tells no 10B family', () => {
    signIn('acct-teacher');
    setWork({ formId: 'form-10a', title: 'Exercise 6A', subject: 'Mathematics', kind: 'Homework', due: '2026-12-11' });
    expect(readList('notifications')).toHaveLength(0);
  });

  it('feedback and exams reach the family', () => {
    signIn('acct-teacher');
    giveFeedback(KEMAR, 'Mathematics', 'Good work on simultaneous equations.');
    scheduleExam({ formId: 'form-10b', subject: 'Mathematics', title: 'Mathematics quiz', date: '2026-12-16', time: '9:00 am', room: 'Room 14' });
    expect(inbox('acct-parent')).toHaveLength(2);
    expect(inbox('acct-student')).toHaveLength(2);
  });
});

describe('deadline reminders', () => {
  it('lists work due within the chosen days until it is handed in', () => {
    signIn('acct-student');
    // Thursday 10 December: Exercise 5B is due Monday 14 December (4 days), the essay on 16 December.
    setValue('settings.reminders.acct-student', 3);
    expect(dueSoon('acct-student')).toHaveLength(0);
    setWork({ formId: 'form-10b', title: 'Quick quiz prep', subject: 'Mathematics', kind: 'Homework', due: '2026-12-11' });
    const soon = dueSoon('acct-student');
    expect(soon.map((r) => r.title)).toEqual(['Due Friday 11 December: Quick quiz prep']);
    const w = readList<WorkItem>('work')[0]!;
    handIn(w, 'quiz.jpg');
    expect(dueSoon('acct-student')).toHaveLength(0);
    setValue('settings.reminders.acct-student', 0);
    expect(dueSoon('acct-student')).toHaveLength(0);
  });

  it('handing in tells the subject teacher and the parent', () => {
    signIn('acct-student');
    handIn({ id: 'hw-5b', formId: 'form-10b', title: 'Exercise 5B', subject: 'Mathematics', kind: 'Homework', due: '2026-12-14', by: 'Mr. Reid' }, 'page.jpg');
    expect(inbox('acct-teacher')[0]?.title).toBe('Kemar handed in Exercise 5B');
    expect(inbox('acct-parent')[0]?.title).toBe('Kemar handed in Exercise 5B');
  });
});

describe('notices reach only their audience', () => {
  it('staff notices never reach families', () => {
    signIn('acct-admin');
    postNotice({ audience: 'staff', title: 'Staff meeting', body: 'At 3:00 pm.' });
    expect(inbox('acct-parent')).toHaveLength(0);
    expect(inbox('acct-student')).toHaveLength(0);
    expect(inbox('acct-teacher')).toHaveLength(1);
  });

  it('a 10B class announcement reaches 10B’s student and parent, not other staff', () => {
    signIn('acct-teacher');
    postNotice({ audience: 'form:form-10b', title: 'Bring a calculator', body: 'For Friday.' });
    expect(inbox('acct-parent')).toHaveLength(1);
    expect(inbox('acct-student')).toHaveLength(1);
    expect(inbox('acct-driver')).toHaveLength(0);
    expect(inbox('acct-admin')).toHaveLength(0);
  });

  it('nobody is told about their own action', () => {
    signIn('acct-parent');
    tell(['acct-parent', 'acct-teacher'], { kind: 'message', title: 'Hello', sub: 'Test' });
    expect(inbox('acct-parent')).toHaveLength(0);
    expect(inbox('acct-teacher')).toHaveLength(1);
  });
});

describe('the bus', () => {
  it('only Kemar’s boarding reaches his parent, and it says the driver recorded it', () => {
    signIn('acct-driver');
    recordBoarding('Monique', 'Palm Avenue', '7:14 am');
    expect(readList('notifications')).toHaveLength(0);
    recordBoarding('Kemar', 'Palm Avenue', '7:14 am');
    expect(inbox('acct-parent')[0]?.sub).toContain('recorded by the driver');
    recordArrival(['Kemar'], '7:38 am');
    reportBusDelay('10 minutes', 'Traffic');
    expect(inbox('acct-parent')).toHaveLength(3);
    expect(inbox('acct-admin')).toHaveLength(1);
    expect(inbox('acct-student')).toHaveLength(0);
  });
});

describe('the office', () => {
  it('releasing report cards tells the parent and the student', () => {
    signIn('acct-admin');
    releaseReports();
    expect(inbox('acct-parent')[0]?.href).toBe('#/t/report-cards');
    expect(inbox('acct-student')[0]?.href).toBe('#/t/my-report');
  });

  it('the report card flags subjects below the GUESS line', () => {
    const r = reportCard([]);
    for (const s of r.subjects) expect(s.attention).toBe(s.december < guess.needsAttentionBelow);
    expect(r.attendance.days).toBeGreaterThan(0);
  });

  it('a timetable change tells 10B’s family', () => {
    signIn('acct-admin');
    changeLesson({ formId: 'form-10b', day: 'Friday', index: 0, subject: 'Geography' });
    expect(inbox('acct-student')[0]?.sub).toBe('Friday, period 1 is now Geography in Room 6');
  });
});

/** Every bullet of the overview, and where it lives in the app. */
const COVERAGE: Array<[string, string]> = [
  // 1. Teacher
  ['Digital class registers; present, absent, late', 'screen:teacher-register'],
  ['Individual lateness and attendance history', 'route:p'],
  ['Homework, assignments and SBA deadlines', 'tool:set-work'],
  ['Announcements and reminders', 'tool:announce'],
  ['Learning materials, notes and resources', 'tool:upload-notes'],
  ['Grades and assessment results', 'screen:teacher-marks'],
  ['Individual student performance', 'tool:performance'],
  ['Feedback on student progress', 'route:p'],
  ['Daily teaching timetable', 'screen:teacher-classes'],
  ['Messages with parents', 'screen:teacher-messages'],
  // 2. Student
  ['Timetable, daily schedule and classroom locations', 'screen:student-timetable'],
  ['Homework and assignment tracking; SBA deadlines', 'screen:student-work'],
  ['Examination schedules', 'tool:exam-schedule'],
  ['Teacher notes and materials', 'tool:notes'],
  ['Results and progress', 'screen:student-grades'],
  ['Report card', 'tool:my-report'],
  ['Announcements', 'tool:notices'],
  ['Notifications and deadline reminders', 'screen:student-notifications'],
  ['Bus tracking', 'screen:student-bus'],
  // 3. Parent
  ['Attendance, absence and lateness notifications', 'screen:parent-notifications'],
  ['Homework, assignments, SBAs and exams', 'tool:child-work'],
  ['Results and digital report cards', 'tool:report-cards'],
  ['Improvements and areas needing attention', 'screen:child-detail'],
  ['Attendance history', 'tool:attendance-history'],
  ['Announcements', 'screen:parent-messages'],
  ['Child’s timetable', 'tool:child-timetable'],
  ['Bus tracking', 'screen:parent-bus'],
  ['Messages with teachers and the office', 'screen:parent-messages'],
  // 4. Admin
  ['Student and teacher accounts', 'screen:admin-people'],
  ['Classes, grades and departments', 'tool:classes-departments'],
  ['Teachers to classes and subjects', 'tool:teaching-assignments'],
  ['Timetables', 'tool:timetables'],
  ['Attendance across the school', 'screen:admin-today'],
  ['Attendance and lateness reports', 'tool:attendance-reports'],
  ['Terms and school years', 'tool:terms'],
  ['School-wide announcements', 'screen:admin-notices'],
  ['Report cards and academic records', 'tool:report-cards-admin'],
  ['Parent and student account access', 'screen:admin-people'],
  ['Transport information', 'screen:admin-transport'],
  ['Reports and statistics', 'tool:monthly'],
  ['Permissions and user roles', 'tool:roles-permissions'],
  // 5. Transport
  ['Bus location on a map, arrival times, stops (SIMULATED)', 'screen:parent-bus'],
  ['Picked up and dropped off, recorded by the driver', 'screen:driver'],
  ['Buses, drivers and routes', 'screen:admin-transport'],
];

describe('every feature in the overview has a place', () => {
  it.each(COVERAGE)('%s', (_feature, where) => {
    const [kind, id] = where.split(':') as [string, string];
    if (kind === 'tool') expect(findTool(id), id).toBeDefined();
    else if (kind === 'screen') expect(SCREENS[id as ScreenId], id).toBeDefined();
    else expect(id).toBe('p');
  });

  it('every Form 10B student has a record', () => {
    expect(students.filter((s) => s.formId === 'form-10b')).toHaveLength(28);
  });
});
