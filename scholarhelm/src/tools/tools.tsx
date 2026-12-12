/**
 * Every tool in each role's More list (Part 3), each a working screen.
 * Opened at #/t/<id>. Demo build: invented data, nothing leaves the phone.
 */
import type { ComponentType } from 'preact';
import { useState } from 'preact/hooks';
import type { IconName } from '../components/Icon';
import { Button } from '../components/ui';
import type { Role } from '../lib/session';
import { events, kemarSubjects, staffAwayToday, guardianVerifications, routeChecks, forms, students, KEMAR } from '../lib/demo/data';
import { aaliyahHomework, documents, fees, lostFound, receipts, surveys } from '../lib/demo/more';
import { formatDateLong, formatDayMonth, formatMoney, jamaicaTime, plural } from '../lib/format';
import { adminToday, childDetail } from '../lib/views';
import { ChecklistTool, FormTool, InfoCard, ListTool, PollTool, type ListItem } from './kit';
import { addLog, useStore } from '../lib/store';
import { useSession } from '../lib/session';
import { guess } from '../design/tokens';
import { gradebook10A } from '../lib/demo/more';
import { copyText, go, notify } from '../lib/notify';
import { PLATFORM_TOOLS } from './platform';
import { tellStaff, useWork } from '../lib/school';

export interface Tool {
  id: string;
  title: string;
  icon: IconName;
  sub: string;
  roles: Role[];
  Body: ComponentType;
}

const day = (iso: string) => formatDayMonth(jamaicaTime(iso, '12:00'));
const childName = (id: string) => students.find((s) => s.id === id)?.firstName ?? 'Child';
const CHILDREN = ['Kemar', 'Aaliyah'];
const notPast = (v: string) => (v < '2026-12-10' ? 'Choose today or a later date.' : null);
const schoolDay = (v: string) => {
  const d = jamaicaTime(v, '12:00').getUTCDay();
  return d === 0 || d === 6 ? 'Choose a school day, Monday to Friday.' : notPast(v);
};

/* ---------------- Parent ---------------- */

function Calendar() {
  const student = useSession()?.role === 'student';
  const items: ListItem[] = events.filter((e) => !student || e.childIds.includes(KEMAR)).map((e) => ({
    title: e.title,
    sub: `${day(e.date)} · ${e.childIds.map(childName).join(' and ')}`,
    detail: [day(e.date), `For ${e.childIds.map(childName).join(' and ')}.`],
  }));
  return (
    <>
      <ListTool title="Coming up" items={items} />
      <Button
        variant="secondary"
        block
        icon="calendar"
        onClick={() => copyText(events.filter((e) => !student || e.childIds.includes(KEMAR)).map((e) => `${formatDateLong(jamaicaTime(e.date, '12:00'))}: ${e.title}`).join('\n'), 'the dates')}
      >
        Copy the Dates
      </Button>
    </>
  );
}

function Fees() {
  const paidNow = useStore((s) => s.log.filter((e) => e.kind === 'fees-pay').map((e) => e.title));
  const feeKey = (f: (typeof fees)[number]) => `${childName(f.childId)} · ${f.item}`;
  const rows = fees.map((f) => ({ ...f, paid: paidNow.includes(feeKey(f)) ? f.amount : f.paid }));
  const balance = rows.reduce((n, f) => n + (f.amount - f.paid), 0);
  return (
    <>
      <InfoCard title={`Balance ${formatMoney(balance)}`} lines={[`Worked out from the ${rows.length} fee lines below.`]} />
      <ListTool
        title="Fees"
        items={rows.map((f) => ({
          title: `${childName(f.childId)} · ${f.item}`,
          sub: `${formatMoney(f.amount)} · due ${day(f.due)}`,
          trail: f.paid >= f.amount ? 'Paid' : `${formatMoney(f.amount - f.paid)} due`,
          tone: f.paid >= f.amount ? 'ok' : 'warn',
          detail: [`Amount ${formatMoney(f.amount)}`, `Paid ${formatMoney(f.paid)}`, `Due ${day(f.due)}`],
        }))}
      />
      {rows
        .filter((f) => f.paid < f.amount)
        .map((f) => (
          <Button
            variant="primary"
            block
            onClick={() => {
              addLog({ kind: 'fees-pay', title: feeKey(f), sub: `${formatMoney(f.amount - f.paid)} marked as paid` });
              notify(`Marked as paid: ${formatMoney(f.amount - f.paid)} for ${childName(f.childId)}. Payments are switched off in the demo, so no money moved.`);
            }}
          >
            {`Pay ${formatMoney(f.amount - f.paid)} for ${childName(f.childId)}`}
          </Button>
        ))}
      <ListTool title="Receipts" items={receipts.map((r) => ({ title: `${childName(r.childId)} · ${r.item}`, sub: `${day(r.date)} · ${formatMoney(r.amount)}`, detail: [`Receipt ${r.id.replace('rcpt-', 'No. ')}`, r.item, formatMoney(r.amount), day(r.date)] }))} />
    </>
  );
}

