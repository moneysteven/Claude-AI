// The student's "My Parent Code" (28 December 2026, the owner's "Student
// Unique QR Code & Instant Parent Linking"), at the top of Me. A crisp QR made
// on the phone, the code under it, one tap to copy, and the parents and
// guardians linked (read-only). The student side has no camera and no
// scanner: this file never opens the camera. A student can only ask a parent
// to unlink; nothing changes until the parent answers.
import { useEffect, useState } from 'react';
import { Check, Copy, ShieldCheck, UserRound } from 'lucide-react';
import { Alert, Button, Card, Dialog, Loadable } from '../../design';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { qrMatrix, qrPath } from '../../lib/qrMake';
import { t } from '../../lib/i18n';
import './children.css';

interface Guardian {
  link_id: string;
  name: string;
  relationship: string;
  linked_at: string;
  source: 'school' | 'qr_code';
  request: { id: string; status: 'pending' | 'accepted' | 'declined'; created_at: string; resolved_at: string | null } | null;
}
interface MyCode { student_id: string; first_name: string; code: string; guardians: Guardian[] }

/** The QR itself: dark squares on white, whatever the phone's theme, so every reader can read it. */
/** kind 'school-id' (Friday 1 January 2027) is the student's school-only ID code on the ID card; 'parent' the parent code. */
export function QrImage({ text, label, kind = 'parent' }: { text: string; label: string; kind?: 'parent' | 'school-id' }) {
  const [path, setPath] = useState<{ d: string; viewBox: string } | null>(null);
  useEffect(() => {
    let live = true;
    void qrMatrix(text).then((m) => live && setPath(qrPath(m)));
    return () => { live = false; };
  }, [text]);
  return (
    <div className="sh-qr-tile" data-qr-tile="">
      {path ? (
        <svg role="img" aria-label={label} viewBox={path.viewBox} shapeRendering="crispEdges" className="sh-qr-svg"
          data-parent-qr={kind === 'parent' ? text : undefined} data-school-id-qr={kind === 'school-id' ? text : undefined}>
          <rect width="100%" height="100%" className="sh-qr-paper" />
          <path d={path.d} className="sh-qr-ink" />
        </svg>
      ) : <span className="sh-qr-wait" aria-hidden="true" />}
    </div>
  );
}

export function ParentCodeCard() {
  const state = useRpc<MyCode>('student_parent_code');
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const [asking, setAsking] = useState<Guardian | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
    window.setTimeout(() => setCopied(null), 2500);
  }

  async function sendRequest(g: Guardian) {
    setBusy(true);
    const { error } = await supabase.rpc('request_unlink', { p_link_id: g.link_id });
    setBusy(false);
    setAsking(null);
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('qr.requestSent', { name: g.name }) });
    state.reload();
  }

  return (
    <div className="space-y-4" data-parent-code-card="">
      <Card title={t('qr.cardTitle')}>
        <Loadable state={state} lines={5}>
          {(d) => (
            <div className="sh-code-card">
              <p className="text-ink-600">{t('qr.cardIntro')}</p>
              <QrImage text={d.code} label={t('qr.qrLabel', { code: d.code })} />
              <p className="sh-code-text" data-parent-code="">{d.code}</p>
              <div className="flex flex-col items-center gap-2">
                <Button variant="secondary" icon={copied === 'yes' ? Check : Copy} onClick={() => void copy(d.code)} className="sh-press" data-copy-code="">
                  {copied === 'yes' ? t('qr.copied') : t('qr.copy')}
                </Button>
                <p className="min-h-5 text-caption text-ink-600" aria-live="polite">{copied === 'no' ? t('qr.copyFailed') : ''}</p>
              </div>
              <p className="flex items-start gap-2 text-caption text-ink-600">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{t('qr.permanent')} {t('qr.keepPrivate')}</span>
              </p>
            </div>
          )}
        </Loadable>
      </Card>
      {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
      {state.data && (
        <Card title={t('qr.linkedTitle')}>
          {state.data.guardians.length === 0 ? (
            <p className="text-ink-600">{t('qr.noneLinked')}</p>
          ) : (
            <ul className="divide-y divide-line" data-linked-guardians="">
              {state.data.guardians.map((g) => {
                const pending = g.request?.status === 'pending';
                const declinedToday = g.request?.status === 'declined' && g.request.resolved_at
                  && Date.now() - new Date(g.request.resolved_at).getTime() < 24 * 3600 * 1000;
                return (
                  <li key={g.link_id} className="sh-person-row" data-guardian-row={g.name}>
                    <UserRound aria-hidden="true" className="sh-area-icon size-5 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-row font-medium text-ink">{g.name}</span>
                      <span className="block text-caption text-ink-600">{g.source === 'qr_code' ? t('qr.byCode') : t('qr.bySchool')}</span>
                      {pending && <span className="block text-caption font-semibold text-ink-600" data-request-pending="">{t('qr.requestPending', { name: g.name })}</span>}
                      {declinedToday && <span className="block text-caption text-ink-600">{t('qr.requestDeclined', { name: g.name })}</span>}
                    </span>
                    {!pending && !declinedToday && (
                      <span className="sh-person-action"><Button variant="ghost" onClick={() => setAsking(g)} aria-label={t('qr.requestUnlinkNamed', { name: g.name })} data-request-unlink="">
                        {t('qr.requestUnlink')}
                      </Button></span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}
      <Dialog open={asking !== null} title={t('qr.requestTitle', { name: asking?.name ?? '' })} onClose={() => setAsking(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAsking(null)}>{t('qr.cancel')}</Button>
            <Button busy={busy} onClick={() => asking && void sendRequest(asking)} data-confirm-request="">{t('qr.requestSend')}</Button>
          </>
        }>
        <p>{t('qr.requestBody', { name: asking?.name ?? '' })}</p>
      </Dialog>
    </div>
  );
}
