/**
 * The tools that connect the roles (the owner's platform overview, 12 December
 * 2026): a teacher sets homework and the student and parent see it; the admin
 * changes the timetable and the form is told; report cards are released to
 * families. Demo build: SIMULATED, nothing leaves this phone, and reloading
 * the app starts again.
 */
import { useState } from 'preact/hooks';
import { Button, Chip, List, Row, Segmented } from '../components/ui';
import { Sheet } from '../components/layout';
import { Field, validate, type FieldSpec } from '../components/form';
import { forms, kemarSubjects, KEMAR, ROUNDS, thursday10B } from '../lib/demo/data';
import { formatDayMonth, formatTime, jamaicaTime, plural } from '../lib/format';
import { addLog, pushItem, useStore, useValue } from '../lib/store';
import { copyText, DEMO_NOTHING_SENT, go, notify } from '../lib/notify';
import { accountFor, useSession } from '../lib/session';
import { guess } from '../design/tokens';
import { ConversationList, NewMessage, useThreads } from '../screens/messages';
import {
  assignTeacher,
  attendanceHistory,
  attendanceSummary,
  audienceLabel,
  changeLesson,
  changeStaff,
  LATE_THIS_WEEK,
  postNotice,
  releaseReports,
  reportCard,
  REPORTS_KEY,
  ROOMS,
  scheduleExam,
  setTermDates,
  setWork,
  addMaterial,
  useAssignments,
  useExams,
  useFeedback,
  useHandIns,
  useMaterials,
  useNoticesFor,
  useStaff,
  useTerms,
  useTimetable,
  useWork,
  WEEKDAYS,
  type Weekday,
  type WorkKind,
} from '../lib/school';
import { FormTool, InfoCard, ListTool } from './kit';
import type { Tool } from './tools';

const day = (iso: string) => formatDayMonth(jamaicaTime(iso, '12:00'));
const clock = (hhmm: string) => formatTime(jamaicaTime('2026-12-10', hhmm));
const TODAY = '2026-12-10';
const notPast = (v: string) => (v < TODAY ? 'Choose today or a later date.' : null);
const schoolDay = (v: string) => {
  const d = jamaicaTime(v, '12:00').getUTCDay();
  return d === 0 || d === 6 ? 'Choose a school day, Monday to Friday.' : notPast(v);
};
const REID_FORMS = ['10A', '10B', '11B'];
const formId = (name: string) => `form-${name.toLowerCase()}`;
const SUBJECTS = Object.keys(ROOMS);
const markText = (m: 'P' | 'L' | 'A') => (m === 'P' ? 'Present' : m === 'L' ? 'Late' : 'Absent');

/* ------------------------------------------------------------------ */
/* Shared pieces                                                        */
/* ------------------------------------------------------------------ */

/** Kemar's homework, assignments and SBAs with whether each is handed in. */
function WorkList({ title }: { title: string }) {
  const work = useWork();
  const handed = useHandIns().map((h) => h.workId);
  return (
    <ListTool
      title={title}
      items={work.map((w) => ({
        title: w.title,
        sub: `${w.kind} · ${w.subject} · due ${day(w.due)}`,
        trail: handed.includes(w.id) ? 'Handed in' : w.kind === 'SBA' ? 'SBA' : 'Not handed in',
        tone: handed.includes(w.id) ? 'ok' : 'warn',
        detail: [`${w.kind} for ${w.subject}, set by ${w.by}.`, `Due ${day(w.due)}.`, ...(w.note ? [w.note] : []), ...(w.file ? [`Attached: ${w.file}`] : [])],
      }))}
    />
  );
}

function ExamList() {
  const exams = useExams();
  return (
    <ListTool
      title="Exams"
      items={exams.map((e) => ({ title: e.title, sub: `${day(e.date)} at ${e.time} · ${e.room}`, detail: [`${e.title}, set by ${e.by}.`, `${day(e.date)} at ${e.time}.`, `Room: ${e.room}.`] }))}
      empty="No exams scheduled."
    />
  );
}

