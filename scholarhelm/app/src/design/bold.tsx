// Step 2b components, "B and C mixed" (docs/design/STEP2-MIX-BC.md):
// from B the hero card, round quick actions and the child switcher; from C
// the rounded headings, chunky cards, status pills, attendance rings, day
// chips, lesson cards and the hand-drawn empty-state drawings.
// Markup and sizes follow docs/design/mockups/build-step2a.mjs.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import { t } from '../lib/i18n';
import { setSelectedChild } from '../lib/child';
import { areaOf } from '../lib/area';
import { prefersReducedMotion } from '../lib/prefs';
import { animateNumber, canCount, formatCount, nextStagger, type CountFormat } from '../lib/countUp';
import { useGradeColour } from '../lib/cutoffs';
import { gradeColour, type GradeKind, type SchoolCutoffs } from '../lib/gradeColour';
import type { SchoolRef } from '../lib/types';

const reduceMotion = prefersReducedMotion;

/* ------------------------------------------------------------ school crest */
const CRESTS = new Set(['DHS', 'DPS']);

/** The school's crest: the demo schools have a picture; any other school gets a shield with its first letter. */
export function Crest({ school, size = 28 }: { school: Pick<SchoolRef, 'name' | 'short_code'> | null | undefined; size?: number }) {
  if (!school) return null;
  const h = Math.round(size * (32 / 28));
  if (CRESTS.has(school.short_code)) {
    return <img src={`/crests/${school.short_code}.png`} width={size} height={h} alt={t('crest.alt', { school: school.name })} data-crest="" className="shrink-0" />;
  }
  return (
    <svg width={size} height={h} viewBox="0 0 28 32" role="img" aria-label={t('crest.alt', { school: school.name })} data-crest="" className="shrink-0">
      <path d="M14 1.5 25.5 5v10.2c0 7.3-4.9 12.6-11.5 15.3C7.4 27.8 2.5 22.5 2.5 15.2V5z" className="fill-fill stroke-ink-600" strokeWidth="1.25" />
      <text x="14" y="20" textAnchor="middle" className="fill-ink" fontSize="12" fontWeight="600">{school.name.slice(0, 1)}</text>
    </svg>
  );
}


/* ------------------------------------------------------------ greeting (C) */
/** "Good morning, Marcia", centred in the rounded face, the date and the school underneath. */
export function Greeting({ hello, name, date, school }: { hello: string; name: string; date?: ReactNode; school?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col items-center gap-1 px-2 pt-2 text-center">
      <h1 id="page-title" tabIndex={-1} className="sh-greeting-title text-balance">
        {t('greeting.line', { hello, name })}
      </h1>
      {date && <p className="text-subhead text-ink-600">{date}</p>}
      {school && <p className="sh-gold-label mt-1" data-school-name="">{school}</p>}
    </div>
  );
}

