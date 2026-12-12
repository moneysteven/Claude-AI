/**
 * The screens each role reaches from its tab bar, beyond the six mockups:
 * parent Children, the student app, teacher Classes and Marks, admin People,
 * Transport and Notices, and the driver's run.
 *
 * Demo build: invented data. Every action works on this phone and is kept
 * until the app is closed (SIMULATED). Nothing is sent to anyone.
 */
import { useState } from 'preact/hooks';
import { Avatar, Button, Chip, List, MyAvatar, Row, ScreenTitle, Segmented, SwitchRow } from '../components/ui';
import { Icon } from '../components/Icon';
import { Screen, Sheet, STUDENT_TABS } from '../components/layout';
import { Field, validate, type FieldSpec } from '../components/form';
import { ParentBus } from './ParentBus';
import { NotifyBell, SubScreen, TabScreen } from './common';
import { buses, guardianVerifications, KEMAR, AALIYAH, kemarSubjects, ROUNDS, routeChecks, schools, forms, students, thursday10B } from '../lib/demo/data';
import { aaliyahHomework, aaliyahProgress, bus12Riders, gradebook10A, reidLessons } from '../lib/demo/more';
import { formatDayMonth, formatTime, initials, jamaicaTime, plural } from '../lib/format';
import { adminToday, parentToday } from '../lib/views';
import { addLog, getValue, pushItem, setValue, useList, useStore, useValue } from '../lib/store';
import {
  audienceLabel,
  busApproaching,
  changeStaff,
  dueSoon,
  handIn,
  makeLinkCode,
  postNotice,
  recordArrival,
  recordBoarding,
  REID_WEEK,
  reportBusDelay,
  REPORTS_KEY,
  ROOMS,
  setFamilyAccess,
  useExams,
  useFeedback,
  useHandIns,
  useNoticesFor,
  useStaff,
  useTimetable,
  useWork,
  WEEKDAYS,
  type Audience,
  type Weekday,
  type WorkItem,
} from '../lib/school';
import { DEMO_NOTHING_SENT, go, notify } from '../lib/notify';
import { useUid } from '../lib/preview';

const day = (iso: string) => formatDayMonth(jamaicaTime(iso, '12:00'));
const clock = (hhmm: string) => formatTime(jamaicaTime('2026-12-10', hhmm));

/* ------------------------------------------------------------------ */
/* Parent                                                               */
/* ------------------------------------------------------------------ */

export function ParentChildren() {
  const v = parentToday();
  return (
    <TabScreen role="parent" tab="children" title="Children" sub="Each school links a child to your account.">
      <List kind="people" label="Children">
        {v.children.map((c) => (
          <Row
            people
            lead={<Avatar initials={c.initials} />}
            title={c.firstName}
            sub={c.line}
            trail={
              <Chip tone={c.status.tone} small>
                {c.status.label}
              </Chip>
            }
            chevron
            href={c.id === AALIYAH ? '#/s/child-aaliyah' : '#/s/child-detail'}
          />
        ))}
      </List>
      <Button variant="secondary" block icon="verified" onClick={() => go('#/t/link-child')}>
        Link a Child
      </Button>
    </TabScreen>
  );
}

