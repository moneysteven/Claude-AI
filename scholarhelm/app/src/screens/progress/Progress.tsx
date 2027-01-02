// Checkpoint 5 of the owner's final locked design prompt (Sunday 27 December
// 2026), SCREEN 3 "PROGRESS: grades live, so no surprises on report day"
// (reference: docs/design/reference/screen-3-progress.png), for parents (the
// Progress tab) and students (/marks from Me):
//   * header: "Term N · Name" on the left, the child's school on the right,
//   * a calm full-bleed backdrop, and the sculpted Term Momentum Ring with a
//     recessed track and a warm halo. The ring is ONE solid colour, the band of
//     the term average shown inside it (src/lib/gradeColour.ts), never a gradient,
//   * the legend pill from the school's own cut-offs, then "Up N% this term ·
//     N% attendance" (each part only when it can be worked out),
//   * one rounded bar per subject, bar and number in one solid band colour, with
//     the word, every subject on scroll; tapping one opens the subject sheet,
//   * the Teacher Spotlight: the latest teacher comment on a released Good mark.
// Everything comes from public.family_progress: only released marks, only the
// child's own guardians or the student. The ring draws with the spring while the
// number counts up, then the subject rows arrive 40 ms apart; Reduce Motion shows
// the final state at once.
import { isNetworkError, readCache, writeCache } from '../../lib/offlineCache';
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Quote } from 'lucide-react';
import { ErrorState, Loadable, Skeleton } from '../../design';
import { EmptyIllustrated, Ring, SwitcherPill, useCountUp } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { setSelectedChild, useSelectedChild } from '../../lib/child';
import { BAND_FILL, gradeColour, type SchoolCutoffs } from '../../lib/gradeColour';
import { tap } from '../../lib/haptics';
import { t } from '../../lib/i18n';
import { averageCaption, initials, legendItems, progressHeader, statPills, type FamilyProgress, type ProgressSubject } from '../../lib/progress';
import { SectionHeader, StatPill } from '../../design';
import { friendlyError, supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { DEFAULT_SCALE, type GradeBand } from '../../lib/grades';
import { SubjectSheet } from './SubjectSheet';
import './progress.css';
import { Avatar } from '../../design/Avatar';

interface Kid { id: string; first_name: string; last_name: string }

/** The children (parent) or the student themselves. */
function useKids(): { kids: Kid[] | null; error: string | null } {
  const { active, session } = useAuth();
  const [kids, setKids] = useState<Kid[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!active || !session) return;
    let live = true;
    (async () => {
      const r = active.role === 'student'
        ? await supabase.from('students').select('id, first_name, last_name').eq('user_id', session.user.id).then((x) => ({ error: x.error, list: (x.data as Kid[] | null) ?? [] }))
        : await supabase.rpc('home_family').then((x) => ({ error: x.error, list: ((x.data as { children?: Kid[] } | null)?.children ?? []) }));
      if (!live) return;
      // Stage 1, Checkpoint 2 (1 January 2027): with no signal, the children saved last time, so
      // the saved copy of each child's progress still opens.
      const cacheKey = `${active.role}:${active.membership_id}`;
      if (r.error) {
        const saved = isNetworkError(r.error.message) ? await readCache<Kid[]>('progress_kids', cacheKey) : null;
        if (!live) return;
        if (saved) setKids(saved.data);
        else setError(friendlyError(r.error));
        return;
      }
      setKids(r.list);
      void writeCache('progress_kids', cacheKey, r.list);
    })();
    return () => { live = false; };
  }, [active, session]);
  return { kids, error };
}

/** The school's letter scale (as on the old Marks screen), or the default until it sets one. */
function useScale(school: string | undefined): GradeBand[] {
  const [bands, setBands] = useState<GradeBand[]>(DEFAULT_SCALE);
  useEffect(() => {
    if (!school) return;
    let live = true;
    void supabase.from('grading_bands').select('min_percent, letter, label').eq('school_id', school).then(({ data }) => {
      if (live && data && (data as GradeBand[]).length) setBands(data as GradeBand[]);
    });
    return () => { live = false; };
  }, [school]);
  return bands;
}

/** The child to start loading before the list of children arrives (the one chosen last time), so the screen opens sooner. */
const meKey = (user: string) => `sh.progress.me.${user}`;
function firstGuess(role: string | undefined, user: string | undefined): string | null {
  try {
    if (role === 'student') return user ? localStorage.getItem(meKey(user)) : null;
    return localStorage.getItem('sh.child');
  } catch {
    return null;
  }
}

