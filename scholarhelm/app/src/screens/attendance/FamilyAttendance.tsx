// Parent: attendance for each child, the days missed, and absence notes.
import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Camera, Send } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Loadable, PageHeader, Skeleton, FigureList, DateField, TextArea } from '../../design/v2';
import { formatDate, formatPercent, todayJm } from '../../lib/format';
import { useAuth } from '../../auth/AuthProvider';
import { friendlyError, storage, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import type { Child } from '../home/FamilyHome';
import { daysBefore, MARK_LABEL, type AbsenceNote, type Mark } from './data';

interface Summary { sessions: number; present: number; late: number; absent: number; excused: number; attendance_percent: number | null; alert_percent: number | null; at_risk: boolean | null }
interface DayMark { status: Mark; register_date: string }

const WINDOW_DAYS = 60;

/** Shrinks a photo before upload (longest side 1600 px, JPEG), to save data and storage. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the photo'))), 'image/jpeg', 0.7));
}

/**
 * Photos of a doctor's or parent's note. SWITCHED OFF for every school
 * until the attorney has reviewed them (they may hold health details).
 * The owner switches them on per school in the database; see
 * docs/stage-6/OWNER-DECISIONS.md.
 */
function usePhotosEnabled(school: string | undefined): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!school) return;
    void supabase.rpc('absence_photos_enabled', { p_school: school }).then(({ data }) => setOn(data === true));
  }, [school]);
  return on;
}

function NoteForm({ child, onSent }: { child: Child; onSent: () => void }) {
  const { active } = useAuth();
  const school = active?.school?.id;
  const photosOn = usePhotosEnabled(school);
  const [photo, setPhoto] = useState<File | null>(null);
  const today = todayJm();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    let path: string | null = null;
    if (photo && photosOn && school) {
      try {
        path = `${school}/absence-notes/${crypto.randomUUID()}.jpg`;
        await storage.upload('absence-notes', path, await shrinkPhoto(photo));
      } catch (err) {
        setBusy(false);
        return setError(friendlyError(err));
      }
    }
    const { error: err } = await supabase.rpc('submit_absence_note', { p_student_id: child.id, p_from: from, p_to: to, p_reason: reason, p_photo_path: path });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setSent(true);
    setReason('');
    setPhoto(null);
    onSent();
  }

  if (sent) {
    return (
      <Alert tone="success" title="Note sent" action={<Button variant="ghost" onClick={() => setSent(false)}>Send another</Button>}>
        {child.first_name}'s teacher will review it.
      </Alert>
    );
  }
  return (
    <form onSubmit={send} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField label="First day away" required value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
        <DateField label="Last day away" required value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </div>
      <TextArea id={`reason-${child.id}`} label="Reason" required minLength={3} maxLength={1000} rows={3} value={reason}
        onChange={(e) => setReason(e.target.value)} help='A few words are enough, for example "Fever, saw the doctor".' />
      {photosOn && (
        <div>
          <label htmlFor={`photo-${child.id}`} className="mb-1 flex items-center gap-2 font-semibold"><Camera aria-hidden="true" className="size-5" /> Photo of a note (optional)</label>
          <input id={`photo-${child.id}`} type="file" accept="image/jpeg,image/png,image/webp" capture="environment"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="block w-full text-body" aria-describedby={`photo-help-${child.id}`} />
          <p id={`photo-help-${child.id}`} className="mt-1 text-sec text-fg-2">Only {child.first_name}'s teachers and the school office can open it. Do not send other health records.</p>
        </div>
      )}
      {error && <Alert tone="error" title="Not sent">{error}</Alert>}
      <Button type="submit" icon={Send} busy={busy}>Send absence note</Button>
    </form>
  );
}

