// The 2-tap Spotlight, Merit and Concern logger (Stage 1, Checkpoint 3, item 6; Friday 1 January 2027).
// Tap the star beside a pupil (in the register or a class list), tap a kind, write a line, save.
//   Spotlight: parents see it on Home (public.log_student_note tells them).
//   Merit: the existing merit points (public.give_merit).
//   Concern: staff only; parents never see it (row rule on student_notes).
import { useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';
import { Alert, Button, Chip, ChipRow, Dialog, TextField } from '../../design';
import { t } from '../../lib/i18n';
import { friendlyError, supabase } from '../../lib/supabase';
import { MERIT_REASONS, type MeritReason } from './shared';

type Kind = 'spotlight' | 'merit' | 'concern';

export function QuickNoteButton({ studentId, name }: { studentId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" icon={Star} onClick={() => setOpen(true)} aria-label={t('spot.button', { name: name.split(' ')[0] ?? name })} data-quick-note={name}>
        <span className="sr-only">{t('spot.title')}</span>
      </Button>
      {open && <QuickNoteSheet studentId={studentId} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}

export function QuickNoteSheet({ studentId, name, onClose }: { studentId: string; name: string; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>('spotlight');
  const [text, setText] = useState('');
  const [points, setPoints] = useState(1);
  const [reason, setReason] = useState<MeritReason>('excellent_work');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const canSave = kind === 'merit' || text.trim().length >= 3;
  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    const { error: err } = kind === 'merit'
      ? await supabase.rpc('give_merit', { p_student_id: studentId, p_points: points, p_reason: reason })
      : await supabase.rpc('log_student_note', { p_student: studentId, p_kind: kind, p_body: text });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setDone(kind === 'merit' ? t('spot.savedMerit') : kind === 'spotlight' ? t('spot.savedSpot', { name }) : t('spot.savedConcern'));
  }
  const help = kind === 'spotlight' ? t('spot.spotlightHelp') : kind === 'merit' ? t('spot.meritHelp') : t('spot.concernHelp');
  return (
    <Dialog open title={t('spot.sheet', { name })} onClose={onClose}
      actions={done ? <Button onClick={onClose}>{t('sheet.done')}</Button> : <>
        <Button variant="secondary" onClick={onClose}>{t('qr.cancel')}</Button>
        <Button busy={busy} disabled={!canSave} onClick={() => void save()} data-quick-note-save="">{t('spot.save')}</Button>
      </>}>
      {done ? <Alert tone="success" title={done} /> : (
        <form onSubmit={save} className="space-y-4" data-quick-note-sheet="">
          {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
          <ChipRow label={t('spot.kind')}>
            <Chip selected={kind === 'spotlight'} onClick={() => setKind('spotlight')} data-note-kind="spotlight">{t('spot.spotlight')}</Chip>
            <Chip selected={kind === 'merit'} onClick={() => setKind('merit')} data-note-kind="merit">{t('spot.merit')}</Chip>
            <Chip selected={kind === 'concern'} onClick={() => setKind('concern')} data-note-kind="concern">{t('spot.concern')}</Chip>
          </ChipRow>
          <p className="text-caption text-ink-600">{help}</p>
          {kind === 'merit' ? (
            <>
              <ChipRow label={t('spot.points')}>
                {[1, 2, 3].map((n) => <Chip key={n} selected={points === n} onClick={() => setPoints(n)}>{String(n)}</Chip>)}
              </ChipRow>
              <ChipRow label={t('spot.reason')}>
                {MERIT_REASONS.map((r) => <Chip key={r.value} selected={reason === r.value} onClick={() => setReason(r.value)}>{r.label}</Chip>)}
              </ChipRow>
            </>
          ) : (
            <TextField label={t('spot.text')} value={text} maxLength={400} onChange={(e) => setText(e.target.value)} autoFocus data-quick-note-text="" />
          )}
        </form>
      )}
    </Dialog>
  );
}