export default function Progress() {
  const { active, session } = useAuth();
  const { kids, error } = useKids();
  const chosen = useSelectedChild(kids?.map((k) => k.id) ?? []);
  const [guess] = useState(() => firstGuess(active?.role, session?.user.id));
  // Once the list is here it decides; until then, the remembered child (only an id, kept on this phone).
  const selected = kids ? chosen : guess;
  useEffect(() => {
    if (active?.role !== 'student' || !session || !kids?.[0]) return;
    try { localStorage.setItem(meKey(session.user.id), kids[0].id); } catch { /* private mode */ }
  }, [active, session, kids]);
  return (
    <div className="sh-prog" data-progress="">
      <div className="sh-prog-sky" aria-hidden="true"><span className="sh-prog-glow" /></div>
      {error ? <><h1 id="page-title" tabIndex={-1} className="sr-only">{t('sProgress.progress')}</h1><ErrorState message={error} /></> : !selected && !kids ? <ProgressSkeleton /> : !selected ? (
        <>
          <h1 id="page-title" tabIndex={-1} className="sr-only">{t('ck5.noMarks')}</h1>
          <EmptyIllustrated kind="no-homework" title={t('marks.none')}>{t('marks.noneBody')}</EmptyIllustrated>
        </>
      ) : (
        <KidProgress key={selected} id={selected} kids={active?.role === 'parent' ? kids ?? [] : []} />
      )}
    </div>
  );
}

function ProgressSkeleton() {
  return <div className="sh-prog-skel"><h1 id="page-title" tabIndex={-1} className="sr-only">{t('sProgress.progress')}</h1><Skeleton lines={5} /></div>;
}

function KidProgress({ id, kids }: { id: string; kids: Kid[] }) {
  const state = useRpc<FamilyProgress>('family_progress', { p_student: id });
  return (
    <>
      {/* The page always has its title, also while loading or after an error. */}
      {!state.data && <h1 id="page-title" tabIndex={-1} className="sr-only">{t('sProgress.progress')}</h1>}
      <Loadable state={state} lines={5}>
        {(p) => <ProgressView p={p} kids={kids} />}
      </Loadable>
    </>
  );
}

/** One subject: its bar and its % count up together (Part 3, 31 December 2026), the bar in the final band's colour. */
function SubjectRow({ s, i, cut, onOpen }: { s: ProgressSubject; i: number; cut: SchoolCutoffs; onOpen: (s: ProgressSubject) => void }) {
  const sg = gradeColour(s.average, 'grade', cut)!;
  const c = useCountUp(s.average, 'percent');
  const w = Math.max(2, Math.min(100, s.average));
  return (
    <li ref={c.ref} className="sh-prog-row" style={{ ['--i' as string]: i }}>
      <button type="button" className="sh-prog-btn" data-subject={s.subject} data-band={sg.band}
        onClick={() => { void tap('tab'); onOpen(s); }}>
        <span className="sh-prog-name">{s.subject}</span><span className="sr-only">: </span>
        <span className="sh-prog-track" aria-hidden="true"><i className="sh-prog-fill" data-count-driven="" data-bar-pct={s.average}
          style={{ width: `${w}%`, background: sg.colour, transform: c.progress >= 1 ? undefined : `translateX(${-(1 - c.progress) * 100}%)` }} /></span>
        <span className="sh-prog-pct" style={{ color: sg.ink }}><span className="sr-only">{`${s.average}%`}</span><span aria-hidden="true" data-count={s.average}>{c.done ? s.average : (c.shown ?? 0)}%</span><small>{sg.word}</small></span>
        <ChevronRight aria-hidden="true" className="sh-prog-chev" />
      </button>
    </li>
  );
}

