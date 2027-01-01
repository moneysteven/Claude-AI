// Parent: attendance for each child, the days missed, and absence notes.
import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Camera, ImagePlus, Send, X } from 'lucide-react';
import { Alert, Badge, Button, Card, Chip, ChipRow, DateField, EmptyState, ErrorState, Loadable, PageHeader, Skeleton, Stat, buttonClass } from '../../design';
import { formatDay, formatPercent, todayJm } from '../../lib/format';
import { useAuth } from '../../auth/AuthProvider';
import { friendlyError, storage, supabase } from '../../lib/supabase';
import { useRpc, type RpcState } from '../../lib/useRpc';
import type { Child } from '../home/FamilyHome';
import { daysBefore, MARK_LABEL, type AbsenceNote, type Mark } from './data';
import { t } from '../../lib/i18n';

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

function NoteForm({ child, photosOn, onSent }: { child: Child; photosOn: boolean; onSent: () => void }) {
  const { active } = useAuth();
  const school = active?.school?.id;
  const [photo, setPhoto] = useState<File | null>(null);
  const today = todayJm();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  // Checkpoint 3 (1 January 2027): a note says "away" (one or more days) or "late" (one day).
  const [kind, setKind] = useState<'absence' | 'late'>('absence');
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
        // Through the inbox: the server checks and re-encodes the picture (step 3).
        path = await storage.checked('absence_note', school, child.id, await shrinkPhoto(photo));
      } catch (err) {
        setBusy(false);
        return setError(friendlyError(err));
      }
    }
    const { error: err } = await supabase.rpc('submit_family_note', {
      p_student_id: child.id, p_kind: kind, p_from: from, p_to: kind === 'late' ? from : to, p_reason: reason, p_photo_path: path,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setSent(true);
    setReason('');
    setPhoto(null);
    onSent();
  }

  if (sent) {
    return (
      <Alert tone="success" title={t('sFamilyAttendance.noteSent')} action={<Button variant="ghost" onClick={() => setSent(false)}>{t('sFamilyAttendance.sendAnother')}</Button>}>
        {child.first_name}{t('sFamilyAttendance.sTeacherWillReview')}
      </Alert>
    );
  }
  return (
    <form onSubmit={send} className="space-y-4" data-note-form={child.id}>
      <ChipRow label={t('note.kindLabel')}>
        <Chip selected={kind === 'absence'} onClick={() => setKind('absence')} data-note-kind="absence">{t('note.kindAbsent')}</Chip>
        <Chip selected={kind === 'late'} onClick={() => setKind('late')} data-note-kind="late">{t('note.kindLate')}</Chip>
      </ChipRow>
      {kind === 'late' ? (
        <DateField label={t('note.lateDay')} required value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField label={t('sFamilyAttendance.firstDayAway')} required value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
          <DateField label={t('sFamilyAttendance.lastDayAway')} required value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
      )}
      <div>
        <label htmlFor={`reason-${child.id}`} className="mb-1 block px-1 text-caption font-semibold text-ink-600">{t('sFamilyAttendance.reason')}</label>
        <textarea id={`reason-${child.id}`} required minLength={3} maxLength={1000} rows={3} value={reason}
          onChange={(e) => setReason(e.target.value)} className="w-full rounded-control border border-ink-500 bg-white p-4 focus:border-2 focus:border-helm"
          aria-describedby={`reason-help-${child.id}`} />
        <p id={`reason-help-${child.id}`} className="mt-1 text-caption text-ink-600">{t('sFamilyAttendance.aFewWordsAre')}</p>
      </div>
      {photosOn && (
        <fieldset aria-describedby={`photo-help-${child.id}`}>
          <legend className="mb-2 flex items-center gap-2 font-semibold"><Camera aria-hidden="true" className="size-5" /> {t('sFamilyAttendance.photoOfANote')}</legend>
          {photo ? (
            <div className="flex items-center gap-4 rounded-control bg-page px-4 py-2">
              <ImagePlus aria-hidden="true" className="size-5 shrink-0 text-helm" />
              <span className="min-w-0 flex-1 truncate">{photo.name}</span>
              <Button variant="ghost" icon={X} onClick={() => setPhoto(null)} aria-label={`Remove ${photo.name}`}>{t('mfa.removeButton')}</Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {/* Each button is a label for a hidden file picker: "Take Photo" opens the camera, "Choose Photo" the phone's photos. */}
              <label className={`${buttonClass('secondary')} cursor-pointer`}>
                <Camera aria-hidden="true" className="size-5" /> {t('sFamilyAttendance.takePhoto')}
                <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" aria-label={t('sFamilyAttendance.takeAPhotoOf')}
                  onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
              <label className={`${buttonClass('secondary')} cursor-pointer`}>
                <ImagePlus aria-hidden="true" className="size-5" /> {t('sFamilyAttendance.choosePhoto')}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={t('sFamilyAttendance.photoOfANote2')}
                  onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
            </div>
          )}
          <p id={`photo-help-${child.id}`} className="mt-1 text-caption text-ink-600">{t('sFamilyAttendance.only')} {child.first_name}{t('sFamilyAttendance.sTeachersAndThe')}</p>
        </fieldset>
      )}
      {error && <Alert tone="error" title={t('messages.notSent')}>{error}</Alert>}
      <Button type="submit" icon={Send} busy={busy}>{t('sFamilyAttendance.sendAbsenceNote')}</Button>
    </form>
  );
}