function ChildAttendance({ child }: { child: Child }) {
  const today = todayJm();
  const from = daysBefore(today, WINDOW_DAYS);
  const summary = useRpc<Summary>('attendance_summary', { p_student_id: child.id, p_from: from, p_to: today });
  const [days, setDays] = useState<DayMark[] | null>(null);
  const [notes, setNotes] = useState<AbsenceNote[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const [m, n] = await Promise.all([
      supabase.from('attendance_marks').select('status, attendance_registers!inner(register_date)')
        .eq('student_id', child.id).neq('status', 'present')
        .gte('attendance_registers.register_date', from)
        .order('register_date', { referencedTable: 'attendance_registers', ascending: false }),
      supabase.from('absence_notes').select('id, student_id, from_date, to_date, reason, status, review_comment, created_at')
        .eq('student_id', child.id).is('deleted_at', null).order('created_at', { ascending: false }).limit(10),
    ]);
    if (m.error || n.error) return setError(friendlyError(m.error ?? n.error));
    const rows = ((m.data ?? []) as unknown as { status: Mark; attendance_registers: { register_date: string } }[])
      .map((r) => ({ status: r.status, register_date: r.attendance_registers.register_date }))
      .sort((a, b) => b.register_date.localeCompare(a.register_date));
    setDays(rows);
    setNotes((n.data as AbsenceNote[]) ?? []);
  }, [child.id, from]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-labelledby={`h-${child.id}`} className="space-y-4">
      <h2 id={`h-${child.id}`} className="text-section font-semibold">{child.first_name} {child.last_name}{child.class ? ` · ${child.class}` : ''}</h2>
      <Loadable state={summary} lines={1}>
        {(s) => (
          <FigureList label={`Attendance for ${child.first_name}, last ${WINDOW_DAYS} days`} figures={[
            { label: `Present, last ${WINDOW_DAYS} days`, value: <span className={s.at_risk ? 'text-error' : undefined}>{formatPercent(s.attendance_percent)}</span>,
              note: s.alert_percent != null ? `${s.at_risk ? 'Below the' : 'School'} target ${formatPercent(s.alert_percent)}` : undefined },
            { label: 'Days absent', value: s.absent },
            { label: 'Days late', value: s.late },
            { label: 'Days excused', value: s.excused },
          ]} />
        )}
      </Loadable>
      <Card title="Days missed or late">
        {error ? <ErrorState message={error} onRetry={load} /> : !days ? <Skeleton lines={2} /> : days.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="Here every day">No absences or late arrivals in the last {WINDOW_DAYS} days.</EmptyState>
        ) : (
          <ul className="divide-y divide-rule">
            {days.map((d) => (
              <li key={`${d.register_date}-${d.status}`} className="flex items-center justify-between py-4">
                <span>{formatDate(d.register_date)}</span>
                <Badge kind={d.status === 'excused' ? 'excused' : d.status === 'late' ? 'late' : 'absent'}>{MARK_LABEL[d.status]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Send an absence note">
        <NoteForm child={child} onSent={load} />
        {notes.length > 0 && (
          <ul className="mt-4 divide-y divide-rule border-t border-rule" aria-label="Notes you sent">
            {notes.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-4">
                <span>{n.from_date === n.to_date ? formatDate(n.from_date) : `${formatDate(n.from_date)} to ${formatDate(n.to_date)}`}: {n.reason}</span>
                <Badge kind={n.status === 'approved' ? 'approved' : n.status === 'rejected' ? 'absent' : 'pending'}>
                  {n.status === 'approved' ? 'Approved' : n.status === 'rejected' ? 'Not approved' : 'Waiting'}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

export function FamilyAttendance() {
  const family = useRpc<{ children: Child[] }>('home_family');
  return (
    <>
      <PageHeader title="Attendance" />
      <Loadable state={family}>
        {(d) => d.children.length === 0 ? <EmptyState icon={CalendarCheck} title="No children linked yet" /> : (
          <div className="space-y-8">{d.children.map((c) => <ChildAttendance key={c.id} child={c} />)}</div>
        )}
      </Loadable>
    </>
  );
}
