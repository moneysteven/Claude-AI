/**
 * Demo content for the tabs and tools beyond the six mockups: messages,
 * notices, fees, documents, timetable, homework, the driver's run. All
 * invented, at the invented demo schools only. No phone numbers or email
 * addresses for demo people.
 */
import { AALIYAH, KEMAR } from './data';

export interface Party {
  /** A demo account id, or an invented contact with no account (for example "staff-johnson"). */
  id: string;
  name: string;
  /** How the other person sees them: "Kemar · Form teacher, Mathematics". */
  about: string;
}

/** One conversation between two people. Each side sees it from their own account. */
export interface Thread {
  id: string;
  parties: [Party, Party];
  messages: Array<{ from: string; text: string; time: string }>;
}

const ANDREA_KEMAR: Party = { id: 'acct-parent', name: 'Andrea Campbell', about: 'Parent of Kemar Campbell, 10B' };

export const threads: Thread[] = [
  {
    id: 'th-reid',
    parties: [{ id: 'acct-teacher', name: 'Mr. Reid', about: 'Kemar · Form teacher, Mathematics' }, ANDREA_KEMAR],
    messages: [
      { from: 'acct-teacher', text: 'Good morning, Mrs. Campbell. Kemar did well on the December test. Exercise 5B is due on Monday.', time: 'Wednesday 9 December, 3:40 pm' },
      { from: 'acct-parent', text: 'Thank you, Mr. Reid. I will make sure he hands it in.', time: 'Wednesday 9 December, 6:12 pm' },
    ],
  },
  {
    id: 'th-johnson',
    parties: [{ id: 'staff-johnson', name: 'Miss Johnson', about: 'Aaliyah · Class teacher, 4 Blue' }, { id: 'acct-parent', name: 'Andrea Campbell', about: 'Parent of Aaliyah Campbell, 4 Blue' }],
    messages: [{ from: 'staff-johnson', text: 'Aaliyah read her story to the class today. She was very confident.', time: 'Tuesday 8 December, 2:15 pm' }],
  },
  {
    id: 'th-office',
    parties: [{ id: 'acct-admin', name: 'Demo High office', about: 'Principal and school office' }, ANDREA_KEMAR],
    messages: [{ from: 'acct-admin', text: 'Thank you for paying the auxiliary fee. Your receipt is in the app under Fees and receipts.', time: 'Tuesday 15 September, 10:05 am' }],
  },
];

export interface Notice {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  date: string;
  urgent?: boolean;
}

export const notices: Notice[] = [
  { id: 'nt-trip', schoolId: 'school-demo-high', title: 'Form 10 field trip on Tuesday 15 December', body: 'Students meet in the quadrangle at 7:30 am and return by 2:30 pm. Please sign the form in the app by Friday 11 December.', date: '2026-12-07' },
  { id: 'nt-exams', schoolId: 'school-demo-high', title: 'End-of-term tests finished', body: 'Marks for the December tests are being released to families this week, subject by subject.', date: '2026-12-04' },
  { id: 'nt-concert', schoolId: 'school-demo-primary', title: 'Christmas concert on Thursday 17 December', body: 'The concert starts at 10:00 am in the school hall. Families are welcome.', date: '2026-12-03' },
];

/** Fees in cents (J$). The balance is always worked out from these rows. */
export interface FeeRow {
  id: string;
  childId: string;
  item: string;
  amount: number;
  paid: number;
  due: string;
}

export const fees: FeeRow[] = [
  { id: 'fee-k-aux', childId: KEMAR, item: 'Auxiliary fee, Christmas term', amount: 2_000_000, paid: 2_000_000, due: '2026-09-30' },
  { id: 'fee-k-trip', childId: KEMAR, item: 'Form 10 field trip', amount: 350_000, paid: 0, due: '2026-12-11' },
  { id: 'fee-a-aux', childId: AALIYAH, item: 'Auxiliary fee, Christmas term', amount: 800_000, paid: 500_000, due: '2026-12-18' },
];

export const receipts = [
  { id: 'rcpt-0412', childId: KEMAR, item: 'Auxiliary fee, Christmas term', amount: 2_000_000, date: '2026-09-15' },
  { id: 'rcpt-0587', childId: AALIYAH, item: 'Auxiliary fee, part payment', amount: 500_000, date: '2026-10-02' },
];

export const documents = [
  { id: 'doc-handbook', title: 'Student handbook 2026 to 2027', sub: 'Demo High · PDF', schoolId: 'school-demo-high' },
  { id: 'doc-calendar', title: 'Term dates, Christmas term', sub: 'Demo High · PDF', schoolId: 'school-demo-high' },
  { id: 'doc-primary-list', title: 'Book list, Grade 4', sub: 'Demo Primary · PDF', schoolId: 'school-demo-primary' },
];

