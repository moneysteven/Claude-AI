// Ministry view: totals for the schools in the viewer's area.
import { ChartColumn } from 'lucide-react';
import { ButtonLink, Card, FigureList, Loadable, PageHeader } from '../../design/v2';
import { formatDate, formatPercent, todayJm } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { AggregateNotice, defaultFrom, Hidden, SmallGroupsNote, type AttendanceRow, type EnrolmentRow } from './ministryShared';

export function MinistryHome() {
  const to = todayJm();
  const from = defaultFrom(to);
  const att = useRpc<AttendanceRow[]>('ministry_attendance', { p_from: from, p_to: to, p_group_by: 'school' });
  const enr = useRpc<EnrolmentRow[]>('ministry_enrolment', { p_group_by: 'school' });
  return (
    <>
      <PageHeader title="Overview" subtitle={`Last 30 days: ${formatDate(from)} to ${formatDate(to)}`} />
      <div className="space-y-4">
        <AggregateNotice />
        <Loadable state={enr} lines={2}>
          {(rows) => {
            const shown = rows.filter((r) => !r.hidden && r.students != null);
            const schools = new Set(rows.map((r) => r.group_label)).size;
            const students = shown.reduce((n, r) => n + (r.students ?? 0), 0);
            return (
              <FigureList label="In your area" figures={[
                { label: 'Schools', value: schools },
                { label: 'Students counted', value: students, note: shown.length < rows.length ? 'Some small groups hidden' : undefined },
              ]} />
            );
          }}
        </Loadable>
        <Card title="Attendance by school" action={<ButtonLink to="/ministry/attendance" variant="ghost" icon={ChartColumn}>More detail</ButtonLink>}>
          <Loadable state={att}>
            {(rows) => (
              <table className="w-full text-left">
                <caption className="sr-only">Attendance by school, {formatDate(from)} to {formatDate(to)}</caption>
                <thead>
                  <tr className="border-b border-rule-strong text-sec text-fg-2">
                    <th scope="col" className="py-2 pr-4 font-semibold">School</th>
                    <th scope="col" className="py-2 text-right font-semibold">Present</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.group_label} className="border-b border-rule last:border-0">
                      <th scope="row" className="py-4 pr-4 font-normal">{r.group_label}</th>
                      <td className="py-4 text-right">{r.hidden ? <Hidden /> : <span className="font-semibold text-ink-900 tabular-nums">{formatPercent(r.attendance_percent)}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Loadable>
        </Card>
        <SmallGroupsNote />
      </div>
    </>
  );
}