/** Aaliyah (primary school): progress in words and homework with Done or Help needed. */
export function ChildAaliyah() {
  const uid = useUid('aaliyah');
  const [answers, setAnswers] = useValue<Record<string, string>>('aaliyah.homework', {});
  const answer = (id: string, title: string, a: string) => {
    setAnswers({ ...answers, [id]: a });
    addLog({ kind: 'homework', title: `Aaliyah · ${title}`, sub: a });
    notify(a === 'Done' ? `Marked as done: ${title}.` : `Miss Johnson will see that Aaliyah needs help with ${title}. ${DEMO_NOTHING_SENT}`);
  };
  return (
    <SubScreen role="parent" tab="children" back={{ href: '#/s/parent-children', label: 'Children' }} title="Aaliyah Campbell" sub="Grade 4 · Demo Primary · Miss Johnson">
      <section aria-labelledby={`${uid}-progress`}>
        <h2 class="t-body t-strong sh-section-title" id={`${uid}-progress`}>
          Progress this term
        </h2>
        <List label="Progress by subject">
          {aaliyahProgress.map((p) => (
            <Row
              title={p.subject}
              sub={p.comment}
              trail={
                <Chip tone={p.level === 'Working well' ? 'ok' : 'warn'} small>
                  {p.level}
                </Chip>
              }
            />
          ))}
        </List>
      </section>
      <section aria-labelledby={`${uid}-hw`}>
        <h2 class="t-body t-strong sh-section-title" id={`${uid}-hw`}>
          Homework
        </h2>
        <div class="sh-stack">
          {aaliyahHomework.map((h) => (
            <div class="sh-card sh-card__body">
              <p class="t-body t-strong">{h.title}</p>
              <p class="t-sub">
                {h.subject} · due {day(h.due)}
              </p>
              {answers[h.id] ? (
                <p class="t-sub c-accent">{answers[h.id] === 'Done' ? 'Marked as done' : 'Help asked for'}</p>
              ) : (
                <div class="sh-actions">
                  <Button variant="primary" small onClick={() => answer(h.id, h.title, 'Done')}>
                    Done
                  </Button>
                  <Button variant="secondary" small onClick={() => answer(h.id, h.title, 'Help needed')}>
                    Help Needed
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </SubScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Student (Kemar, Form 10B)                                            */
/* ------------------------------------------------------------------ */

const NOW = '10:50';

export function StudentToday() {
  const next = thursday10B.find((l) => l.start > NOW) ?? null;
  const work = useWork();
  const handed = useHandIns().map((h) => h.workId);
  const due = work.filter((w) => !handed.includes(w.id));
  useStore((s) => s.values['settings.reminders.acct-student']);
  const soon = dueSoon('acct-student');
  const exam = useExams()[0];
  return (
    <TabScreen role="student" tab="today" eyebrow="THURSDAY 10 DECEMBER" title="Good morning, Kemar" sub="Form 10B · Demo High">
      <section class="sh-card sh-card__body">
        <p class="t-eyebrow">Next lesson</p>
        {next ? (
          <>
            <p class="t-title">{next.subject}</p>
            <p class="t-sub">
              Period {next.period} · {clock(next.start)} to {clock(next.end)} · {ROOMS[next.subject]}
            </p>
          </>
        ) : (
          <p class="t-sub">No more lessons today.</p>
        )}
      </section>
      <List kind="icons" label="Today">
        <Row
          lead={
            <span class="sh-icon-tile" aria-hidden="true">
              <Icon name="bus" size="row" />
            </span>
          }
          title="Bus 12 home at 3:15 pm"
          sub="From the school gate"
          chevron
          href="#/s/student-bus"
        />
        <Row
          lead={
            <span class="sh-icon-tile" aria-hidden="true">
              <Icon name="document" size="row" />
            </span>
          }
          title={due.length ? `${plural(due.length, 'piece')} of work to hand in` : 'All work handed in'}
          sub={soon.length ? `${plural(soon.length, 'deadline')} in the next few days · next ${due[0]!.title}, ${day(due[0]!.due)}` : due[0] ? `Next: ${due[0].title}, due ${day(due[0].due)}` : 'Nothing due'}
          chevron
          href="#/s/student-work"
        />
        {exam && (
          <Row
            lead={
              <span class="sh-icon-tile" aria-hidden="true">
                <Icon name="marks" size="row" />
              </span>
            }
            title={`Next exam: ${exam.title}`}
            sub={`${day(exam.date)} at ${exam.time} · ${exam.room}`}
            chevron
            href="#/t/exam-schedule"
          />
        )}
        <Row
          lead={
            <span class="sh-icon-tile" aria-hidden="true">
              <Icon name="calendar" size="row" />
            </span>
          }
          title="Form 10 field trip"
          sub="Tuesday 15 December"
          chevron
          href="#/t/calendar"
        />
      </List>
    </TabScreen>
  );
}

export function StudentTimetable() {
  const [d, setD] = useState<Weekday>('Thursday');
  const lessons = useTimetable('form-10b')[d];
  return (
    <TabScreen role="student" tab="timetable" title="Timetable" sub="Form 10B · lessons start at 8:00 am">
      <Segmented label="Day" value={d} onChange={setD} options={WEEKDAYS.map((w) => ({ value: w, label: w.slice(0, 3) }))} />
      <List label={`${d} lessons`} head={<h2 class="t-body t-strong sh-list__head">{d}</h2>}>
        {lessons.map((subject, i) => {
          const slot = thursday10B[i]!;
          return <Row title={subject} sub={`Period ${slot.period} · ${clock(slot.start)} to ${clock(slot.end)} · ${ROOMS[subject] ?? 'Room to be set'}`} />;
        })}
      </List>
    </TabScreen>
  );
}

export function StudentWork() {
  const work = useWork();
  const handed = useHandIns();
  useStore((st) => st.values['settings.reminders.acct-student']);
  const soon = dueSoon('acct-student').map((r) => r.id.replace('due-', ''));
  const [open, setOpen] = useState<WorkItem | null>(null);
  const [file, setFile] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const isIn = (id: string) => handed.some((h) => h.workId === id);
  return (
    <TabScreen role="student" tab="work" title="Work" sub="Homework, assignments and SBAs">
      <List label="Work">
        {work.map((w) => (
          <Row
            title={w.title}
            sub={`${w.kind} · ${w.subject} · due ${day(w.due)}`}
            trail={
              <Chip tone={isIn(w.id) ? 'ok' : soon.includes(w.id) ? 'danger' : 'warn'} small>
                {isIn(w.id) ? 'Handed in' : soon.includes(w.id) ? 'Due soon' : 'Not handed in'}
              </Chip>
            }
            chevron={!isIn(w.id)}
            onClick={
              isIn(w.id)
                ? undefined
                : () => {
                    setOpen(w);
                    setFile('');
                    setNote('');
                    setError(null);
                  }
            }
          />
        ))}
      </List>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? `Hand in: ${open.title}` : ''}>
        {open && (open.note || open.file) && (
          <div class="sh-card__body sh-sheet__intro">
            {open.note && <p class="t-body">{open.note}</p>}
            {open.file && <p class="t-sub">Attached by {open.by}: {open.file}</p>}
          </div>
        )}
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) {
              setError('Add a photo or file.');
              return;
            }
            handIn(open!, file);
            notify(`Handed in: ${open!.title}. ${open!.by} and your parent can see it. ${DEMO_NOTHING_SENT}`);
            setOpen(null);
          }}
        >
          <Field spec={{ id: 'work-file', label: 'Photo or file of your work', type: 'file' }} value={file} error={error} onInput={setFile} />
          <Field spec={{ id: 'work-note', label: 'Note for your teacher', type: 'textarea', optional: true }} value={note} onInput={setNote} />
          <Button variant="primary" block type="submit">
            Hand In
          </Button>
        </form>
      </Sheet>
    </TabScreen>
  );
}

export function StudentGrades() {
  const [open, setOpen] = useState<(typeof kemarSubjects)[number] | null>(null);
  const feedback = useFeedback();
  const [released] = useValue(REPORTS_KEY, false);
  return (
    <TabScreen role="student" tab="grades" title="Grades" sub="Your released marks, out of 100">
      {released && (
        <Button variant="secondary" block icon="marks" onClick={() => go('#/t/my-report')}>
          Open Your Report Card
        </Button>
      )}
      <List label="Subjects">
        {kemarSubjects.map((s) => {
          const last = s.marks.at(-1)!;
          const before = s.marks.at(-2)!;
          return (
            <Row
              title={s.name}
              sub={`${s.teacher} · ${last > before ? `up ${last - before}` : last < before ? `down ${before - last}` : 'same as last time'}`}
              trail={<span class="t-body t-strong t-num">{last}</span>}
              chevron
              onClick={() => setOpen(s)}
            />
          );
        })}
      </List>
      <List label="From your teachers" head={<h2 class="t-body t-strong sh-list__head">From your teachers</h2>}>
        {feedback.map((f) => (
          <Row title={`${f.subject} · ${f.by}`} sub={`${day(f.date)} · ${f.text}`} />
        ))}
      </List>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.name ?? ''}>
        <List label={`${open?.name ?? ''} marks`}>
          {open?.marks.map((m, i) => <Row title={ROUNDS[i]!} trail={<span class="t-body t-num">{m}</span>} />)}
        </List>
      </Sheet>
    </TabScreen>
  );
}

export function StudentBus() {
  return <ParentBus childId={KEMAR} tabs={STUDENT_TABS} selected="today" />;
}

/* ------------------------------------------------------------------ */
/* Teacher (Mr. Reid)                                                   */
/* ------------------------------------------------------------------ */

export function TeacherClasses() {
  const [view, setView] = useState<'today' | 'week' | 'form'>('today');
  const [d, setD] = useState<Weekday>('Thursday');
  const form = students.filter((x) => x.formId === 'form-10b').sort((x, y) => x.lastName.localeCompare(y.lastName));
  const register = useList<{ formId: string; marks: Record<string, string> }>('registers').find((r) => r.formId === 'form-10b');
  return (
    <TabScreen role="teacher" tab="classes" eyebrow="THURSDAY 10 DECEMBER" title="Classes" sub="Mathematics for 10A, 10B and 11B · form teacher of 10B">
      <Segmented
        label="Show"
        value={view}
        onChange={setView}
        options={[
          { value: 'today', label: 'Today' },
          { value: 'week', label: 'Week' },
          { value: 'form', label: 'Form 10B' },
        ]}
      />
      {view === 'today' && (
        <List kind="icons" label="Today’s lessons">
          {reidLessons.map((l) => (
            <Row
              lead={
                <span class="sh-icon-tile" aria-hidden="true">
                  <Icon name={l.subject === 'Morning register' ? 'register' : 'lesson'} size="row" />
                </span>
              }
              title={`${l.form} · ${l.subject}`}
              sub={`${l.period} · ${l.time} · ${l.subject === 'Morning register' ? 'Form room, Room 14' : ROOMS.Mathematics}`}
              chevron
              href={l.subject === 'Morning register' ? '#/s/teacher-register' : l.form === '10A' ? '#/s/teacher-marks' : '#/t/lesson-plans'}
            />
          ))}
        </List>
      )}
      {view === 'week' && (
        <>
          <Segmented label="Day" value={d} onChange={setD} options={WEEKDAYS.map((w) => ({ value: w, label: w.slice(0, 3) }))} />
          <List label={`${d} teaching`} head={<h2 class="t-body t-strong sh-list__head">{d}</h2>}>
            <Row title="10B · Morning register" sub={`Form time · 7:45 am · Room 14`} />
            {REID_WEEK[d].map((l) => {
              const slot = thursday10B[l.index]!;
              return <Row title={`${l.form} · Mathematics`} sub={`Period ${slot.period} · ${clock(slot.start)} to ${clock(slot.end)} · ${ROOMS.Mathematics}`} />;
            })}
          </List>
        </>
      )}
      {view === 'form' && (
        <List kind="people" label="Form 10B students" head={<h2 class="t-body t-strong sh-list__head">{`Form 10B · ${plural(form.length, 'student')}`}</h2>}>
          {form.map((x) => {
            const m = register?.marks[x.id];
            return (
              <Row
                people
                lead={<Avatar initials={initials(`${x.firstName} ${x.lastName}`)} small />}
                title={`${x.firstName} ${x.lastName}`}
                sub={m === 'L' ? 'Late today' : m === 'A' ? 'Absent today' : 'Attendance, marks and feedback'}
                chevron
                href={`#/p/${x.id}`}
              />
            );
          })}
        </List>
      )}
      <List label="Tools" head={<h2 class="t-body t-strong sh-list__head">For your classes</h2>}>
        <Row title="Set homework" sub="Homework, assignments and SBA deadlines" chevron href="#/t/set-work" />
        <Row title="Upload notes" sub="Notes, worksheets and resources" chevron href="#/t/upload-notes" />
        <Row title="Class announcement" sub="Announcements and reminders" chevron href="#/t/announce" />
        <Row title="Exam management" chevron href="#/t/exams" />
        <Row title="Lesson plans" chevron href="#/t/lesson-plans" />
        <Row title="Class analytics" chevron href="#/t/analytics" />
      </List>
    </TabScreen>
  );
}

export function TeacherMarks() {
  const [marks, setMarks] = useValue<Record<string, string>>('marks.10A', Object.fromEntries(gradebook10A.map(([f, l, m]) => [`${f} ${l}`, String(m)])));
  const [released, setReleased] = useValue('marks.10A.released', false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fields: FieldSpec[] = gradebook10A.map(([f, l]) => ({
    id: `${f} ${l}`,
    label: `${f} ${l}`,
    type: 'number',
    check: (v) => (/^\d{1,3}$/.test(v) && Number(v) <= 100 ? null : 'Enter a mark from 0 to 100.'),
  }));
  const nums = Object.values(marks).map(Number);
  const avg = Math.round(nums.reduce((n, m) => n + m, 0) / nums.length);
  const check = () => {
    const e = validate(fields, marks);
    setErrors(e);
    return Object.keys(e).length === 0;
  };
  return (
    <TabScreen role="teacher" tab="marks" title="Marks" sub="10A Mathematics · December test · out of 100">
      <section class="sh-card sh-card__body">
        <p class="t-eyebrow">Class average</p>
        <p class="t-title t-num">{avg}%</p>
        <p class="t-sub">{released ? 'Released to students and families' : 'Not released yet. Only you can see these marks.'}</p>
      </section>
      <form
        class="sh-card sh-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!check()) return;
          addLog({ kind: 'marks', title: '10A Mathematics marks saved', sub: `Average ${avg}%` });
          notify('Marks saved.');
        }}
      >
        {fields.map((f) => (
          <Field spec={f} value={marks[f.id] ?? ''} error={errors[f.id]} onInput={(v) => setMarks({ ...marks, [f.id]: v })} />
        ))}
        <Button variant="secondary" block type="submit">
          Save Marks
        </Button>
      </form>
      <Button
        variant="primary"
        block
        disabled={released}
        onClick={() => {
          if (!check()) return;
          setReleased(true);
          addLog({ kind: 'marks', title: '10A Mathematics marks released', sub: `${plural(fields.length, 'student')}` });
          notify(`Marks released. Students and families can see them. ${DEMO_NOTHING_SENT}`);
        }}
      >
        {released ? 'Marks Released' : 'Release Marks'}
      </Button>
    </TabScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Admin (Mrs. Chambers, Demo High)                                     */
/* ------------------------------------------------------------------ */

const STAFF_ROLES = ['Teacher', 'Form teacher', 'Head of department', 'Dean of discipline', 'Guidance counsellor', 'Bursar', 'Office staff', 'Bus driver'];

export function AdminPeople() {
  const [verified, setVerified] = useValue<string[]>('admin.verified', []);
  const [open, setOpen] = useState<(typeof guardianVerifications)[number] | null>(null);
  const staff = useStaff();
  const addedStudents = useList<{ name: string; form: string }>('people.students');
  const codes = useList<{ studentName: string; code: string }>('linkcodes');
  const [andrea] = useValue('access.Andrea Campbell', true);
  const [person, setPerson] = useState<(typeof staff)[number] | null>(null);
  const [newRole, setNewRole] = useState('');
  const [adding, setAdding] = useState<'staff' | 'student' | null>(null);
  const [formSheet, setFormSheet] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const school = schools[0]!;
  const schoolForms = forms.filter((f) => f.schoolId === school.id);
  const addFields: FieldSpec[] =
    adding === 'staff'
      ? [
          { id: 'name', label: 'Name', type: 'text', placeholder: 'For example: Ms. Grant' },
          { id: 'role', label: 'Role or subject', type: 'select', options: [...Object.keys(ROOMS), ...STAFF_ROLES] },
        ]
      : [
          { id: 'name', label: 'Full name', type: 'text' },
          { id: 'form', label: 'Form', type: 'select', options: schoolForms.map((f) => f.name) },
        ];
  const active = staff.filter((p) => p.active).length;
  return (
    <TabScreen role="admin" tab="people" title="People" sub={`${school.name} · ${plural(active, 'staff member')}`}>
      {guardianVerifications.some((g) => !verified.includes(g.guardian)) && (
        <List label="To verify" head={<h2 class="t-body t-strong sh-list__head">To verify</h2>}>
          {guardianVerifications
            .filter((g) => !verified.includes(g.guardian))
            .map((g) => (
              <Row title={g.guardian} sub={`Asks to be a guardian of ${g.student}`} trail={<Chip tone="warn" small>Waiting</Chip>} chevron onClick={() => setOpen(g)} />
            ))}
        </List>
      )}
      <div class="sh-actions">
        <Button variant="secondary" onClick={() => { setAdding('staff'); setV({}); setErrors({}); }}>
          Add Staff
        </Button>
        <Button variant="secondary" onClick={() => { setAdding('student'); setV({}); setErrors({}); }}>
          Add Student
        </Button>
      </div>
      <List kind="people" label="Staff" head={<h2 class="t-body t-strong sh-list__head">Staff</h2>}>
        {staff.map((p) => (
          <Row
            people
            lead={<Avatar initials={initials(p.name.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+/, ''))} small />}
            title={p.name}
            sub={p.active ? p.role : `${p.role} · cannot sign in`}
            trail={p.active ? undefined : <Chip tone="neutral" small>Off</Chip>}
            chevron={!p.role.startsWith('Principal')}
            onClick={p.role.startsWith('Principal') ? undefined : () => { setPerson(p); setNewRole(''); }}
          />
        ))}
      </List>
      <List label="Forms" head={<h2 class="t-body t-strong sh-list__head">Students by form</h2>}>
        {schoolForms.map((f) => {
          const extra = addedStudents.filter((x) => x.form === f.name).length;
          return (
            <Row
              title={`Form ${f.name}`}
              sub={f.id === 'form-10b' ? 'Open a student’s record' : undefined}
              trail={<span class="t-sub c-ink-2 t-num">{plural(f.size + extra, 'student')}</span>}
              chevron={f.id === 'form-10b'}
              onClick={f.id === 'form-10b' ? () => setFormSheet(true) : undefined}
            />
          );
        })}
      </List>
      {addedStudents.length > 0 && (
        <List label="Added this visit" head={<h2 class="t-body t-strong sh-list__head">Students added this visit</h2>}>
          {addedStudents.map((x) => (
            <Row title={x.name} sub={`Form ${x.form} · no family linked yet`} />
          ))}
        </List>
      )}
      <List label="Family access" head={<h2 class="t-body t-strong sh-list__head">Family access</h2>}>
        <Row
          title="Andrea Campbell"
          sub="Parent of Kemar (10B) · linked"
          trail={<Chip tone={andrea ? 'ok' : 'warn'} small>{andrea ? 'Access on' : 'Paused'}</Chip>}
          action
          onClick={() => {
            setFamilyAccess('Andrea Campbell', 'Kemar Campbell', !andrea);
            notify(andrea ? `Access paused for Andrea Campbell. In the full app this stops her access at once; in the demo her screens stay as they are. ${DEMO_NOTHING_SENT}` : `Access restored for Andrea Campbell. ${DEMO_NOTHING_SENT}`);
          }}
        />
        {codes.map((c) => (
          <Row title={`Link code for ${c.studentName}`} sub="Give it to the family in person. It works once." trail={<span class="t-body t-strong t-num">{c.code}</span>} />
        ))}
      </List>
      <Button
        variant="secondary"
        block
        icon="verified"
        onClick={() => {
          const code = makeLinkCode('a Form 10B student');
          notify(`Link code ${code} made. A family types it in Link a Child.`);
        }}
      >
        Make a Link Code
      </Button>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title="Verify a guardian">
        <div class="sh-card__body sh-sheet__intro">
          <p class="t-body">
            {open?.guardian} asks to be a guardian of {open?.student}.
          </p>
          <p class="t-sub">Check their identity in person before you approve. Approving lets them see this child’s attendance, marks and bus.</p>
        </div>
        <div class="sh-actions">
          <Button
            variant="secondary"
            onClick={() => {
              addLog({ kind: 'verify', title: `Declined: ${open!.guardian}`, sub: open!.student });
              setVerified([...verified, open!.guardian]);
              notify(`Declined. ${open!.guardian} is not linked.`);
              setOpen(null);
            }}
          >
            Decline
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              addLog({ kind: 'verify', title: `Approved: ${open!.guardian}`, sub: open!.student });
              setVerified([...verified, open!.guardian]);
              notify(`Approved. ${open!.guardian} is now linked to ${open!.student}.`);
              setOpen(null);
            }}
          >
            Approve
          </Button>
        </div>
      </Sheet>
      <Sheet open={person !== null} onClose={() => setPerson(null)} title={person?.name ?? ''}>
        <div class="sh-card__body sh-sheet__intro">
          <p class="t-body">{person?.role}</p>
          <p class="t-sub">{person?.active ? 'Can sign in.' : 'Cannot sign in. Their records are kept.'}</p>
        </div>
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!newRole) return;
            changeStaff(person!.name, { role: newRole });
            notify(`${person!.name} is now ${newRole.toLowerCase()}.`);
            setPerson(null);
          }}
        >
          <Field spec={{ id: 'staff-role', label: 'Change role', type: 'select', options: [...Object.keys(ROOMS), ...STAFF_ROLES] }} value={newRole} onInput={setNewRole} />
          <Button variant="primary" block type="submit" disabled={!newRole}>
            Save Role
          </Button>
        </form>
        <Button
          variant="secondary"
          block
          onClick={() => {
            changeStaff(person!.name, { active: !person!.active });
            notify(person!.active ? `${person!.name} can no longer sign in.` : `${person!.name} can sign in again.`);
            setPerson(null);
          }}
        >
          {person?.active ? 'Switch Off Account' : 'Switch Account Back On'}
        </Button>
      </Sheet>
      <Sheet open={adding !== null} onClose={() => setAdding(null)} title={adding === 'staff' ? 'Add a member of staff' : 'Add a student'}>
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const errs = validate(addFields, v);
            setErrors(errs);
            if (Object.keys(errs).length) return;
            if (adding === 'staff') {
              pushItem('staff.added', { name: v.name!.trim(), role: v.role!, active: true });
              addLog({ kind: 'people', title: `Staff added: ${v.name!.trim()}`, sub: v.role! });
              notify(`${v.name!.trim()} added. In the full app they get an invitation to sign in. ${DEMO_NOTHING_SENT}`);
            } else {
              pushItem('people.students', { name: v.name!.trim(), form: v.form! });
              addLog({ kind: 'people', title: `Student added: ${v.name!.trim()}`, sub: `Form ${v.form}` });
              notify(`${v.name!.trim()} added to Form ${v.form}. Make a link code so a parent can connect.`);
            }
            setAdding(null);
          }}
        >
          {addFields.map((f) => (
            <Field spec={f} value={v[f.id] ?? ''} error={errors[f.id]} onInput={(x) => setV({ ...v, [f.id]: x })} />
          ))}
          <Button variant="primary" block type="submit">
            {adding === 'staff' ? 'Add Staff' : 'Add Student'}
          </Button>
        </form>
      </Sheet>
      <Sheet open={formSheet} onClose={() => setFormSheet(false)} title="Form 10B">
        <List kind="people" label="Form 10B students">
          {students
            .filter((x) => x.formId === 'form-10b')
            .map((x) => (
              <Row people lead={<Avatar initials={initials(`${x.firstName} ${x.lastName}`)} small />} title={`${x.firstName} ${x.lastName}`} chevron href={`#/p/${x.id}`} />
            ))}
        </List>
      </Sheet>
    </TabScreen>
  );
}

