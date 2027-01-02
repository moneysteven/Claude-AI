// The school admin's view of one student's parents and guardians, with the
// emergency "Unlink guardian" (28 December 2026, the owner's "Student Unique
// QR Code & Instant Parent Linking"): for a court order, a custody matter or a
// wrong link. It needs a reason, which goes in the audit log, and the parent
// is told the school removed the link. Opened from People, Students.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Printer, UserRound } from 'lucide-react';
import { Alert, Button, Dialog, HoldButton, Loadable, TextField } from '../../design';
import '../children/children.css';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { formatDay } from '../../lib/format';
import { t } from '../../lib/i18n';

interface Link { link_id: string; name: string; relationship: string; linked_at: string; source: 'school' | 'qr_code' }

export function GuardiansDialog({ student, onClose }: { student: { id: string; name: string } | null; onClose: () => void }) {
  // Nothing at all while closed: a closed sheet must not leave a loading placeholder on People.
  return student ? <GuardiansSheet student={student} onClose={onClose} /> : null;
}

function GuardiansSheet({ student, onClose }: { student: { id: string; name: string }; onClose: () => void }) {
  const state = useRpc<Link[]>(student ? 'admin_student_guardians' : null, { p_student: student?.id });
  const [unlinking, setUnlinking] = useState<Link | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  // "Smith, Ana" reads as "Ana Smith" in sentences.
  const child = student ? student.name.split(', ').reverse().join(' ') : '';
  // Checkpoint 6 (owner, 28 December 2026): one student's parent link slip, for a pupil with no login.
  const navigate = useNavigate();
  const firstName = student ? (student.name.split(', ')[1] ?? student.name) : '';

  async function unlink(l: Link) {
    setBusy(true);
    const { error } = await supabase.rpc('admin_unlink_guardian', { p_link_id: l.link_id, p_reason: reason });
    setBusy(false);
    if (error) { setNote({ ok: false, text: friendlyError(error) }); return; }
    setUnlinking(null);
    setReason('');
    setNote({ ok: true, text: t('guard.done', { name: l.name, child }) });
    state.reload();
  }

  const close = () => { setUnlinking(null); setReason(''); setNote(null); onClose(); };

  // One sheet that turns into the confirmation (two sheets swapping at once is not reliable on phones).
  const confirming = unlinking !== null;
  return (
    <Dialog open={student !== null} title={confirming ? t('guard.unlinkTitle', { name: unlinking.name }) : t('guard.title')}
      onClose={confirming ? () => setUnlinking(null) : close}
      actions={confirming ? (
        <>
          <Button variant="secondary" onClick={() => setUnlinking(null)}>{t('guard.cancel')}</Button>
          <HoldButton busy={busy} disabled={reason.trim().length < 3} onConfirm={() => void unlink(unlinking)} data-confirm-unlink="">
            {t('guard.unlink')}
          </HoldButton>
        </>
      ) : <Button variant="secondary" onClick={close}>{t('guard.close')}</Button>}>
      {confirming ? (
        <div className="space-y-4" data-guardian-confirm="">
          <p>{t('guard.unlinkBody', { name: unlinking.name, child })}</p>
          <TextField label={t('guard.reason')} value={reason} maxLength={300} onChange={(e) => setReason(e.currentTarget.value)} data-unlink-reason="" />
          {note && !note.ok && <Alert tone="error" title={t('kids.notDone')}>{note.text}</Alert>}
        </div>
      ) : (
        <div className="space-y-4" data-guardians-sheet="">
          <p className="text-ink-600">{t('guard.of', { name: child })}</p>
          <div className="space-y-2" data-slip-offer="">
            <Button variant="secondary" icon={Printer} onClick={() => { const id = student.id; close(); navigate(`/people/link-slip?student=${encodeURIComponent(id)}`); }} data-open-slip="">
              {t('slip.button')}
            </Button>
            <p className="text-caption text-ink-600">{t('slip.buttonHelp', { name: firstName })}</p>
          </div>
          {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
          <Loadable state={state} lines={2}>
            {(links) => links.length === 0 ? <p className="text-ink-600">{t('guard.none')}</p> : (
              <ul className="divide-y divide-line">
                {links.map((l) => (
                  <li key={l.link_id} className="sh-person-row" data-guardian-link={l.name}>
                    <UserRound aria-hidden="true" className="sh-area-icon size-5 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-row font-medium text-ink">{l.name}</span>
                      <span className="block text-caption text-ink-600">
                        {l.source === 'qr_code' ? t('guard.byCode') : t('guard.bySchool')} · {t('guard.since', { date: formatDay(l.linked_at) })}
                      </span>
                    </span>
                    <span className="sh-person-action"><Button variant="ghost" onClick={() => { setNote(null); setUnlinking(l); }} aria-label={t('guard.unlinkNamed', { name: l.name })} data-unlink-guardian="">
                      {t('guard.unlink')}
                    </Button></span>
                  </li>
                ))}
              </ul>
            )}
          </Loadable>
        </div>
      )}
    </Dialog>
  );
}
