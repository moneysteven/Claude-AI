// The weekly summary for parents (step 4b): one card per child for the
// school week, with attendance, homework, new marks, merit points and
// anything that needs the parent. The earlier weeks of the term can be
// opened too.
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Newspaper } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, EmptyState, Loadable, PageHeader } from '../../design';
import { t, type StringKey } from '../../lib/i18n';
import { formatDay, todayJm } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';

interface Child {
  student_id: string; name: string; class: string | null;
  attendance: { here: number; absent: number; late: number; marked: number };
  homework: { due: number; done: number; items: { title: string; subject: string; due_on: string; done: boolean }[] };
  marks: { subject: string; title: string; percent: number }[];
  merits: number;
  attention: ('absence_note' | 'homework_late' | 'slip')[];
}
interface Week { monday: string; friday: string; children: Child[] }

const ATTENTION_LINK: Record<string, string> = { absence_note: '/attendance', homework_late: '/homework', slip: '/slips' };

function shift(day: string, days: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function Summary() {
  const [day, setDay] = useState(todayJm());
  const state = useRpc<Week>('weekly_summary', { p_day: day });
  const thisWeek = shift(todayJm(), 0);
  return (
    <>
      <PageHeader title={t('sum.title')} />
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" icon={ChevronLeft} onClick={() => setDay(shift(day, -7))} aria-label={t('sum.prev')}><span className="sr-only">{t('sum.prev')}</span></Button>
          <p className="text-center font-semibold" aria-live="polite">
            {state.data ? t('sum.week', { from: formatDay(state.data.monday), to: formatDay(state.data.friday) }) : ''}
          </p>
          <Button variant="ghost" icon={ChevronRight} onClick={() => setDay(shift(day, 7))} disabled={day >= thisWeek}
            aria-label={t('sum.next')}><span className="sr-only">{t('sum.next')}</span></Button>
        </div>
        <Loadable state={state} lines={5}>
          {(w) => w.children.length === 0 ? <Card><EmptyState icon={Newspaper} title={t('sum.none')} /></Card> : (
            <>{w.children.map((c) => <ChildCard key={c.student_id} c={c} />)}</>
          )}
        </Loadable>
      </div>
    </>
  );
}

function ChildCard({ c }: { c: Child }) {
  const a = c.attendance;
  return (
    <Card title={c.class ? `${c.name} · ${c.class}` : c.name}>
      <div className="space-y-4" data-week-card="">
        {c.attention.length > 0 && (
          <Alert tone="warning" title={t('sum.attention')}>
            <ul className="space-y-1">
              {c.attention.map((k) => (
                <li key={k}><ButtonLink to={ATTENTION_LINK[k] ?? '/today'} variant="ghost">{t(`sum.need.${k}` as StringKey)}</ButtonLink></li>
              ))}
            </ul>
          </Alert>
        )}
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-control bg-fill p-3">
            <dt className="text-caption font-semibold text-ink-600">{t('sum.attendance')}</dt>
            <dd className="text-title-sm font-bold">{a.marked === 0 ? t('sum.noRegister') : t('sum.days', { here: a.here, marked: a.marked })}</dd>
            {(a.absent > 0 || a.late > 0) && <dd className="text-caption">{t('sum.absentLate', { absent: a.absent, late: a.late })}</dd>}
          </div>
          <div className="rounded-control bg-fill p-3">
            <dt className="text-caption font-semibold text-ink-600">{t('sum.homework')}</dt>
            <dd className="text-title-sm font-bold">{c.homework.due === 0 ? t('sum.noHomework') : t('sum.hwDone', { done: c.homework.done, due: c.homework.due })}</dd>
          </div>
          <div className="rounded-control bg-fill p-3">
            <dt className="text-caption font-semibold text-ink-600">{t('sum.merits')}</dt>
            <dd className="text-title-sm font-bold">{c.merits === 1 ? t('sum.onePoint') : t('sum.points', { n: c.merits })}</dd>
          </div>
          <div className="rounded-control bg-fill p-3">
            <dt className="text-caption font-semibold text-ink-600">{t('sum.marks')}</dt>
            <dd className="text-title-sm font-bold">{c.marks.length === 0 ? t('sum.noMarks') : t('sum.newMarks', { n: c.marks.length })}</dd>
          </div>
        </dl>
        {c.marks.length > 0 && (
          <ul className="divide-y divide-line">
            {c.marks.map((m, i) => (
              <li key={i} className="flex min-h-11 items-center justify-between gap-2">
                <span>{m.subject} · {m.title}</span><span className="font-semibold">{m.percent}%</span>
              </li>
            ))}
          </ul>
        )}
        {c.homework.items.length > 0 && (
          <ul className="divide-y divide-line">
            {c.homework.items.map((h, i) => (
              <li key={i} className="flex min-h-11 items-center justify-between gap-2">
                <span>{h.subject} · {h.title}</span>
                <span className="text-caption text-ink-600">{h.done ? t('sum.handedIn') : t('sum.due', { date: formatDay(h.due_on) })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
