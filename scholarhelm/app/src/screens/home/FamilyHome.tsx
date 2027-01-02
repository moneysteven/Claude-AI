// Parent or guardian Home, Checkpoint 3 of the owner's final locked design
// prompt (Sunday 27 December 2026), SCREEN 1 "The Living School Day" + live
// registration (reference: docs/design/reference/screen-1-home.png):
//   * warm morning sunlight at the top with faint sun rays and leaves (HomeSky),
//   * a glass pill with the child's school on the left and a glass pill with the
//     child's initials in a gold ring and "First name · Gr N" on the right; tapping
//     it opens the family sheet (switch child, and every page a parent had before),
//   * the School Day Arc from the first lesson to the last, the sun orb at the
//     current time, the registration pill, the headline and the lesson now,
//   * one floating card near the bottom with the latest teacher note and, only
//     when the child rides a bus, the bus strip.
// "Things to do" (consent, homework, SBA stages) is one quiet row that opens a sheet.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Bus, CalendarCheck, ChevronRight, FlaskConical, NotebookPen, Plus, Quote, ShieldCheck, TrendingUp, UserRound } from 'lucide-react';
import { Dialog, Button, ButtonLink, EmptyState, IconBadge, Loadable, SectionHeader, Skeleton } from '../../design';
import { gradeColour } from '../../lib/gradeColour';
import type { FamilyProgress } from '../../lib/progress';
import { StatusPill, TaskCard } from '../../design/bold';
import { CapGlyph } from '../../design/CapGlyph';
import { FitText, schoolNameForms } from '../../design/FitText';
import { formatDay, todayJm } from '../../lib/format';
import { useSelectedChild } from '../../lib/child';
import { andList } from '../../lib/andList';
import { t, tn } from '../../lib/i18n';
import { supabase } from '../../lib/supabase';
import { useRpc } from '../../lib/useRpc';
import { busOnHome } from '../../lib/prefs';
import { LIVE_BUS_MARKERS } from '../../lib/busLive';
import { busWords, clock, clockAt, dayState, initialsOf, jmMinutes, type FamilyDay } from '../../lib/schoolDay';
import { duePill } from './pills';
import { currentStage, type FamilySba } from '../academics/shared';
import { DayArc } from './DayArc';
import { FamilySheet } from './FamilySheet';
import { HomeSky } from './HomeSky';
import { Avatar } from '../../design/Avatar';
import { PullToRefresh } from '../../design/PullToRefresh';

type Mark = 'present' | 'late' | 'absent' | 'excused';

export interface Child {
  id: string;
  first_name: string;
  last_name: string;
  class: string | null;
  school: string;
  attendance_today: { status: Mark; minutes_late: number | null } | null;
  attendance_rate: number | null;
  alert_percent: number | null;
  consent_given: boolean;
  bus: { route: string; stop: string; trip_status: string | null; last_event: { event: string; at: string } | null; delay_minutes: number | null } | null;
}

export interface FamilyToday {
  today: string;
  unread: number;
  children: Child[];
  alerts: { id: string; kind: string; title: string; body: string | null; link: string | null; read: boolean; created_at: string }[];
}

interface ChildHomework { id: string; title: string; due_on: string; subject: string; child: string; done: boolean }

export function busLine(bus: NonNullable<Child['bus']>): string {
  const ev = bus.last_event?.event ?? null;
  if (bus.trip_status === 'active') {
    if (ev === 'boarded') return 'On the bus now';
    if (ev === 'dropped_off') return 'Dropped off';
    if (ev === 'not_at_stop') return 'Was not at the stop';
    return bus.delay_minutes ? `Bus on the way, about ${bus.delay_minutes} min late` : 'Bus is on the way';
  }
  if (bus.trip_status === 'completed') return ev === 'dropped_off' ? 'Dropped off' : 'Route finished';
  if (bus.trip_status === 'cancelled') return 'Route cancelled today';
  return `Bus: ${bus.route}`;
}

