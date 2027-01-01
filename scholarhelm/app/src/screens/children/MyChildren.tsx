// The parent's "My Children" (28 December 2026, the owner's "Student Unique QR
// Code & Instant Parent Linking"): every child linked to this account, at any
// school, how each was linked, "Add child" (the scanner), and "Remove child"
// with a confirmation sheet. Only the parent removes a child. When a child
// has asked to unlink, a banner says "[Student Name] requested to unlink your
// account." with Accept and Decline; nothing changes until the parent picks.
import { useState } from 'react';
import { GraduationCap, Plus, UserMinus } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, Dialog, EmptyState, Loadable, PageHeader } from '../../design';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { initialsOf } from '../../lib/schoolDay';
import { t } from '../../lib/i18n';
import './children.css';
import { Avatar } from '../../design/Avatar';
import { SafetyCards, useSafetyCards } from './SafetyCard';

export interface LinkedChild {
  link_id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  class: string | null;
  school: string;
  linked_at: string;
  source: 'school' | 'qr_code';
  request: { id: string; created_at: string } | null;
}

export default function MyChildren() {
  const state = useRpc<LinkedChild[]>('my_children_links');
  // The Medical & Safety cards are asked for alongside the list, not after it (open time).
  const cards = useSafetyCards();
  const [removing, setRemoving] = useState<LinkedChild | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function answer(k: LinkedChild, accept: boolean) {
    if (!k.request) return;
    setBusy(k.request.id + (accept ? ':a' : ':d'));
    const { error } = await supabase.rpc('resolve_unlink_request', { p_request: k.request.id, p_accept: accept });
    setBusy(null);
    const name = `${k.first_name} ${k.last_name}`;
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: accept ? t('kids.acceptedDone', { name }) : t('kids.declinedDone', { name: k.first_name }) });
    state.reload();
  }

  async function remove(k: LinkedChild) {
    setBusy('remove');
    const { error } = await supabase.rpc('remove_child', { p_student: k.student_id });
    setBusy(null);
    setRemoving(null);
    setNote(error ? { ok: false, text: friendlyError(error) } : { ok: true, text: t('kids.removed', { name: k.first_name }) });
    state.reload();
    cards.reload();
  }

  return (
    <>
      <PageHeader title={t('kids.title')} subtitle={t('kids.subtitle')}
        action={<ButtonLink to="/children/add" icon={Plus} className="sh-press" data-add-child-button="">{t('kids.add')}</ButtonLink>} />
      <div className="space-y-4" data-my-children="">
        {note && <Alert tone={note.ok ? 'success' : 'error'} title={note.ok ? t('kids.done') : t('kids.notDone')}>{note.text}</Alert>}
        <Loadable state={state} lines={4}>
          {(kids) => (
            <>
              {kids.filter((k) => k.request).map((k) => (
                <div key={k.request!.id} className="sh-unlink-banner" role="status" data-unlink-banner={k.first_name}>
                  <p className="font-semibold">{t('kids.banner', { name: `${k.first_name} ${k.last_name}` })}</p>
                  <p className="text-ink-600">{t('kids.bannerBody')}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="danger" busy={busy === k.request!.id + ':a'} onClick={() => void answer(k, true)} className="sh-press" data-unlink-accept="">{t('kids.accept')}</Button>
                    <Button variant="secondary" busy={busy === k.request!.id + ':d'} onClick={() => void answer(k, false)} className="sh-press" data-unlink-decline="">{t('kids.decline')}</Button>
                  </div>
                </div>
              ))}
              {kids.length === 0 ? (
                <Card>
                  <EmptyState icon={GraduationCap} title={t('kids.empty')}>{t('kids.emptyBody')}</EmptyState>
                </Card>
              ) : (
                <Card flush>
                  <ul className="divide-y divide-line" aria-label={t('kids.title')}>
                    {kids.map((k) => (
                      <li key={k.link_id} className="sh-person-row" data-child-row={k.first_name}>
                        <Avatar initials={initialsOf(k.first_name, k.last_name)} size={32} tone="accent" ring />
                        <span className="min-w-0 flex-1">
                          <span className="block text-row font-semibold text-ink">{k.first_name} {k.last_name}</span>
                          <span className="block text-caption text-ink-600">{[k.class, k.school].filter(Boolean).join(' · ')}</span>
                          <span className="block text-caption text-ink-600">{k.source === 'qr_code' ? t('kids.byCode') : t('kids.bySchool')}</span>
                        </span>
                        <span className="sh-person-action"><Button variant="ghost" icon={UserMinus} onClick={() => setRemoving(k)} aria-label={t('kids.removeNamed', { name: `${k.first_name} ${k.last_name}` })} data-remove-child="">
                          {t('kids.remove')}
                        </Button></span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <p className="px-1 text-caption text-ink-600">{t('kids.howTo')}</p>
              {/* Checkpoint 3: each child's Medical & Safety card (read only; "Request update" asks the office). */}
              {/* All the cards come from one call, however many children (no request per child). */}
              <SafetyCards kids={kids} state={cards} />
            </>
          )}
        </Loadable>
        <Dialog open={removing !== null} title={t('kids.removeTitle', { name: removing?.first_name ?? '' })} onClose={() => setRemoving(null)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setRemoving(null)}>{t('qr.cancel')}</Button>
              <Button variant="danger" busy={busy === 'remove'} onClick={() => removing && void remove(removing)} data-confirm-remove="">{t('kids.remove')}</Button>
            </>
          }>
          <p>{t('kids.removeBody', { name: removing?.first_name ?? '' })}</p>
        </Dialog>
      </div>
    </>
  );
}