export const surveys = [{ id: 'sv-lunch', question: 'Which lunch time suits your child best next term?', options: ['11:30 am', '12:00 noon', '12:20 pm'] }];

export const lostFound = [
  { id: 'lf-1', item: 'Blue water bottle', where: 'Found near the canteen', date: '2026-12-08' },
  { id: 'lf-2', item: 'Grey school sweater, size M', where: 'Found in the library', date: '2026-12-07' },
];

/** Kemar's work (student and parent views share these rows). */
export const studentWork = [
  { id: 'hw-5b', title: 'Exercise 5B', subject: 'Mathematics', due: '2026-12-14', kind: 'Homework' },
  { id: 'hw-essay', title: 'Persuasive essay', subject: 'English A', due: '2026-12-16', kind: 'Assignment' },
  { id: 'sba-geo', title: 'Field study write-up', subject: 'Geography', due: '2027-01-29', kind: 'SBA' },
];

/** Form 10B's week (Thursday is in data.ts as thursday10B). */
export const week10B: Record<string, string[]> = {
  Monday: ['Mathematics', 'English A', 'Chemistry', 'Spanish', 'Principles of Business', 'Physical Education'],
  Tuesday: ['Biology', 'Mathematics', 'Geography', 'English A', 'Information Technology', 'Chemistry'],
  Wednesday: ['English A', 'Spanish', 'Mathematics', 'Biology', 'Principles of Business', 'Geography'],
  Thursday: ['English A', 'Biology', 'Spanish', 'Mathematics', 'Geography', 'Information Technology'],
  Friday: ['Chemistry', 'Mathematics', 'English A', 'Physical Education', 'Spanish', 'Biology'],
};

/** Aaliyah, Grade 4 (primary): progress per subject with the teacher's comment. */
export const aaliyahProgress = [
  { subject: 'Mathematics', level: 'Working well', comment: 'Knows her times tables to 10.' },
  { subject: 'Language Arts', level: 'Working well', comment: 'Reads aloud with confidence.' },
  { subject: 'Science', level: 'Getting there', comment: 'Needs to finish her plant diary.' },
  { subject: 'Social Studies', level: 'Working well', comment: 'Good map work this term.' },
];

export const aaliyahHomework = [
  { id: 'phw-plant', title: 'Plant diary, week 3', subject: 'Science', due: '2026-12-14' },
  { id: 'phw-spell', title: 'Spelling list 12', subject: 'Language Arts', due: '2026-12-11' },
];

/** The teacher's gradebook for 10A Mathematics, December test (marks out of 100). */
export const gradebook10A = [
  ['Shania', 'Allen', 71], ['Damion', 'Barnes', 64], ['Kayla', 'Brooks', 82], ['Andre', 'Chin', 58], ['Toni-Ann', 'Davis', 77], ['Ricardo', 'Ellis', 69],
] as const;

/** Today's lessons for Mr. Reid (Thursday 10 December). */
export const reidLessons = [
  { period: 'Form time', time: '7:45 am', form: '10B', subject: 'Morning register' },
  { period: 'Period 2', time: '8:50 am', form: '10A', subject: 'Mathematics' },
  { period: 'Period 4', time: '10:45 am', form: '10B', subject: 'Mathematics' },
  { period: 'Period 5', time: '12:20 pm', form: '11B', subject: 'Mathematics' },
];

/** Demo High staff (admin People tab). */
export const staff = [
  { name: 'Mrs. Chambers', role: 'Principal' },
  { name: 'Mr. Reid', role: 'Mathematics · Form 10B' },
  { name: 'Mrs. Thompson', role: 'English A' },
  { name: 'Ms. Morgan', role: 'Spanish · Away today' },
  { name: 'Mr. Bennett', role: 'Biology' },
  { name: 'Mrs. Hall', role: 'Chemistry' },
  { name: 'Mr. Lindo', role: 'Information Technology' },
  { name: 'Ms. Gordon', role: 'Geography' },
  { name: 'Mrs. Facey', role: 'Principles of Business' },
  { name: 'Mr. Barrett', role: 'Physical Education · Away today' },
  { name: 'Mr. Whyte', role: 'Bus driver · Bus 12' },
];

/** Children on Bus 12's morning run, by stop (first names only for the driver, D-items). */
export const bus12Riders: Record<string, string[]> = {
  'stop-oakridge': ['Ackeem', 'Brianna', 'Leon'],
  'stop-palm': ['Kemar', 'Monique', 'Tajay', 'Shanice'],
};

/** Lesson registers Mr. Reid can switch to (10A from the gradebook; 11B invented). Short demo lists. */
export const lessonRosters: Record<string, string[]> = {
  'form-10a': gradebook10A.map(([f, l]) => `${f} ${l}`),
  'form-11b': ['Jordan Bailey', 'Nadine Clarke', 'Omar Dixon', 'Simone Edwards', 'Rohan Francis', 'Tanya Graham'],
};
