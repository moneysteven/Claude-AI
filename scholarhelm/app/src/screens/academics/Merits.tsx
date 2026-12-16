// Merit points. Teachers give 1 to 3 points with a reason to students
// they teach. Students and parents see this term's total and the list.
// The school admin sees totals by class.
import { useMemo, useState } from 'react';
import { Award, Star, Undo2 } from 'lucide-react';
import { Alert, Button, Card, Chip, ChipRow, Dialog, EmptyState, Loadable, PageHeader } from '../../design';
import { EmptyIllustrated, Hero, Section } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import { formatDay } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { MERIT_REASONS, SelectField, kidTitle, pointsLabel, type MeritReason } from './shared';

interface MeritItem { id: string; points: number; reason_label: string; given_at: string; given_by: string | null }
interface MeritKid { student_id: string; name: string; school: string; term: string | null; total: number; items: MeritItem[] }

export default function Merits() {
  const { active } = useAuth();
  const school = active?.school?.id ?? '';
  if (active?.role === 'school_admin') return <AdminMerits schoolId={school} />;
  if (active?.role === 'teacher') return <TeacherMerits schoolId={school} />;
  return <FamilyMerits />;
}

function FamilyMerits() {
  const state = useRpc<MeritKid[]>('merits_family');
  return (
    <>
      <PageHeader title={t('merits.familyTitle')} subtitle={t('merits.familySub')} />
      <Loadable state={state} lines={3}>
        {(kids) => kids.length === 0 ? (
          <EmptyIllustrated kind="caught-up" title={t('merits.none')}>{t('merits.noneBody')}</EmptyIllustrated>
        ) : (
          <div className="space-y-8">
            {kids.map((kid) => (
              <div key={kid.student_id} className="space-y-6">
                {kids.length === 1 ? (
                  <Hero title={t('merits.familyTitle')}
                    label={kid.term ? t('merits.heroTotalTerm', { term: kid.term }) : t('merits.heroTotal')}
                    aside={<Award aria-hidden="true" className="size-5" />}>
                    <p className="sh-hero-num mt-4">{pointsLabel(kid.total)}</p>
                    <div className="h-3" />
                  </Hero>
                ) : (
                  <section aria-label={kidTitle(kid, kids)} className="sh-chunky flex items-center gap-3.5 px-4 py-4">
                    <span aria-hidden="true" className="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-accent text-on-accent"><Award className="size-6" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-meta text-ink-600">{t('merits.heroNamed', { name: kidTitle(kid, kids), term: kid.term ?? t('merits.thisTerm') })}</span>
                      <span className="sh-display block text-large">{pointsLabel(kid.total)}</span>
                    </span>
                  </section>
                )}
                <Section title={t('merits.thisTerm')} count={kid.items.length}>
                  {kid.items.length === 0 ? (
                    <p className="px-1 text-ink-600">{t('merits.noneThisTerm')}</p>
                  ) : (
                    <ul className="space-y-3">
                      {kid.items.map((m) => (
                        <li key={m.id} className="sh-chunky flex min-h-[72px] items-center gap-3.5 px-4 py-3">
                          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-fill text-ink"><Star className="size-[22px]" /></span>
                          <div className="min-w-0 flex-1">
                            <p className="sh-display text-row">{t('merits.item', { points: pointsLabel(m.points), reason: m.reason_label })}</p>
                            <p className="text-meta text-ink-600">{m.given_by ? t('merits.given', { day: formatDay(m.given_at), by: m.given_by }) : formatDay(m.given_at)}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              </div>
            ))}
          </div>
        )}
      </Loadable>
    </>
  );
}

interface TeacherData {
  term: string | null;
  students: { id: string; name: string; class: string; total: number }[];
  recent: { id: string; student: string; points: number; reason_label: string; given_at: string }[];
}

function TeacherMerits({ schoolId }: { schoolId: string }) {
  const state = useRpc<TeacherData>('merits_teacher', { p_school: schoolId });
  const [student, setStudent] = useState('');
  const [points, setPoints] = useState(1);
  const [reason, setReason] = useState<MeritReason>('excellent_work');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  async function give(e: React.FormEvent, name: string) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    const { error } = await supabase.rpc('give_merit', { p_student_id: student, p_points: points, p_reason: reason });
    setBusy(false);
    if (error) return setResult({ tone: 'error', text: friendlyError(error) });
    setResult({ tone: 'success', text: `${pointsLabel(points)} given to ${name}. The family has been told.` });
    state.reload();
  }

  return (
    <>
      <PageHeader title={t('merits.familyTitle')} subtitle="Give points to students you teach." />
      <Loadable state={state} lines={3}>
        {(d) => <TeacherBody d={d} student={student} setStudent={setStudent} points={points} setPoints={setPoints}
          reason={reason} setReason={setReason} busy={busy} result={result} give={give} onUndone={state.reload} />}
      </Loadable>
    </>
  );
}

function TeacherBody({ d, student, setStudent, points, setPoints, reason, setReason, busy, result, give, onUndone }: {
  d: TeacherData; student: string; setStudent: (v: string) => void; points: number; setPoints: (n: number) => void;
  reason: MeritReason; setReason: (r: MeritReason) => void; busy: boolean;
  result: { tone: 'success' | 'error'; text: string } | null; give: (e: React.FormEvent, name: string) => void;
  onUndone: () => void;
}) {
  const byClass = useMemo(() => {
    const m = new Map<string, TeacherData['students']>();
    for (const s of d.students) m.set(s.class, [...(m.get(s.class) ?? []), s]);
    return [...m.entries()];
  }, [d.students]);
  const chosen = d.students.find((s) => s.id === student);
  if (d.students.length === 0) {
    return <Card><EmptyState icon={Award} title={t('sMerits.noStudents')}>{t('sMerits.youCanGivePoints')}</EmptyState></Card>;
  }
  return (
    <div className="space-y-4">
      <Card title={t('sMerits.givePoints')}>
        <form onSubmit={(e) => give(e, chosen?.name ?? '')} className="space-y-4">
          <SelectField label={t('auth.role.student')} required value={student} onChange={setStudent}>
            <option value="">{t('invite.childPick')}</option>
            {byClass.map(([cls, list]) => (
              <optgroup key={cls} label={cls}>
                {list.map((s) => <option key={s.id} value={s.id}>{s.name} ({pointsLabel(s.total)} {t('sMerits.thisTerm')}</option>)}
              </optgroup>
            ))}
          </SelectField>
          <ChipRow label={t('sMerits.points')}>
            {[1, 2, 3].map((n) => <Chip key={n} selected={points === n} onClick={() => setPoints(n)}>{pointsLabel(n)}</Chip>)}
          </ChipRow>
          <ChipRow label={t('sMerits.reason')}>
            {MERIT_REASONS.map((r) => <Chip key={r.value} selected={reason === r.value} onClick={() => setReason(r.value)}>{r.label}</Chip>)}
          </ChipRow>
          {result && <Alert tone={result.tone} title={result.tone === 'success' ? 'Points given' : 'Not given'}>{result.text}</Alert>}
          <Button type="submit" busy={busy} disabled={!student}>{t('sMerits.give')} {pointsLabel(points)}</Button>
        </form>
      </Card>
      <Card title={t('sMerits.youGaveRecently')}>
        {d.recent.length === 0 ? <p className="text-ink-600">{t('sMerits.nothingYet')}</p> : (
          <ul className="divide-y divide-line">
            {d.recent.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{m.student}: {pointsLabel(m.points)}</span>
                  <span className="block text-caption text-ink-600">{m.reason_label} · {formatDay(m.given_at)}</span>
                </span>
                <UndoMerit id={m.id} name={m.student} points={m.points} onDone={onUndone} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** Takes back points given by mistake (written to the school log). */
function UndoMerit({ id, name, points, onDone }: { id: string; name: string; points: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function undo() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc('remove_merit', { p_merit_id: id });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setOpen(false);
    onDone();
  }
  return (
    <>
      <Button variant="ghost" icon={Undo2} aria-label={t('undo.meritLabel', { points: pointsLabel(points), name })} onClick={() => setOpen(true)}>
        {t('undo.merit')}
      </Button>
      <Dialog open={open} title={t('undo.confirmTitle')} onClose={() => setOpen(false)}
        actions={<>
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('undo.cancel')}</Button>
          <Button variant="danger" busy={busy} onClick={undo}>{t('undo.yes')}</Button>
        </>}>
        <p>{t('undo.confirmMerit', { points: pointsLabel(points), name })}</p>
        {error && <div className="mt-3"><Alert tone="error" title={t('undo.notDone')}>{error}</Alert></div>}
      </Dialog>
    </>
  );
}

interface AdminData { term: string | null; classes: { class_id: string; class: string; students: number; points: number; students_with_points: number }[] }

function AdminMerits({ schoolId }: { schoolId: string }) {
  const state = useRpc<AdminData>('merit_totals_by_class', { p_school: schoolId });
  return (
    <>
      <PageHeader title={t('merits.familyTitle')} subtitle="Totals by class this term." />
      <Loadable state={state} lines={3}>
        {(d) => (
          <Card title={d.term ?? 'This term'}>
            {d.classes.length === 0 ? <EmptyState icon={Award} title={t('overview.noClasses')} /> : (
              <ul className="divide-y divide-line">
                {d.classes.map((c) => (
                  <li key={c.class_id} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{c.class}</span>
                      <span className="block text-caption text-ink-600">{c.students_with_points} {t('sMerits.of')} {c.students} {t('sMerits.studentsHavePoints')}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{pointsLabel(c.points)}</span>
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