/* ------------------------------------------------------------ hero card (B) */
export function Hero({ label, aside, children, title, heading = false }:
  { label: ReactNode; aside?: ReactNode; children: ReactNode; title: string; heading?: boolean }) {
  const Label = heading ? 'h2' : 'span';
  return (
    <section data-hero="" aria-label={title} className="sh-hero-card">
      <div className="flex min-h-6 items-center justify-between gap-4">
        <Label className="sh-hero-sub flex items-center gap-4 text-subhead font-normal">{label}</Label>
        {aside && <span className="sh-hero-tag flex items-center gap-2 font-semibold">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/**
 * The shared count-up (owner, 31 December 2026, Part 3; src/lib/countUp.ts). It starts when its
 * element is 30% on screen (once; not again on every scroll), staggered 80 ms after any other count
 * that starts in the same moment. It counts again from the old value when the value changes, and
 * from 0 when the screen is opened fresh. It always ends on the exact number. With Reduce Motion
 * (or where the page cannot count) it shows the number straight away. `progress` (0 to 1) is the
 * same eased value, for a bar or ring that must arrive with the number.
 */
export function useCountUp(value: number | null | undefined, format: CountFormat = 'int',
  /** Master fix Checkpoint 1 (1 January 2027): start from this share of the value (never 0), straight away,
   *  over `duration` ms. `progress` is then the share of the value shown (it starts at `startFraction`). */
  opts?: { startFraction?: number; duration?: number }):
  { ref: (el: Element | null) => void; shown: number | null; progress: number; done: boolean } {
  const target = value == null || !Number.isFinite(Number(value)) ? null : Number(value);
  const f = opts?.startFraction;
  const [state, setState] = useState<{ shown: number | null; progress: number; done: boolean }>(() =>
    (target == null || !canCount() ? { shown: target, progress: 1, done: true }
      : f != null ? { shown: Math.round(target * f), progress: f, done: false } : { shown: 0, progress: 0, done: false }));
  const el = useRef<Element | null>(null);
  const seen = useRef(false);
  const last = useRef<number | null>(null);
  const stop = useRef<() => void>(() => {});
  const [visible, setVisible] = useState(false);
  const ref = useCallback((node: Element | null) => { el.current = node; }, []);
  // Wait until 30% of it is on screen (the first time only).
  useEffect(() => {
    if (target == null || !canCount()) return;
    const node = el.current;
    if (!node || f != null) { setVisible(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setVisible(true); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(node);
    return () => io.disconnect();
  }, [target == null]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (target == null) { setState({ shown: null, progress: 1, done: true }); return; }
    if (!canCount()) { last.current = target; setState({ shown: target, progress: 1, done: true }); return; }
    if (!visible) return;
    if (seen.current && last.current === target) return;
    const first = !seen.current;
    const from = seen.current ? last.current ?? 0 : f != null ? Math.round(target * f) : 0;
    seen.current = true;
    stop.current();
    const base = first && f != null ? f : 0;
    stop.current = animateNumber({
      from, to: target, format, delay: from === 0 ? nextStagger() : 0, duration: f != null ? opts?.duration ?? 450 : undefined,
      onFrame: (v, p) => setState({ shown: p >= 1 ? target : v, progress: p >= 1 ? 1 : base + (1 - base) * p, done: p >= 1 }),
    });
    last.current = target;
    return () => stop.current();
  }, [target, visible]); // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving the screen stops the count cleanly.
  useEffect(() => () => stop.current(), []);
  return { ref, ...state };
}

/**
 * A number (and its unit) that counts up; screen readers hear only the final number (the counting
 * text is hidden from them, and nothing is announced while it counts).
 */
export function CountUp({ value, unit = '', format, className }: { value: number; unit?: string; format?: CountFormat; className?: string }) {
  const f: CountFormat = format ?? (unit === '%' ? 'percent' : 'int');
  const c = useCountUp(value, f);
  const finalText = formatCount(value, f, true);
  const strip = (s: string) => (f === 'percent' ? s.replace(/%$/, '') : s);
  const shownText = c.done ? finalText : formatCount(c.shown ?? 0, f, false);
  const suffix = f === 'percent' ? '%' : unit;
  return (
    <span ref={c.ref} className={`tabular-nums ${className ?? ''}`} data-countup="">
      <span className="sr-only">{`${strip(finalText)}${suffix}`}</span>
      <span aria-hidden="true" data-count={strip(finalText)}>{`${strip(shownText)}${suffix}`}</span>
    </span>
  );
}

/** The one 48 px number. It counts up (not with Reduce Motion). Pass `count` to share one count with a bar. */
export function HeroNumber({ value, unit, count }: { value: number | null; unit?: string; count?: ReturnType<typeof useCountUp> }) {
  const own = useCountUp(count ? null : value, unit === '%' ? 'percent' : 'int');
  const c = count ?? own;
  if (value == null) return <p className="sh-hero-num mt-4">{t('common.noData')}</p>;
  const finalText = formatCount(value, 'int', true);
  return (
    <p ref={count ? undefined : c.ref} className="sh-hero-num mt-4 tabular-nums">
      <span className="sr-only">{`${finalText}${unit ?? ''}`}</span>
      <span aria-hidden="true" data-count={finalText}>{c.done ? finalText : formatCount(c.shown ?? 0, 'int', false)}</span>
      {unit && <small aria-hidden="true" className="ml-0.5 text-title-sm font-semibold">{unit}</small>}
    </p>
  );
}

/** A thin bar inside the hero card, with an optional target mark. Its one solid colour comes from the
 *  shared grading function (Checkpoint 2): Good green, Watch orange, Support red, never a gradient. */
export function HeroBar({ pct, target, kind = 'grade', label, count }: { pct: number; target?: number | null; kind?: GradeKind | 'time'; label: string;
  /** Part 3: the count of the number above it, so the fill arrives the moment the number lands. */ count?: ReturnType<typeof useCountUp> }) {
  const v = Math.max(0, Math.min(100, pct));
  // Time through a lesson is not a grade: it is the one solid status green, like the School Day Arc.
  const time = kind === 'time';
  const g = useGradeColour(time ? 100 : v, time ? 'grade' : kind)!;
  const own = useCountUp(count || time ? null : v, 'percent');
  const c = count ?? own;
  // The fill is drawn at its full width and slid in from the left (transform only), driven by the
  // same progress as the number. Its colour is the final band's colour from the first frame.
  const p = time ? 1 : c.progress;
  return (
    <div ref={count || time ? undefined : c.ref} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)} aria-valuetext={time ? undefined : `${Math.round(v)}%, ${g.word}`}
      data-band={g.band} data-bar-pct={Math.round(v * 10) / 10} className={`sh-hero-track relative h-1.5 rounded-full ${time ? 'my-4' : 'mb-10 mt-4'}`}>
      <span className="sh-bar-clip absolute inset-0 overflow-hidden rounded-full" aria-hidden="true">
        <i className="sh-bar-fill sh-grade-fill sh-count-fill absolute inset-y-0 left-0 rounded-full" data-count-driven=""
          style={{ width: `${v}%`, background: g.colour, transform: p >= 1 ? undefined : `translateX(${-(1 - p) * 100}%)` }} />
      </span>
      {target != null && <b aria-hidden="true" className="sh-hero-mark absolute -top-[3px] h-3 w-0.5 rounded-sm" style={{ left: `${target}%` }} />}
      {!time && <span data-band-word="" className="absolute left-0 top-3 inline-flex items-center gap-2 text-caption font-semibold" style={{ color: g.ink }}>
        <span aria-hidden="true" className="size-2 rounded-full" style={{ background: g.colour }} />{g.word}</span>}
    </div>
  );
}

/** The hero's number and its bar, counting as one (Part 3): the fill arrives the moment the number lands. */
export function HeroRate({ value, unit = '%', target, kind = 'grade', label, children }:
  { value: number; unit?: string; target?: number | null; kind?: GradeKind; label: string; children?: ReactNode }) {
  const c = useCountUp(Math.max(0, Math.min(100, value)), 'percent');
  return (
    <div ref={c.ref} data-hero-rate="">
      <HeroNumber value={value} unit={unit} count={c} />
      {children}
      <HeroBar pct={value} target={target} kind={kind} label={label} count={c} />
    </div>
  );
}

/** A small dot and the word (Good / Watch / Support, or Present / Late / Absent), so colour is never the only signal. */
export function BandWord({ pct, kind = 'grade', className = '' }: { pct: number | null | undefined; kind?: GradeKind; className?: string }) {
  const g = useGradeColour(pct, kind);
  if (!g) return null;
  return (
    <span data-band={g.band} className={`inline-flex items-center gap-1 whitespace-nowrap font-semibold ${className}`}>
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: g.colour }} />
      {g.word}
    </span>
  );
}

