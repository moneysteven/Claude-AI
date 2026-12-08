// Schools in the Ministry viewer's area, with enrolment by grade.
import { School } from 'lucide-react';
import { Card, Loadable, PageHeader } from '../../design/v2';
import { useRpc } from '../../lib/useRpc';
import { AggregateNotice, Hidden, SmallGroupsNote, type EnrolmentRow } from './ministryShared';

interface SchoolRow {
  school_id: string;
  name: string;
  parish: string;
  region: string | null;
  school_type: string;
}

const words = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function MinistrySchools() {
  const schools = useRpc<SchoolRow[]>('ministry_schools');
  const enr = useRpc<EnrolmentRow[]>('ministry_enrolment', { p_group_by: 'school' });
  return (
    <>
      <PageHeader title="Schools" />
      <div className="mb-4"><AggregateNotice /></div>
      <Loadable state={schools}>
        {(list) => (
          <div className="grid gap-4 lg:grid-cols-2">
            {list.map((s) => {
              const rows = (enr.data ?? []).filter((r) => r.group_label === s.name);
              return (
                <Card key={s.school_id} as="article" title={<span className="flex items-center gap-2"><School aria-hidden="true" className="size-5" />{s.name}</span>}>
                  <p className="text-fg-2">{words(s.parish)} · {words(s.school_type)}{s.region ? ` · ${s.region}` : ''}</p>
                  {rows.length > 0 && (
                    <table className="mt-4 w-full text-left">
                      <caption className="sr-only">Enrolment by grade at {s.name}</caption>
                      <thead><tr className="text-sec text-fg-2"><th scope="col">Grade</th><th scope="col" className="text-right">Students</th></tr></thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={`${r.grade_level}`} className="border-t border-rule">
                            <th scope="row" className="py-2 font-normal">Grade {r.grade_level}</th>
                            <td className="py-2 text-right tabular-nums">{r.hidden ? <Hidden /> : r.students}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </Loadable>
      <div className="mt-4"><SmallGroupsNote /></div>
    </>
  );
}