/** Homework due soon for the children's classes (families can read their children's classes). */
function useChildHomework(children: Child[] | undefined, today: string | undefined) {
  const [rows, setRows] = useState<ChildHomework[] | null>(null);
  const ids = children?.map((c) => c.id).join(',') ?? '';
  useEffect(() => {
    if (!children?.length || !today) return;
    let live = true;
    (async () => {
      const s = await supabase.from('students').select('id, class_id').in('id', children.map((c) => c.id));
      const classes = ((s.data as { id: string; class_id: string | null }[]) ?? []).filter((x) => x.class_id);
      if (!classes.length) return live && setRows([]);
      const h = await supabase.from('homework').select('id, title, due_on, class_subjects!inner(class_id, subjects(name))')
        .in('class_subjects.class_id', classes.map((c) => c.class_id)).gte('due_on', today).order('due_on').limit(12);
      // Only the ticks for these homework items, not every tick ever made (scale audit).
      const hwIds = ((h.data as { id: string }[] | null) ?? []).map((x) => x.id);
      const done = hwIds.length ? await supabase.from('homework_completions').select('homework_id, student_id').in('homework_id', hwIds)
        : { data: [] };
      if (!live) return;
      const doneSet = new Set(((done.data as { homework_id: string; student_id: string }[]) ?? []).map((d) => `${d.homework_id}:${d.student_id}`));
      const list: ChildHomework[] = [];
      for (const hw of (h.data as unknown as { id: string; title: string; due_on: string; class_subjects: { class_id: string; subjects: { name: string } } }[]) ?? []) {
        for (const st of classes.filter((c) => c.class_id === hw.class_subjects.class_id)) {
          list.push({ id: hw.id, title: hw.title, due_on: hw.due_on, subject: hw.class_subjects.subjects.name, child: st.id, done: doneSet.has(`${hw.id}:${st.id}`) });
        }
      }
      setRows(list);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, today]);
  return rows;
}

/** The time now, moving on every 30 seconds so the sun orb follows the clock. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    const wake = () => { if (document.visibilityState === 'visible') setNow(new Date()); };
    document.addEventListener('visibilitychange', wake);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', wake); };
  }, []);
  return now;
}

export function FamilyHome() {
  const state = useRpc<FamilyToday>('home_family');
  return (
    <div className="sh-home" data-home="">
      <HomeSky />
      <PullToRefresh />
      <Loadable state={state} heading={t('sStates.homeTitle')}>
        {(data) => data.children.length === 0 ? (
          <div className="sh-chunky mt-24">
            <h1 id="page-title" tabIndex={-1} className="sr-only">{t('family.noChildren')}</h1>
            <EmptyState icon={UserRound} title={t('family.noChildren')}>{t('family.noChildrenBody')}</EmptyState>
            {/* 28 December 2026: a parent with no child yet adds one with the child's parent code. */}
            <div className="mt-4 flex justify-center"><ButtonLink to="/children/add" icon={Plus} data-add-first-child="">{t('family.addChild')}</ButtonLink></div>
          </div>
        ) : <ChildDay family={data} />}
      </Loadable>
    </div>
  );
}