function Documents() {
  const signed = useStore((s) => s.signedForms);
  const student = useSession()?.role === 'student';
  return (
    <>
      {!student && <ListTool
        title="Forms to sign"
        items={[
          {
            title: 'Field trip form · Kemar',
            sub: 'Sign by Friday 11 December',
            trail: signed.includes('form-field-trip') ? 'Signed' : 'To sign',
            tone: signed.includes('form-field-trip') ? 'ok' : 'warn',
          },
        ]}
      />}
      {!student && !signed.includes('form-field-trip') && (
        <Button variant="primary" block onClick={() => go('#/s/parent-today')}>
          Sign It on Today
        </Button>
      )}
      <ListTool title="Documents" items={documents.filter((d) => !student || !d.sub.includes('Demo Primary')).map((d) => ({ title: d.title, sub: d.sub, detail: [d.title, d.sub, 'In the demo the file itself is not included.'] }))} />
    </>
  );
}

const pickup = () => (
  <FormTool
    kind="early-pickup"
    intro={<p class="t-sub">Tell the school who is collecting your child early. The gate checks the name against your list of approved people.</p>}
    fields={[
      { id: 'child', label: 'Child', type: 'select', options: CHILDREN },
      { id: 'date', label: 'Date', type: 'date', check: schoolDay },
      { id: 'time', label: 'Time', type: 'time' },
      { id: 'who', label: 'Who is collecting', type: 'text', placeholder: 'Full name' },
      { id: 'reason', label: 'Reason', type: 'text', optional: true },
    ]}
    submit="Request Early Pickup"
    run={(v) => {
      addLog({ kind: 'early-pickup', title: `${v.child} · ${day(v.date)} at ${v.time}`, sub: `Collected by ${v.who}` });
      if (v.child === 'Kemar') tellStaff('Mrs. Chambers', `Early pickup: Kemar, ${day(v.date)} at ${v.time}`, `Collected by ${v.who} · from Andrea Campbell`, '#/t/admin-messages');
    }}
    done={(v) => ({ title: `${v.child} · ${day(v.date)} at ${v.time}`, sub: `Collected by ${v.who}`, toast: `Early pickup requested for ${v.child}.` })}
  />
);

const meeting = () => (
  <FormTool
    kind="meeting"
    fields={[
      { id: 'teacher', label: 'Teacher', type: 'select', options: ['Mr. Reid (Kemar, form teacher)', 'Miss Johnson (Aaliyah, class teacher)'] },
      { id: 'date', label: 'Date', type: 'date', check: schoolDay },
      { id: 'slot', label: 'Time', type: 'select', options: ['2:30 pm', '3:00 pm', '3:30 pm'] },
      { id: 'about', label: 'What it is about', type: 'textarea', optional: true },
    ]}
    submit="Book Meeting"
    run={(v) => {
      addLog({ kind: 'meeting', title: `${v.teacher.split(' (')[0]} · ${day(v.date)} at ${v.slot}`, sub: v.about || 'No note' });
      if (v.teacher.startsWith('Mr. Reid')) tellStaff('Mr. Reid', `Meeting request: ${day(v.date)} at ${v.slot}`, `From Andrea Campbell, Kemar’s mother${v.about ? ` · ${v.about}` : ''}`, '#/m/th-reid');
    }}
    done={(v) => ({ title: `${v.teacher.split(' (')[0]} · ${day(v.date)} at ${v.slot}`, sub: v.about || 'No note', toast: `Meeting request sent to ${v.teacher.split(' (')[0]}.` })}
  />
);

const absence = () => (
  <FormTool
    kind="absence"
    fields={[
      { id: 'child', label: 'Child', type: 'select', options: CHILDREN },
      { id: 'from', label: 'First day away', type: 'date' },
      { id: 'reason', label: 'Reason', type: 'select', options: ['Illness', 'Medical appointment', 'Family reason', 'Other'] },
      { id: 'note', label: 'Note for the school', type: 'textarea', optional: true },
      { id: 'file', label: 'Doctor’s note or photo', type: 'file', optional: true },
    ]}
    submit="Send Absence Note"
    run={(v) => {
      addLog({ kind: 'absence', title: `${v.child} · from ${day(v.from)}`, sub: `${v.reason}${v.file ? ` · ${v.file}` : ''}` });
      if (v.child === 'Kemar') tellStaff('Mr. Reid', `Absence note: Kemar from ${day(v.from)}`, `${v.reason} · from Andrea Campbell`, '#/p/stu-10b-kemar-campbell');
    }}
    done={(v) => ({ title: `${v.child} · from ${day(v.from)}`, sub: `${v.reason}${v.file ? ` · ${v.file}` : ''}`, toast: `Absence note for ${v.child} saved.` })}
  />
);