/** One form's week, a day at a time, with rooms. */
function WeekView({ form = 'form-10b' }: { form?: string }) {
  const week = useTimetable(form);
  const [d, setD] = useState<Weekday>('Thursday');
  return (
    <>
      <Segmented label="Day" value={d} onChange={setD} options={WEEKDAYS.map((w) => ({ value: w, label: w.slice(0, 3) }))} />
      <List label={`${d} lessons`} head={<h2 class="t-body t-strong sh-list__head">{d}</h2>}>
        {week[d].map((subject, i) => {
          const slot = thursday10B[i]!;
          return <Row title={subject} sub={`Period ${slot.period} · ${clock(slot.start)} to ${clock(slot.end)} · ${ROOMS[subject] ?? 'Room to be set'}`} />;
        })}
      </List>
    </>
  );
}

/** The Christmas term report card, once the school releases it. */
function ReportCard({ who }: { who: 'parent' | 'student' }) {
  const [released] = useValue(REPORTS_KEY, false);
  const feedback = useFeedback();
  const r = reportCard(feedback);
  const improving = kemarSubjects.filter((s) => s.marks.at(-1)! > s.marks.at(-2)!);
  const attention = r.subjects.filter((s) => s.attention);
  return (
    <>
      <InfoCard
        title={released ? 'Christmas term 2026 · Form 10B' : 'Not released yet'}
        lines={
          released
            ? [`Average this term: ${r.average}%.`, `Attendance: ${r.attendance.percent}% (${plural(r.attendance.late.length, 'late day')}, ${plural(r.attendance.absent.length, 'day')} absent).`]
            : [`The school releases report cards at the end of term. Until then, ${who === 'parent' ? 'Kemar’s' : 'your'} released test marks are below.`]
        }
      />
      <List label="Subjects" head={<h2 class="t-body t-strong sh-list__head">{released ? 'Subjects' : 'Released marks'}</h2>}>
        {r.subjects.map((s) => (
          <Row
            title={s.name}
            sub={
              <>
                {`${s.teacher} · December ${s.december}, term average ${s.term}`}
                {released && s.comment && <span class="sh-report__comment">{` · “${s.comment}”`}</span>}
              </>
            }
            trail={s.attention ? <Chip tone="warn" small>Needs attention</Chip> : <span class="t-body t-strong t-num">{s.december}</span>}
          />
        ))}
      </List>
      <InfoCard
        title="Improving and needing attention"
        lines={[
          improving.length ? `Up since the last test: ${improving.map((s) => s.name).join(', ')}.` : 'No subject went up since the last test.',
          attention.length ? `Below ${guess.needsAttentionBelow} in December: ${attention.map((s) => s.name).join(', ')}. The ${guess.needsAttentionBelow} line is a GUESS for you to confirm.` : `Nothing below ${guess.needsAttentionBelow} in December.`,
        ]}
      />
      {released && (
        <Button
          variant="secondary"
          block
          onClick={() => copyText([`Kemar Campbell · Form 10B · Christmas term 2026`, ...r.subjects.map((s) => `${s.name}: ${s.december} (term ${s.term})`), `Average ${r.average}%. Attendance ${r.attendance.percent}%.`].join('\n'), 'the report card')}
        >
          Copy the Report Card
        </Button>
      )}
    </>
  );
}

