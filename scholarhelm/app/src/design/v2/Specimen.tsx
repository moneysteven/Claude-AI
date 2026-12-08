// The design v2 component sheet. Not part of the app: it is built on its own
// (vite.specimen.config.ts) into one HTML file for the owner to review.
// Every name, number and date here is invented demo data.
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { Bell, BookOpen, Bus, CalendarDays, ClipboardCheck, Download, Play, Save, Send, TriangleAlert, Users } from 'lucide-react';
import {
  Button, ButtonLink, DataTable, DemoStrip, Dialog, Empty, FigureList, KeyFigure, LoadError, Notice, PageTitle, Panel,
  PasswordField, Row, RowList, Section, SelectField, SkeletonRows, StatusBadge, TextArea, TextField, Toggle, ToastHost, useToast,
  type Column, type StatusKind,
} from './index';
import { formatDate, formatDateLong, formatDateTime, formatMoney, formatReference, formatTime } from '../../lib/format';

const tokens: { name: string; hex: string; use: string; on?: string }[] = [
  { name: '--ink-900', hex: '#0F2A43', use: 'Headings, top bar', on: '#FFFFFF' },
  { name: '--ink-700', hex: '#1B3A5C', use: 'Selected states, focus ring', on: '#FAF8F3' },
  { name: '--text', hex: '#14202E', use: 'Body text', on: '#FAF8F3' },
  { name: '--text-2', hex: '#4A5565', use: 'Secondary text', on: '#FFFFFF' },
  { name: '--text-3', hex: '#5F6B7A', use: 'Hints, captions', on: '#F1EEE6' },
  { name: '--paper', hex: '#FAF8F3', use: 'Page background' },
  { name: '--surface', hex: '#FFFFFF', use: 'Panels, tables, forms' },
  { name: '--surface-2', hex: '#F1EEE6', use: 'Table headers, quiet panels' },
  { name: '--line', hex: '#D9D4C7', use: 'Hairlines (decoration)' },
  { name: '--line-strong', hex: '#8C8675', use: 'Input borders', on: '#FFFFFF' },
  { name: '--green-700', hex: '#1F6B45', use: 'Main action, links, active tab', on: '#FFFFFF' },
  { name: '--green-050', hex: '#E6F1EA', use: 'Selected rows' },
  { name: '--gold-500', hex: '#C9A227', use: 'Rules only, never text' },
];

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const [r = 0, g = 0, b = 0] = c;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const h = Math.max(lum(a), lum(b));
  const l = Math.min(lum(a), lum(b));
  return ((h + 0.05) / (l + 0.05)).toFixed(2);
}

interface Pupil { id: string; name: string; form: string; present: number; days: number; status: StatusKind; word: string; fees: number }
const pupils: Pupil[] = [
  { id: '1', name: 'Kemar Demo-Brown', form: '9B', present: 58, days: 60, status: 'present', word: 'Present', fees: 0 },
  { id: '2', name: 'Shanice Demo-Clarke', form: '9B', present: 51, days: 60, status: 'late', word: 'Late', fees: 6000 },
  { id: '3', name: 'Andre Demo-Williams', form: '9B', present: 32, days: 60, status: 'absent', word: 'Absent', fees: 12500 },
  { id: '4', name: 'Tia Demo-Campbell', form: '9B', present: 60, days: 60, status: 'excused', word: 'Excused', fees: 0 },
];
const columns: Column<Pupil>[] = [
  { key: 'name', label: 'Student', render: (p) => p.name, sortValue: (p) => p.name },
  { key: 'today', label: 'Today', render: (p) => <StatusBadge kind={p.status}>{p.word}</StatusBadge> },
  { key: 'att', label: 'Attendance this term', numeric: true, render: (p) => `${((p.present / p.days) * 100).toFixed(1)}%`, sortValue: (p) => p.present / p.days },
  { key: 'fees', label: 'Fees owing', numeric: true, render: (p) => formatMoney(p.fees), sortValue: (p) => p.fees },
];

function H({ children }: { children: string }) {
  return <h2 className="mb-4 border-t border-rule pt-8 text-section font-semibold text-ink-900">{children}</h2>;
}
function Label({ children }: { children: string }) {
  return <p className="mb-2 text-sec font-semibold text-fg-2">{children}</p>;
}

