// SBA stages. Students and parents see where each SBA is up to
// ("Stage 2 of 4: Collect information, due ...") on a chunky card (step 2b)
// with a pill for the current stage's due date and a rounded step bar.
// Teachers set up an SBA with its stages and tick each stage per student.
import { useState } from 'react';
import { useParams } from 'react-router';
import { Check, ClipboardList, FlaskConical, Plus, Trash2 } from 'lucide-react';
import { Alert, Button, Card, ChipRow, Chip, DateField, EmptyState, ListRow, Loadable, PageHeader, TextField } from '../../design';
import { EmptyIllustrated, Section, StatusPill } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { t } from '../../lib/i18n';
import { duePill } from '../home/pills';
import { useRpc } from '../../lib/useRpc';
import { formatDay, todayJm } from '../../lib/format';
import { friendlyError, supabase } from '../../lib/supabase';
import { SelectField, StageBar, currentStage, kidTitle, stageLine, type FamilySba, type TeachingSubject } from './shared';

interface SbaKid { student_id: string; name: string; school: string; sbas: FamilySba[] }

export default function Sba() {
  const { active } = useAuth();
  if (active?.role === 'teacher' || active?.role === 'school_admin') return <TeacherSba schoolId={active.school?.id ?? ''} />;
  return <FamilySbaPage />;
}