function AttendanceHistory({ studentId = KEMAR }: { studentId?: string }) {
  const a = attendanceSummary(studentId);
  useStore((s) => s.lists.registers);
  const recent = attendanceHistory(studentId).slice(-10).reverse();
  return (
    <>
      <InfoCard title={`${a.percent}% this term`} lines={[`${a.present} of ${a.days} school days in school. ${plural(a.late.length, 'late arrival')}, ${plural(a.absent.length, 'day')} absent.`, 'Late counts as in school.']} />
      {(a.late.length > 0 || a.absent.length > 0) && (
        <ListTool title="Late and absent days" items={[...a.absent.map((d) => ({ ...d, m: 'Absent' })), ...a.late.map((d) => ({ ...d, m: 'Late' }))].sort((x, y) => y.date.localeCompare(x.date)).map((d) => ({ title: day(d.date), trail: d.m, tone: d.m === 'Absent' ? 'danger' : 'warn' }))} />
      )}
      <ListTool title="The last 10 school days" items={recent.map((d) => ({ title: day(d.date), trail: markText(d.mark), tone: d.mark === 'P' ? 'ok' : d.mark === 'L' ? 'warn' : 'danger' }))} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Parent                                                               */
/* ------------------------------------------------------------------ */

const childWork = () => (
  <>
    <WorkList title="Kemar · homework, assignments and SBAs" />
    <ExamList />
    <InfoCard title="Aaliyah" lines={['Her homework is on her page, where you can mark it done or ask for help.']} />
    <Button variant="secondary" block onClick={() => go('#/s/child-aaliyah')}>
      Open Aaliyah’s Page
    </Button>
  </>
);

const reportCards = () => <ReportCard who="parent" />;

const attendanceTool = () => (
  <>
    <AttendanceHistory />
    <InfoCard title="Aaliyah" lines={['In school every day this week. Demo Primary has not shared a term history in the demo.']} />
  </>
);

const childTimetable = () => (
  <>
    <p class="t-sub">Kemar · Form 10B · lessons start at 8:00 am</p>
    <WeekView />
    <InfoCard title="Aaliyah" lines={['4 Blue is taught by Miss Johnson. Demo Primary has not added a timetable in the demo.']} />
  </>
);

/* ------------------------------------------------------------------ */
/* Student                                                              */
/* ------------------------------------------------------------------ */

const examSchedule = () => <ExamList />;

function Notes() {
  const mats = useMaterials();
  return <ListTool title="From your teachers" items={mats.map((m) => ({ title: m.title, sub: `${m.subject} · ${m.by} · ${day(m.date)}`, detail: [`${m.subject}, from ${m.by}.`, `File: ${m.file}.`, 'In the demo the file itself is not included.'] }))} />;
}

function Notices() {
  const role = useSession()?.role ?? 'student';
  const list = useNoticesFor(accountFor(role).id, ['school-demo-high']);
  return <ListTool title="School notices" items={list.map((n) => ({ title: n.title, sub: `${day(n.date)} · ${n.by}`, trail: n.urgent ? 'Urgent' : undefined, tone: 'danger', detail: [n.body, `For ${audienceLabel(n.audience).toLowerCase()}.`] }))} />;
}

const myReport = () => <ReportCard who="student" />;

/* ------------------------------------------------------------------ */
/* Teacher                                                              */
/* ------------------------------------------------------------------ */

const setWorkTool = () => (
  <>
    <FormTool
      kind="set-work"
      intro={<p class="t-sub">Students in the class see it at once, and their parents are told. Form 10B has demo family accounts.</p>}
      fields={[
        { id: 'form', label: 'Class', type: 'select', options: REID_FORMS },
        { id: 'kind', label: 'Type', type: 'select', options: ['Homework', 'Assignment', 'SBA'] },
        { id: 'title', label: 'Title', type: 'text', placeholder: 'For example: Exercise 6A' },
        { id: 'due', label: 'Due date', type: 'date', check: notPast },
        { id: 'note', label: 'Instructions', type: 'textarea', optional: true },
        { id: 'file', label: 'Worksheet or file', type: 'file', optional: true },
      ]}
      submit="Set Work"
      historyTitle="Set this visit"
      run={(v) => setWork({ formId: formId(v.form), title: v.title.trim(), subject: 'Mathematics', kind: v.kind as WorkKind, due: v.due, note: v.note || undefined, file: v.file || undefined })}
      done={(v) => ({ title: v.title, sub: '', toast: `${v.kind} set for ${v.form}. Students and parents can see it.` })}
    />
  </>
);

const uploadNotes = () => (
  <FormTool
    kind="materials"
    intro={<p class="t-sub">Notes and resources appear in the student’s Notes, under the subject.</p>}
    fields={[
      { id: 'form', label: 'Class', type: 'select', options: REID_FORMS },
      { id: 'title', label: 'Title', type: 'text' },
      { id: 'file', label: 'File', type: 'file' },
    ]}
    submit="Upload Notes"
    historyTitle="Uploaded this visit"
    run={(v) => addMaterial({ formId: formId(v.form), subject: 'Mathematics', title: v.title.trim(), file: v.file })}
    done={(v) => ({ title: v.title, sub: '', toast: `Notes uploaded for ${v.form}.` })}
  />
);

const announce = () => (
  <FormTool
    kind="notice"
    intro={<p class="t-sub">For your class: its students and their parents. School-wide notices come from the office.</p>}
    fields={[
      { id: 'form', label: 'Class', type: 'select', options: REID_FORMS },
      { id: 'type', label: 'Type', type: 'select', options: ['Announcement', 'Reminder'] },
      { id: 'title', label: 'Title', type: 'text' },
      { id: 'body', label: 'Message', type: 'textarea' },
    ]}
    submit="Post to the Class"
    historyTitle="Posted this visit"
    run={(v) => postNotice({ audience: `form:${formId(v.form)}`, title: `${v.type === 'Reminder' ? 'Reminder: ' : ''}${v.title.trim()}`, body: v.body.trim() })}
    done={(v) => ({ title: v.title, sub: '', toast: `${v.type} posted to Form ${v.form}.` })}
  />
);

const examsTool = () => (
  <>
    <FormTool
      kind="exams"
      fields={[
        { id: 'form', label: 'Class', type: 'select', options: REID_FORMS },
        { id: 'title', label: 'Exam', type: 'text', placeholder: 'For example: Mathematics test' },
        { id: 'date', label: 'Date', type: 'date', check: schoolDay },
        { id: 'time', label: 'Start', type: 'select', options: ['8:00 am', '9:00 am', '10:45 am', '12:20 pm'] },
        { id: 'room', label: 'Room', type: 'select', options: ['Room 14', 'School hall', 'Computer Lab'] },
      ]}
      submit="Schedule Exam"
      historyTitle="Scheduled this visit"
      run={(v) => scheduleExam({ formId: formId(v.form), subject: 'Mathematics', title: v.title.trim(), date: v.date, time: v.time, room: v.room })}
      done={(v) => ({ title: v.title, sub: '', toast: `Exam scheduled for ${v.form}. Students and parents can see it.` })}
    />
    <ExamList />
  </>
);

/* ------------------------------------------------------------------ */
/* Admin                                                                */
/* ------------------------------------------------------------------ */

const DEPARTMENTS: Array<{ name: string; subjects: string[] }> = [
  { name: 'Mathematics', subjects: ['Mathematics'] },
  { name: 'English', subjects: ['English A'] },
  { name: 'Modern Languages', subjects: ['Spanish'] },
  { name: 'Science', subjects: ['Biology', 'Chemistry'] },
  { name: 'Humanities', subjects: ['Geography'] },
  { name: 'Technology and Business', subjects: ['Information Technology', 'Principles of Business'] },
  { name: 'Physical Education', subjects: ['Physical Education'] },
];

function ClassesDepartments() {
  const staff = useStaff();
  const added = useStore((s) => (s.lists['admin.forms'] ?? []) as Array<{ name: string; grade: string }>);
  const high = forms.filter((f) => f.schoolId === 'school-demo-high');
  const grades = [...new Set(high.map((f) => f.grade))];
  return (
    <>
      <ListTool
        title="Departments"
        items={DEPARTMENTS.map((d) => {
          const people = staff.filter((p) => d.subjects.some((s) => p.role.startsWith(s)));
          return { title: d.name, sub: d.subjects.join(', '), trail: plural(people.length, 'teacher'), detail: [`Subjects: ${d.subjects.join(', ')}.`, people.length ? `Teachers: ${people.map((p) => p.name).join(', ')}.` : 'No teachers yet.'] };
        })}
      />
      <ListTool
        title="Grades and forms"
        items={[
          ...grades.map((g) => {
            const fs = high.filter((f) => f.grade === g);
            return { title: `Grade ${g}`, sub: fs.map((f) => `Form ${f.name}`).join(', '), trail: plural(fs.reduce((n, f) => n + f.size, 0), 'student') };
          }),
          ...added.map((f) => ({ title: `Form ${f.name}`, sub: `Grade ${f.grade} · added this visit`, trail: 'No students yet' })),
        ]}
      />
      <FormTool
        kind="admin-forms"
        fields={[
          { id: 'grade', label: 'Grade', type: 'select', options: grades.map(String) },
          { id: 'name', label: 'Form name', type: 'text', placeholder: 'For example: 7C', check: (v) => (/^\d{1,2}[A-Z]$/.test(v.trim()) ? (high.some((f) => f.name === v.trim()) ? 'That form already exists.' : null) : 'Use the grade and a letter, like 7C.') },
        ]}
        submit="Add Form"
        sends={false}
        run={(v) => {
          addLog({ kind: 'admin-forms', title: `Form ${v.name.trim()} added`, sub: `Grade ${v.grade}` });
          pushItem('admin.forms', { name: v.name.trim(), grade: v.grade });
        }}
        done={(v) => ({ title: '', sub: '', toast: `Form ${v.name.trim()} added.` })}
      />
    </>
  );
}

function TeachingAssignments() {
  const list = useAssignments();
  const staff = useStaff().filter((s) => s.active && !s.role.startsWith('Principal') && !s.role.startsWith('Bus'));
  const high = forms.filter((f) => f.schoolId === 'school-demo-high');
  return (
    <>
      <FormTool
        kind="assignments"
        fields={[
          { id: 'teacher', label: 'Teacher', type: 'select', options: staff.map((s) => s.name) },
          { id: 'form', label: 'Form', type: 'select', options: high.map((f) => f.name) },
          { id: 'subject', label: 'Subject', type: 'select', options: SUBJECTS },
        ]}
        submit="Assign Teacher"
        historyTitle="Assigned this visit"
        run={(v) => assignTeacher({ teacher: v.teacher, form: v.form, subject: v.subject })}
        done={(v) => ({ title: '', sub: '', toast: `${v.teacher} now teaches Form ${v.form} ${v.subject}.` })}
      />
      <ListTool title="Who teaches what" items={list.map((a) => ({ title: `${a.teacher}`, sub: `Form ${a.form} · ${a.subject}` }))} />
    </>
  );
}

const PERIODS = thursday10B.map((s) => `Period ${s.period} (${clock(s.start)})`);

function Timetables() {
  const [v, setV] = useState<Record<string, string>>({ day: '', period: '', subject: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fields: FieldSpec[] = [
    { id: 'day', label: 'Day', type: 'select', options: [...WEEKDAYS] },
    { id: 'period', label: 'Period', type: 'select', options: PERIODS },
    { id: 'subject', label: 'Subject', type: 'select', options: SUBJECTS },
  ];
  return (
    <>
      <p class="t-sub">Form 10B. Changes reach its students, their parents and the teacher straight away.</p>
      <WeekView />
      <form
        class="sh-card sh-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const errs = validate(fields, v);
          setErrors(errs);
          if (Object.keys(errs).length) return;
          changeLesson({ formId: 'form-10b', day: v.day as Weekday, index: PERIODS.indexOf(v.period), subject: v.subject });
          notify(`Timetable changed: ${v.day}, ${v.period.split(' (')[0]!.toLowerCase()} is now ${v.subject}. ${DEMO_NOTHING_SENT}`);
          setV({ day: '', period: '', subject: '' });
        }}
      >
        <h2 class="t-body t-strong">Change a lesson</h2>
        {fields.map((f) => (
          <Field spec={f} value={v[f.id] ?? ''} error={errors[f.id]} onInput={(x) => setV({ ...v, [f.id]: x })} />
        ))}
        <Button variant="primary" block type="submit">
          Save Change
        </Button>
      </form>
      <InfoCard lines={['Other forms: their timetables are not in the demo data.']} />
    </>
  );
}

function AttendanceReports() {
  const high = forms.filter((f) => f.schoolId === 'school-demo-high');
  const rows = high.map((f) => {
    const absent = f.absentByDay.reduce((n, a) => n + a, 0);
    const pct = Math.round(((f.size * 4 - absent) / (f.size * 4)) * 100);
    return { name: f.name, pct, absent, late: LATE_THIS_WEEK[f.name] ?? 0 };
  });
  const lines = ['Demo High School · attendance and lateness, Monday 7 to Thursday 10 December 2026', ...rows.map((r) => `Form ${r.name}: ${r.pct}% in school, ${r.absent} absences, ${r.late} late`)];
  return (
    <>
      <InfoCard lines={['Monday to Thursday this week. Late counts as in school. Lateness counts are invented demo figures.']} />
      <ListTool title="By form" items={rows.map((r) => ({ title: `Form ${r.name}`, sub: `${r.absent} absences · ${plural(r.late, 'late arrival')}`, trail: `${r.pct}%`, tone: r.pct < 90 ? 'warn' : 'ok' }))} />
      <ListTool title="Most late this week" items={[...rows].sort((a, b) => b.late - a.late).slice(0, 3).map((r) => ({ title: `Form ${r.name}`, trail: plural(r.late, 'late arrival'), tone: 'warn' }))} />
      <Button variant="primary" block onClick={() => copyText(lines.join('\n'), 'the report')}>
        Copy Report
      </Button>
    </>
  );
}

function Terms() {
  const terms = useTerms();
  const [open, setOpen] = useState<string | null>(null);
  const [v, setV] = useState<Record<string, string>>({ start: '', end: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fields: FieldSpec[] = [
    { id: 'start', label: 'First day', type: 'date', check: schoolDay },
    { id: 'end', label: 'Last day', type: 'date', check: (x) => schoolDay(x) ?? (v.start && x <= v.start ? 'The last day must be after the first day.' : null) },
  ];
  const term = terms.find((t) => t.id === open);
  return (
    <>
      <InfoCard title="School year 2026 to 2027" lines={['Demo High · demo dates. Public holidays are not taken out in the demo.']} />
      <List label="Terms" head={<h2 class="t-body t-strong sh-list__head">Terms</h2>}>
        {terms.map((t) => (
          <Row
            title={t.name}
            sub={t.start && t.end ? `${day(t.start)} to ${day(t.end)}` : 'Dates not set yet'}
            trail={t.id === 'term-christmas' ? <Chip tone="ok" small>Current</Chip> : undefined}
            chevron={t.id !== 'term-christmas'}
            onClick={
              t.id === 'term-christmas'
                ? undefined
                : () => {
                    setOpen(t.id);
                    setV({ start: '', end: '' });
                    setErrors({});
                  }
            }
          />
        ))}
      </List>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={term ? `${term.name}: set dates` : ''}>
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const errs = validate(fields, v);
            setErrors(errs);
            if (Object.keys(errs).length) return;
            setTermDates(open!, v.start, v.end);
            notify(`${term!.name} dates saved. Families and staff can see them. ${DEMO_NOTHING_SENT}`);
            setOpen(null);
          }}
        >
          {fields.map((f) => (
            <Field spec={f} value={v[f.id] ?? ''} error={errors[f.id]} onInput={(x) => setV({ ...v, [f.id]: x })} />
          ))}
          <Button variant="primary" block type="submit">
            Save Dates
          </Button>
        </form>
      </Sheet>
    </>
  );
}

function ReportCardsAdmin() {
  const [released] = useValue(REPORTS_KEY, false);
  const [confirm, setConfirm] = useState(false);
  const high = forms.filter((f) => f.schoolId === 'school-demo-high');
  return (
    <>
      <InfoCard
        title="Christmas term 2026"
        lines={[
          released ? 'Released. Families and students can see the report cards.' : 'Not released. Only staff can see the report cards.',
          `${high.length} forms, ${high.reduce((n, f) => n + f.size, 0)} students. In the demo only Kemar Campbell (10B) has a full report card.`,
        ]}
      />
      <ListTool
        title="Ready to release"
        items={[
          { title: 'Marks entered', trail: `${kemarSubjects.length} of ${kemarSubjects.length} subjects`, tone: 'ok', sub: 'Form 10B, December test' },
          { title: 'Attendance', trail: 'Up to date', tone: 'ok', sub: 'From the daily registers' },
          { title: 'Teacher comments', trail: 'Optional', tone: 'neutral', sub: 'Shown where a teacher wrote one' },
        ]}
      />
      {released ? (
        <p class="t-sub c-accent">Report cards released.</p>
      ) : (
        <Button variant="primary" block onClick={() => setConfirm(true)}>
          Release Report Cards
        </Button>
      )}
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Release report cards">
        <div class="sh-card__body sh-sheet__intro">
          <p class="t-body">Every family and student at Demo High will be able to see their Christmas term report card.</p>
        </div>
        <div class="sh-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Not Yet
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              releaseReports();
              setConfirm(false);
              notify(`Report cards released. Families and students are told. ${DEMO_NOTHING_SENT}`);
            }}
          >
            Release
          </Button>
        </div>
      </Sheet>
      <ListTool
        title="Academic records"
        items={[{ title: 'Kemar Campbell · Form 10B', sub: `Marks for ${ROUNDS.length} tests in ${kemarSubjects.length} subjects`, detail: kemarSubjects.map((s) => `${s.name}: ${s.marks.join(', ')}`) }]}
      />
    </>
  );
}

