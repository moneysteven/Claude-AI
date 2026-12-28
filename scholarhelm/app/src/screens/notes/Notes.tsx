// The parent's Notes tab (Checkpoint 3 of the owner's final locked design: the
// dock is Home, Map, Progress, Notes). Teacher notes for the selected child
// (comments on released marks and primary progress report notes, newest
// first), then Messages, Notices and the school's alerts, which used to be
// a tab and a row on Home.
import { useEffect, useState } from 'react';
import { Bell, Megaphone, MessageSquare } from 'lucide-react';
import { Card, EmptyState, ListRow, Loadable, PageHeader } from '../../design';
import { ChildSwitcher } from '../../design/bold';
import { formatDay } from '../../lib/format';
import { useSelectedChild } from '../../lib/child';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import { clockAt, type DayNote } from '../../lib/schoolDay';
import type { FamilyToday } from '../home/FamilyHome';
import { useAuth } from '../../auth/AuthProvider';

// The child whose notes start loading before the list of children arrives (as Progress does):
// the one chosen last time, else the first child this parent had last time (only an id, kept on
// this phone). Without it the notes waited for the list, a second trip on a slow signal.
const hintKey = (user: string) => `sh.notes.child.${user}`;
function firstGuess(user: string | undefined): string | null {
  try {
    return localStorage.getItem('sh.child') ?? (user ? localStorage.getItem(hintKey(user)) : null);
  } catch {
    return null;
  }
}

export default function Notes() {
  const family = useRpc<FamilyToday>('home_family');
  const kids = family.data?.children ?? [];
  const selected = useSelectedChild(kids.map((k) => k.id));
  const kid = kids.find((k) => k.id === selected);
  const { session } = useAuth();
  const [guess] = useState(() => firstGuess(session?.user.id));
  // Once the list is here it decides; until then, the remembered child.
  const target = family.data ? kid?.id : guess ?? undefined;
  const notes = useRpc<DayNote[]>(target ? 'family_notes' : null, { p_student: target });
  const first = kids[0]?.id;
  useEffect(() => {
    if (!session || !first) return;
    try { localStorage.setItem(hintKey(session.user.id), first); } catch { /* private mode */ }
  }, [session, first]);
  return (
    <>
      <PageHeader title={t('notes.title')} subtitle={kid ? `${kid.first_name} ${kid.last_name}` : undefined} />
      {kids.length > 1 && kid && <ChildSwitcher kids={kids} selected={kid.id} />}
      <div className="space-y-6">
        <Card title={t('notes.fromTeachers')}>
          {kid ? (
            <Loadable state={notes}>
              {(list) => list.length === 0 ? (
                <EmptyState icon={MessageSquare} title={t('notes.none')}>{t('notes.noneBody')}</EmptyState>
              ) : (
                <ul className="divide-y divide-line" data-notes-list="">
                  {list.map((n) => (
                    <li key={`${n.at}-${n.text.slice(0, 20)}`} className="sh-note-row py-3.5">
                      <span className="sh-note-bar" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-subhead"><b>{n.teacher}</b>{n.subject && <span className="text-ink-600"> · {n.subject}</span>}</span>
                        <span className="block text-body">“{n.text}”</span>
                        <span className="block text-caption text-ink-600">{t('notes.at', { date: formatDay(n.at), time: clockAt(n.at) })}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Loadable>
          ) : <Loadable state={family}>{() => null}</Loadable>}
        </Card>
        <Card>
          <ListRow to="/messages" icon={MessageSquare} title={t('notes.messages')} detail={t('notes.messagesDetail')} />
          <ListRow to="/notices" icon={Megaphone} title={t('notes.notices')} detail={t('notes.noticesDetail')} />
          <ListRow to="/notifications" icon={Bell} title={t('notes.alerts')} detail={t('notes.alertsDetail')} />
        </Card>
      </div>
    </>
  );
}