function ChildDay({ family }: { family: FamilyToday }) {
  const now = useNow();
  const date = todayJm(now);
  const selectedId = useSelectedChild(family.children.map((c) => c.id));
  const kid = family.children.find((c) => c.id === selectedId) ?? family.children[0]!;
  const day = useRpc<FamilyDay>('family_day', { p_student: kid.id, p_date: date });
  const [sheet, setSheet] = useState(false);
  const [things, setThings] = useState(false);
  const homework = useChildHomework(family.children, family.today);
  const sba = useRpc<{ student_id: string; sbas: FamilySba[] }[]>('sba_family');

  const todo = useMemo(() => {
    const name = (id: string) => family.children.find((c) => c.id === id)?.first_name ?? '';
    const consent = family.children.filter((c) => !c.consent_given);
    const hw = Object.values((homework ?? []).filter((h) => !h.done).reduce<Record<string, ChildHomework & { kids: string[] }>>((acc, h) => {
      (acc[h.id] ??= { ...h, kids: [] }).kids.push(name(h.child));
      return acc;
    }, {}));
    const stages = (sba.data ?? []).flatMap((k) => k.sbas.map((s) => {
      const list = s.stages ?? [];
      const i = currentStage(list);
      return i === null ? null : { kid: k.student_id, sba: s, stage: list[i]!, n: i + 1 };
    })).filter((x): x is NonNullable<typeof x> => x !== null).slice(0, 3);
    return { consent, hw, stages, name, count: consent.length + hw.length + stages.length };
  }, [family.children, homework, sba.data]);

  // Only the day asked for, for the child shown (never the last child's or yesterday's while the new one loads).
  const dd = day.data && day.data.student.id === kid.id && day.data.date === date ? day.data : null;
  const school = dd?.student.school ?? kid.school;
  const st = dd ? dayState(dd, now) : null;
  const nowLabel = clock(jmMinutes(now));

  return (
    <>
      <div className="sh-home-head">
        <p className="sh-top-pill sh-glass sh-home-school" data-home-school="">
          {/* Master fix Checkpoint 2: the plain cap glyph (no tile) and the longest form of the name that fits. */}
          <span className="sh-cap-mark" aria-hidden="true"><CapGlyph /></span>
          <span className="sr-only">{t('day.schoolPillLabel', { school })}</span>
          <FitText forms={schoolNameForms(school)} aria-hidden="true" data-school-name="" />
        </p>
        <div data-helm-slot="home" className="flex shrink-0 items-center empty:hidden" />
        <button type="button" className="sh-top-pill sh-glass sh-home-kid" data-child-pill=""
          aria-haspopup="dialog" onClick={() => setSheet(true)}>
          {/* The name read out holds the visible words (WCAG 2.5.3), with the full name and the hint around them. */}
          <Avatar initials={initialsOf(kid.first_name, kid.last_name)} size={32} tone="accent" ring />
          <span className="sr-only">{t('day.childPillName', { name: `${kid.first_name} ${kid.last_name}` })}</span>
          <span className="truncate">{kid.first_name}</span>
          <span className="sr-only">{t('day.childPillHint')}</span>
        </button>
      </div>

      <div className="sh-home-body">
        {st ? (
          <DayArc state={st} nowLabel={nowLabel}>
            {st.action === 'absence-note' && (
              <Link to="/attendance" className="sh-day-action">{t('day.absentAction')}<ChevronRight aria-hidden="true" className="size-4" /></Link>
            )}
          </DayArc>
        ) : day.error && !day.data ? (
          <div className="mt-24"><Loadable state={day}>{() => null}</Loadable></div>
        ) : (
          <div className="sh-arc-skeleton" aria-hidden="true"><Skeleton lines={3} /></div>
        )}
        {!st && <h1 id="page-title" tabIndex={-1} className="sr-only">{formatDay(date)}</h1>}

        {/* Stage 2, Checkpoint 2: TODAY AT A GLANCE (attendance and term average side by side). */}
        <Glance kid={kid} />

        {/* Stage 2, Checkpoint 2: NEEDS YOUR ATTENTION, the first three things in one grouped card; "See all" opens the sheet. */}
        {todo.count > 0 && (
          <section className="sh-home-group" aria-labelledby="home-attn-h" data-home-attention="">
            <SectionHeader id="home-attn-h" title={t('home2.attention')} action={
              <button type="button" className="sh-home-seeall" onClick={() => setThings(true)} aria-haspopup="dialog" data-things=""
                aria-label={`${t('home2.seeAll', { n: todo.count })}: ${tn('day.thingsToDo', todo.count)}`}>
                {t('home2.seeAll', { n: todo.count })}<ChevronRight aria-hidden="true" className="size-4" />
              </button>} />
            <ul className="sh-card sh-group-card sh-rows rounded-card bg-white px-4 py-1 shadow-card">
              {todo.consent.slice(0, 3).map((c) => (
                <li key={`c-${c.id}`}><AttnRow to="/privacy" icon={ShieldCheck} title={t('family.consentNeeded', { name: c.first_name })}
                  pill={<StatusPill tone="waiting">{t('pill.waiting')}</StatusPill>} /></li>
              ))}
              {todo.hw.slice(0, Math.max(0, 3 - todo.consent.length)).map((h) => {
                const p = duePill(h.due_on, family.today, h.done);
                return <li key={h.id}><AttnRow icon={NotebookPen} title={h.title} detail={`${andList(h.kids)} · ${h.subject}`} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} /></li>;
              })}
              {todo.stages.slice(0, Math.max(0, 3 - todo.consent.length - todo.hw.length)).map(({ kid: k, sba: s, stage, n }) => {
                const p = duePill(stage.due_on, family.today, false);
                return <li key={stage.id + k}><AttnRow to="/sba" icon={FlaskConical} title={t('family.sbaStage', { title: s.title, n })}
                  detail={`${todo.name(k)} · ${stage.title}`} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} /></li>;
              })}
            </ul>
          </section>
        )}

        {/* Checkpoint 3 (1 January 2027): one tap to the child's absence or late note. */}
        <Link to={`/attendance#note-${kid.id}`} className="sh-home-quiet" data-home-note="">
          {t('note.homeAction')}<ChevronRight aria-hidden="true" className="size-4" />
        </Link>

        <div className="sh-home-cards">
          <SpotlightCard studentId={kid.id} />
          {dd && <NoteCard day={dd} today={date} />}
        </div>
      </div>

      <FamilySheet open={sheet} onClose={() => setSheet(false)} kids={family.children} selected={kid.id} unread={family.unread} />

      <Dialog open={things} title={t('day.thingsTitle')} onClose={() => setThings(false)} back
        actions={<Button variant="secondary" onClick={() => setThings(false)}>{t('sheet.done')}</Button>}>
        <div className="space-y-4">
          {todo.consent.map((c) => (
            <TaskCard key={`c-${c.id}`} to="/privacy" icon={ShieldCheck} title={t('family.consentNeeded', { name: c.first_name })}
              detail={t('family.consentDetail', { name: c.first_name })} pill={<StatusPill tone="waiting">{t('pill.waiting')}</StatusPill>} />
          ))}
          {todo.hw.map((h) => {
            const p = duePill(h.due_on, family.today, h.done);
            return <TaskCard key={h.id} icon={NotebookPen} title={h.title} detail={`${andList(h.kids)} · ${h.subject}`} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} />;
          })}
          {todo.stages.map(({ kid: k, sba: s, stage, n }) => {
            const p = duePill(stage.due_on, family.today, false);
            return <TaskCard key={stage.id + k} to="/sba" icon={FlaskConical} title={t('family.sbaStage', { title: s.title, n })}
              detail={`${todo.name(k)} · ${stage.title}`} pill={<StatusPill tone={p.tone}>{p.text}</StatusPill>} />;
          })}
        </div>
      </Dialog>
    </>
  );
}