interface SummaryRow { student_id: string; summary: Summary }
interface RecordRow { student_id: string; record: { attendance?: DayMark[] } | null }

/**
 * N+1 pass (29 December 2026): every child's days missed and absence notes in
 * two requests for the whole family, not two per child. The days still come
 * through open_student_record, which logs each child's record being opened
 * (step 3); the notes through the row rules, the newest 10 per child.
 */
function useFamilyDays(ids: string[], from: string) {
  const [days, setDays] = useState<Record<string, DayMark[]> | null>(null);
  const [notes, setNotes] = useState<Record<string, AbsenceNote[]>>({});
  const [error, setError] = useState<string | null>(null);
  const key = ids.join(',');
  const load = useCallback(async () => {
    if (!key) return;
    const list = key.split(',');
    setError(null);
    const [m, n] = await Promise.all([
      supabase.rpc('family_attendance_records', { p_students: list }),
      supabase.from('students').select('id, absence_notes(id, student_id, from_date, to_date, reason, status, review_comment, created_at, kind)')
        .in('id', list).is('absence_notes.deleted_at', null)
        .order('created_at', { referencedTable: 'absence_notes', ascending: false }).limit(10, { referencedTable: 'absence_notes' }),
    ]);
    if (m.error || n.error) return setError(friendlyError(m.error ?? n.error));
    const byChild: Record<string, DayMark[]> = {};
    for (const r of (m.data as RecordRow[] | null) ?? []) {
      byChild[r.student_id] = (r.record?.attendance ?? [])
        .filter((d) => d.status !== 'present' && d.register_date >= from)
        .map((d) => ({ status: d.status, register_date: d.register_date }))
        .sort((a, b) => b.register_date.localeCompare(a.register_date));
    }
    const notesBy: Record<string, AbsenceNote[]> = {};
    for (const r of (n.data as { id: string; absence_notes: AbsenceNote[] | null }[] | null) ?? []) notesBy[r.id] = r.absence_notes ?? [];
    setDays(byChild);
    setNotes(notesBy);
  }, [key, from]);
  useEffect(() => {
    void load();
  }, [load]);
  return { days, notes, error, load };
}

