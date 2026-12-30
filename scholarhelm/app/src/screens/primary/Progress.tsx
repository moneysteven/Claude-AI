// Progress (primary schools, owner 10 December 2026).
// - Parents: how each child is doing, the teacher's comments and every
//   progress report the teacher sent.
// - Teachers: one button sends each child's parents a progress report
//   (attendance this term, each subject's mark and the latest comment).
import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, MessageSquare, Send, Users } from 'lucide-react';
import { Alert, Button, ButtonLink, Dialog, EmptyState, ErrorState, PageHeader, Skeleton } from '../../design';
import { CountUp } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { formatDay } from '../../lib/format';
import { DEFAULT_SCALE, letterFor, type GradeBand } from '../../lib/grades';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';

interface Summary {
  attendance_percent: number | null;
  days_absent: number | null;
  days_late: number | null;
  subjects: { name: string; percent: number | null; comment: string | null }[];
}
interface Report { id: string; student_id: string; class_name: string; teacher_name: string; note: string | null; summary: Summary; created_at: string }
interface Kid { id: string; first_name: string; last_name: string; class: string | null }

const letter = (pc: number | null, bands: GradeBand[]) => (pc == null ? '' : letterFor(pc, bands.length ? bands : DEFAULT_SCALE)?.letter ?? '');

/** One progress report, as the parent reads it. */
export function ReportView({ r, bands }: { r: Report; bands: GradeBand[] }) {
  const s = r.summary;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-control bg-page/70 p-4"><p className="text-title-sm font-bold tabular-nums">{s.attendance_percent == null ? '–' : <CountUp value={Number(s.attendance_percent)} unit="%" />}</p><p className="text-caption text-ink-600">{t('sProgress.atSchool')}</p></div>
        <div className="rounded-control bg-page/70 p-4"><p className="text-title-sm font-bold tabular-nums">{s.days_absent ?? 0}</p><p className="text-caption text-ink-600">{t('sProgress.daysAbsent')}</p></div>
        <div className="rounded-control bg-page/70 p-4"><p className="text-title-sm font-bold tabular-nums">{s.days_late ?? 0}</p><p className="text-caption text-ink-600">{t('sProgress.daysLate')}</p></div>
      </div>
      {s.subjects.length === 0 ? <p className="text-ink-600">{t('sProgress.noMarksReleasedYet')}</p> : (
        <ul className="divide-y divide-line" aria-label={t('marks.subjectsTitle')}>
          {s.subjects.map((x) => (
            <li key={x.name} className="py-4">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-semibold">{x.name}</span>
                <span className="tabular-nums text-ink-600">{x.percent == null ? 'Not marked' : `${x.percent}% · ${letter(x.percent, bands)}`}</span>
              </div>
              {x.comment && <p className="mt-0.5 text-subhead text-ink-600">“{x.comment}”</p>}
            </li>
          ))}
        </ul>
      )}
      {r.note && (
        <div className="rounded-control bg-helm/5 p-4">
          <p className="text-caption font-semibold text-helm">{t('sProgress.noteFrom')} {r.teacher_name}</p>
          <p className="mt-1 whitespace-pre-line">{r.note}</p>
        </div>
      )}
    </div>
  );
}

function useBands(): GradeBand[] {
  const [bands, setBands] = useState<GradeBand[]>([]);
  useEffect(() => {
    void supabase.from('grading_bands').select('min_percent, letter, label').then(({ data }) => setBands((data as GradeBand[]) ?? []));
  }, []);
  return bands;
}