/** Jamaica's 14 parishes, for the stop form. */
const PARISHES = ['Kingston', 'St. Andrew', 'St. Thomas', 'Portland', 'St. Mary', 'St. Ann', 'Trelawny', 'St. James', 'Hanover', 'Westmoreland', 'St. Elizabeth', 'Manchester', 'Clarendon', 'St. Catherine'];
const DRIVERS = ['Mr. Whyte', 'Mr. Daley', 'Mrs. Ricketts'];

interface AddedBus {
  id: string;
  label: string;
  routeName: string;
  driver: string;
}
interface AddedStop {
  busId: string;
  name: string;
  parish: string;
  time: string;
}

export function AdminTransport() {
  const a = adminToday();
  const school = schools[0]!;
  const schoolBuses = buses.filter((b) => b.schoolId === school.id);
  const added = useList<AddedBus>('transport.buses');
  const stops = useList<AddedStop>('transport.stops');
  const drivers = useList<{ busId: string; driver: string }>('transport.drivers');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<'bus' | 'stop' | 'driver' | null>(null);
  const [v, setV] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const all = [
    ...schoolBuses.map((b) => ({ id: b.id, label: b.label, routeName: b.routeName, driver: b.id === 'bus-12' ? 'Mr. Whyte' : 'Mr. Daley', base: b })),
    ...[...added].reverse().map((b) => ({ ...b, base: null })),
  ].map((b) => ({ ...b, driver: drivers.find((d) => d.busId === b.id)?.driver ?? b.driver }));
  const bus = all.find((b) => b.id === open);
  const busStops = (id: string) => stops.filter((x) => x.busId === id).reverse();
  const outside = (id: string) => busStops(id).filter((x) => x.parish !== school.parish);
  const fields: FieldSpec[] =
    adding === 'bus'
      ? [
          { id: 'label', label: 'Bus name', type: 'text', placeholder: 'For example: Bus 14' },
          { id: 'route', label: 'Route name', type: 'text', placeholder: 'For example: Route 4' },
          { id: 'driver', label: 'Driver', type: 'select', options: DRIVERS },
        ]
      : adding === 'stop'
        ? [
            { id: 'name', label: 'Stop name', type: 'text' },
            { id: 'parish', label: 'Parish', type: 'select', options: PARISHES },
            { id: 'time', label: 'Morning time', type: 'time' },
          ]
        : [{ id: 'driver', label: 'Driver', type: 'select', options: DRIVERS }];
  const start = (k: 'bus' | 'stop' | 'driver') => {
    setAdding(k);
    setV({});
    setErrors({});
  };
  return (
    <TabScreen role="admin" tab="transport" title="Transport" sub={`${a.buses.value} buses on time this morning`}>
      <List kind="icons" label="Buses" head={<h2 class="t-body t-strong sh-list__head">Buses</h2>}>
        {all.map((b) => {
          const due = b.base?.morningStops.at(-1)!.time;
          const bad = outside(b.id).length;
          return (
            <Row
              lead={
                <span class={bad ? 'sh-icon-tile sh-icon-tile--warn' : 'sh-icon-tile'} aria-hidden="true">
                  <Icon name="bus" size="row" />
                </span>
              }
              title={`${b.label} · ${b.routeName}`}
              sub={`${b.driver} · ${b.base ? (b.base.arrivedSchoolAt ? `Arrived ${clock(b.base.arrivedSchoolAt)}, due ${clock(due!)}` : 'Not arrived') : bad ? 'A stop is outside St. Andrew' : plural(busStops(b.id).length, 'stop')}`}
              chevron
              onClick={() => setOpen(b.id)}
            />
          );
        })}
      </List>
      <Button variant="secondary" block icon="bus" onClick={() => start('bus')}>
        Add a Bus
      </Button>
      <List label="Route checks" head={<h2 class="t-body t-strong sh-list__head">Route checks</h2>}>
        {routeChecks.map((r) => (
          <Row
            title={`${r.routeName} needs a parish check`}
            sub={`${r.stopParishes.filter((p) => p !== r.schoolParish).length} stop outside ${r.schoolParish}. Parents see no bus on this route until it passes.`}
            trail={<Chip tone="warn" small>Check</Chip>}
          />
        ))}
        {all
          .filter((b) => outside(b.id).length)
          .map((b) => (
            <Row title={`${b.routeName} needs a parish check`} sub={`${plural(outside(b.id).length, 'stop')} outside ${school.parish}. Parents see no bus on this route until it passes.`} trail={<Chip tone="warn" small>Check</Chip>} />
          ))}
      </List>
      <Sheet open={open !== null && adding === null} onClose={() => setOpen(null)} title={bus ? `${bus.label} · ${bus.routeName}` : ''}>
        <p class="t-sub">Driver: {bus?.driver}</p>
        <List label="Stops">
          {bus?.base?.morningStops.map((x) => <Row title={x.name} sub={x.parish} trail={<span class="t-sub t-num">{clock(x.time)}</span>} />)}
          {bus &&
            busStops(bus.id).map((x) => (
              <Row title={x.name} sub={x.parish === school.parish ? `${x.parish} · added this visit` : `${x.parish} · outside ${school.parish}`} trail={<span class="t-sub t-num">{clock(x.time)}</span>} />
            ))}
        </List>
        {bus?.base && <p class="t-sub">Bus home leaves at {clock(bus.base.homeLeaves)}.</p>}
        <div class="sh-actions">
          <Button variant="secondary" icon="people" onClick={() => start('driver')}>
            Change Driver
          </Button>
          <Button variant="secondary" icon="place" onClick={() => start('stop')}>
            Add a Stop
          </Button>
        </div>
      </Sheet>
      <Sheet open={adding !== null} onClose={() => setAdding(null)} title={adding === 'bus' ? 'Add a bus' : adding === 'stop' ? `Add a stop to ${bus?.label ?? ''}` : `Driver for ${bus?.label ?? ''}`}>
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const errs = validate(fields, v);
            setErrors(errs);
            if (Object.keys(errs).length) return;
            if (adding === 'bus') {
              const id = `bus-new-${added.length + 1}`;
              pushItem<AddedBus>('transport.buses', { id, label: v.label!.trim(), routeName: v.route!.trim(), driver: v.driver! });
              addLog({ kind: 'transport', title: `Bus added: ${v.label!.trim()}`, sub: `${v.route!.trim()} · ${v.driver}` });
              notify(`${v.label!.trim()} added. Add its stops next. Parents see it once every stop passes the parish check.`);
              setOpen(id);
            } else if (adding === 'stop') {
              pushItem<AddedStop>('transport.stops', { busId: open!, name: v.name!.trim(), parish: v.parish!, time: v.time! });
              addLog({ kind: 'transport', title: `Stop added: ${v.name!.trim()}`, sub: `${bus!.label} · ${v.parish}` });
              notify(v.parish === school.parish ? `Stop added to ${bus!.label}.` : `Stop added. It is in ${v.parish}, outside ${school.parish}, so parents will not see ${bus!.label} until the route passes the parish check.`);
            } else {
              pushItem('transport.drivers', { busId: open!, driver: v.driver! });
              addLog({ kind: 'transport', title: `Driver changed: ${bus!.label}`, sub: v.driver! });
              notify(`${v.driver} now drives ${bus!.label}.`);
            }
            setAdding(null);
          }}
        >
          {fields.map((f) => (
            <Field spec={f} value={v[f.id] ?? ''} error={errors[f.id]} onInput={(x) => setV({ ...v, [f.id]: x })} />
          ))}
          <Button variant="primary" block type="submit">
            {adding === 'bus' ? 'Add Bus' : adding === 'stop' ? 'Add Stop' : 'Save Driver'}
          </Button>
        </form>
      </Sheet>
    </TabScreen>
  );
}