/** A pill for a mark or an attendance rate: a solid dot in the shared grading colour, the number and the word. */
export function GradePill({ pct, kind = 'grade', children }: { pct: number | null | undefined; kind?: GradeKind; children: ReactNode }) {
  const g = useGradeColour(pct, kind);
  return (
    <span data-band={g?.band} className="sh-grade-pill inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2 py-1 text-caption font-semibold">
      {g && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: g.colour }} />}
      <span className="sh-num">{children}</span>
      {g && <span style={{ color: g.ink }}>{`· ${g.word}`}</span>}
    </span>
  );
}

/** A mark or rate on a card or in a table (Checkpoint 5): a solid dot in the shared grading colour, the number and the
 *  word, both in the band's deeper text shade on the page itself (no pill behind them, so the text keeps its contrast). */
export function GradeValue({ pct, kind = 'grade', children }: { pct: number | null | undefined; kind?: GradeKind; children: ReactNode }) {
  const g = useGradeColour(pct, kind);
  return (
    <span data-band={g?.band} className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap font-semibold">
      {g && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: g.colour }} />}
      <span className="sh-num" style={g ? { color: g.ink } : undefined}>{children}</span>
      {g && <span className="text-caption" style={{ color: g.ink }}>{g.word}</span>}
    </span>
  );
}