interface Spot { id: string; body: string; created_at: string; profiles: { first_name: string | null; last_name: string | null } | null }

/** Checkpoint 3: the latest teacher Spotlight for the child (last 30 days), read through the row rules. */
function SpotlightCard({ studentId }: { studentId: string }) {
  const [spot, setSpot] = useState<Spot | null>(null);
  useEffect(() => {
    let live = true;
    setSpot(null);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    void supabase.from('student_notes').select('id, body, created_at, profiles!student_notes_created_by_fkey(first_name, last_name)')
      .eq('student_id', studentId).eq('kind', 'spotlight').gte('created_at', since)
      .order('created_at', { ascending: false }).limit(1)
      .then(({ data }) => { if (live) setSpot(((data as unknown as Spot[] | null) ?? [])[0] ?? null); });
    return () => { live = false; };
  }, [studentId]);
  if (!spot) return null;
  const teacher = [spot.profiles?.first_name, spot.profiles?.last_name].filter(Boolean).join(' ');
  // Stage 2, Checkpoint 2: a framed TEACHER SPOTLIGHT quote card with its champagne and emerald accent.
  return (
    <section className="sh-home-spot" aria-labelledby="home-spot-h">
    <SectionHeader id="home-spot-h" title={t('home2.spotlight')} />
    <div className="sh-note-card sh-spot-card" data-home-spotlight="">
      <div className="sh-note-main">
        <span className="sh-note-bar sh-spot-bar" aria-hidden="true" />
        <span className="sh-spot-quote-badge" aria-hidden="true"><Quote className="size-[14px]" strokeWidth={2.2} /></span>
        <span className="sh-note-text">
          <span className="sh-note-top"><b>{teacher ? t('spot.homeTitle', { teacher }) : t('spot.homeTitleNoName')}</b></span>
          <span className="sh-note-quote">“{spot.body}”</span>
          <span className="sh-note-date">{formatDay(spot.created_at)}</span>
        </span>
      </div>
    </div>
    </section>
  );
}