const ROLE_RULES: Array<{ role: string; can: string[] }> = [
  { role: 'Principal and admin', can: ['Everything at the school', 'People, roles and access', 'Timetables, terms and report cards', 'Transport and notices'] },
  { role: 'Teacher', can: ['Registers and marks for their classes', 'Homework, notes and exams for their classes', 'Messages with parents of their students'] },
  { role: 'Bus driver', can: ['Their own run only', 'First names of children on the bus', 'No marks, addresses or phone numbers'] },
  { role: 'Parent', can: ['Only their own linked children', 'Only buses for their child’s school and parish'] },
  { role: 'Student', can: ['Only their own work, marks and timetable'] },
];

const ROLE_OPTIONS = ['Teacher', 'Form teacher', 'Head of department', 'Dean of discipline', 'Guidance counsellor', 'Vice principal'];

function RolesPermissions() {
  const staff = useStaff().filter((s) => !s.role.startsWith('Principal') && !s.role.startsWith('Bus'));
  return (
    <>
      <ListTool title="What each role can see" items={ROLE_RULES.map((r) => ({ title: r.role, sub: r.can[0], detail: r.can }))} />
      <FormTool
        kind="people"
        intro={<p class="t-sub">Change what a member of staff can do. The change is written to the audit log.</p>}
        fields={[
          { id: 'who', label: 'Staff member', type: 'select', options: staff.map((s) => s.name) },
          { id: 'role', label: 'New role', type: 'select', options: ROLE_OPTIONS },
        ]}
        submit="Change Role"
        historyTitle="Changed this visit"
        run={(v) => changeStaffRole(v.who, v.role, staff)}
        done={(v) => ({ title: '', sub: '', toast: `${v.who} is now ${v.role.toLowerCase()}.` })}
      />
      <InfoCard lines={['In the full app the database enforces these rules for every request (Stage 1). In the demo they are shown, not enforced.']} />
    </>
  );
}

