// Ministry attendance table with a date range and grouping.
import { useState } from 'react';
import { Card, Loadable, PageHeader, DateField } from '../../design';
import { formatPercent, todayJm } from '../../lib/format';
import { useRpc } from '../../lib/useRpc';
import { defaultFrom, Hidden, SmallGroupsNote, type AttendanceRow, type GroupBy } from './ministryShared';

export default function MinistryAttendance() {
  const [to, setTo] = useState(todayJm());
  const [from, setFrom] = useState(defaultFrom());
  const [group, setGroup] = useState<GroupBy>('school');
  const state = useRpc<AttendanceRow[]>(from && to && from <= to ? 'ministry_attendance' : null, { p_from: from, p_to: to, p_group_by: group });
  return (
    <>
      <PageHeader title="Attendance" />
      <Card>
        <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => e.preventDefault()}>
          <DateField label="From" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          <DateField label="To" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          <div>
            <label htmlFor="group" className="mb-1 block px-1 text-caption font-semibold text-ink-600">Group by</label>
            <select id="group" value={group} onChange={(e) => setGroup(e.target.value as GroupBy)}
              className="min-h-[52px] w-full rounded-control border border-ink-500 bg-white px-4 focus:border-2 focus:border-helm">
              <option value="school">School</option>
              <option value="parish">Parish</option>
              <option value="region">Region</option>
            </select>
          </div>
        </form>
      </Card>
      <div className="mt-4">
        <Card>
          <Loadable state={state}>
            {(rows) => (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <caption className="sr-only">Attendance from {from} to {to}, grouped by {group}</caption>
                  <thead>
                    <tr className="border-b border-line text-caption text-ink-600">
                      <th scope="col" className="py-2 pr-4">{group === 'school' ? 'School' : group === 'parish' ? 'Parish' : 'Region'}</th>
                      <th scope="col" className="py-2 pr-4 text-right">Students</th>
                      <th scope="col" className="py-2 pr-4 text-right">Present</th>
                      <th scope="col" className="py-2 pr-4 text-right">Late</th>
                      <th scope="col" className="py-2 text-right">Absent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr><td colSpan={5} className="py-4 text-ink-600">No attendance recorded in these dates.</td></tr>
                    )}
                    {rows.map((r) => (
                      <tr key={r.group_label} className="border-b border-line">
                        <th scope="row" className="py-3 pr-4 font-medium">{r.group_label}</th>
                        {r.hidden ? (
                          <td colSpan={4} className="py-3 text-right"><Hidden /></td>
                        ) : (
                          <>
                            <td className="py-3 pr-4 text-right tabular-nums">{r.students}</td>
                            <td className="py-3 pr-4 text-right tabular-nums">{formatPercent(r.attendance_percent)}</td>
                            <td className="py-3 pr-4 text-right tabular-nums">{formatPercent(r.late_percent)}</td>
                            <td className="py-3 text-right tabular-nums">{formatPercent(r.absent_percent)}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Loadable>
        </Card>
      </div>
      <div className="mt-4"><SmallGroupsNote /></div>
    </>
  );
}
