// Shared bits for the Ministry pages: totals only, small groups hidden.
import { EyeOff } from 'lucide-react';
import { todayJm } from '../../lib/format';
import { Notice } from '../../design/v2';

export interface AttendanceRow {
  group_label: string;
  students: number | null;
  sessions: number | null;
  attendance_percent: number | null;
  late_percent: number | null;
  absent_percent: number | null;
  hidden: boolean;
}

export interface EnrolmentRow {
  group_label: string;
  grade_level: number | null;
  students: number | null;
  hidden: boolean;
}

export type GroupBy = 'school' | 'parish' | 'region';

/** First day of the range: 30 days back from today (Jamaica time). */
export function defaultFrom(today = todayJm()): string {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 30);
  return d.toISOString().slice(0, 10);
}

export function Hidden() {
  return (
    <span className="inline-flex items-center gap-1 text-fg-2">
      <EyeOff aria-hidden="true" className="size-4" /> Hidden (under 10)
    </span>
  );
}

export function SmallGroupsNote() {
  return (
    <p className="text-sec text-fg-2">
      Groups with fewer than 10 students are hidden, and so is any total that would let a hidden group be worked out.
      You never see names or any record about one person.
    </p>
  );
}

/** Shown at the top of every Ministry screen. */
export function AggregateNotice() {
  return <Notice title="Aggregate data only, no personal information" />;
}
