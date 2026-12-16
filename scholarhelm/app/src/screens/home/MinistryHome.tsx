// Ministry view: totals for the schools in the viewer's area.
import { ChartColumn, School } from 'lucide-react';
import { ButtonLink, Card, Loadable, PageHeader, Stat } from '../../design';
import { formatDay, formatPercent, todayJm } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { defaultFrom, Hidden, SmallGroupsNote, type AttendanceRow, type EnrolmentRow } from './ministryShared';
import { t } from '../../lib/i18n';

export function MinistryHome() {
  const to = todayJm();
  const from = defaultFrom(to);
  const att = useRpc<AttendanceRow[]>('ministry_attendance', { p_from: from, p_to: to, p_group_by: 'school' });
  const enr = useRpc<EnrolmentRow[]>('ministry_enrolment', { p_group_by: 'school' });
  return (
    <>
      <PageHeader title={t('overview.title')} subtitle={`Last 30 days: ${formatDay(from)} to ${formatDay(to)}`} />
      <div className="space-y-4">
        <Loadable state={enr} lines={2}>
          {(rows) => {
            const shown = rows.filter((r) => !r.hidden && r.students != null);
            const schools = new Set(rows.map((r) => r.group_label)).size;
            const students = shown.reduce((n, r) => n + (r.students ?? 0), 0);
            return (
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                <Stat label={t('sMinistryHome.schools')} value={schools} />
                <Stat label={t('sMinistryHome.studentsCounted')} value={students} detail={shown.length < rows.length ? 'Some small groups hidden' : undefined} />
              </div>
            );
          }}
        </Loadable>
        <Card title={t('sMinistryHome.attendanceBySchool')} action={<ButtonLink to="/ministry/attendance" variant="ghost" icon={ChartColumn}>{t('sMinistryHome.moreDetail')}</ButtonLink>}>
          <Loadable state={att}>
            {(rows) => (
              <ul className="divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.group_label} className="flex items-center justify-between gap-4 py-3">
                    <span className="flex items-center gap-2"><School aria-hidden="true" className="size-5 text-ink-600" />{r.group_label}</span>
                    {r.hidden ? <Hidden /> : <span className="font-bold tabular-nums">{formatPercent(r.attendance_percent)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Loadable>
        </Card>
        <SmallGroupsNote />
      </div>
    </>
  );
}
