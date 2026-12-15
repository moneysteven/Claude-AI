// Design check page: every shared part on one screen, with invented text.
// Only in development (npm run dev, /design-check). It is never in the
// build that goes to phones.
import { useState } from 'react';
import { Bell, Bus, ClipboardCheck, Inbox, Mail, Save } from 'lucide-react';
import { Alert, Badge, Button, Card, Chip, ChipRow, EmptyState, ErrorState, ListRow, PageHeader, PasswordField, Skeleton, TextField, Toggle, sheetClass } from './index';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="px-1 text-title-sm font-bold">{title}</h2>
      {children}
    </section>
  );
}

const TEXT: [string, string][] = [
  ['text-large', 'Large title'], ['text-title', 'Title'], ['text-title-sm', 'Section title'], ['text-driver', 'Driver button'],
  ['text-body', 'Body text for reading'], ['text-subhead', 'Chips and second lines'], ['text-caption', 'Caption and detail text'], ['text-footnote', 'Tab labels, the smallest'],
];
const COLOURS = ['bg-page', 'bg-white', 'bg-fill', 'bg-helm', 'bg-tint', 'bg-good', 'bg-warn', 'bg-danger', 'bg-dot-green', 'bg-dot-orange', 'bg-dot-red', 'bg-ink-600', 'bg-line'];

export default function Gallery() {
  const [on, setOn] = useState(true);
  const [chip, setChip] = useState('Students');
  return (
    <div className="min-h-dvh bg-page px-4 pb-16 pt-6">
      <div className="mx-auto max-w-md space-y-8">
        <PageHeader title="Design check" subtitle="Every shared part, invented text only." />
        <Section title="Text sizes">
          <Card>
            {TEXT.map(([c, l]) => <p key={c} className={`${c} ${c.includes('title') || c === 'text-large' ? 'font-bold' : ''}`}>{l} <span className="text-caption text-ink-600">({c})</span></p>)}
          </Card>
        </Section>
        <Section title="Colours">
          <div className="grid grid-cols-5 gap-2">
            {COLOURS.map((c) => <div key={c} className="text-center"><div className={`h-10 rounded-control border border-line ${c}`} /><p className="mt-1 text-caption text-ink-600">{c.slice(3)}</p></div>)}
          </div>
        </Section>
        <Section title="Buttons">
          <Card>
            <div className="flex flex-wrap gap-2">
              <Button icon={Save}>Save</Button>
              <Button variant="secondary">Not Now</Button>
              <Button variant="ghost">Mark all read</Button>
              <Button variant="danger">Emergency</Button>
              <Button busy>Saving</Button>
            </div>
            <div className="mt-3"><Button size="driver" full icon={Bus}>Start Route</Button></div>
          </Card>
        </Section>
        <Section title="Fields">
          <Card>
            <div className="space-y-4">
              <TextField label="Email" placeholder="name@example.com" />
              <TextField label="Student number" help="For example DHS-0001." />
              <TextField label="Phone" error="Enter a phone number, like 876-555-0101." defaultValue="555" />
              <PasswordField label="Password" defaultValue="Demo-only-2027-JA" />
              <Toggle label="Bus alerts" help="Tell me when the bus is near." checked={on} onChange={setOn} />
            </div>
          </Card>
        </Section>
        <Section title="Chips">
          <ChipRow label="Which list">
            {['Students', 'Attendance', 'Staff', 'Parents', 'Drivers'].map((t) => (
              <Chip key={t} selected={chip === t} onClick={() => setChip(t)}>{t}</Chip>
            ))}
          </ChipRow>
        </Section>
        <Section title="Card and list rows">
          <Card title="Alerts from the school" action={<Button variant="ghost">Mark all read</Button>}>
            <div className="divide-y divide-line">
              <ListRow to="#" icon={ClipboardCheck} title="Kemar was marked absent" detail="Form 7A · 8:10 am" trailing={<Badge kind="pending">New</Badge>} />
              <ListRow to="#" icon={Bus} title="Bus is on the way" detail="Route 1 · about 10 min late" />
              <ListRow to="#" icon={Bell} title="Early dismissal Friday" detail="12 noon. Please arrange collection." />
            </div>
          </Card>
        </Section>
        <Section title="Badges">
          <div className="flex flex-wrap gap-2">
            <Badge kind="present">Present</Badge><Badge kind="late">Late</Badge><Badge kind="absent">Absent</Badge>
            <Badge kind="excused">Excused</Badge><Badge kind="pending">Pending</Badge><Badge kind="overdue">Overdue</Badge><Badge kind="neutral">Draft</Badge>
          </div>
        </Section>
        <Section title="Banners">
          <Alert tone="info" title="Signed out">You were signed out because the app was not used for a while.</Alert>
          <Alert tone="success" title="Saved">The register for 7A is saved.</Alert>
          <Alert tone="warning" title="Consent needed for Jaheim">The school needs your decision.</Alert>
          <Alert tone="error" title="Not signed in">That email and password don't match.</Alert>
        </Section>
        <Section title="Sheet">
          <div className={`${sheetClass} w-full`}>
            <h2 className="mb-2 text-title-sm font-bold">Send an emergency alert?</h2>
            <p className="mb-6">The school office and the transport lead are told at once.</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="secondary">Cancel</Button><Button variant="danger">Send Alert</Button></div>
          </div>
        </Section>
        <Section title="Empty, loading and error">
          <Card><EmptyState icon={Inbox} title="No homework due">New homework from your teachers shows here.</EmptyState></Card>
          <Skeleton lines={2} />
          <ErrorState message="Check your connection and try again." onRetry={() => undefined} />
        </Section>
        <Section title="Corners and shadows">
          <div className="grid grid-cols-4 gap-3 text-center text-caption text-ink-600">
            <div><div className="h-14 rounded-chip bg-white shadow-card" />8 chip</div>
            <div><div className="h-14 rounded-control bg-white shadow-card" />12 button</div>
            <div><div className="h-14 rounded-card bg-white shadow-card" />16 card</div>
            <div><div className="h-14 rounded-sheet bg-white shadow-dialog" />22 sheet</div>
          </div>
        </Section>
        <Section title="Icons">
          <Card><div className="flex items-center gap-4"><Mail className="size-5 text-helm" /><Mail className="size-6 text-helm" /><Bell className="size-5" /><Bell className="size-6" /><span className="text-caption text-ink-600">20 in lists, 24 in tabs and headers</span></div></Card>
        </Section>
      </div>
    </div>
  );
}