const lost = () => (
  <>
    <ListTool title="Found at school" items={lostFound.map((l) => ({ title: l.item, sub: `${l.where} · ${day(l.date)}`, detail: [l.item, l.where, `Ask at the school office to collect it.`] }))} />
    <FormTool
      kind="lost"
      fields={[
        { id: 'item', label: 'What was lost', type: 'text' },
        { id: 'where', label: 'Where it was last seen', type: 'text', optional: true },
      ]}
      submit="Report Lost Item"
      done={(v) => ({ title: v.item, sub: v.where || 'Place not given', toast: 'Lost item reported to the office.' })}
    />
  </>
);

function Weekly() {
  const k = childDetail(KEMAR);
  const studentWork = useWork();
  return (
    <>
      <InfoCard
        title="Kemar this week"
        lines={[`Attendance this term: ${k.attendance.percent}%.`, `Average: ${k.average.value}%.`, `${plural(studentWork.length, 'piece')} of work set, the next due ${day(studentWork[0]!.due)}.`]}
      />
      <InfoCard title="Aaliyah this week" lines={['In school every day this week.', `${plural(aaliyahHomework.length, 'homework task')} set.`, 'Christmas concert on Thursday 17 December.']} />
    </>
  );
}

const linkChild = () => (
  <FormTool
    kind="link"
    intro={<p class="t-sub">The school gives you a link code for each child. It works once.</p>}
    fields={[{ id: 'code', label: 'Link code', type: 'text', placeholder: '8 letters and numbers', check: (v) => (/^[A-Za-z0-9]{8}$/.test(v.replace(/\s/g, '')) ? null : 'A link code is 8 letters and numbers.') }]}
    submit="Link Child"
    sends={false}
    done={() => ({ title: 'Link code checked', sub: 'In the demo no child is added: demo codes do not match a real school.', toast: 'Code checked. In the demo no child is added.' })}
  />
);

function Privacy() {
  return (
    <>
      <InfoCard lines={['You choose what the school may share. Changes apply straight away and are recorded.']} />
      <ChecklistTool
        kind="consent"
        title="Your choices"
        items={[
          { id: 'photos', title: 'Photos of my children in school notices', sub: 'Off unless you turn it on' },
          { id: 'trips', title: 'Trip and event reminders', sub: 'Dates and forms for school trips' },
          { id: 'summary', title: 'Weekly summary', sub: 'A short summary every Friday' },
        ]}
      />
      <FormTool
        kind="rights"
        fields={[{ id: 'what', label: 'Ask for a copy of my data, or to correct it', type: 'select', options: ['A copy of my data', 'Correct something', 'Delete something'] }]}
        submit="Send Request"
        done={(v) => ({ title: v.what, sub: 'The school replies in writing', toast: 'Request saved for the school.' })}
      />
    </>
  );
}

const help = () => (
  <>
    <InfoCard title="Help" lines={['Most questions are answered by your child’s school office.', 'ScholarHelm support: [Owner to fill in: support phone and email]']} />
    <FormTool
      kind="help"
      fields={[{ id: 'q', label: 'Your question', type: 'textarea' }]}
      submit="Send Question"
      done={(v) => ({ title: v.q.slice(0, 60), sub: 'Waiting for a reply', toast: 'Question saved.' })}
    />
  </>
);

/* ---------------- Student ---------------- */

const studentBus = () => (
  <>
    <InfoCard title="Bus 12 · Route 1" lines={['Your stop: Palm Avenue, 7:14 am.', 'Bus home leaves school at 3:15 pm.', 'The map shows only your school’s route.']} />
    <Button variant="primary" block icon="bus" onClick={() => go('#/s/student-bus')}>
      Open the Map
    </Button>
  </>
);