/** A number in a tight row: a solid dot in the shared grading colour and the number; the word is read out. */
export function GradeNum({ pct, kind = 'grade', children, className = '' }: { pct: number | null | undefined; kind?: GradeKind; children: ReactNode; className?: string }) {
  const g = useGradeColour(pct, kind);
  return (
    <span data-band={g?.band} className={`sh-num inline-flex items-center justify-end gap-2 ${className}`}>
      {g && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: g.colour }} />}
      {children}
      {g && <span className="sr-only">{`, ${g.word}`}</span>}
    </span>
  );
}

/** The lesson on now (or next) inside a hero card: "Now" pill and times, the subject, room, bar, and what comes next. */
export function HeroLesson({ subject, meta, progress, next }:
  { subject: string; meta: string; progress?: number; next?: { when: string; what: string } }) {
  return (
    <>
      <p className="sh-display mt-4 text-large">{subject}</p>
      <p className="sh-hero-sub text-subhead">{meta}</p>
      {progress != null ? <HeroBar pct={progress} kind="time" label={t('timetable.lessonProgress')} /> : <div className="h-4" />}
      {next && (
        <div className="sh-hero-line flex items-baseline justify-between gap-4 border-t pt-4">
          <span className="sh-hero-sub shrink-0 whitespace-nowrap text-caption">{next.when}</span>
          <span className="min-w-0 truncate text-subhead">{next.what}</span>
        </div>
      )}
    </>
  );
}

/** The green "Now" pill and the time range, for a hero label. */
export function HeroNowLabel({ pill, times }: { pill: string; times: string }) {
  return (
    <>
      <span className="sh-hero-pill rounded-full px-2 py-0.5 text-caption font-semibold">{pill}</span>
      <span className="text-subhead">{times}</span>
    </>
  );
}