/** One row in NEEDS YOUR ATTENTION: icon badge, title and detail on the left, the status pill on the right. */
function AttnRow({ to, icon, title, detail, pill }: { to?: string; icon: typeof ShieldCheck; title: string; detail?: string; pill: ReactNode }) {
  const inner = (
    <>
      <IconBadge icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="sh-row-title block truncate text-ink">{title}</span>
        {detail && <span className="sh-row-detail block truncate text-meta text-ink-600">{detail}</span>}
      </span>
      {pill}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-4 py-2 text-left text-ink no-underline hover:no-underline';
  return to ? <Link to={to} className={`sh-row ${cls}`}>{inner}</Link> : <div className={cls}>{inner}</div>;
}

// The term average changes only when a teacher releases marks, so Home asks for it at most once every five
// minutes, and for every child in one request (family_glance), never one request per child.
type GlanceRow = { student_id: string; term_average: number | null; cutoffs: FamilyProgress['cutoffs'] };
const GLANCE_TTL = 5 * 60_000;
let glanceCache: { at: number; rows: GlanceRow[] } | null = null;
let glanceLoad: Promise<GlanceRow[] | null> | null = null;

function loadGlance(): Promise<GlanceRow[] | null> {
  if (glanceCache && Date.now() - glanceCache.at < GLANCE_TTL) return Promise.resolve(glanceCache.rows);
  glanceLoad ??= Promise.resolve(supabase.rpc('family_glance')).then(({ data, error }) => {
    glanceLoad = null;
    if (error || !Array.isArray(data)) return null;
    glanceCache = { at: Date.now(), rows: data as GlanceRow[] };
    return glanceCache.rows;
  });
  return glanceLoad;
}

function useGlanceProgress(id: string): GlanceRow | null {
  const pick = (rows: GlanceRow[] | null | undefined) => rows?.find((r) => r.student_id === id) ?? null;
  const [data, setData] = useState<GlanceRow | null>(() =>
    glanceCache && Date.now() - glanceCache.at < GLANCE_TTL ? pick(glanceCache.rows) : null);
  useEffect(() => {
    let live = true;
    void loadGlance().then((rows) => { if (live) setData(pick(rows)); });
    return () => { live = false; };
  }, [id]);
  return data;
}

/** TODAY AT A GLANCE: this term's attendance and term average, each in its solid band colour with its word. */
function Glance({ kid }: { kid: Child }) {
  const p = useGlanceProgress(kid.id);
  const cut = p ? {
    grade: { good: Number(p.cutoffs.grade.good), watch: Number(p.cutoffs.grade.watch) },
    attendance: { good: Number(p.cutoffs.attendance.good), watch: Number(p.cutoffs.attendance.watch) },
  } : undefined;
  const att = kid.attendance_rate == null ? null : Math.round(kid.attendance_rate);
  const avg = p?.term_average ?? null;
  const tiles = [
    { key: 'attendance', icon: CalendarCheck, label: t('home2.attendance'), pct: att, g: gradeColour(att, 'attendance', cut), to: '/attendance' },
    { key: 'average', icon: TrendingUp, label: t('home2.average'), pct: avg, g: gradeColour(avg, 'grade', cut), to: '/marks' },
  ] as const;
  return (
    <section className="sh-home-group" aria-labelledby="home-glance-h" data-home-glance="">
      <SectionHeader id="home-glance-h" title={t('home2.glance')} />
      <div className="sh-glance">
        {tiles.map((x) => (
          <Link key={x.key} to={x.to} className="sh-card sh-glance-tile rounded-card bg-white shadow-card" data-glance={x.key} data-band={x.g?.band}>
            <span className="sh-glance-top"><IconBadge icon={x.icon} /><span className="sh-glance-label">{x.label}</span></span>
            <span className="sh-glance-num sh-num" style={x.g ? { color: x.g.ink } : undefined}>{x.pct == null ? t('home2.notYet') : `${x.pct}%`}</span>
            {x.g && <span className="sh-glance-word" style={{ color: x.g.ink }}><i aria-hidden="true" style={{ background: x.g.colour }} />{x.g.word}</span>}
          </Link>
        ))}
      </div>
    </section>
  );
}

/** The floating card: the latest teacher note, and the bus strip only when the child has a bus. */
function NoteCard({ day, today }: { day: FamilyDay; today: string }) {
  const note = day.note;
  // Owner, 28 December 2026: no bus line on Home until real GPS trackers are connected.
  const showBus = LIVE_BUS_MARKERS && !!day.bus && busOnHome();
  const when = note ? (todayJm(new Date(note.at)) === today ? clockAt(note.at) : null) : null;
  const words = day.bus ? busWords(day.bus) : null;
  const busDetail = words ? [words.departs, words.status].filter(Boolean).join(' · ') : '';
  return (
    <div className="sh-note-card" data-note-card="">
      <Link to="/notes" className="sh-note-main" data-note="">
        <span className="sh-note-bar" aria-hidden="true" />
        {note && <span className="sr-only">{t('day.notePrefix')}</span>}
        {note ? (
          <span className="sh-note-text">
            <span className="sh-note-top">
              <span className="truncate"><b>{note.teacher}</b>{note.subject && <span className="sh-note-sub"> · {note.subject}</span>}</span>
              {when && <span className="sh-num sh-note-when">{when}</span>}
            </span>
            <span className="sh-note-quote">“{note.text}”</span>
            {!when && <span className="sh-note-date">{formatDay(note.at)}</span>}
          </span>
        ) : (
          <span className="sh-note-text sh-note-empty">{t('day.noNotes')}</span>
        )}
        <span className="sr-only">{t('day.openNotes')}</span>
      </Link>
      {showBus && day.bus && words && (
        <Link to="/bus" className="sh-bus-strip" data-bus-strip="" aria-label={t('day.busLabel', { bus: day.bus.bus, detail: busDetail })}>
          <Bus aria-hidden="true" className="size-[18px] shrink-0" />
          <span className="min-w-0 flex-1 truncate" aria-hidden="true">
            <b>{day.bus.bus}</b>
            {words.departs && <span className="sh-num"> · {words.departs}</span>}
            {words.status && <span className={`sh-bus-status sh-bus-${words.tone}`}> · {words.status}</span>}
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      )}
    </div>
  );
}