function Sheet() {
  const toast = useToast();
  const [dialog, setDialog] = useState(false);
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [large, setLarge] = useState(false);
  const [contrast, setContrast] = useState(false);
  const sample = new Date('2026-12-08T20:23:00Z');

  const setRoot = (attr: string, v: string | null) => {
    if (v) document.documentElement.setAttribute(attr, v);
    else document.documentElement.removeAttribute(attr);
  };

  return (
    <>
      <DemoStrip />
      <main className="mx-auto max-w-[960px] px-4 py-8 sm:px-8">
        <PageTitle title="Design v2 components"
          subtitle="ScholarHelm JA, design polish v2, Stage 2. Invented demo data only. These are shown here before they are applied to the app."
          action={<Button variant="secondary" icon={Download} onClick={() => window.print()}>Print this sheet</Button>} />

        <Panel className="mb-8">
          <p className="mb-2 font-semibold text-ink-900">Try the display settings</p>
          <div className="divide-y divide-rule">
            <Toggle label="Larger text" help="Makes all text 25% larger, as in Settings." checked={large}
              onChange={(v) => { setLarge(v); setRoot('data-text', v ? 'large' : null); }} />
            <Toggle label="High contrast" help="Black text and borders, as in Settings." checked={contrast}
              onChange={(v) => { setContrast(v); setRoot('data-contrast', v ? 'high' : null); }} />
          </div>
        </Panel>

        <H>1. Colours</H>
        <p className="mb-4 text-fg-2">The only colours the app may use. The ratio is the contrast against the background named; text needs 4.5, borders 3.0.</p>
        <ul className="mb-4 divide-y divide-rule rounded-box border border-rule bg-surface">
          {tokens.map((t) => (
            <li key={t.name} className="flex min-h-14 items-center gap-4 px-4 py-2">
              <span aria-hidden="true" className="size-8 shrink-0 rounded-ctl border border-rule" style={{ background: t.hex }} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">{t.name} <span className="font-normal text-fg-2">{t.hex}</span></span>
                <span className="block text-sec text-fg-2">{t.use}</span>
              </span>
              {t.on && <span className="shrink-0 text-right text-sec text-fg-2 tabular-nums">{ratio(t.hex, t.on)}:1 on {t.on}</span>}
            </li>
          ))}
        </ul>
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          <Notice tone="success" title="Success #1E7A46 on #E6F4EC">{ratio('#1E7A46', '#E6F4EC')}:1</Notice>
          <Notice tone="warning" title="Warning #7A4F00 on #FFF4D6">{ratio('#7A4F00', '#FFF4D6')}:1</Notice>
          <Notice tone="error" title="Error #B3261E on #FDECEA">{ratio('#B3261E', '#FDECEA')}:1</Notice>
          <Notice tone="info" title="Info #1B3A5C on #E8EEF5">{ratio('#1B3A5C', '#E8EEF5')}:1</Notice>
        </div>

        <H>2. Type</H>
        <Panel className="mb-4 space-y-4">
          <p className="text-figure font-semibold text-ink-900 tabular-nums">92.9% <span className="text-sec font-normal text-fg-2">32/40, one key figure only</span></p>
          <p className="text-heading font-semibold text-ink-900">Page title, 24/32 <span className="text-sec font-normal text-fg-2">weight 600</span></p>
          <p className="text-section font-semibold text-ink-900">Section title, 20/28</p>
          <p className="text-intro text-fg">Lead text, 18/26, for a short opening line.</p>
          <p className="text-body text-fg">Body text, 16/24. The minimum for anything people read in full.</p>
          <p className="text-sec text-fg-2">Secondary text, 14/20.</p>
          <p className="text-cap text-fg-3">Caption, 12/16. Only for short labels such as "Updated 3:23 pm".</p>
        </Panel>
        <Label>Formats</Label>
        <FigureList figures={[
          { label: 'Date', value: formatDate(sample) },
          { label: 'Date with day', value: formatDateLong(sample) },
          { label: 'Date and time', value: formatDateTime(sample) },
          { label: 'Time', value: formatTime(sample) },
          { label: 'Money', value: formatMoney(12500) },
          { label: 'Reference number', value: formatReference(2027, 1, 123) },
        ]} />

        <H>3. Spacing and shape</H>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          {[4, 8, 16, 24, 32, 48].map((n) => (
            <div key={n} className="text-center text-sec text-fg-2 tabular-nums">
              <div aria-hidden="true" className="mb-1 bg-ink-700" style={{ width: n, height: n }} />{n}
            </div>
          ))}
        </div>
        <p className="mb-4 text-fg-2">Spacing uses only 4, 8, 16, 24, 32 and 48 px. Controls have 6 px corners, panels 8 px. Hairlines, not shadows; the only shadow is on dialogs and messages.</p>

        <H>4. Buttons</H>
        <div className="mb-4 flex flex-wrap gap-2">
          <Button icon={ClipboardCheck}>Mark register</Button>
          <Button variant="secondary" icon={Save}>Save changes</Button>
          <Button variant="danger">Delete notice</Button>
          <Button variant="text">Cancel</Button>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <Button busy>Saving</Button>
          <Button disabled>Send notice</Button>
          <ButtonLink to="/" variant="secondary" icon={Send}>A link styled as a button</ButtonLink>
        </div>
        <Label>Driver's main action, 72 px</Label>
        <Button size="driver" icon={Play} full>Start route</Button>
        <p className="mt-2 mb-4 text-sec text-fg-2">One primary button per screen. Buttons are at least 48 px high, with 8 px between them.</p>

        <H>5. Forms</H>
        <Panel className="mb-4 space-y-6">
          <TextField label="Parent's phone number" type="tel" inputMode="tel" autoComplete="tel" required
            help="Jamaican number, for example 876-555-0101." value={phone}
            onChange={(e) => setPhone(e.currentTarget.value)}
            onLeave={(v) => setPhoneErr(v && !/^876-?\d{3}-?\d{4}$/.test(v) ? 'Enter the number as 876, then 7 digits, for example 876-555-0101.' : null)}
            error={phoneErr} />
          <TextField label="Email address" type="email" autoComplete="email" error="Enter an email address with an @, for example parent@example.com." defaultValue="parent.example.com" />
          <PasswordField label="Password" autoComplete="current-password" defaultValue="Demo-only-2027" />
          <SelectField label="Class" defaultValue="9B">
            <option value="9A">Grade 9A</option>
            <option value="9B">Grade 9B</option>
          </SelectField>
          <TextArea label="Message to parents" help="Short and plain. Parents see this on their phone." defaultValue="Sports day is on Friday 11 December 2026. Students should wear house colours." />
          <div className="divide-y divide-rule">
            <Toggle label="Bus alerts" help="A message when your child boards or leaves the bus." checked={on} onChange={setOn} />
            <Toggle label="Weekly summary" checked={off} onChange={setOff} />
          </div>
        </Panel>
        <p className="mb-4 text-sec text-fg-2">Leave the phone field with a wrong number to see the error. Errors appear when you leave a field, not while you type.</p>

        <H>6. Status badges</H>
        <div className="mb-4 flex flex-wrap gap-2">
          <StatusBadge kind="present">Present</StatusBadge>
          <StatusBadge kind="late">Late</StatusBadge>
          <StatusBadge kind="absent">Absent</StatusBadge>
          <StatusBadge kind="excused">Excused</StatusBadge>
          <StatusBadge kind="released">Released</StatusBadge>
          <StatusBadge kind="draft">Draft</StatusBadge>
          <StatusBadge kind="sent">Sent</StatusBadge>
          <StatusBadge kind="paid">Paid</StatusBadge>
          <StatusBadge kind="overdue">Overdue</StatusBadge>
          <StatusBadge kind="pending">Waiting</StatusBadge>
        </div>

        <H>7. Notices</H>
        <div className="mb-4 space-y-2">
          <Notice tone="info" title="Marks for Term 1 are released on Friday 11 December 2026." />
          <Notice tone="success" title="Register saved.">Grade 9B, 8 December 2026, 8:14 am.</Notice>
          <Notice tone="warning" title="Attendance is below the school's target.">Andre has been present on 32 of 60 days this term. The school may contact you.</Notice>
          <Notice tone="error" title="We could not save this.">Check your connection and try again. Your marks are kept on this phone until then.</Notice>
        </div>

        <H>8. Figures</H>
        <p className="mb-4 text-fg-2">Plain figures in a ruled list replace the large number tiles. Only numbers someone would act on.</p>
        <Section title="Today at Demo High School">
          <FigureList figures={[
            { label: 'Students present', value: '342 of 380' },
            { label: 'Registers not yet taken', value: '3', note: 'Grades 7C, 8A and 10B' },
            { label: 'Alerts waiting', value: '1' },
            { label: 'Fees owing this term', value: formatMoney(486500) },
          ]} />
        </Section>
        <Panel className="mb-8">
          <KeyFigure label="Kemar's attendance this term" value="96.7%" note="Present on 58 of 60 days." />
        </Panel>

        <H>9. Tables</H>
        <p className="mb-4 text-fg-2">On a phone, each row becomes a short stacked entry, so nothing scrolls sideways. Widen the window to see the table, and tap a heading to sort.</p>
        <DataTable caption="Grade 9B attendance" columns={columns} rows={pupils} rowKey={(p) => p.id} />

        <H>10. Lists</H>
        <RowList label="Today's classes">
          <Row to="/" icon={BookOpen} title="Mathematics, Grade 9B" detail="8:00 am to 8:50 am, Room 12" trailing={<StatusBadge kind="present">Register taken</StatusBadge>} />
          <Row to="/" icon={BookOpen} title="Mathematics, Grade 10A" detail="9:00 am to 9:50 am, Room 12" trailing={<StatusBadge kind="pending">Not taken</StatusBadge>} />
          <Row to="/" icon={Users} title="Form time, Grade 9B" detail="12:30 pm to 12:45 pm" />
        </RowList>

        <H>11. Empty, loading and error</H>
        <div className="mb-4 space-y-4">
          <Empty>No notices yet. Notices from the school will appear here.</Empty>
          <Empty action={<Button icon={ClipboardCheck}>Mark register</Button>}>No register has been taken for Grade 9B today.</Empty>
          <SkeletonRows rows={2} />
          <LoadError onRetry={() => toast('Trying again.', 'info')} />
        </div>

        <H>12. Dialogs and messages</H>
        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant="secondary" icon={TriangleAlert} onClick={() => setDialog(true)}>Open a confirm dialog</Button>
          <Button variant="secondary" icon={Bell} onClick={() => toast('Register saved.')}>Show a message</Button>
        </div>
        <p className="mb-4 text-sec text-fg-2">Messages appear at the bottom, are read out by screen readers, and stay for 7 seconds.</p>
        <Dialog open={dialog} onClose={() => setDialog(false)} title="Delete this notice?"
          safe={<Button variant="secondary" onClick={() => setDialog(false)}>Keep notice</Button>}
          confirm={<Button variant="danger" onClick={() => { setDialog(false); toast('Notice deleted.'); }}>Delete</Button>}>
          Parents will no longer see "Sports day on Friday". This cannot be undone.
        </Dialog>

        <H>13. Navigation</H>
        <p className="mb-4 text-fg-2">Bottom bar on phones: icon and label, the current tab in green with a 2 px top rule. Shown here as a picture of the bar.</p>
        <nav aria-label="Example bottom bar" className="mb-8 grid grid-cols-3 rounded-box border border-rule bg-surface">
          {[{ i: CalendarDays, l: 'Today', on: true }, { i: Bus, l: 'Roster', on: false }, { i: Users, l: 'More', on: false }].map(({ i: I, l, on: cur }) => (
            <span key={l} aria-current={cur ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 border-t-2 text-sec ${cur ? 'border-green-700 font-semibold text-green-700' : 'border-transparent text-fg-2'}`}>
              <I aria-hidden="true" className="size-6" />{l}
            </span>
          ))}
        </nav>

        <p className="border-t border-rule pt-4 text-sec text-fg-2">
          ScholarHelm JA by Steven Scale Solutions. Demo data only. [Owner to fill in: crest and official colours, if any.]
        </p>
      </main>
    </>
  );
}

export function Specimen() {
  return (
    <MemoryRouter>
      <ToastHost>
        <Sheet />
      </ToastHost>
    </MemoryRouter>
  );
}