function ParentProgress() {
  const [kids, setKids] = useState<Kid[] | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ix, setIx] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const bands = useBands();
  const { session } = useAuth();
  useEffect(() => {
    if (!session) return;
    (async () => {
      // The children and their reports at the same time; the reports are
      // limited to this parent's own children through their links.
      const [fam, rep] = await Promise.all([
        supabase.rpc('home_family'),
        supabase.from('progress_reports')
          .select('id, student_id, class_name, teacher_name, note, summary, created_at, students!inner(guardian_links!inner(guardian_user_id))')
          .eq('students.guardian_links.guardian_user_id', session.user.id)
          .order('created_at', { ascending: false }).limit(50),
      ]);
      if (fam.error) return setError(friendlyError(fam.error));
      const list = ((fam.data as { children: Kid[] }).children ?? []);
      if (rep.error) return setError(friendlyError(rep.error));
      const mine = new Set(list.map((k) => k.id));
      setReports(((rep.data as Report[]) ?? []).filter((r) => mine.has(r.student_id)));
      setKids(list);
    })();
  }, [session]);

  if (error) return <ErrorState message={error} />;
  if (!kids) return <Skeleton lines={5} />;
  if (kids.length === 0) return <EmptyState icon={Users} title={t('family.noChildren')} />;
  const kid = kids[Math.min(ix, kids.length - 1)]!;
  const mine = reports.filter((r) => r.student_id === kid.id);
  const latest = mine[0];
  return (
    <div className="space-y-6">
      {kids.length > 1 && (
        <div role="tablist" aria-label={t('marks.child')} className="sh-seg">
          {kids.map((k, i) => <button key={k.id} role="tab" type="button" aria-selected={i === ix} onClick={() => { setIx(i); setOpen(null); }}>{k.first_name}</button>)}
        </div>
      )}
      <div className="px-1">
        <p className="text-caption font-semibold uppercase tracking-wide text-ink-600">{kid.class ?? 'Class'}</p>
        <h2 className="text-title-sm font-bold leading-tight">{kid.first_name} {kid.last_name}</h2>
      </div>
      {latest ? (
        <section aria-label={t('sProgress.latestProgressReport')} className="sh-card rounded-card border border-transparent bg-white p-6 shadow-card">
          <p className="text-caption text-ink-600">{t('sProgress.latestReport')} {formatDay(latest.created_at)} {t('sProgress.from')} {latest.teacher_name}</p>
          <div className="mt-4"><ReportView r={latest} bands={bands} /></div>
        </section>
      ) : (
        <div className="sh-card rounded-card border border-transparent bg-white p-6 shadow-card">
          <p className="font-semibold">{t('sProgress.noProgressReportYet')}</p>
          <p className="mt-1 text-ink-600">{t('sProgress.when')} {kid.first_name}{t('sProgress.sTeacherSendsOne')}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <ButtonLink to="/messages" variant="secondary" icon={MessageSquare}>{t('sProgress.messageTheTeacher')}</ButtonLink>
        <ButtonLink to="/marks" variant="secondary">{t('sProgress.everyMark')}</ButtonLink>
      </div>
      {mine.length > 1 && (
        <section aria-labelledby="earlier">
          <h2 id="earlier" className="mb-2 px-1 text-title-sm font-semibold">{t('sProgress.earlierReports')}</h2>
          <ul className="sh-card overflow-hidden rounded-card border border-transparent bg-white shadow-card">
            {mine.slice(1).map((r, i) => (
              <li key={r.id} className={i ? 'border-t border-line' : ''}>
                <button type="button" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}
                  className="sh-row flex min-h-14 w-full items-center gap-4 px-4 py-4 text-left">
                  <span className="flex-1">{formatDay(r.created_at)}<span className="block text-caption text-ink-600">{r.teacher_name} · {r.class_name}</span></span>
                  <ChevronRight aria-hidden="true" className={`size-5 text-ink-600 transition-transform duration-300 ${open === r.id ? 'rotate-90' : ''}`} />
                </button>
                <div className="sh-expand" data-open={open === r.id ? '' : undefined}>
                  <div className="overflow-hidden"><div className="px-4 pb-4" hidden={open !== r.id}><ReportView r={r} bands={bands} /></div></div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

interface ClassRow { id: string; name: string }
interface Child { id: string; first_name: string; last_name: string }

function TeacherProgress() {
  const { active } = useAuth();
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [classId, setClassId] = useState<string | null>(null);
  const [children, setChildren] = useState<Child[] | null>(null);
  const [lastSent, setLastSent] = useState<Map<string, string>>(new Map());
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState<{ one?: Child } | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    void supabase.from('classes').select('id, name').eq('form_teacher_id', active.membership_id).is('deleted_at', null).order('name')
      .then(({ data, error: e }) => {
        if (e) return setError(friendlyError(e));
        const list = (data as ClassRow[]) ?? [];
        setClasses(list);
        setClassId(list[0]?.id ?? null);
      });
  }, [active]);

  const loadChildren = useCallback(async () => {
    if (!classId) return;
    const { data, error: e } = await supabase.rpc('pupil_list', { p_class: classId });
    if (e) return setError(friendlyError(e));
    const list = (data as Child[]) ?? [];
    setChildren(list);
    const { data: r } = await supabase.from('progress_reports').select('student_id, created_at')
      .in('student_id', list.map((c) => c.id).concat('00000000-0000-0000-0000-000000000000')).order('created_at', { ascending: false }).limit(500);
    const m = new Map<string, string>();
    for (const x of (r as { student_id: string; created_at: string }[] | null) ?? []) if (!m.has(x.student_id)) m.set(x.student_id, x.created_at);
    setLastSent(m);
  }, [classId]);
  useEffect(() => {
    void loadChildren();
  }, [loadChildren]);

  async function send() {
    if (!classId || !confirm) return;
    setBusy(true);
    const { data, error: e } = await supabase.rpc('send_progress_reports', { p_class_id: classId, p_note: note.trim() || null, p_student_id: confirm.one?.id ?? null });
    setBusy(false);
    setConfirm(null);
    if (e) return setResult({ tone: 'error', text: friendlyError(e) });
    const n = Number(data ?? 0);
    setResult({ tone: 'success', text: confirm.one ? `Sent to ${confirm.one.first_name}'s parents.` : `Sent to the parents of ${n} ${n === 1 ? 'child' : 'children'}.` });
    setNote('');
    await loadChildren();
  }

  if (error) return <ErrorState message={error} />;
  if (!classes) return <Skeleton lines={5} />;
  if (classes.length === 0) return <EmptyState icon={Users} title={t('sProgress.youDonTHave')}>{t('sProgress.theSchoolOfficeSets')}</EmptyState>;
  const cls = classes.find((c) => c.id === classId);
  return (
    <div className="space-y-6">
      {classes.length > 1 && (
        <div role="tablist" aria-label={t('timetable.class')} className="sh-seg">
          {classes.map((c) => <button key={c.id} role="tab" type="button" aria-selected={c.id === classId} onClick={() => setClassId(c.id)}>{c.name}</button>)}
        </div>
      )}
      <section aria-label={t('sProgress.sendProgress')} className="sh-card rounded-card border border-transparent bg-white p-6 shadow-card">
        <p className="text-caption font-semibold uppercase tracking-wide text-ink-600">{cls?.name}</p>
        <h2 className="text-title-sm font-bold leading-tight">{t('sProgress.tellParentsHowTheir')}</h2>
        <p className="mt-1 text-ink-600">{t('sProgress.eachParentGetsTheir')}</p>
        <label htmlFor="pr-note" className="mb-1 mt-4 block px-1 text-caption font-semibold text-ink-600">{t('sProgress.aNoteForEvery')}</label>
        <textarea id="pr-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder={t('sProgress.forExampleReadingWeek')}
          className="sh-control w-full rounded-control border border-line bg-white/80 p-4" />
        <div className="mt-4">
          <Button full icon={Send} onClick={() => { setResult(null); setConfirm({}); }} disabled={!children?.length}>{t('sProgress.sendProgressToParents')}</Button>
        </div>
        {result && <div className="mt-4"><Alert tone={result.tone} title={result.tone === 'success' ? 'Sent' : 'Not sent'}>{result.text}</Alert></div>}
      </section>

      {!children ? <Skeleton lines={4} /> : (
        <ul className="sh-card overflow-hidden rounded-card border border-transparent bg-white shadow-card" aria-label={`Children in ${cls?.name ?? 'your class'}`}>
          {children.map((c, i) => (
            <li key={c.id} className={`flex items-center gap-4 px-4 py-4 ${i ? 'border-t border-line' : ''}`}>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.first_name} {c.last_name}</span>
                <span className="block text-caption text-ink-600">{lastSent.has(c.id) ? `Last sent ${formatDay(lastSent.get(c.id)!)}` : 'No report sent yet'}</span>
              </span>
              <Button variant="secondary" onClick={() => { setResult(null); setConfirm({ one: c }); }} aria-label={`Send ${c.first_name}'s report`}>{t('messages.send')}</Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!confirm} title={confirm?.one ? `Send ${confirm.one.first_name}'s report?` : `Send reports for ${cls?.name}?`} onClose={() => setConfirm(null)}
        actions={<>
          <Button variant="secondary" onClick={() => setConfirm(null)}>{t('messages.cancel')}</Button>
          <Button icon={Send} onClick={() => void send()} disabled={busy}>{busy ? 'Sending…' : 'Yes, send'}</Button>
        </>}>
        <p>{confirm?.one ? `${confirm.one.first_name}'s parents` : `The parents of all ${children?.length ?? 0} children`} {t('sProgress.getANotificationAnd')}</p>
      </Dialog>
    </div>
  );
}

export default function Progress() {
  const { active } = useAuth();
  const teacher = active?.role === 'teacher' || active?.role === 'school_admin';
  return (
    <>
      <PageHeader title={t('sProgress.progress')} />
      {teacher ? <TeacherProgress /> : <ParentProgress />}
    </>
  );
}