function ProgressView({ p, kids }: { p: FamilyProgress & { student: FamilyProgress['student'] & { school_id?: string } }; kids: Kid[] }) {
  const cut: SchoolCutoffs = useMemo(() => ({
    grade: { good: Number(p.cutoffs.grade.good), watch: Number(p.cutoffs.grade.watch) },
    attendance: { good: Number(p.cutoffs.attendance.good), watch: Number(p.cutoffs.attendance.watch) },
  }), [p.cutoffs]);
  const scale = useScale(p.student.school_id);
  const [open, setOpen] = useState<ProgressSubject | null>(null);
  const avg = p.term_average;
  const g = gradeColour(avg, 'grade', cut);
  // Master fix Checkpoint 1: the centre never shows 0; it counts from about two thirds of the value.
  const count = useCountUp(avg, 'percent', { startFraction: 0.65, duration: 450 });
  const pills = statPills(p);
  const header = progressHeader(p);
  return (
    <>
      <header className="sh-prog-head">
        <h1 id="page-title" tabIndex={-1} className="sh-prog-title" data-progress-title="">{header}</h1>
        <p className="sh-prog-school" data-progress-school=""><span className="sr-only">{t('ck5.schoolLabel', { school: p.student.school })}</span><span aria-hidden="true">{p.student.school}</span></p>
      </header>
      {kids.length > 1 && (
        <div className="sh-prog-switch">
          <SwitcherPill label={t('ck5.child')} value={p.student.id} onChange={(v) => { void tap('child'); setSelectedChild(v); }}
            options={kids.map((k) => ({ value: k.id, text: k.first_name }))} />
        </div>
      )}

      {!p.term ? (
        <div className="sh-prog-empty"><EmptyIllustrated kind="no-homework" title={t('ck5.noTerm')}>{t('ck5.noTermBody')}</EmptyIllustrated></div>
      ) : avg == null || !g ? (
        <div className="sh-prog-empty"><EmptyIllustrated kind="no-homework" title={t('ck5.noMarks')}>{t('ck5.noMarksBody')}</EmptyIllustrated></div>
      ) : (
        <>
          <section data-hero="" className="sh-prog-hero" aria-label={t('ck5.ring', { pct: avg, word: g.word })} data-band={g.band} data-ring-pct={avg}>
            <span className="sh-prog-halo" aria-hidden="true" />
            <span className="sh-prog-disc" aria-hidden="true" />
            <Ring pct={avg} size={264} stroke={15} cutoffs={cut} track="recessed" count={count}>
              <span className="sh-prog-face" aria-hidden="true" />
              <span className="sh-prog-centre">
                <span ref={count.ref} className="sh-hero-num sh-prog-num tabular-nums">
                  <span className="sr-only">{`${avg}%`}</span>
                  <span aria-hidden="true" data-count={avg}>{count.done ? avg : (count.shown ?? avg)}</span>
                  <small aria-hidden="true">%</small>
                </span>
                <span className="sh-prog-caption">{averageCaption(p.subject_count)}</span>
                <span className="sh-prog-word" style={{ color: g.ink }}><i aria-hidden="true" style={{ background: g.colour }} />{g.word}</span>
              </span>
            </Ring>
          </section>

          <ul className="sh-prog-legend" aria-label={t('ck5.legend')} data-legend="">
            {legendItems(cut.grade).map((l) => (
              <li key={l.band} data-band={l.band}><i aria-hidden="true" style={{ background: BAND_FILL[l.band] }} />{l.text}</li>
            ))}
          </ul>
          {/* Stage 2, Checkpoint 2: the one summary line is now two stat pills side by side. */}
          {pills.length > 0 && (
            <p className="sh-stat-pills sh-prog-pills" data-progress-line="">
              {pills.map((x) => (
                <StatPill key={x.key} testid={x.key} label={`${x.label}:`} value={x.value}
                  colour={x.key === 'attendance' ? gradeColour(x.pct ?? null, 'attendance', cut)?.ink : undefined} />
              ))}
            </p>
          )}

          {/* Stage 2, Checkpoint 2: the subjects live in one grouped card under a SUBJECTS header. */}
          <section className="sh-group-block sh-prog-group" aria-labelledby="prog-subjects-h">
            <SectionHeader id="prog-subjects-h" title={t('ck5.subjects')} action={<span className="sh-section-hint">{t('s2.progHint')}</span>} />
            <div className="sh-card sh-group-card rounded-card border border-transparent bg-white px-4 py-1 shadow-card">
              <ul className="sh-prog-list" data-subjects="">
                {p.subjects.map((s, i) => <SubjectRow key={s.subject} s={s} i={i} cut={cut} onOpen={setOpen} />)}
              </ul>
            </div>
          </section>

          {p.spotlight && (
            <figure className="sh-prog-spot" data-spotlight="">
              <Avatar initials={initials(p.spotlight.teacher) || 'T'} size={56} tone="accent" ring className="sh-prog-av">
                <span className="sh-prog-badge" data-centre="icon"><Quote className="size-[11px]" strokeWidth={2.6} /></span>
              </Avatar>
              <span className="sr-only">{t('ck5.spotlight')}: </span>
              <span className="sh-prog-spot-text">
                <blockquote>“{p.spotlight.text}”</blockquote>
                <figcaption>{t('ck5.spotlightBy', { teacher: p.spotlight.teacher ?? t('ck5.spotlightTeacher'), subject: p.spotlight.subject })}</figcaption>
              </span>
            </figure>
          )}
          <p className="sh-prog-foot">{t('ck5.footnote')}</p>
        </>
      )}
      <SubjectSheet subject={open} cutoffs={cut} scale={scale} kid={p.student.first_name} onClose={() => setOpen(null)} />
    </>
  );
}
