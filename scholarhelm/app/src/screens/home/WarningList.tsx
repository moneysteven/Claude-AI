// The early warning group on the teacher and admin home screens: how many
// students are on the list, and the first few with an attendance ring
// around their initial (direction C).
import { Link } from 'react-router';
import { EmptyIllustrated, GradePill, Ring, Section, StatusPill } from '../../design/bold';
import { formatPercent } from '../../lib/format';
import { t, tn } from '../../lib/i18n';
import type { WarningStudent } from '../academics/EarlyWarning';

export function WarningList({ data, max = 4 }: { data: { students: WarningStudent[]; threshold: number }; max?: number }) {
  const list = data.students;
  return (
    <Section title={t('warning.title')} count={list.length}
      action={list.length > 0 ? <Link to="/early-warning" className="inline-flex min-h-11 items-center text-ink no-underline">{t('common.seeAll')}</Link> : undefined}>
      {list.length === 0 ? (
        <EmptyIllustrated kind="caught-up" title={t('warning.none')}>{t('warning.noneBody')}</EmptyIllustrated>
      ) : (
        <ul className="sh-chunky divide-y divide-line px-4">
          {list.slice(0, max).map((s) => {
            const low = s.attendance_percent != null && s.attendance_percent < data.threshold;
            return (
              <li key={s.student_id}>
                <Link to="/early-warning" className="sh-row flex min-h-[68px] items-center gap-3 py-2.5 text-ink no-underline hover:no-underline">
                  <Ring pct={s.attendance_percent} size={44} kind="attendance">
                    <span aria-hidden="true" className="sh-display text-subhead">{s.name.slice(0, 1)}</span>
                  </Ring>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-row font-semibold">{s.name}</span>
                    <span className="block truncate text-meta text-ink-600">{s.class}{!low && s.reasons[0] ? ` · ${s.reasons[0]}` : ''}</span>
                  </span>
                  {low ? (
                    <GradePill pct={s.attendance_percent} kind="attendance">{formatPercent(s.attendance_percent)}</GradePill>
                  ) : s.subjects_down >= 2 ? (
                    <StatusPill tone="waiting">{tn('warning.down', s.subjects_down)}</StatusPill>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > max && <p className="mt-3 text-center text-caption text-ink-600">{tn('warning.more', list.length - max)}</p>}
    </Section>
  );
}
