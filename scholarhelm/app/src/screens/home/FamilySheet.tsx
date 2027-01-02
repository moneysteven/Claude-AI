// The family sheet (Checkpoint 3): tapping the child pill on Home opens an iOS
// sheet to switch child (a light haptic) and to reach every page a parent could
// open from the old Today, Attendance, Messages and More tabs.
import { useNavigate } from 'react-router';
import {
  Bell, BookOpen, CalendarDays, Check, ChevronRight, ClipboardCheck, Cog, FileText, LogOut, MessageSquare, Plus, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import { Button, Dialog } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { setSelectedChild } from '../../lib/child';
import { t, tn } from '../../lib/i18n';
import { tap } from '../../lib/haptics';
import { initialsOf } from '../../lib/schoolDay';
import type { Child } from './FamilyHome';
import { Avatar } from '../../design/Avatar';

function Row({ icon: Icon, title, onClick, current = false, data }:
  { icon?: LucideIcon; title: string; onClick: () => void; current?: boolean; data?: string }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="sh-sheet-row" data-sheet-row={data} aria-current={current ? 'true' : undefined}>
        {Icon && <span aria-hidden="true" className="sh-sheet-ico"><Icon className="size-[19px]" /></span>}
        <span className="min-w-0 flex-1 truncate text-left">{title}</span>
        <ChevronRight aria-hidden="true" className="size-4 text-ink-500" />
      </button>
    </li>
  );
}

export function FamilySheet({ open, onClose, kids, selected, unread }:
  { open: boolean; onClose: () => void; kids: Child[]; selected: string; unread: number }) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const kid = kids.find((k) => k.id === selected) ?? kids[0];
  const go = (to: string) => { onClose(); navigate(to); };
  const pick = (id: string) => {
    if (id !== selected) void tap('child');
    setSelectedChild(id);
    onClose();
  };
  return (
    <Dialog open={open} title={t('sheet.title')} onClose={onClose} back
      actions={<Button variant="secondary" onClick={onClose}>{t('sheet.done')}</Button>}>
      <div className="sh-family-sheet space-y-6" data-family-sheet="">
        {/* 28 December 2026: "+ Add child" opens the QR scanner (owner's QR parent linking). */}
        <section>
          <h3 className="sh-sheet-head">{t('sheet.children')}</h3>
          <ul className="sh-sheet-list">
            {kids.length > 1 && kids.map((k) => {
                const on = k.id === selected;
                return (
                  <li key={k.id}>
                    <button type="button" className="sh-sheet-row" data-switch-child={k.first_name} aria-pressed={on}
                      aria-label={on ? t('sheet.current', { name: k.first_name }) : t('sheet.switchTo', { name: k.first_name })}
                      onClick={() => pick(k.id)}>
                      <Avatar initials={initialsOf(k.first_name, k.last_name)} size={36} tone="accent" ring />
                      <span className="min-w-0 flex-1 text-left" aria-hidden="true">
                        <span className="block truncate font-semibold">{k.first_name} {k.last_name}</span>
                        <span className="block truncate text-caption text-ink-600">{[k.class, k.school].filter(Boolean).join(' · ')}</span>
                      </span>
                      {on && <Check aria-hidden="true" className="size-5 text-accent" />}
                    </button>
                  </li>
                );
              })}
            <li>
              <button type="button" className="sh-sheet-row" data-sheet-row="add-child" onClick={() => go('/children/add')}>
                <span aria-hidden="true" className="sh-sheet-lead"><Plus className="size-[19px]" /></span>
                <span className="min-w-0 flex-1 text-left">{t('sheet.addChild')}</span>
                <ChevronRight aria-hidden="true" className="size-4 text-ink-500" />
              </button>
            </li>
          </ul>
        </section>
        {kid && (
          <section>
            <h3 className="sh-sheet-head">{t('sheet.forChild', { name: kid.first_name })}</h3>
            <ul className="sh-sheet-list">
              <Row icon={ClipboardCheck} title={t('sheet.attendance')} onClick={() => go('/attendance')} data="attendance" />
              <Row icon={BookOpen} title={t('sheet.marks')} onClick={() => go('/marks')} data="marks" />
              <Row icon={CalendarDays} title={t('sheet.timetable')} onClick={() => go('/timetable')} data="timetable" />
              <Row icon={FileText} title={t('sheet.report')} onClick={() => go('/report')} data="report" />
              <Row icon={Wallet} title={t('sheet.fees')} onClick={() => go('/fees')} data="fees" />
              <Row icon={MessageSquare} title={t('sheet.messages')} onClick={() => go('/messages')} data="messages" />
              <Row icon={Bell} title={unread > 0 ? tn('sheet.alertsUnread', unread) : t('sheet.alerts')} onClick={() => go('/notifications')} data="alerts" />
            </ul>
          </section>
        )}
        <section>
          <h3 className="sh-sheet-head">{t('sheet.account')}</h3>
          <ul className="sh-sheet-list">
            <Row icon={Users} title={t('sheet.myChildren')} onClick={() => go('/children')} data="my-children" />
            <Row icon={Cog} title={t('sheet.more')} onClick={() => go('/more')} data="more" />
            <li>
              <button type="button" className="sh-sheet-row" data-sheet-row="sign-out" onClick={() => { onClose(); void signOut('user'); }}>
                <span aria-hidden="true" className="sh-sheet-ico"><LogOut className="size-[19px]" /></span>
                <span className="min-w-0 flex-1 text-left">{t('sheet.signOut')}</span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </Dialog>
  );
}