const pastPapers = () => (
  <>
    <ListTool
      title="Practice"
      items={kemarSubjects.slice(0, 5).map((s) => ({ title: `${s.name} practice paper`, sub: 'Made by your teacher · 1 hour', detail: [`${s.name} practice paper`, 'In the demo the paper itself is not included.'] }))}
    />
    <ChecklistTool kind="streak" title="Study this week" items={['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => ({ id: d, title: d, sub: '20 minutes of study' }))} />
  </>
);

const wellbeing = () => (
  <FormTool
    kind="wellbeing"
    intro={<p class="t-sub">Only the guidance counsellor sees this. If you are in danger now, tell a teacher straight away.</p>}
    fields={[
      { id: 'mood', label: 'How are you this week', type: 'select', options: ['Good', 'Okay', 'Not great', 'I need to talk to someone'] },
      { id: 'note', label: 'Anything you want to say', type: 'textarea', optional: true },
    ]}
    submit="Send to Guidance"
    done={(v) => ({ title: v.mood, sub: 'Seen by guidance only', toast: 'Saved for the guidance counsellor.' })}
  />
);

const tutor = () => <InfoCard title="Coming later" lines={['A study helper may be added later. It is waiting for the school owner’s decision.']} />;

/* ---------------- Teacher ---------------- */

const lessonPlans = () => (
  <FormTool
    kind="plans"
    fields={[
      { id: 'class', label: 'Class', type: 'select', options: ['10A Mathematics', '10B Mathematics', '11B Mathematics'] },
      { id: 'date', label: 'Date', type: 'date', check: schoolDay },
      { id: 'topic', label: 'Topic', type: 'text' },
      { id: 'aims', label: 'What students will learn', type: 'textarea' },
    ]}
    submit="Save Plan"
    sends={false}
    done={(v) => ({ title: `${v.class} · ${day(v.date)}`, sub: v.topic, toast: 'Lesson plan saved.' })}
  />
);

const papers = () => (
  <FormTool
    kind="papers"
    fields={[
      { id: 'class', label: 'Class', type: 'select', options: ['10A', '10B', '11B'] },
      { id: 'title', label: 'Paper title', type: 'text' },
      { id: 'marks', label: 'Total marks', type: 'number', check: (v) => (Number(v) > 0 && Number(v) <= 100 ? null : 'Enter a total from 1 to 100.') },
    ]}
    submit="Save Paper"
    sends={false}
    done={(v) => ({ title: `${v.class} · ${v.title}`, sub: `${v.marks} marks`, toast: 'Question paper saved.' })}
  />
);

const curriculum = () => (
  <ChecklistTool
    kind="curriculum"
    title="10B Mathematics, Christmas term"
    items={['Sets', 'Algebra: expressions', 'Algebra: equations', 'Consumer arithmetic', 'Measurement', 'Statistics'].map((t) => ({ id: t, title: t }))}
  />
);

function Performance() {
  return <ListTool title="10B Mathematics" items={[{ title: 'Class average', trail: '74%', tone: 'ok' }, { title: `Below ${guess.needsAttentionBelow}% (GUESS line)`, trail: '2 students', tone: 'warn' }, { title: 'Most improved', trail: 'Kemar Campbell', tone: 'ok' }]} />;
}

const analytics = () => (
  <ListTool
    title="Your classes this term"
    items={[
      { title: '10A Mathematics', sub: 'December test average', trail: '70%', tone: 'ok', detail: ['Average of the 6 marks in your gradebook.'] },
      { title: '10B Mathematics', sub: 'December test average', trail: '74%', tone: 'ok' },
      { title: '11B Mathematics', sub: 'December test average', trail: '68%', tone: 'ok' },
    ]}
  />
);

const csec = () => (
  <ListTool
    title="11B, CSEC Mathematics"
    items={[
      { title: 'SBA handed in', trail: '24 of 29', tone: 'warn' },
      { title: 'Mock exam sat', trail: '29 of 29', tone: 'ok' },
      { title: 'Registered', trail: '29 of 29', tone: 'ok' },
    ]}
  />
);

const ieps = () => <ListTool title="Plans for your students" items={[{ title: 'One student in 10B', sub: 'Extra time in tests · reviewed in January', detail: ['Names are shown only to the teachers who teach the student.', 'Extra time in tests (25%).', 'Review: January.'] }]} />;

const cover = () => (
  <>
    <ListTool title="Cover needed today" items={staffAwayToday.flatMap((s) => s.lessons.map((l) => ({ title: `Period ${l.period} · ${l.form} ${l.subject}`, sub: `For ${s.name}`, trail: l.coveredBy ? `Covered by ${l.coveredBy}` : 'Needs cover', tone: (l.coveredBy ? 'ok' : 'warn') as ListItem['tone'] })))} />
    <FormTool
      kind="cover"
      fields={[{ id: 'lesson', label: 'Lesson you can cover', type: 'select', options: ['Period 4 · 10A Spanish'] }]}
      submit="Offer to Cover"
      done={(v) => ({ title: v.lesson, sub: 'Offered by Mr. Reid', toast: 'Cover offer sent to the office.' })}
    />
  </>
);

const referGuidance = () => (
  <FormTool
    kind="refer"
    fields={[
      { id: 'student', label: 'Student', type: 'select', options: students.filter((s) => s.formId === 'form-10b').map((s) => `${s.firstName} ${s.lastName}`) },
      { id: 'urgency', label: 'How urgent', type: 'select', options: ['Today', 'This week', 'When possible'] },
      { id: 'why', label: 'What you noticed', type: 'textarea' },
    ]}
    submit="Refer to Guidance"
    done={(v) => ({ title: v.student, sub: `${v.urgency} · seen by guidance only`, toast: `Referral for ${v.student} saved.` })}
  />
);

const reportStudent = () => (
  <FormTool
    kind="report"
    fields={[
      { id: 'student', label: 'Student', type: 'select', options: students.filter((s) => s.formId === 'form-10b').map((s) => `${s.firstName} ${s.lastName}`) },
      { id: 'what', label: 'What happened', type: 'select', options: ['Late to class', 'Uniform', 'Disruption', 'Other'] },
      { id: 'note', label: 'Details', type: 'textarea' },
    ]}
    submit="Send to the Dean"
    done={(v) => ({ title: `${v.student} · ${v.what}`, sub: 'Sent to the dean of discipline', toast: 'Report saved for the dean.' })}
  />
);

const low10A = gradebook10A.filter(([, , m]) => m < guess.needsAttentionBelow);
const alerts = () => (
  <ListTool
    title="Alerts"
    items={[
      { title: 'Jaheim Ferguson absent today', sub: 'Form 10B · no note yet', tone: 'warn', trail: 'Absent' },
      {
        title: `${plural(low10A.length, 'student')} below ${guess.needsAttentionBelow}% in 10A`,
        sub: 'December test · the line is a GUESS',
        tone: 'warn',
        trail: 'Marks',
        detail: low10A.map(([f, l, m]) => `${f} ${l}: ${m}%`),
      },
    ]}
  />
);

const staffRoom = () => (
  <FormTool
    kind="staffroom"
    intro={<p class="t-sub">Notes for Demo High staff only. Parents and students never see the staff room.</p>}
    fields={[{ id: 'note', label: 'Note', type: 'textarea' }]}
    submit="Post Note"
    done={(v) => ({ title: v.note.slice(0, 60), sub: 'Posted by Mr. Reid', toast: 'Note posted to the staff room.' })}
  />
);

const pd = () => <ChecklistTool kind="pd" title="This year" items={[{ id: 'safe', title: 'Child safeguarding refresher', sub: '1 hour' }, { id: 'tech', title: 'Using ScholarHelm in class', sub: '30 minutes' }, { id: 'assess', title: 'Assessment for learning', sub: '2 hours' }]} />;

const automation = () => (
  <>
    <InfoCard lines={['Rules that run by themselves. Final name: [Owner to fill in: final name for S Automation].']} />
    <ChecklistTool kind="auto" title="Rules" items={[{ id: 'absent', title: 'Tell me when a form student is absent', sub: 'After the morning register' }, { id: 'marks', title: 'Remind me to release marks', sub: 'Friday afternoon' }]} />
  </>
);

/* ---------------- Admin ---------------- */

const billing = () => <InfoCard title="Your ScholarHelm plan" lines={['Plan and price: [Owner to fill in: plan names and prices, checked and dated].', 'Nothing is charged in the demo build.']} />;

function FeesLedger() {
  const due = fees.reduce((n, f) => n + f.amount - f.paid, 0);
  return (
    <>
      <InfoCard title={`Outstanding ${formatMoney(due)}`} lines={[`Worked out from ${plural(fees.length, 'fee line')}. Every amount is to the cent.`]} />
      <ListTool items={fees.map((f) => ({ title: `${childName(f.childId)} · ${f.item}`, sub: `${formatMoney(f.paid)} of ${formatMoney(f.amount)} paid`, trail: f.paid >= f.amount ? 'Paid' : 'Due', tone: f.paid >= f.amount ? 'ok' : 'warn' }))} />
    </>
  );
}

const gate = () => (
  <>
    <InfoCard lines={['The gate runs only on school-owned devices that you enrol. It is built in Stage 4.', 'Today in the demo: 2 children arrived by gate scan.']} />
    <ListTool title="Gate log today" items={[{ title: 'Kemar C. · arrived', sub: '7:42 am · Bus 12' }, { title: 'Aaliyah C. · arrived', sub: '7:55 am · Demo Primary' }]} />
  </>
);

const discipline = () => <ListTool title="This week" items={[{ title: 'Late to school', trail: '6', tone: 'warn' }, { title: 'Uniform', trail: '3', tone: 'neutral' }, { title: 'Open cases', trail: '1', tone: 'warn' }]} />;
const guidance = () => <ListTool title="Totals only" items={[{ title: 'Open referrals', trail: '4', tone: 'neutral' }, { title: 'Sessions this week', trail: '9', tone: 'neutral' }]} />;
const path = () => <InfoCard title="PATH attendance" lines={['No PATH counts are shown until the attendance rule is confirmed: [Owner to fill in: confirm the PATH attendance requirement].']} />;

function Monthly() {
  const a = adminToday();
  const [ready, setReady] = useState(false);
  const lines = [
    'Demo High School, monthly report, December 2026 (to Thursday 10 December)',
    `Attendance today: ${a.attendance.percent}% (${a.attendance.line}).`,
    ...a.attendance.week.map((d) => `${d.label}: ${Math.round(d.value)}% (${d.present} of ${d.total})`),
    `Buses on time this morning: ${a.buses.value}.`,
    `Staff away today: ${a.staff.away}. ${a.staff.caption}.`,
    `${forms.filter((f) => f.schoolId === 'school-demo-high').length} forms, ${a.attendance.total} students.`,
  ];
  return (
    <>
      <InfoCard title="December so far" lines={[`Attendance today: ${a.attendance.percent}% (${a.attendance.line}).`, `Buses on time this morning: ${a.buses.value}.`]} />
      {ready ? (
        <>
          <InfoCard title="Monthly report" lines={lines} />
          <Button variant="primary" block onClick={() => copyText(lines.join('\n'), 'the report')}>
            Copy Report
          </Button>
        </>
      ) : (
        <Button
          variant="primary"
          block
          onClick={() => {
            setReady(true);
            addLog({ kind: 'report', title: 'Monthly report prepared', sub: 'December 2026' });
          }}
        >
          Prepare Report
        </Button>
      )}
    </>
  );
}

const leave = () => (
  <>
    <ListTool title="Away today" items={staffAwayToday.map((s) => ({ title: s.name, sub: s.lessons.map((l) => `Period ${l.period} ${l.form}`).join(', '), trail: 'Away', tone: 'warn' }))} />
    <FormTool
      kind="leave"
      fields={[
        { id: 'who', label: 'Staff member', type: 'text' },
        { id: 'from', label: 'From', type: 'date' },
        { id: 'to', label: 'To', type: 'date' },
      ]}
      submit="Record Leave"
      sends={false}
      done={(v) => ({ title: v.who, sub: `${day(v.from)} to ${day(v.to)}`, toast: 'Leave recorded.' })}
    />
  </>
);

const childProtection = () => <InfoCard title="Child protection contacts" lines={['Reporting numbers: [Owner to fill in: confirm the CPFSA reporting numbers].', 'Designated person at Demo High: Mrs. Chambers.']} />;
const improvement = () => <ChecklistTool kind="sip" title="Goals this year" items={[{ id: 'att', title: 'Attendance above 93%', sub: 'Currently on track' }, { id: 'maths', title: 'Mathematics average up 5 points' }, { id: 'parents', title: 'Every family linked in the app' }]} />;

const directory = () => (
  <ListTool
    title="Problems to fix"
    items={[
      ...guardianVerifications.map((g) => ({ title: `Verify ${g.guardian}`, sub: `Asks to be a guardian of ${g.student}`, trail: 'Waiting', tone: 'warn' as const, detail: ['Check identity in person before approving.'] })),
      ...routeChecks.map((r) => ({ title: `${r.routeName} has a stop outside ${r.schoolParish}`, sub: 'No bus until every rule passes', trail: 'Rule failed', tone: 'danger' as const })),
    ]}
  />
);

const audit = () => {
  const log = useStore((s) => s.log);
  return <ListTool title="Recent actions" items={log.length ? log.map((e) => ({ title: e.title, sub: `${e.sub ? `${e.sub} · ` : ''}${e.by}` })) : [{ title: 'Signed in', sub: 'Mrs. Chambers · this visit' }]} />;
};

const consentRecords = () => <ListTool title="Families" items={[{ title: 'Photos in notices', trail: '41% agreed', tone: 'neutral' }, { title: 'Weekly summary', trail: '88% agreed', tone: 'ok' }]} />;
const rights = () => <ListTool title="Requests" items={[{ title: 'Copy of data', sub: 'From a parent · due in 30 days', trail: 'Open', tone: 'warn' }]} empty="No requests." />;

const setup = () => (
  <ChecklistTool
    kind="setup"
    title="Getting Demo High ready"
    items={[
      { id: 'forms', title: 'Forms and classes added' },
      { id: 'staff', title: 'Staff invited' },
      { id: 'codes', title: 'Link codes printed for families' },
      { id: 'routes', title: 'Bus routes checked' },
      { id: 'gate', title: 'Gate device enrolled' },
    ]}
  />
);

function MinistryReportsTool() {
  const a = adminToday();
  const [ready, setReady] = useState(false);
  const small = (n: number) => (n < guess.suppressBelow ? `fewer than ${guess.suppressBelow}` : String(n));
  const lines = [
    'Demo High School: totals only, no personal data. Week of Monday 7 December 2026.',
    ...a.attendance.week.map((d) => `${d.label}: ${small(d.present)} of ${d.total} present`),
    `Buses on time this morning: ${a.buses.value}.`,
  ];
  return (
    <>
      <InfoCard lines={[`Totals only, never names. Groups smaller than ${guess.suppressBelow} children show “fewer than ${guess.suppressBelow}” (GUESS, for your attorney to confirm). Sending to the Ministry is switched off in the demo.`]} />
      {ready ? (
        <>
          <InfoCard title="Totals" lines={lines} />
          <Button variant="primary" block onClick={() => copyText(lines.join('\n'), 'the totals')}>
            Copy Totals
          </Button>
        </>
      ) : (
        <Button
          variant="primary"
          block
          onClick={() => {
            setReady(true);
            addLog({ kind: 'report', title: 'Ministry totals prepared', sub: 'Week of 7 December' });
          }}
        >
          Prepare Totals
        </Button>
      )}
    </>
  );
}

const surveysTool = () => <PollTool kind={surveys[0]!.id} question={surveys[0]!.question} options={surveys[0]!.options} />;

export const TOOLS: Tool[] = [
  // The tools that connect the roles come first in each More list.
  ...PLATFORM_TOOLS,
  // Parent
  { id: 'calendar', title: 'Calendar', icon: 'calendar', sub: 'School dates and events', roles: ['parent', 'student'], Body: Calendar },
  { id: 'fees', title: 'Fees and receipts', icon: 'document', sub: 'What is due, and what you paid', roles: ['parent'], Body: Fees },
  { id: 'documents', title: 'Documents and forms', icon: 'document', sub: 'School documents, and forms to sign', roles: ['parent', 'student'], Body: Documents },
  { id: 'early-pickup', title: 'Early pickup', icon: 'time', sub: 'Tell the gate who is collecting', roles: ['parent'], Body: pickup },
  { id: 'meeting', title: 'Book a meeting', icon: 'people', sub: 'With a teacher, after school', roles: ['parent'], Body: meeting },
  { id: 'absence', title: 'Send an absence note', icon: 'send', sub: 'With a photo or file', roles: ['parent'], Body: absence },
  { id: 'surveys', title: 'Surveys and polls', icon: 'done', sub: 'Questions from the school', roles: ['parent'], Body: surveysTool },
  { id: 'lost', title: 'Lost and found', icon: 'place', sub: 'Found items and lost reports', roles: ['parent'], Body: lost },
  { id: 'weekly', title: 'Weekly summary', icon: 'trend', sub: 'The week, child by child', roles: ['parent'], Body: Weekly },
  { id: 'link-child', title: 'Link a child', icon: 'verified', sub: 'With the school’s link code', roles: ['parent'], Body: linkChild },
  { id: 'privacy', title: 'Privacy and consent', icon: 'privacy', sub: 'What the school may share', roles: ['parent'], Body: Privacy },
  // Student
  { id: 'student-bus', title: 'Bus', icon: 'bus', sub: 'Your bus, your stop', roles: ['student'], Body: studentBus },
  { id: 'past-papers', title: 'Past papers and study tools', icon: 'lesson', sub: 'Practice papers and a study streak', roles: ['student'], Body: pastPapers },
  { id: 'wellbeing', title: 'Wellbeing check', icon: 'privacy', sub: 'Goes privately to guidance', roles: ['student'], Body: wellbeing },
  { id: 'tutor', title: 'Study helper', icon: 'lesson', sub: 'Coming later', roles: ['student'], Body: tutor },
  // Teacher
  { id: 'lesson-plans', title: 'Lesson plans', icon: 'lesson', sub: 'Plan and save lessons', roles: ['teacher'], Body: lessonPlans },
  { id: 'question-papers', title: 'Question papers', icon: 'document', sub: 'Tests and their totals', roles: ['teacher'], Body: papers },
  { id: 'curriculum', title: 'Curriculum tracker', icon: 'register', sub: 'Topics covered this term', roles: ['teacher'], Body: curriculum },
  { id: 'performance', title: 'Performance tracker', icon: 'trend', sub: 'Who needs help, who improved', roles: ['teacher'], Body: Performance },
  { id: 'analytics', title: 'Class analytics', icon: 'marks', sub: 'Averages by class', roles: ['teacher'], Body: analytics },
  { id: 'csec', title: 'CSEC readiness', icon: 'school', sub: 'SBAs, mocks and registration', roles: ['teacher'], Body: csec },
  { id: 'ieps', title: 'IEPs', icon: 'people', sub: 'Support plans for your students', roles: ['teacher'], Body: ieps },
  { id: 'cover', title: 'Substitute cover', icon: 'time', sub: 'Lessons needing cover today', roles: ['teacher'], Body: cover },
  { id: 'refer', title: 'Refer to Guidance', icon: 'privacy', sub: 'Private to the counsellor', roles: ['teacher'], Body: referGuidance },
  { id: 'report-student', title: 'Report a student', icon: 'error', sub: 'To the dean of discipline', roles: ['teacher'], Body: reportStudent },
  { id: 'alerts', title: 'Alerts', icon: 'error', sub: 'Absences and low marks', roles: ['teacher'], Body: alerts },
  { id: 'staff-room', title: 'Staff room', icon: 'messages', sub: 'Notes for staff only', roles: ['teacher'], Body: staffRoom },
  { id: 'pd', title: 'Professional development', icon: 'school', sub: 'Training this year', roles: ['teacher'], Body: pd },
  { id: 'automation', title: 'S Automation', icon: 'retry', sub: 'Rules that run by themselves', roles: ['teacher'], Body: automation },
  // Admin
  { id: 'billing', title: 'Billing', icon: 'document', sub: 'Your ScholarHelm plan', roles: ['admin'], Body: billing },
  { id: 'fees-ledger', title: 'Fees ledger and receipts', icon: 'document', sub: 'Every fee line, to the cent', roles: ['admin'], Body: FeesLedger },
  { id: 'gate', title: 'Gate', icon: 'verified', sub: 'Devices, the gate log, reports', roles: ['admin'], Body: gate },
  { id: 'discipline', title: 'Discipline overview', icon: 'error', sub: 'This week’s totals', roles: ['admin'], Body: discipline },
  { id: 'guidance', title: 'Guidance overview', icon: 'privacy', sub: 'Totals only', roles: ['admin'], Body: guidance },
  { id: 'path', title: 'PATH attendance', icon: 'register', sub: 'Waiting for the rule', roles: ['admin'], Body: path },
  { id: 'monthly', title: 'Monthly report', icon: 'trend', sub: 'Attendance and enrolment', roles: ['admin'], Body: Monthly },
  { id: 'staff-leave', title: 'Staff attendance and leave', icon: 'people', sub: 'Who is away', roles: ['admin'], Body: leave },
  { id: 'child-protection', title: 'Child protection contacts', icon: 'privacy', sub: 'Who to call', roles: ['admin'], Body: childProtection },
  { id: 'improvement', title: 'School improvement plan', icon: 'trend', sub: 'Goals this year', roles: ['admin'], Body: improvement },
  { id: 'directory', title: 'Directory problems', icon: 'error', sub: 'Guardians and routes to fix', roles: ['admin'], Body: directory },
  { id: 'audit', title: 'Audit log', icon: 'document', sub: 'Who did what', roles: ['admin'], Body: audit },
  { id: 'consent-records', title: 'Consent records', icon: 'privacy', sub: 'What families agreed to', roles: ['admin'], Body: consentRecords },
  { id: 'rights', title: 'Rights requests', icon: 'privacy', sub: 'Copies, corrections, deletions', roles: ['admin'], Body: rights },
  { id: 'setup', title: 'Setup checklist', icon: 'register', sub: 'Getting the school ready', roles: ['admin'], Body: setup },
  { id: 'ministry-reports', title: 'Ministry reports', icon: 'document', sub: 'Totals only', roles: ['admin'], Body: MinistryReportsTool },
  // Everyone
  { id: 'help', title: 'Help', icon: 'messages', sub: 'Questions about the app', roles: ['parent', 'student', 'teacher', 'admin'], Body: help },
];

export function toolsFor(role: Role): Tool[] {
  return TOOLS.filter((t) => t.roles.includes(role));
}

export function findTool(id: string): Tool | undefined {
  return TOOLS.find((t) => t.id === id);
}

