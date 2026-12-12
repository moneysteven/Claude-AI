/**
 * One student's record for staff (#/p/<studentId>): attendance history with
 * every late and absent day, marks and how they are moving, work handed in,
 * and feedback a teacher can add for the student and the family.
 * Demo build: invented data, SIMULATED, nothing leaves this phone.
 */
import { useState } from 'preact/hooks';
import { Button, Chip, List, Row } from '../components/ui';
import { Field } from '../components/form';
import { KEMAR, kemarSubjects, students } from '../lib/demo/data';
import { formatDayMonth, jamaicaTime, plural } from '../lib/format';
import { useSession, type Role } from '../lib/session';
import { useStore } from '../lib/store';
import { DEMO_NOTHING_SENT, go, notify } from '../lib/notify';
import { attendanceSummary, giveFeedback, useFeedback, useHandIns, useWork } from '../lib/school';
import { guess } from '../design/tokens';
import { useUid } from '../lib/preview';
import { SubScreen } from './common';

const day = (iso: string) => formatDayMonth(jamaicaTime(iso, '12:00'));

export function StudentProfile({ studentId }: { studentId: string }) {
  const session = useSession();
  const role: Role = session?.role === 'admin' ? 'admin' : 'teacher';
  const back = role === 'admin' ? { href: '#/s/admin-people', label: 'People' } : { href: '#/s/teacher-classes', label: 'Classes' };
  const s = students.find((x) => x.id === studentId);
  const uid = useUid('profile');
  useStore((st) => st.lists.registers);
  const feedback = useFeedback(studentId);
  const work = useWork(s?.formId ?? 'form-10b');
  const handed = useHandIns(studentId);
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!s || s.schoolId !== 'school-demo-high') {
    return (
      <SubScreen role={role} tab={role === 'admin' ? 'people' : 'classes'} back={back} title="Student not found">
        <p class="t-sub">This student is not at your school.</p>
      </SubScreen>
    );
  }
  const a = attendanceSummary(studentId);
  const days = [...a.absent.map((d) => ({ ...d, m: 'Absent' })), ...a.late.map((d) => ({ ...d, m: 'Late' }))].sort((x, y) => y.date.localeCompare(x.date));
  const marks = studentId === KEMAR ? kemarSubjects : [];
  return (
    <SubScreen role={role} tab={role === 'admin' ? 'people' : 'classes'} back={back} title={`${s.firstName} ${s.lastName}`} sub={`${s.className} · Demo High`}>
      <section class="sh-card sh-card__body" aria-labelledby={`${uid}-att`}>
        <h2 class="t-body t-strong" id={`${uid}-att`}>
          Attendance this term: {a.percent}%
        </h2>
        <p class="t-sub">
          {a.present} of {a.days} school days in school · {plural(a.late.length, 'late arrival')} · {plural(a.absent.length, 'day')} absent
        </p>
      </section>
      {days.length > 0 && (
        <List label="Late and absent days" head={<h2 class="t-body t-strong sh-list__head">Late and absent days</h2>}>
          {days.map((d) => (
            <Row title={day(d.date)} trail={<Chip tone={d.m === 'Absent' ? 'danger' : 'warn'} small>{d.m}</Chip>} />
          ))}
        </List>
      )}
      {marks.length ? (
        <List label="Marks" head={<h2 class="t-body t-strong sh-list__head">Marks, December test</h2>}>
          {marks.map((m) => {
            const last = m.marks.at(-1)!;
            const before = m.marks.at(-2)!;
            return (
              <Row
                title={m.name}
                sub={`${m.teacher} · ${last > before ? `up ${last - before}` : last < before ? `down ${before - last}` : 'same as last time'}`}
                trail={last < guess.needsAttentionBelow ? <Chip tone="warn" small>{`${last} · needs attention`}</Chip> : <span class="t-body t-strong t-num">{last}</span>}
              />
            );
          })}
        </List>
      ) : (
        <p class="t-sub">Marks for this student are not in the demo data.</p>
      )}
      {studentId === KEMAR && (
        <List label="Work" head={<h2 class="t-body t-strong sh-list__head">Work</h2>}>
          {work.map((w) => {
            const h = handed.find((x) => x.workId === w.id);
            return <Row title={w.title} sub={`${w.kind} · ${w.subject} · due ${day(w.due)}${h ? ` · ${h.file}` : ''}`} trail={<Chip tone={h ? 'ok' : 'warn'} small>{h ? 'Handed in' : 'Not handed in'}</Chip>} />;
          })}
        </List>
      )}
      <List label="Feedback" head={<h2 class="t-body t-strong sh-list__head">Feedback</h2>}>
        {feedback.length ? feedback.map((f) => <Row title={`${f.subject} · ${f.by}`} sub={`${day(f.date)} · ${f.text}`} />) : <Row title="No feedback yet" />}
      </List>
      <form
        class="sh-card sh-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const errs: Record<string, string> = {};
          if (!subject) errs.subject = 'About: choose one.';
          if (!text.trim()) errs.text = 'Feedback: fill this in.';
          setErrors(errs);
          if (Object.keys(errs).length) return;
          giveFeedback(studentId, subject, text.trim());
          notify(studentId === KEMAR ? `Feedback saved. Kemar and his parent can see it. ${DEMO_NOTHING_SENT}` : 'Feedback saved. This student has no demo family account, so nobody else is told.');
          setSubject('');
          setText('');
        }}
      >
        <h2 class="t-body t-strong">Give feedback</h2>
        <Field spec={{ id: 'fb-subject', label: 'About', type: 'select', options: ['Mathematics', 'Form teacher'] }} value={subject} error={errors.subject} onInput={setSubject} />
        <Field spec={{ id: 'fb-text', label: 'Feedback', type: 'textarea', hint: 'The student and their parents see this.' }} value={text} error={errors.text} onInput={setText} />
        <Button variant="primary" block type="submit">
          Save Feedback
        </Button>
      </form>
      {studentId === KEMAR && (
        <Button variant="secondary" block icon="messages" onClick={() => go(role === 'admin' ? '#/m/th-office' : '#/m/th-reid')}>
          Message Kemar’s Parent
        </Button>
      )}
    </SubScreen>
  );
}
