// Absence notes waiting for a teacher or the school office to review.
import { useCallback, useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '../../design';
import { formatDay } from '../../lib/format';
import { friendlyError, storage, supabase } from '../../lib/supabase';
import { displayName, pupilsById, type AbsenceNote, type Pupil } from './data';
import { t } from '../../lib/i18n';

/** Shows a note's photo from the private store, fetched with the reviewer's own sign-in. Nothing is kept once the page closes. */
function OpenPhoto({ path }: { path: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => () => {
    if (src) URL.revokeObjectURL(src);
  }, [src]);
  async function open() {
    setBusy(true);
    setError(null);
    try {
      setSrc(await storage.openUrl('absence-notes', path));
    } catch (e) {
      setError(friendlyError(e));
    }
    setBusy(false);
  }
  if (src) return <img src={src} alt={t('sAbsenceNotes.photoSentWithThe')} className="w-full max-w-md rounded-control border border-line" />;
  return (
    <>
      <Button variant="ghost" busy={busy} onClick={open}>{t('sAbsenceNotes.openPhoto')}</Button>
      {error && <Alert tone="error" title={t('sAbsenceNotes.couldNotOpenThe')}>{error}</Alert>}
    </>
  );
}

export function AbsenceNotesReview() {
  const [notes, setNotes] = useState<AbsenceNote[] | null>(null);
  const [pupils, setPupils] = useState<Map<string, Pupil>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data, error: e } = await supabase
      .from('absence_notes')
      .select('id, student_id, from_date, to_date, reason, status, review_comment, created_at, photo_path, kind')
      .eq('status', 'pending')
      .is('deleted_at', null)
      .order('created_at')
      .limit(200);
    if (e) return setError(friendlyError(e));
    const list = (data as AbsenceNote[]) ?? [];
    try {
      setPupils(await pupilsById(list.map((n) => n.student_id)));
    } catch (err) {
      return setError(friendlyError(err));
    }
    setNotes(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function review(id: string, approve: boolean) {
    setBusy(id);
    setActionError(null);
    const { error: e } = await supabase.rpc('review_absence_note', { p_note_id: id, p_approve: approve, p_comment: null });
    setBusy(null);
    if (e) setActionError(friendlyError(e));
    else void load();
  }

  return (
    <Card title={t('sAbsenceNotes.absenceNotesToReview')}>
      {error ? <ErrorState message={error} onRetry={load} /> : !notes ? <Skeleton lines={2} /> : notes.length === 0 ? (
        <EmptyState icon={FileText} title={t('sAbsenceNotes.nothingToReview')} />
      ) : (
        <ul className="divide-y divide-line">
          {actionError && <li className="pb-4"><Alert tone="error" title={t('study.notSaved')}>{actionError}</Alert></li>}
          {notes.map((n) => {
            const p = pupils.get(n.student_id);
            return (
              <li key={n.id} className="space-y-2 py-4">
                <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{p ? displayName(p) : 'Pupil'}</span>
                  <Badge kind={n.kind === 'late' ? 'late' : 'pending'}>{n.kind === 'late' ? t('note.lateBadge') : t('note.absenceBadge')}</Badge></p>
                <p className="text-ink-600">
                  {n.from_date === n.to_date ? formatDay(n.from_date) : `${formatDay(n.from_date)} to ${formatDay(n.to_date)}`}
                </p>
                <p>{n.reason}</p>
                {n.photo_path && <OpenPhoto path={n.photo_path} />}
                <div className="flex flex-wrap gap-2">
                  <Button busy={busy === n.id} onClick={() => review(n.id, true)}>{t('sAbsenceNotes.approve')}</Button>
                  <Button variant="secondary" disabled={busy === n.id} onClick={() => review(n.id, false)}>{t('sAbsenceNotes.doNotApprove')}</Button>
                </div>
                <p className="text-caption text-ink-600">{t('sAbsenceNotes.approvingChangesAnyAbsent')}</p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