const NOTICE_FIELDS: FieldSpec[] = [
  { id: 'title', label: 'Title', type: 'text' },
  { id: 'body', label: 'Notice', type: 'textarea' },
  { id: 'to', label: 'Who it is for', type: 'select', options: ['Everyone at Demo High', 'Parents only', 'Staff only', 'Form 10B families'] },
];
const AUDIENCE_OF: Record<string, Audience> = {
  'Everyone at Demo High': 'school',
  'Parents only': 'parents',
  'Staff only': 'staff',
  'Form 10B families': 'form:form-10b',
};

export function AdminNotices() {
  const [v, setV] = useState<Record<string, string>>({ title: '', body: '', to: '' });
  const [urgent, setUrgent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState(false);
  const all = useNoticesFor('acct-admin', ['school-demo-high']);
  const check = () => {
    const e = validate(NOTICE_FIELDS, v);
    setErrors(e);
    return Object.keys(e).length === 0;
  };
  return (
    <TabScreen role="admin" tab="notices" title="Notices" sub="Non-urgent notices wait until 6:30 am. Urgent ones go straight away.">
      <form
        class="sh-card sh-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (check()) setPreview(true);
        }}
      >
        {NOTICE_FIELDS.map((f) => (
          <Field spec={f} value={v[f.id] ?? ''} error={errors[f.id]} onInput={(x) => setV({ ...v, [f.id]: x })} />
        ))}
        <SwitchRow title="Urgent" sub="Sends now, even in quiet hours" checked={urgent} onChange={setUrgent} />
        <Button variant="primary" block type="submit">
          Preview Notice
        </Button>
      </form>
      <List label="Notices" head={<h2 class="t-body t-strong sh-list__head">Notices</h2>}>
        {all.map((n) => (
          <Row title={n.title} sub={`${day(n.date)} · ${n.by} · for ${audienceLabel(n.audience).toLowerCase()} · ${n.body}`} trail={n.urgent ? <Chip tone="danger" small>Urgent</Chip> : undefined} />
        ))}
      </List>
      <Sheet open={preview} onClose={() => setPreview(false)} title="Check the notice">
        <div class="sh-card sh-card__body sh-sheet__intro">
          {urgent && <Chip tone="danger" small>Urgent</Chip>}
          <p class="t-body t-strong">{v.title}</p>
          <p class="t-body">{v.body}</p>
          <p class="t-sub">For: {v.to}</p>
        </div>
        <div class="sh-actions">
          <Button variant="secondary" onClick={() => setPreview(false)}>
            Edit
          </Button>
          <Button
            variant="primary"
            icon="send"
            onClick={() => {
              postNotice({ audience: AUDIENCE_OF[v.to!]!, title: v.title!.trim(), body: v.body!.trim(), urgent });
              notify(`Notice saved for ${v.to!.toLowerCase()}. They see it in the app. ${DEMO_NOTHING_SENT}`);
              setPreview(false);
              setV({ title: '', body: '', to: '' });
              setUrgent(false);
            }}
          >
            Send Notice
          </Button>
        </div>
      </Sheet>
    </TabScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Driver (Mr. Whyte, Bus 12)                                           */
/* ------------------------------------------------------------------ */

type RunState = 'ready' | 'running' | 'done';

export function DriverRun() {
  const bus = buses.find((b) => b.id === 'bus-12')!;
  const [state, setState] = useValue<RunState>('driver.state', 'ready');
  const [aboard, setAboard] = useValue<string[]>('driver.aboard', []);
  const [delay, setDelay] = useState(false);
  const [minutes, setMinutes] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const total = Object.values(bus12Riders).flat().length;
  const delayFields: FieldSpec[] = [
    { id: 'minutes', label: 'How late', type: 'select', options: ['5 minutes', '10 minutes', '15 minutes', '20 minutes or more'] },
    { id: 'reason', label: 'Why', type: 'select', options: ['Traffic', 'Road works', 'Breakdown', 'Weather', 'Other'] },
  ];
  return (
    <>
      <Screen tabs={false}>
        <ScreenTitle
          eyebrow="THURSDAY 10 DECEMBER · MORNING RUN"
          title={bus.label}
          sub={`${bus.routeName} · ${plural(bus.morningStops.length - 1, 'stop')} · ${plural(total, 'child', 'children')}`}
          aside={
            <>
              <NotifyBell role="driver" />
              <MyAvatar initials="W" name="Mr. Whyte" onClick={() => go('#/s/driver-settings')} />
            </>
          }
        />
        <div class="sh-stack sh-section">
          {state === 'ready' && (
            <section class="sh-card sh-card__body">
              <p class="t-body">Start the run when you leave the depot. Families on this route then see the bus on their map.</p>
              <Button
                variant="primary"
                block
                icon="bus"
                onClick={() => {
                  setState('running');
                  addLog({ kind: 'run', title: 'Morning run started', sub: bus.label });
                  notify('Run started. In the demo the bus position on the map is simulated.');
                }}
              >
                Start School Run
              </Button>
            </section>
          )}
          {state !== 'ready' &&
            bus.morningStops.slice(0, -1).map((s) => (
              <List label={s.name} head={<h2 class="t-body t-strong sh-list__head">{`${s.name} · ${clock(s.time)}`}</h2>}>
                {(bus12Riders[s.id] ?? []).map((name) => (
                  <SwitchRow
                    listItem
                    title={name}
                    sub={aboard.includes(name) ? 'On the bus' : 'Not on yet'}
                    checked={aboard.includes(name)}
                    onChange={(on) => {
                      const next = on ? [...aboard, name] : aboard.filter((x) => x !== name);
                      setAboard(next);
                      if (!on) return;
                      recordBoarding(name, s.name, clock(s.time));
                      // Everyone at the stop before Kemar's is on: the bus is on its way to his stop.
                      const after = bus.morningStops[bus.morningStops.indexOf(s) + 1];
                      const riders = bus12Riders[s.id] ?? [];
                      if (after && (bus12Riders[after.id] ?? []).includes('Kemar') && riders.every((r) => next.includes(r)) && !getValue('driver.approachTold', false)) {
                        setValue('driver.approachTold', true);
                        busApproaching(after.name, clock(after.time));
                      }
                    }}
                  />
                ))}
              </List>
            ))}
          {state === 'running' && (
            <>
              <p class="t-sub" aria-live="polite">
                {aboard.length} of {total} on the bus
              </p>
              <div class="sh-actions">
                <Button variant="secondary" icon="time" onClick={() => setDelay(true)}>
                  Report Delay
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    setState('done');
                    addLog({ kind: 'run', title: 'Morning run ended', sub: `${aboard.length} of ${total} children on board` });
                    recordArrival(aboard, clock(bus.arrivedSchoolAt ?? bus.morningStops.at(-1)!.time));
                    notify(`Run ended at school. ${aboard.length} of ${total} children on board.`);
                  }}
                >
                  End Run
                </Button>
              </div>
            </>
          )}
          {state === 'done' && (
            <section class="sh-card sh-card__body">
              <p class="t-body t-strong">Run finished</p>
              <p class="t-sub">
                {aboard.length} of {total} children were on board. The afternoon run leaves at {clock(bus.homeLeaves)}.
              </p>
              <Button
                variant="secondary"
                block
                onClick={() => {
                  setState('ready');
                  setAboard([]);
                  setValue('driver.approachTold', false);
                }}
              >
                Start Again
              </Button>
            </section>
          )}
        </div>
      </Screen>
      <Sheet open={delay} onClose={() => setDelay(false)} title="Report a delay">
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const err = validate(delayFields, { minutes, reason });
            setErrors(err);
            if (Object.keys(err).length) return;
            addLog({ kind: 'run', title: `Delay reported: ${minutes}`, sub: reason });
            reportBusDelay(minutes, reason);
            notify(`Delay reported: ${minutes}, ${reason.toLowerCase()}. Families on Bus 12 and the school are told in the app. ${DEMO_NOTHING_SENT}`);
            setDelay(false);
          }}
        >
          <Field spec={delayFields[0]!} value={minutes} error={errors.minutes} onInput={setMinutes} />
          <Field spec={delayFields[1]!} value={reason} error={errors.reason} onInput={setReason} />
          <Button variant="primary" block type="submit">
            Report Delay
          </Button>
        </form>
      </Sheet>
    </>
  );
}

