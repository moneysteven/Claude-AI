// The admin's overview of the whole school (owner, 10 December 2026):
// every class, its teacher, how many children, attendance and marks; the
// children who need attention; tap a class to see each child.
import { useEffect, useState } from 'react';
import { ChevronRight, Pencil, TriangleAlert, Users } from 'lucide-react';
import { ButtonLink, EmptyState, ErrorState, PageHeader, Skeleton } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { friendlyError, supabase } from '../../lib/supabase';

interface Subj { name: string; percent: number | null; comment: string | null }
interface Kid { id: string; name: string; attendance_percent: number | null; average_mark: number | null; subjects: Subj[] }
interface ClassInfo { id: string; name: string; grade_level: number; teacher: string | null; children: number; attendance_percent: number | null; average_mark: number | null; students: Kid[] }
interface Data { classes: ClassInfo[]; needs_attention: { id: string; name: string; class: string; attendance_percent: number | null; average_mark: number | null }[] }

const pc = (n: number | null | undefined) => (n == null ? '–' : `${Math.round(Number(n))}%`);
const tone = (n: number | null | undefined, low: number) => (n != null && Number(n) < low ? 'text-danger font-semibold' : '');

export default function Overview() {
  const { active } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openClass, setOpenClass] = useState<string | null>(null);
  const [openKid, setOpenKid] = useState<string | null>(null);
  useEffect(() => {
    if (!active?.school) return;
    void supabase.rpc('school_overview', { p_school: active.school.id }).then(({ data: d, error: e }) => {
      if (e) return setError(friendlyError(e));
      setData(d as Data);
    });
  }, [active]);

  const all = data?.classes.flatMap((c) => c.students) ?? [];
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null).map(Number); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

  return (
    <>
      <PageHeader title="Overview" subtitle={active?.school?.name}
        action={<ButtonLink to="/school-settings" variant="secondary" icon={Pencil}>Class names</ButtonLink>} />
      {error ? <ErrorState message={error} /> : !data ? <Skeleton lines={6} /> : data.classes.length === 0 ? (
        <EmptyState icon={Users} title="No classes yet">Add classes in School settings, Class names.</EmptyState>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-2">
            {[['Children', String(all.length)], ['At school', pc(avg(all.map((k) => k.attendance_percent)))], ['Average mark', pc(avg(all.map((k) => k.average_mark)))]].map(([l, v]) => (
              <div key={l} className="sh-card rounded-card border border-transparent bg-white p-3 text-center shadow-card">
                <p className="text-[24px] font-bold tabular-nums">{v}</p><p className="text-caption text-ink-600">{l}</p>
              </div>
            ))}
          </div>

          {data.needs_attention.length > 0 && (
            <section aria-labelledby="attn">
              <h2 id="attn" className="mb-2 flex items-center gap-2 px-1 text-title-sm font-semibold"><TriangleAlert aria-hidden="true" className="size-5 text-warn" /> Needs attention</h2>
              <ul className="sh-card overflow-hidden rounded-card border border-transparent bg-white shadow-card">
                {data.needs_attention.map((k, i) => (
                  <li key={k.id} className={`flex items-center gap-3 px-4 py-3 ${i ? 'border-t border-line' : ''}`}>
                    <span className="min-w-0 flex-1"><span className="block font-semibold">{k.name}</span><span className="block text-caption text-ink-600">{k.class}</span></span>
                    <span className="text-right text-subhead tabular-nums">
                      <span className={`block ${tone(k.attendance_percent, 85)}`}>{pc(k.attendance_percent)} at school</span>
                      <span className={`block ${tone(k.average_mark, 50)}`}>{pc(k.average_mark)} marks</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="cls">
            <h2 id="cls" className="mb-2 px-1 text-title-sm font-semibold">Classes</h2>
            <ul className="sh-card overflow-hidden rounded-card border border-transparent bg-white shadow-card">
              {data.classes.map((c, i) => {
                const isOpen = openClass === c.id;
                return (
                  <li key={c.id} className={i ? 'border-t border-line' : ''}>
                    <button type="button" aria-expanded={isOpen} onClick={() => { setOpenClass(isOpen ? null : c.id); setOpenKid(null); }}
                      className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block text-body font-semibold">{c.name}</span>
                        <span className="block text-caption text-ink-600">{c.teacher ?? 'No teacher set'} · {c.children} {c.children === 1 ? 'child' : 'children'}</span>
                      </span>
                      <span className="text-right text-subhead tabular-nums text-ink-600">
                        <span className={`block ${tone(c.attendance_percent, 85)}`}>{pc(c.attendance_percent)} at school</span>
                        <span className={`block ${tone(c.average_mark, 50)}`}>{pc(c.average_mark)} marks</span>
                      </span>
                      <ChevronRight aria-hidden="true" className={`size-5 shrink-0 text-ink-600 transition-transform duration-300 ${isOpen ? 'rotate-90' : ''}`} />
                    </button>
                    <div className="sh-expand" data-open={isOpen ? '' : undefined}>
                      <div className="overflow-hidden">
                        <ul className="mx-3 mb-3 rounded-control bg-page/70" hidden={!isOpen} aria-label={`Children in ${c.name}`}>
                          {c.students.length === 0 && <li className="px-3 py-3 text-ink-600">No children in this class.</li>}
                          {c.students.map((k, j) => (
                            <li key={k.id} className={j ? 'border-t border-line/70' : ''}>
                              <button type="button" aria-expanded={openKid === k.id} onClick={() => setOpenKid(openKid === k.id ? null : k.id)}
                                className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                                <span className="flex-1">{k.name}</span>
                                <span className={`text-subhead tabular-nums ${tone(k.attendance_percent, 85)}`}>{pc(k.attendance_percent)}</span>
                                <span className={`w-12 text-right text-subhead tabular-nums ${tone(k.average_mark, 50)}`}>{pc(k.average_mark)}</span>
                              </button>
                              {openKid === k.id && (
                                <ul className="px-3 pb-3 text-subhead">
                                  {k.subjects.length === 0 && <li className="text-ink-600">No released marks yet.</li>}
                                  {k.subjects.map((s) => (
                                    <li key={s.name} className="py-1">
                                      <span className="flex justify-between gap-3"><span>{s.name}</span><span className="tabular-nums">{pc(s.percent)}</span></span>
                                      {s.comment && <span className="block text-caption text-ink-600">“{s.comment}”</span>}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 px-1 text-caption text-ink-600">“At school” is attendance this term. Marks are the average of released work. Red means below the school's target or under 50%.</p>
          </section>
        </div>
      )}
    </>
  );
}