function AdminMessages() {
  const party = useThreads().flatMap((t) => t.parties).find((p) => p.id === 'acct-admin')!;
  return (
    <>
      <ConversationList meId="acct-admin" />
      <NewMessage me={party} />
    </>
  );
}

function changeStaffRole(name: string, role: string, staff: Array<{ name: string; role: string }>) {
  const subject = staff.find((s) => s.name === name)?.role.split(' · ')[0] ?? '';
  changeStaff(name, { role: SUBJECTS.includes(subject) ? `${subject} · ${role}` : role });
}

export const PLATFORM_TOOLS: Tool[] = [
  // Parent
  { id: 'child-work', title: 'Homework and exams', icon: 'document', sub: 'Homework, assignments, SBAs and exams', roles: ['parent'], Body: childWork },
  { id: 'report-cards', title: 'Report cards and results', icon: 'marks', sub: 'Results, and what needs attention', roles: ['parent'], Body: reportCards },
  { id: 'attendance-history', title: 'Attendance history', icon: 'register', sub: 'Every late and absent day this term', roles: ['parent'], Body: attendanceTool },
  { id: 'child-timetable', title: 'Timetable', icon: 'calendar', sub: 'Lessons and rooms, day by day', roles: ['parent'], Body: childTimetable },
  // Student
  { id: 'exam-schedule', title: 'Exam schedule', icon: 'calendar', sub: 'Dates, times and rooms', roles: ['student'], Body: examSchedule },
  { id: 'notes', title: 'Notes and resources', icon: 'lesson', sub: 'From your teachers', roles: ['student'], Body: Notes },
  { id: 'notices', title: 'School notices', icon: 'messages', sub: 'Announcements for you and your form', roles: ['student'], Body: Notices },
  { id: 'my-report', title: 'Report card', icon: 'marks', sub: 'Your results this term', roles: ['student'], Body: myReport },
  // Teacher
  { id: 'set-work', title: 'Set homework', icon: 'document', sub: 'Homework, assignments and SBA deadlines', roles: ['teacher'], Body: setWorkTool },
  { id: 'upload-notes', title: 'Upload notes', icon: 'upload', sub: 'Notes, worksheets and resources', roles: ['teacher'], Body: uploadNotes },
  { id: 'announce', title: 'Class announcement', icon: 'messages', sub: 'Announcements and reminders', roles: ['teacher'], Body: announce },
  { id: 'exams', title: 'Exam management', icon: 'calendar', sub: 'Schedule exams and rooms', roles: ['teacher'], Body: examsTool },
  // Admin
  { id: 'admin-messages', title: 'Messages', icon: 'messages', sub: 'Conversations with families', roles: ['admin'], Body: AdminMessages },
  { id: 'classes-departments', title: 'Classes and departments', icon: 'school', sub: 'Grades, forms and departments', roles: ['admin'], Body: ClassesDepartments },
  { id: 'teaching-assignments', title: 'Teaching assignments', icon: 'people', sub: 'Who teaches which class and subject', roles: ['admin'], Body: TeachingAssignments },
  { id: 'timetables', title: 'Timetables', icon: 'calendar', sub: 'Change a lesson for a form', roles: ['admin'], Body: Timetables },
  { id: 'attendance-reports', title: 'Attendance and lateness', icon: 'register', sub: 'By form, this week', roles: ['admin'], Body: AttendanceReports },
  { id: 'terms', title: 'Terms and school years', icon: 'calendar', sub: 'Term dates for the year', roles: ['admin'], Body: Terms },
  { id: 'report-cards-admin', title: 'Report cards and records', icon: 'marks', sub: 'Release report cards', roles: ['admin'], Body: ReportCardsAdmin },
  { id: 'roles-permissions', title: 'Roles and permissions', icon: 'privacy', sub: 'Who can see and do what', roles: ['admin'], Body: RolesPermissions },
];

