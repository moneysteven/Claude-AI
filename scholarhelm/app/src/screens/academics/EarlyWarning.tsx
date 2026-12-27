// Early warning. Students whose attendance this term is under 90%, or
// whose marks went down in 2 or more subjects (released marks only). A
// subject is "down" when the latest mark is 5 percentage points or more
// below the one before (owner decision, 14 December 2026),
// with the reasons. Teachers see their form class (or the classes they
// teach); deans, guidance and the school admin see the whole school.
import { ShieldCheck } from 'lucide-react';
import { Badge, Card, DataTable, EmptyState, Loadable, PageHeader, useWide, useWidePage } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { useRpc } from '../../lib/useRpc';
import { formatPercent } from '../../lib/format';
import { t } from '../../lib/i18n';
import { GradeValue } from '../../design/bold';

export interface WarningStudent {
  student_id: string; name: string; class: string;
  attendance_percent: number | null; subjects_down: number; reasons: string[];
}
interface WarningData {
  scope: 'school' | 'form' | 'taught';
  term: { name: string; starts_on: string; ends_on: string } | null;
  threshold: number;
  students: WarningStudent[];
}

export const SCOPE_WORDS: Record<WarningData['scope'], string> = {
  school: 'The whole school',
  form: 'Your form class',
  taught: 'The classes you teach',
};

export default function EarlyWarning() {
  const { active } = useAuth();
  const state = useRpc<WarningData>('early_warning', { p_school: active?.school?.id ?? '' });
  const wide = useWide();
  useWidePage(wide);
  return (
    <>
      <PageHeader title={t('warning.title')} subtitle="Attendance under 90% this term, or marks down 5 points or more in 2 or more subjects." />
      <Loadable state={state} lines={4}>
        {(d) => (
          <Card title={`${SCOPE_WORDS[d.scope]}${d.term ? ` · ${d.term.name}` : ''}`} flush>
            {d.students.length === 0 ? (
              <EmptyState icon={ShieldCheck} title={t('warning.none')}>{t('sEarlyWarning.nobodyIsUnder90')}</EmptyState>
            ) : wide ? (
              <div className="-mx-4 -my-1">
                <DataTable caption="Students on the early warning list" bare
                  columns={[{ key: 'name', label: 'Student' }, { key: 'class', label: 'Class' }, { key: 'att', label: 'Attendance', align: 'right' },
                    { key: 'down', label: 'Subjects down', align: 'right' }, { key: 'why', label: 'Why' }]}
                  rows={d.students.map((s) => ({
                    key: s.student_id,
                    cells: {
                      name: s.name, class: s.class,
                      att: s.attendance_percent == null ? '' : s.attendance_percent < d.threshold
                        ? <GradeValue pct={s.attendance_percent} kind="attendance">{formatPercent(s.attendance_percent)}</GradeValue> : formatPercent(s.attendance_percent),
                      down: s.subjects_down >= 2 ? <Badge kind="warning">{s.subjects_down}</Badge> : String(s.subjects_down),
                      why: <ul className="space-y-0.5 py-1 text-meta text-ink-600">{s.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>,
                    },
                  }))} />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {d.students.map((s) => (
                  <li key={s.student_id} className="space-y-1 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 text-row font-medium">{s.name}</span>
                      <span className="text-meta text-ink-600">{s.class}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {s.attendance_percent != null && s.attendance_percent < d.threshold && <GradeValue pct={s.attendance_percent} kind="attendance">{`${t('sEarlyWarning.attendance')} ${formatPercent(s.attendance_percent)}`}</GradeValue>}
                      {s.subjects_down >= 2 && <Badge kind="warning">{t('sEarlyWarning.downIn')} {s.subjects_down} {t('sEarlyWarning.subjects')}</Badge>}
                    </div>
                    <ul className="space-y-0.5 text-meta text-ink-600">
                      {s.reasons.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </Loadable>
    </>
  );
}
