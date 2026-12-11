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
import { SubScreen, TabScreen } from './common';
import { buses, guardianVerifications, KEMAR, AALIYAH, kemarSubjects, ROUNDS, routeChecks, schools, forms, thursday10B } from '../lib/demo/data';
import { aaliyahHomework, aaliyahProgress, bus12Riders, gradebook10A, notices as schoolNotices, reidLessons, staff, studentWork, week10B } from '../lib/demo/more';
import { formatDayMonth, formatTime, initials, jamaicaTime, plural } from '../lib/format';
import { adminToday, parentToday } from '../lib/views';
import { addLog, useStore, useValue } from '../lib/store';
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
  const handed = useStore((s) => s.log.filter((e) => e.kind === 'handin').map((e) => e.title));
  const due = studentWork.filter((w) => !handed.includes(w.title));
  return (
    <TabScreen role="student" tab="today" eyebrow="THURSDAY 10 DECEMBER" title="Good morning, Kemar" sub="Form 10B · Demo High">
      <section class="sh-card sh-card__body">
        <p class="t-eyebrow">Next lesson</p>
        {next ? (
          <>
            <p class="t-title">{next.subject}</p>
            <p class="t-sub">
              Period {next.period} · {clock(next.start)} to {clock(next.end)}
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
          sub={due[0] ? `Next: ${due[0].title}, due ${day(due[0].due)}` : 'Nothing due'}
          chevron
          href="#/s/student-work"
        />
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

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;

export function StudentTimetable() {
  const [d, setD] = useState<(typeof WEEK)[number]>('Thursday');
  const lessons = week10B[d]!;
  return (
    <TabScreen role="student" tab="timetable" title="Timetable" sub="Form 10B · lessons start at 8:00 am">
      <Segmented label="Day" value={d} onChange={setD} options={WEEK.map((w) => ({ value: w, label: w.slice(0, 3) }))} />
      <List label={`${d} lessons`} head={<h2 class="t-body t-strong sh-list__head">{d}</h2>}>
        {lessons.map((subject, i) => {
          const slot = thursday10B[i]!;
          return <Row title={subject} sub={`Period ${slot.period} · ${clock(slot.start)} to ${clock(slot.end)}`} />;
        })}
      </List>
    </TabScreen>
  );
}

export function StudentWork() {
  const handed = useStore((s) => s.log.filter((e) => e.kind === 'handin'));
  const [open, setOpen] = useState<(typeof studentWork)[number] | null>(null);
  const [file, setFile] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const isIn = (t: string) => handed.some((h) => h.title === t);
  return (
    <TabScreen role="student" tab="work" title="Work" sub="Homework, assignments and SBAs">
      <List label="Work">
        {studentWork.map((w) => (
          <Row
            title={w.title}
            sub={`${w.kind} · ${w.subject} · due ${day(w.due)}`}
            trail={
              <Chip tone={isIn(w.title) ? 'ok' : 'warn'} small>
                {isIn(w.title) ? 'Handed in' : 'Not handed in'}
              </Chip>
            }
            chevron={!isIn(w.title)}
            onClick={
              isIn(w.title)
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
        <form
          class="sh-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) {
              setError('Add a photo or file.');
              return;
            }
            addLog({ kind: 'handin', title: open!.title, sub: file });
            notify(`Handed in: ${open!.title}. ${DEMO_NOTHING_SENT}`);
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
  return (
    <TabScreen role="student" tab="grades" title="Grades" sub="Your released marks, out of 100">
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
  return (
    <TabScreen role="teacher" tab="classes" eyebrow="THURSDAY 10 DECEMBER" title="Classes" sub="Your lessons today">
      <List kind="icons" label="Today’s lessons">
        {reidLessons.map((l) => (
          <Row
            lead={
              <span class="sh-icon-tile" aria-hidden="true">
                <Icon name={l.subject === 'Morning register' ? 'register' : 'lesson'} size="row" />
              </span>
            }
            title={`${l.form} · ${l.subject}`}
            sub={`${l.period} · ${l.time}`}
            chevron
            href={l.subject === 'Morning register' ? '#/s/teacher-register' : l.form === '10A' ? '#/s/teacher-marks' : '#/t/lesson-plans'}
          />
        ))}
      </List>
      <List label="Tools" head={<h2 class="t-body t-strong sh-list__head">For your classes</h2>}>
        <Row title="Lesson plans" chevron href="#/t/lesson-plans" />
        <Row title="Curriculum tracker" chevron href="#/t/curriculum" />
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

export function AdminPeople() {
  const [verified, setVerified] = useValue<string[]>('admin.verified', []);
  const [open, setOpen] = useState<(typeof guardianVerifications)[number] | null>(null);
  const school = schools[0]!;
  const schoolForms = forms.filter((f) => f.schoolId === school.id);
  return (
    <TabScreen role="admin" tab="people" title="People" sub={`${school.name} · ${plural(staff.length, 'staff member')}`}>
      {guardianVerifications.some((g) => !verified.includes(g.guardian)) && (
        <List label="To verify" head={<h2 class="t-body t-strong sh-list__head">To verify</h2>}>
          {guardianVerifications
            .filter((g) => !verified.includes(g.guardian))
            .map((g) => (
              <Row title={g.guardian} sub={`Asks to be a guardian of ${g.student}`} trail={<Chip tone="warn" small>Waiting</Chip>} chevron onClick={() => setOpen(g)} />
            ))}
        </List>
      )}
      <List kind="people" label="Staff" head={<h2 class="t-body t-strong sh-list__head">Staff</h2>}>
        {staff.map((p) => (
          <Row people lead={<Avatar initials={initials(p.name.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+/, ''))} small />} title={p.name} sub={p.role} />
        ))}
      </List>
      <List label="Forms" head={<h2 class="t-body t-strong sh-list__head">Students by form</h2>}>
        {schoolForms.map((f) => (
          <Row title={`Form ${f.name}`} trail={<span class="t-sub c-ink-2 t-num">{plural(f.size, 'student')}</span>} />
        ))}
      </List>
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
    </TabScreen>
  );
}

export function AdminTransport() {
  const a = adminToday();
  const schoolBuses = buses.filter((b) => b.schoolId === schools[0]!.id);
  const [open, setOpen] = useState<(typeof schoolBuses)[number] | null>(null);
  return (
    <TabScreen role="admin" tab="transport" title="Transport" sub={`${a.buses.value} buses on time this morning`}>
      <List kind="icons" label="Buses" head={<h2 class="t-body t-strong sh-list__head">Buses</h2>}>
        {schoolBuses.map((b) => {
          const due = b.morningStops.at(-1)!.time;
          return (
            <Row
              lead={
                <span class="sh-icon-tile" aria-hidden="true">
                  <Icon name="bus" size="row" />
                </span>
              }
              title={`${b.label} · ${b.routeName}`}
              sub={b.arrivedSchoolAt ? `Arrived ${clock(b.arrivedSchoolAt)}, due ${clock(due)}` : 'Not arrived'}
              chevron
              onClick={() => setOpen(b)}
            />
          );
        })}
      </List>
      <List label="Route checks" head={<h2 class="t-body t-strong sh-list__head">Route checks</h2>}>
        {routeChecks.map((r) => (
          <Row
            title={`${r.routeName} needs a parish check`}
            sub={`${r.stopParishes.filter((p) => p !== r.schoolParish).length} stop outside ${r.schoolParish}. Parents see no bus on this route until it passes.`}
            trail={<Chip tone="warn" small>Check</Chip>}
          />
        ))}
      </List>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? `${open.label} · ${open.routeName}` : ''}>
        <List label="Stops">
          {open?.morningStops.map((s) => <Row title={s.name} sub={s.parish} trail={<span class="t-sub t-num">{clock(s.time)}</span>} />)}
        </List>
        <p class="t-sub">Bus home leaves at {open ? clock(open.homeLeaves) : ''}.</p>
      </Sheet>
    </TabScreen>
  );
}

const NOTICE_FIELDS: FieldSpec[] = [
  { id: 'title', label: 'Title', type: 'text' },
  { id: 'body', label: 'Notice', type: 'textarea' },
  { id: 'to', label: 'Who it is for', type: 'select', options: ['Everyone at Demo High', 'Parents only', 'Staff only', 'Form 10B families'] },
];

export function AdminNotices() {
  const [v, setV] = useState<Record<string, string>>({ title: '', body: '', to: '' });
  const [urgent, setUrgent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState(false);
  const sent = useStore((s) => s.log.filter((e) => e.kind === 'notice'));
  const existing = schoolNotices.filter((n) => n.schoolId === 'school-demo-high');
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
      <List label="Sent" head={<h2 class="t-body t-strong sh-list__head">Sent</h2>}>
        {sent.map((n) => (
          <Row title={n.title} sub={n.sub} />
        ))}
        {existing.map((n) => (
          <Row title={n.title} sub={`${day(n.date)} · ${n.body}`} />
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
              addLog({ kind: 'notice', title: v.title, sub: `${urgent ? 'Urgent · ' : ''}For ${v.to.toLowerCase()} · Thursday 10 December` });
              notify(`Notice saved for ${v.to.toLowerCase()}. ${DEMO_NOTHING_SENT}`);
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
            <MyAvatar initials="W" name="Mr. Whyte" onClick={() => go('#/s/driver-settings')} />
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
                    onChange={(on) => setAboard(on ? [...aboard, name] : aboard.filter((x) => x !== name))}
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
            notify(`Delay reported: ${minutes}, ${reason.toLowerCase()}. Families on Bus 12 would be told. ${DEMO_NOTHING_SENT}`);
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