function ChildAttendance({ child, summary, days: allDays, notes: allNotes, error, load, photosOn }: {
  child: Child; summary: RpcState<Summary>; days: Record<string, DayMark[]> | null; notes: Record<string, AbsenceNote[]>;
  error: string | null; load: () => void; photosOn: boolean;
}) {
  const days = allDays ? (allDays[child.id] ?? []) : null;
  const notes = allNotes[child.id] ?? [];
  // Home's "Send an absence or late note" opens this page at the child's note form.
  useEffect(() => {
    if (window.location.hash === `#note-${child.id}`) document.getElementById(`note-${child.id}`)?.scrollIntoView({ block: 'start' });
  }, [child.id]);

  return (
    <section aria-labelledby={`h-${child.id}`} className="space-y-4">
      <h2 id={`h-${child.id}`} className="px-1 text-title-sm font-bold">{child.first_name} {child.last_name}{child.class ? ` · ${child.class}` : ''}</h2>
      <Loadable state={summary} lines={1}>
        {(s) => (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label={`Last ${WINDOW_DAYS} days`} value={formatPercent(s.attendance_percent)} pct={s.attendance_percent} kind="attendance"
              detail={s.alert_percent != null ? `School target ${formatPercent(s.alert_percent)}` : undefined} />
            <Stat label={t('admin.absent')} value={s.absent} reg={s.absent ? 'absent' : undefined} />
            <Stat label={t('admin.late')} value={s.late} reg={s.late ? 'late' : undefined} />
            <Stat label={t('sFamilyAttendance.excused')} value={s.excused} />
          </div>
        )}
      </Loadable>
      <Card title={t('sFamilyAttendance.daysMissedOrLate')}>
        {error ? <ErrorState message={error} onRetry={load} /> : !days ? <Skeleton lines={2} /> : days.length === 0 ? (
          <EmptyState icon={CalendarCheck} title={t('sFamilyAttendance.hereEveryDay')}>{t('sFamilyAttendance.noAbsencesOrLate')} {WINDOW_DAYS} {t('sFamilyAttendance.days')}</EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {days.map((d) => (
              <li key={`${d.register_date}-${d.status}`} className="flex items-center justify-between py-4">
                <span>{formatDay(d.register_date)}</span>
                <Badge kind={d.status === 'excused' ? 'excused' : d.status === 'late' ? 'late' : 'absent'}>{MARK_LABEL[d.status]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div id={`note-${child.id}`} className="scroll-mt-24"><Card title={t('family.sendNote')}>
        <NoteForm child={child} photosOn={photosOn} onSent={load} />
        {!photosOn && <p className="mt-2 text-caption text-ink-600">{t('note.photoOff')}</p>}
        {notes.length > 0 && (
          <ul className="mt-4 divide-y divide-line border-t border-line" aria-label={t('sFamilyAttendance.notesYouSent')}>
            {notes.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-4">
                <span><span className="font-semibold">{n.kind === 'late' ? t('note.lateBadge') : t('note.absenceBadge')}</span>{' · '}{n.from_date === n.to_date ? formatDay(n.from_date) : `${formatDay(n.from_date)} to ${formatDay(n.to_date)}`}: {n.reason}</span>
                <Badge kind={n.status === 'approved' ? 'approved' : n.status === 'rejected' ? 'absent' : 'pending'}>
                  {n.status === 'approved' ? 'Approved' : n.status === 'rejected' ? 'Not approved' : 'Waiting'}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card></div>
    </section>
  );
}

export function FamilyAttendance() {
  const family = useRpc<{ children: Child[] }>('home_family');
  return (
    <>
      <PageHeader title={t('sFamilyAttendance.attendance')} />
      <Loadable state={family}>
        {(d) => d.children.length === 0 ? <EmptyState icon={CalendarCheck} title={t('family.noChildren')} /> : <Children kids={d.children} />}
      </Loadable>
    </>
  );
}

/** The children's panels: one request each for the summaries, the days and the notes, whatever the number of children. */
function Children({ kids }: { kids: Child[] }) {
  const { active } = useAuth();
  const photosOn = usePhotosEnabled(active?.school?.id);
  const today = todayJm();
  const from = daysBefore(today, WINDOW_DAYS);
  const ids = kids.map((c) => c.id);
  const sums = useRpc<SummaryRow[]>('family_attendance_summaries', { p_students: ids, p_from: from, p_to: today });
  const fam = useFamilyDays(ids, from);
  return (
    <div className="space-y-8">{kids.map((c) => (
      <ChildAttendance key={c.id} child={c} summary={{ ...sums, data: sums.data?.find((r) => r.student_id === c.id)?.summary ?? null }}
        days={fam.days} notes={fam.notes} error={fam.error} load={() => void fam.load()} photosOn={photosOn} />
    ))}</div>
  );
}
