// Early warning. Students whose attendance this term is under 90%, or
// whose marks went down in 2 or more subjects (released marks only),
// with the reasons. Teachers see their form class (or the classes they
// teach); deans, guidance and the school admin see the whole school.
import { ShieldCheck } from 'lucide-react';
import { Badge, Card, EmptyState, Loadable, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { useRpc } from '../../lib/useRpc';
import { formatPercent } from '../../lib/format';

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
  return (
    <>
      <PageHeader title="Early warning" subtitle="Attendance under 90% this term, or marks down in 2 or more subjects." />
      <Loadable state={state} lines={4}>
        {(d) => (
          <Card title={`${SCOPE_WORDS[d.scope]}${d.term ? ` · ${d.term.name}` : ''}`}>
            {d.students.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="No one on the list">Nobody is under 90% attendance or down in 2 or more subjects.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {d.students.map((s) => (
                  <li key={s.student_id} className="space-y-1 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 font-semibold">{s.name}</span>
                      <span className="text-caption text-ink-600">{s.class}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {s.attendance_percent != null && s.attendance_percent < d.threshold && <Badge kind="absent">Attendance {formatPercent(s.attendance_percent)}</Badge>}
                      {s.subjects_down >= 2 && <Badge kind="warning">Down in {s.subjects_down} subjects</Badge>}
                    </div>
                    <ul className="list-disc pl-6 text-ink-600">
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