function FamilySbaPage() {
  const state = useRpc<SbaKid[]>('sba_family');
  const today = todayJm();
  return (
    <>
      <PageHeader title={t('sba.familyTitle')} subtitle={t('sba.familySub')} />
      <Loadable state={state} lines={3}>
        {(kids) => {
          const withSbas = kids.filter((k) => k.sbas.length > 0);
          if (withSbas.length === 0) {
            return <EmptyIllustrated kind="no-homework" title={t('sba.none')}>{t('sba.noneBody')}</EmptyIllustrated>;
          }
          const cards = (kid: SbaKid) => (
            <ul className="space-y-3">
              {kid.sbas.map((s) => {
                const stages = s.stages ?? [];
                const cur = currentStage(stages);
                const pill = cur === null ? { tone: 'done' as const, text: t('pill.done') } : duePill(stages[cur]!.due_on, today, false);
                return (
                  <li key={s.id} className="sh-chunky space-y-3 px-4 py-4">
                    <div className="flex items-start gap-3.5">
                      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-fill text-ink"><FlaskConical className="size-[22px]" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="sh-display block text-row leading-snug">{t('sba.cardTitle', { subject: s.subject, title: s.title })}</span>
                        <span className="block text-meta text-ink-600">{stageLine(stages)}</span>
                      </span>
                    </div>
                    {stages.length > 0 && (
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1"><StageBar stages={stages} today={today} /></div>
                        <StatusPill tone={pill.tone}>{pill.text}</StatusPill>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          );
          if (kids.length === 1) return cards(withSbas[0]!);
          return (
            <div className="space-y-8">
              {withSbas.map((kid) => (
                <Section key={kid.student_id} title={kidTitle(kid, kids)} count={kid.sbas.length}>{cards(kid)}</Section>
              ))}
            </div>
          );
        }}
      </Loadable>
    </>
  );
}

interface TeacherSbaRow {
  id: string; title: string; class: string; subject: string; students: number;
  stages: { seq: number; title: string; due_on: string; done: number }[];
}
interface TeacherSbaData { subjects: TeachingSubject[]; sbas: TeacherSbaRow[] }

/** "Stage 1: 8 of 10 done" for the earliest stage not everyone has finished. */
export function classStageLine(row: Pick<TeacherSbaRow, 'students' | 'stages'>): string {
  if (row.stages.length === 0) return 'No stages set yet';
  const open = row.stages.find((s) => s.done < row.students) ?? row.stages[row.stages.length - 1]!;
  return `Stage ${open.seq} of ${row.stages.length}, ${open.title}: ${open.done} of ${row.students} done`;
}

function TeacherSba({ schoolId }: { schoolId: string }) {
  const state = useRpc<TeacherSbaData>('sba_teacher', { p_school: schoolId });
  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <PageHeader title={t('sSba.sbas')} subtitle="Tick each stage as students finish it." />
      <Loadable state={state} lines={3}>
        {(d) => (
          <div className="space-y-4">
            {saved && <Alert tone="success" title={t('sSba.sbaSetUp')}>{t('sSba.studentsAndParentsCan')}</Alert>}
            {adding ? (
              <NewSba subjects={d.subjects} onDone={(ok) => { setAdding(false); setSaved(ok); if (ok) state.reload(); }} />
            ) : (
              d.subjects.length > 0 && <Button variant="secondary" icon={Plus} onClick={() => { setAdding(true); setSaved(false); }}>{t('sSba.newSba')}</Button>
            )}
            <Card title={t('sSba.yourSbas')}>
              {d.sbas.length === 0 ? (
                <EmptyState icon={ClipboardList} title={t('sba.none')}>{t('sSba.setOneUpWith')}</EmptyState>
              ) : (
                <div className="divide-y divide-line">
                  {d.sbas.map((s) => (
                    <ListRow key={s.id} to={`/sba/${s.id}`} icon={ClipboardList} title={`${s.class} · ${s.subject}: ${s.title}`} detail={classStageLine(s)} />
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </Loadable>
    </>
  );
}

const DEFAULT_STAGES = ['Plan and topic', 'Collect information', 'First draft', 'Final copy'];

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function NewSba({ subjects, onDone }: { subjects: TeachingSubject[]; onDone: (saved: boolean) => void }) {
  const today = todayJm();
  const [cs, setCs] = useState(subjects[0]?.class_subject_id ?? '');
  const [title, setTitle] = useState('');
  const [stages, setStages] = useState(DEFAULT_STAGES.map((t, i) => ({ title: t, due_on: addDays(today, 21 * (i + 1)) })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setStage = (i: number, patch: Partial<{ title: string; due_on: string }>) =>
    setStages(stages.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('create_sba', { p_class_subject_id: cs, p_title: title, p_stages: stages });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    onDone(true);
  }

  return (
    <Card title={t('sSba.newSba')}>
      <form onSubmit={save} className="space-y-4">
        <SelectField label={t('sSba.classAndSubject')} required value={cs} onChange={setCs}>
          {subjects.map((s) => <option key={s.class_subject_id} value={s.class_subject_id}>{s.class} · {s.subject}</option>)}
        </SelectField>
        <TextField label={t('sSba.sbaTitle')} required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <ol className="space-y-4">
          {stages.map((s, i) => (
            <li key={i} className="space-y-2 rounded-control bg-page p-3">
              <div className="flex items-end gap-2">
                <TextField className="flex-1" label={`Stage ${i + 1}`} required maxLength={60} value={s.title}
                  onChange={(e) => setStage(i, { title: e.target.value })} />
                {stages.length > 1 && (
                  <Button variant="ghost" icon={Trash2} aria-label={`Remove stage ${i + 1}`} onClick={() => setStages(stages.filter((_, j) => j !== i))}>{t('mfa.removeButton')}</Button>
                )}
              </div>
              <DateField label={`Stage ${i + 1} due`} required min={today} value={s.due_on} onChange={(e) => setStage(i, { due_on: e.target.value })} />
            </li>
          ))}
        </ol>
        {stages.length < 8 && (
          <Button variant="ghost" icon={Plus} onClick={() => setStages([...stages, { title: '', due_on: stages[stages.length - 1]?.due_on ?? today }])}>{t('sba.addStage')}</Button>
        )}
        {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy}>{t('sSba.saveSba')}</Button>
          <Button variant="secondary" onClick={() => onDone(false)}>{t('messages.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}

interface Grid {
  id: string; title: string; class: string; subject: string;
  stages: { id: string; seq: number; title: string; due_on: string }[];
  students: { id: string; name: string; done: number[] }[];
}

/** One SBA: pick a stage, then tick each student who has finished it. */
export function SbaGrid() {
  const { id } = useParams();
  const state = useRpc<Grid>('sba_grid', { p_assessment_id: id });
  const [seq, setSeq] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState<Map<string, boolean>>(new Map());

  async function toggle(stageId: string, studentId: string, done: boolean) {
    setBusy(studentId);
    setError(null);
    const { error: e } = await supabase.rpc('set_sba_stage_done', { p_stage_id: stageId, p_student_id: studentId, p_done: done });
    setBusy(null);
    if (e) return setError(friendlyError(e));
    setChanged(new Map(changed).set(`${stageId}:${studentId}`, done));
  }

  return (
    <Loadable state={state} lines={5}>
      {(g) => {
        const stage = g.stages.find((s) => s.seq === seq) ?? g.stages[0];
        const isDone = (st: Grid['students'][number]) =>
          stage ? changed.get(`${stage.id}:${st.id}`) ?? st.done.includes(stage.seq) : false;
        const doneCount = g.students.filter(isDone).length;
        return (
          <>
            <PageHeader title={g.title} subtitle={`${g.class} · ${g.subject}`} />
            <div className="space-y-4">
              <ChipRow label={t('sSba.stage')}>
                {g.stages.map((s) => (
                  <Chip key={s.id} selected={s.seq === stage?.seq} onClick={() => setSeq(s.seq)}>{t('sSba.stage')} {s.seq}</Chip>
                ))}
              </ChipRow>
              {error && <Alert tone="error" title={t('study.notSaved')}>{error}</Alert>}
              {stage ? (
                <Card title={`Stage ${stage.seq} of ${g.stages.length}: ${stage.title}`}>
                  <p className="mb-2 text-ink-600">{t('sSba.due')} {formatDay(stage.due_on)} · {doneCount} {t('sSba.of')} {g.students.length} {t('sSba.done')}</p>
                  <ul className="divide-y divide-line">
                    {g.students.map((st) => {
                      const done = isDone(st);
                      return (
                        <li key={st.id} className="flex items-center gap-3 py-2">
                          <span className="min-w-0 flex-1 font-semibold">{st.name}</span>
                          <Button variant={done ? 'primary' : 'secondary'} icon={done ? Check : undefined} aria-pressed={done}
                            aria-label={`${done ? 'Done' : 'Mark done'}: ${st.name}`} busy={busy === st.id}
                            onClick={() => toggle(stage.id, st.id, !done)}>
                            {done ? 'Done' : 'Mark done'}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ) : (
                <Card><EmptyState icon={ClipboardList} title={t('sSba.noStages')}>{t('sSba.thisSbaHasNo')}</EmptyState></Card>
              )}
              <AddStage assessmentId={g.id} stages={g.stages} onAdded={(n) => { setSeq(n); state.reload(); }} />
            </div>
          </>
        );
      }}
    </Loadable>
  );
}

/** One more stage at the end of an existing SBA (8 at most, decision 38). */
function AddStage({ assessmentId, stages, onAdded }: { assessmentId: string; stages: Grid['stages']; onAdded: (seq: number) => void }) {
  const last = stages[stages.length - 1]?.due_on;
  const today = todayJm();
  const min = last && last > today ? last : today;
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(min);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  if (stages.length >= 8) return <p className="px-1 text-ink-600">{t('sba.addStageMax')}</p>;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('add_sba_stage', { p_assessment_id: assessmentId, p_title: title, p_due_on: due });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setOpen(false);
    setTitle('');
    setDone(true);
    onAdded(stages.length + 1);
  }
  if (!open) {
    return (
      <div className="space-y-3">
        {done && <Alert tone="success" title={t('sba.addStageDone')} />}
        <Button variant="secondary" icon={Plus} onClick={() => { setOpen(true); setDone(false); setDue(min); }}>{t('sba.addStage')}</Button>
      </div>
    );
  }
  return (
    <Card title={t('sba.addStageTitle')}>
      <form onSubmit={save} className="space-y-4">
        <TextField label={t('sba.addStageName')} required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
        <DateField label={t('sba.addStageDue')} required min={min} value={due} onChange={(e) => setDue(e.target.value)} />
        {error && <Alert tone="error" title={t('undo.notDone')}>{error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" busy={busy} disabled={!title.trim()}>{t('sba.addStageSave')}</Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>{t('undo.cancel')}</Button>
        </div>
      </form>
    </Card>
  );
}