/** The screen's single green button, inside the hero card. */
export function HeroButton({ to, icon: Icon, children }: { to: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <Link to={to} className="sh-hero-btn flex min-h-12 items-center justify-center gap-2 rounded-[14px] px-4 text-body font-semibold no-underline hover:no-underline">
      {Icon && <Icon aria-hidden="true" className="size-5" />}
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------ quick actions (B) */
export interface QuickAction { to: string; label: string; icon: LucideIcon }
export function QuickActions({ items }: { items: QuickAction[] }) {
  return (
    // Master fix Checkpoint 2: three or fewer sit in the middle of the screen (a 4-column grid left an empty slot).
    <nav aria-label={t('quick.label')} data-group="" data-quick-actions=""
      className={items.length < 4 ? 'flex justify-center gap-7 [&>*]:w-[88px]' : 'grid grid-cols-4 gap-2'}>
      {items.map((q) => (
        <Link key={q.label} to={q.to} className="flex min-h-11 flex-col items-center gap-2 rounded-control py-1 text-caption text-ink no-underline hover:no-underline">
          <span aria-hidden="true" data-area={areaOf(q.to)} className="sh-quick grid size-[60px] place-items-center rounded-full">
            <q.icon className="size-[22px]" />
          </span>
          {q.label}
        </Link>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------ sections and cards (C) */
export function Section({ title, count, action, children, id }: { title: string; count?: number; action?: ReactNode; children: ReactNode; id?: string }) {
  const hid = `${id ?? title.replace(/\W+/g, '-').toLowerCase()}-h`;
  // Stage 2, Checkpoint 2: the section header is small, uppercase and tracked; the count or the action sits on the right.
  return (
    <section aria-labelledby={hid} data-group="">
      <div className="sh-section-head">
        <h2 id={hid} className="sh-group-title min-w-0">{title}</h2>
        {action ? <div className="sh-section-action">{action}</div> : count != null && count > 0 ? (
          <span data-centre="text" className="grid h-6 min-w-6 place-items-center rounded-full bg-fill px-2 font-sans text-caption font-semibold text-ink"><span className="sh-cap"><CountUp value={count} /></span></span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export type PillTone = 'waiting' | 'tomorrow' | 'date' | 'overdue' | 'done' | 'now';
const PILL: Record<PillTone, string> = {
  waiting: 'bg-warn-50 text-warn',
  tomorrow: 'bg-warn-50 text-warn',
  overdue: 'bg-danger-50 text-danger',
  done: 'bg-good-50 text-good',
  date: 'bg-fill text-ink-600',
  now: 'bg-accent text-on-accent',
};
// Plain text goes in a span so the optical trim in styles.css (cap height to baseline) centres it.
export function StatusPill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return <span data-pill="" className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2 py-1 text-caption font-semibold ${PILL[tone]}`}>{typeof children === 'string' ? <span>{children}</span> : children}</span>;
}

/** A chunky card for one thing to do: round-cornered icon, title, grey detail, a pill on the right. */
export function TaskCard({ to, icon: Icon, title, detail, pill, summary = false }:
  { to?: string; icon: LucideIcon; title: ReactNode; detail?: ReactNode; pill?: ReactNode; summary?: boolean }) {
  const inner = (
    <>
      <span aria-hidden="true" data-area={areaOf(to)} className="sh-area-chip grid size-11 shrink-0 place-items-center rounded-[14px]"><Icon className="size-[22px]" /></span>
      <span className="min-w-0 flex-1">
        <span className="sh-row-title block text-ink">{title}</span>
        {detail && <span className="sh-row-detail block text-meta text-ink-600">{detail}</span>}
      </span>
      {pill}
    </>
  );
  // A summary card (V17) takes a light wash of its area.
  const cls = `sh-chunky ${summary ? 'sh-area-card' : ''} flex min-h-[72px] items-center gap-4 px-4 py-4 text-ink no-underline hover:no-underline`;
  const area = summary ? areaOf(to) : undefined;
  return to ? <Link to={to} data-area={area} className={cls}>{inner}</Link> : <div data-area={area} className={cls}>{inner}</div>;
}

/* ------------------------------------------------------------ rings (C) */
/** A ring for a percentage. Its one solid colour comes from the shared grading function (Checkpoint 2),
 *  with a lighter highlight line along the stroke (the same colour, no gradient) on a recessed track. */
export function Ring({ pct, size = 76, kind = 'grade', children, stroke: strokeIn, cutoffs, track, count }:
  { pct: number | null; size?: number; kind?: GradeKind; children?: ReactNode;
    /** Checkpoint 5: the Progress ring is thicker. */ stroke?: number;
    /** Checkpoint 5: a child's own school's cut-offs (a parent with children at two schools). */ cutoffs?: SchoolCutoffs;
    /** Checkpoint 5: draw a recessed groove under the track. */ track?: 'recessed';
    /** Part 3 (31 December 2026): the count of the number inside, so the ring and the number land together. */
    count?: ReturnType<typeof useCountUp> }) {
  const stroke = strokeIn ?? (size >= 60 ? 7 : 4);
  const r = (size - stroke - 1) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, pct ?? 0));
  const shared = useGradeColour(pct, kind);
  const g = cutoffs ? gradeColour(pct, kind, cutoffs) : shared;
  // Part 3 (owner, 31 December 2026): the ring is drawn by the SAME progress value as its number, in
  // the same frame (src/lib/countUp.ts), so it arrives at its spot the moment the number lands. Its
  // one solid colour is the final band's from the first frame (no colour passing through the bands,
  // no gradient). Reduce Motion shows it complete at once.
  const own = useCountUp(count || pct == null ? null : v, 'percent');
  const k = count ?? own;
  const p = pct == null ? 1 : k.progress;
  const off = c * (1 - (v / 100) * p);
  const m = size / 2;
  return (
    <span ref={count ? undefined : k.ref} className="relative grid shrink-0 place-items-center" data-ring="" data-band={g?.band} data-ring-pct={pct == null ? undefined : v}
      data-ring-progress={p >= 1 ? '1' : p.toFixed(3)} style={{ width: size, height: size, ['--ring' as string]: g?.colour ?? 'transparent' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="absolute inset-0">
        {track === 'recessed' && <circle cx={m} cy={m} r={r} fill="none" strokeWidth={stroke + 4} className="sh-ring-groove" />}
        <circle cx={m} cy={m} r={r} fill="none" strokeWidth={stroke} className="sh-ring-bg" />
        <circle cx={m} cy={m} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className="sh-ring sh-ring-fill" strokeDasharray={`${c} ${c}`} strokeDashoffset={off}
          transform={`rotate(-90 ${m} ${m})`} opacity={v * p > 0.5 ? undefined : 0} />
        {v > 0.5 && <circle cx={m} cy={m} r={r} fill="none" strokeWidth={Math.max(1, stroke / 5)} strokeLinecap="round"
          className="sh-ring-shine" strokeDasharray={`${c} ${c}`} strokeDashoffset={off}
          transform={`rotate(-90 ${m} ${m})`} opacity={v * p > 0.5 ? undefined : 0} />}
      </svg>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------ day chips (C) */
export interface DayChip { key: number; name: string; num: string; label: string }
export function DayChips({ days, selected, onSelect, today, label, tabs = false }:
  { days: DayChip[]; selected: number; onSelect: (k: number) => void; today?: number; label?: string; tabs?: boolean }) {
  return (
    <div role={tabs ? 'tablist' : 'group'} aria-label={label ?? t('timetable.days')} className="grid grid-cols-5 gap-2">
      {days.map((d) => {
        const on = d.key === selected;
        return (
          <button key={d.key} type="button" role={tabs ? 'tab' : undefined}
            aria-pressed={tabs ? undefined : on} aria-selected={tabs ? on : undefined}
            aria-current={d.key === today ? 'date' : undefined}
            onClick={() => onSelect(d.key)}
            className="sh-daychip relative flex min-h-[64px] flex-col items-center justify-center pb-1 pt-2">
            <span className="sr-only">{d.label}</span>
            <span aria-hidden="true" className={`text-caption ${on ? 'font-semibold' : 'text-ink-600'}`}>{d.name}</span>
            <span aria-hidden="true" className="sh-display text-title-sm tabular-nums">{d.num}</span>
            {d.key === today && !on && <i aria-hidden="true" className="absolute bottom-1.5 size-1.5 rounded-full bg-accent" />}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ lesson cards (C) */
export function LessonCard({ icon: Icon, title, meta, state, nowText, progress, onClick }:
  { icon: LucideIcon; title: string; meta: string; state: 'done' | 'now' | 'later'; nowText?: string; progress?: number; onClick?: () => void }) {
  // With onClick the whole card is one button (the timetable opens the lesson's details).
  const Box = (onClick ? 'button' : 'div') as 'div';
  const tap = onClick ? { type: 'button', onClick, 'data-tap': '' } : {};
  if (state === 'now') {
    return (
      <Box {...tap} className="sh-chunky sh-chunky-now flex w-full items-start gap-4 px-4 py-[18px] text-left" aria-current="time">
        <span aria-hidden="true" className="grid size-[52px] shrink-0 place-items-center rounded-2xl bg-accent text-on-accent"><Icon className="size-6" /></span>
        <span className="min-w-0 flex-1">
          {nowText && <StatusPill tone="now">{nowText}</StatusPill>}
          <span className="sh-display mt-2 block text-title-sm">{title}</span>
          <span className="block text-meta text-ink-600">{meta}</span>
          {progress != null && (
            <span role="meter" aria-label={t('timetable.lessonProgress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="relative mt-4 block h-2 overflow-hidden rounded-full bg-track">
              <i className="sh-bar-fill absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${progress}%` }} />
            </span>
          )}
        </span>
      </Box>
    );
  }
  const done = state === 'done';
  return (
    <Box {...tap} className={`sh-chunky flex min-h-[72px] w-full items-center gap-4 px-4 py-4 text-left ${done ? 'sh-chunky-done' : ''}`}>
      <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-[14px] ${done ? 'bg-fill text-ink-600' : 'sh-area-chip'}`}><Icon className="size-[22px]" /></span>
      <span className="min-w-0 flex-1">
        <span className={`sh-display block text-row ${done ? 'text-ink-600' : ''}`}>{title}</span>
        <span className="block text-meta text-ink-600">{meta}</span>
      </span>
      {done && (
        <span data-centre="icon" className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-ink-600" role="img" aria-label={t('timetable.finished')}>
          <Check aria-hidden="true" className="size-4" />
        </span>
      )}
    </Box>
  );
}

/* ------------------------------------------------------------ child switcher (B) */
/** For parents with more than one child: the switcher pill in the centre of the top bar. Shared by every screen that shows one child. */
export function ChildSwitcher({ kids, selected }: { kids: { id: string; first_name: string }[]; selected: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById('sh-topbar-centre')), []);
  if (!slot || kids.length < 2) return null;
  return createPortal(
    <SwitcherPill label={t('family.chooseChild')} value={selected} onChange={setSelectedChild}
      options={kids.map((k) => ({ value: k.id, text: k.first_name }))} />,
    slot,
  );
}

/** A pill like an account switcher. A native select sits on top, so phones show their own picker. */
export function SwitcherPill({ label, value, options, onChange }:
  { label: string; value: string; options: { value: string; text: string }[]; onChange: (v: string) => void }) {
  // The native select is the pill itself (visible and focusable), so phones show their own picker
  // and keyboard focus lands on something the person can see.
  return (
    <span className="sh-switch relative inline-flex min-w-0">
      <select aria-label={label} value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
        className="sh-glass min-h-11 w-full min-w-0 max-w-[11rem] cursor-pointer appearance-none truncate rounded-full pl-3 pr-9 text-body font-semibold text-ink">
        {options.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
      </select>
      {/* The alignment pass (31 December 2026): 12 px each side and 8 px from the name to the arrow. */}
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink" />
    </span>
  );
}

/* ------------------------------------------------------------ empty states (C) */
export type IlloKind = 'caught-up' | 'no-homework' | 'no-messages' | 'no-lessons';

/** Hand-drawn line drawings: neutral strokes, at most one green detail. */
export function Illustration({ kind }: { kind: IlloKind }) {
  const svg = (children: ReactNode) => (
    <svg className="sh-illo mb-2" width="200" height="132" viewBox="0 0 200 132" aria-hidden="true" data-illustration={kind}>{children}</svg>
  );
  const sun = (
    <>
      <circle className="il-line" cx="36.5" cy="40.5" r="7.6" />
      <path className="il-line" d="M36.6 25.4v3.6M36.4 52.2v3.5M21.6 40.4h3.6M48 40.6h3.6M26 30l2.5 2.4M44.6 48.7l2.5 2.5M26.1 51l2.5-2.5M44.8 32.4l2.4-2.5" />
    </>
  );
  const sparkle = <path className="il-line" d="M150.4 28.6v8.4M146.2 32.8h8.4M171.8 46.4v5.2M169.2 49h5.2" />;
  const sprig = (
    <>
      <path className="il-line" d="M164.5 117.4c-1.6-12.4.3-24.6 6.8-35.4" />
      <path className="il-leaf" d="M166.2 100.5c-7.9-.8-12.6-6.2-13.4-12.9 7.3.2 12.6 5.4 13.4 12.9z" />
      <path className="il-leaf" d="M168.6 90.4c1.6-7.4 7.4-11.6 14.2-11.4-1.3 7.2-7 11.4-14.2 11.4z" />
      <path className="il-leaf" d="M171 82.4c-4-6-3.2-12.6 1.4-17.3 3.6 5.6 2.9 12.3-1.4 17.3z" />
    </>
  );
  const ground = <path className="il-soft" d="M30 118c18-3 40-2 66-3.4s54 1.6 74-1.1" />;
  if (kind === 'caught-up') {
    return svg(
      <>
        {ground}
        <path className="il-fill" d="M55.5 63.2 99.6 33.8c.8-.5 1.8-.5 2.6 0l43.9 29.6v49.4c0 1.6-1.2 2.7-2.8 2.7H58.2c-1.5 0-2.8-1.2-2.8-2.8z" />
        <path className="il-card" d="M66.4 76.5 66 44.6c0-2.3 1.7-3.9 4-3.9l61.2.4c2.2 0 3.9 1.8 3.9 4l-.2 31.8" />
        <path className="il-line" d="M78.5 53.3c9.4-.6 18.5-.4 26.7.2M78.4 62.6c13.8-.5 28.7-.3 43.7.4" />
        <circle className="il-ok" cx="122.4" cy="53.6" r="9.2" />
        <path className="il-ok-line" d="m118.2 53.9 3 3 5.3-6" />
        <path className="il-card" d="M55.6 64.1 98.4 92.6c1.5 1 3.4 1 4.9 0l42.8-28.8v49c0 1.6-1.3 2.9-2.9 2.9H58.3c-1.5 0-2.7-1.2-2.7-2.7z" />
        <path className="il-line" d="M56.6 114 88.2 85.4M145.2 114.3l-32-28.7" />
        {sprig}{sun}{sparkle}
      </>,
    );
  }
  if (kind === 'no-homework') {
    // An open exercise book with a pencil resting on it, and a tick.
    return svg(
      <>
        {ground}
        <path className="il-fill" d="M48 46.5c17.6-4.8 35.3-4.3 52.6 3.4v62.2c-17.4-7.2-35-7.8-52.6-3.3z" />
        <path className="il-card" d="M100.6 49.9c17.3-7.6 35-8.3 52.7-3.6v62.4c-17.7-4.6-35.3-4-52.7 3.4z" />
        <path className="il-line" d="M58.6 60.4c10.3-1.9 20.6-1.6 31 1.2M58.4 72.2c10.4-1.8 20.8-1.4 31.2 1.4M58.6 84.2c7.4-1.2 14.6-1 21.8.6" />
        <path className="il-line" d="M112.4 62c10.2-3 20.6-3.6 31-1.8M112.6 74c6.4-1.9 12.8-2.6 19.4-2.2" />
        <circle className="il-ok" cx="131" cy="91.6" r="9.2" />
        <path className="il-ok-line" d="m126.8 91.9 3 3 5.3-6" />
        <path className="il-card" d="m150.8 24.4 9.2 4.6-26.6 53.1-11.4 6.4.2-12.9z" />
        <path className="il-line" d="m146.6 32.8 9.2 4.6M122.2 75.6l11.2 6.5" />
        {sun}
      </>,
    );
  }
  if (kind === 'no-messages') {
    // Two speech bubbles, the front one empty, and a little paper plane.
    return svg(
      <>
        {ground}
        <path className="il-fill" d="M92 34.6h54.5c5 0 8.7 3.8 8.7 8.7v27.5c0 4.9-3.7 8.7-8.7 8.7h-6.2l.6 12.4-13.6-12.4H92c-4.9 0-8.7-3.8-8.7-8.7V43.3c0-4.9 3.8-8.7 8.7-8.7z" />
        <path className="il-card" d="M53.8 55.6h52.6c5 0 8.8 3.8 8.8 8.7v27.4c0 5-3.8 8.8-8.8 8.8H74.6L60 113.4l.9-12.9h-7.1c-4.9 0-8.7-3.8-8.7-8.8V64.3c0-4.9 3.8-8.7 8.7-8.7z" />
        <circle className="il-line" cx="66.6" cy="78" r="1.2" />
        <circle className="il-line" cx="80" cy="78" r="1.2" />
        <circle className="il-line" cx="93.4" cy="78" r="1.2" />
        <path className="il-line" d="m161.4 22.6-24.2 9.6 9.4 4.4 2.4 10.8 5.6-6.2 7.2 3.6z" />
        <path className="il-line" d="m146.6 36.6 14.8-14" />
        {sun}
      </>,
    );
  }
  // no-lessons: a calendar page with a sun rising behind it.
  return svg(
    <>
      {ground}
      <circle className="il-fill" cx="134" cy="58" r="20" />
      <path className="il-line" d="M134 26v5M161.4 58h5M154 37.8l3.6-3.6M114 37.8l-3.6-3.6" />
      <rect className="il-card" x="58" y="44" width="70" height="66" rx="10" />
      <path className="il-line" d="M58 62h70M74 36.5v14M112 36.5v14" />
      <path className="il-line" d="M73 78.4h8M89 78.4h8M105 78.4h8M73 92.4h8M89 92.4h8" />
      <circle className="il-ok" cx="109" cy="92.4" r="6.4" />
      {sprig}
    </>,
  );
}

export function EmptyIllustrated({ kind, title, children, dashed = true, action }:
  { kind: IlloKind; title: string; children?: ReactNode; dashed?: boolean; action?: ReactNode }) {
  return (
    <div className={`flex flex-col items-center gap-2 px-6 pb-8 pt-6 text-center ${dashed ? 'sh-empty-dashed' : ''}`} data-empty="">
      <Illustration kind={kind} />
      <p className="sh-display text-title-sm">{title}</p>
      {children && <p className="max-w-[270px] text-subhead text-ink-600">{children}</p>}
      {action && <div className="pt-4">{action}</div>}
    </div>
  );
}

/** Scrolls a list into view once; used to bring the current lesson up. */
export function useScrollIntoView<T extends HTMLElement>(when: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (when) ref.current?.scrollIntoView?.({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }, [when]);
  return ref;
}
