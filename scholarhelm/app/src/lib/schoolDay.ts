// The parent's Home, Checkpoint 3 of the owner's final locked design prompt
// (Sunday 27 December 2026): "The Living School Day" and live registration.
//
// Pure functions, so the arc maths and the choice of state are unit tested
// (schoolDay.test.ts) and the screen only draws what they return:
//   * dayWindow: the arc runs from the first lesson of the day to the last,
//     from the school's own timetable. No timetable, no times: nothing is invented.
//   * arcFraction / arcPoint: where the sun orb sits on the semicircle.
//   * dayState: Present / On time, Late, Absent (and excused), and the calm
//     neutral states: before school, register not taken yet, school's out, no
//     school today (weekend, holiday, between terms) and times not set.
// The colour of each state comes from the shared registration colour
// (gradeColour.ts), always with its word.
import { formatDay } from './format';
import { t } from './i18n';
import type { Registration } from './gradeColour';

const TZ = 'America/Jamaica';

export interface DayLesson { starts_at: string; ends_at: string; subject: string; room: string | null }
export type MarkStatus = 'present' | 'late' | 'absent' | 'excused';
export interface DayMark { status: MarkStatus; minutes_late: number | null; register_at: string | null; marked_at: string | null }
export interface DayNote { teacher: string | null; subject: string | null; at: string; text: string; kind: 'mark' | 'progress_report' }
export interface DayBus {
  bus: string; route: string; direction: 'to_school' | 'from_school'; departs: string | null;
  trip_status: 'scheduled' | 'active' | 'completed' | 'cancelled' | null; delay_minutes: number | null;
}
export interface FamilyDay {
  date: string;
  student: { id: string; first_name: string; last_name: string; class: string | null; grade: number | null; school: string; school_code: string };
  school_day: boolean;
  reason: 'weekend' | 'holiday' | 'term_break' | null;
  reason_name: string | null;
  next_school_day: string | null;
  lessons: DayLesson[];
  mark: DayMark | null;
  note: DayNote | null;
  bus: DayBus | null;
}

/** Minutes after midnight from "HH:MM" or "HH:MM:SS". */
export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Minutes after midnight in Jamaica for a moment. */
export function jmMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  return Number(parts.find((p) => p.type === 'hour')?.value) * 60 + Number(parts.find((p) => p.type === 'minute')?.value);
}

/** "10:15 AM" (the owner's locked design writes the time in capitals on these screens). */
export function clock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "10:15 AM" for a timestamp, in Jamaica time. */
export function clockAt(value: string | Date): string {
  return clock(jmMinutes(new Date(value)));
}

/** The school day for the arc: first lesson to last lesson, or null when the timetable has nothing. */
export function dayWindow(lessons: DayLesson[]): { start: number; end: number } | null {
  if (!lessons.length) return null;
  const start = Math.min(...lessons.map((l) => minutesOf(l.starts_at)));
  const end = Math.max(...lessons.map((l) => minutesOf(l.ends_at)));
  return end > start ? { start, end } : null;
}

/** How far through the day `now` is: 0 at the start, 1 at the end, clamped outside the day. */
export function arcFraction(now: number, start: number, end: number): number {
  if (!(end > start)) return 0;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

/**
 * A point on the arc: a semicircle over the top, from the left end (fraction 0)
 * through the top (0.5) to the right end (1). y grows downwards, as on screen.
 */
export function arcPoint(fraction: number, cx: number, cy: number, r: number): { x: number; y: number } {
  const a = Math.PI * Math.min(1, Math.max(0, fraction));
  return { x: cx - r * Math.cos(a), y: cy - r * Math.sin(a) };
}

/** The SVG path of the arc from fraction a to fraction b (always the short way, over the top). */
export function arcPath(a: number, b: number, cx: number, cy: number, r: number): string {
  const p = arcPoint(a, cx, cy, r);
  const q = arcPoint(b, cx, cy, r);
  return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} A ${r} ${r} 0 0 1 ${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
}

/** The widest a line of text may be at `rise` pixels above the arc's centre, staying `gap` inside the arc. */
export function chordWidth(rise: number, innerR: number, gap = 8): number {
  const r = innerR - gap;
  if (rise >= r) return 0;
  return 2 * Math.sqrt(r * r - Math.max(0, rise) ** 2);
}

export type DayKind = 'no_school' | 'unknown' | 'before' | 'waiting' | 'present' | 'late' | 'absent' | 'excused' | 'after';
export type DayTone = Registration | 'neutral';

export interface DayState {
  kind: DayKind;
  /** The registration colour to use (present, late, absent), or neutral for the calm states. */
  tone: DayTone;
  pill: string;
  /** The time shown in the pill, and what it means for screen readers. */
  pillTime: string | null;
  pillTimeLabel: string | null;
  headline: string;
  line1: string;
  line2: string;
  /** Shown as a link under line 2 (the absent state's "Send an absence note"). */
  action: 'absence-note' | null;
  /** The registration word and colour for line 2 after school ("Present today" in green). */
  line2Tone: DayTone;
  window: { start: number; end: number } | null;
  /** The filled part of the arc (0 to 1) and its colour. */
  fill: number;
  fillTone: DayTone;
  /** Where the sun orb sits (0 to 1), or null for no orb. */
  orb: number | null;
  /** The time over the orb ("10:15 AM"), or null when the orb sits at an end. */
  orbLabel: string | null;
}

function lessonLine(lessons: DayLesson[], now: number): string {
  const cur = lessons.find((l) => minutesOf(l.starts_at) <= now && now < minutesOf(l.ends_at));
  // The room's own spaces do not break either ("Room 12" stays on one line).
  if (cur) return cur.room ? t('day.lesson', { subject: cur.subject, room: cur.room.replace(/ /g, '\u00a0') }) : t('day.lessonNoRoom', { subject: cur.subject });
  const next = lessons.filter((l) => minutesOf(l.starts_at) > now).sort((a, b) => minutesOf(a.starts_at) - minutesOf(b.starts_at))[0];
  if (next) return t('day.next', { subject: next.subject, time: clock(minutesOf(next.starts_at)) });
  return t('day.noMoreLessons');
}

function firstLine(lessons: DayLesson[]): string {
  const first = lessons.slice().sort((a, b) => minutesOf(a.starts_at) - minutesOf(b.starts_at))[0];
  return first ? t('day.first', { subject: first.subject, time: clock(minutesOf(first.starts_at)) }) : '';
}

function afterLine(mark: DayMark | null): { text: string; tone: DayTone } {
  if (!mark) return { text: t('day.after.none'), tone: 'neutral' };
  if (mark.status === 'present') return { text: t('day.after.present'), tone: 'present' };
  if (mark.status === 'late') return { text: mark.minutes_late ? t('day.after.late', { n: mark.minutes_late }) : t('day.after.lateNoMins'), tone: 'late' };
  if (mark.status === 'absent') return { text: t('day.after.absent'), tone: 'absent' };
  return { text: t('day.after.excused'), tone: 'neutral' };
}

/** Everything the Home shows for this child at this moment. */
export function dayState(day: FamilyDay, now: Date): DayState {
  const n = jmMinutes(now);
  const win = day.school_day ? dayWindow(day.lessons) : null;
  const base = {
    pillTime: null, pillTimeLabel: null, action: null, line2Tone: 'neutral' as DayTone,
    window: win, fill: 0, fillTone: 'neutral' as DayTone, orb: null, orbLabel: null,
  };

  if (!day.school_day) {
    const why = day.reason === 'weekend' ? t('day.weekend') : day.reason === 'term_break' ? t('day.termBreak') : (day.reason_name ?? t('day.head.noSchool'));
    return { ...base, kind: 'no_school', tone: 'neutral', pill: t('day.pill.noSchool'), headline: t('day.head.noSchool'), line1: why,
      line2: day.next_school_day ? t('day.backOn', { date: formatDay(day.next_school_day) }) : '', window: null };
  }

  const frac = win ? arcFraction(n, win.start, win.end) : 0;
  const nowLabel = clock(n);
  const after = !!win && n >= win.end;
  const before = !!win && n < win.start;
  const mark = day.mark;

  if (after) {
    const a = afterLine(mark);
    const fillTone: DayTone = mark?.status === 'present' ? 'present' : mark?.status === 'late' ? 'late' : 'neutral';
    return { ...base, kind: 'after', tone: 'neutral', pill: t('day.pill.after'), pillTime: clock(win.end), pillTimeLabel: t('day.pillTimeEnded', { time: clock(win.end) }),
      headline: t('day.head.after'), line1: t('day.dismissed', { time: clock(win.end) }), line2: a.text, line2Tone: a.tone,
      fill: fillTone === 'neutral' ? 0 : 1, fillTone, orb: 1 };
  }

  if (mark) {
    const live = win ? { orb: frac, orbLabel: before ? null : nowLabel } : {};
    const lesson = win ? (before ? firstLine(day.lessons) : lessonLine(day.lessons, n)) : '';
    if (mark.status === 'present') {
      const at = mark.register_at ? clockAt(mark.register_at) : null;
      return { ...base, ...live, kind: 'present', tone: 'present', pill: t('day.pill.present'), pillTime: at, pillTimeLabel: at ? t('day.pillTimeRegister', { time: at }) : null,
        headline: t('day.head.present'), line1: lesson, line2: t('day.allClear'), fill: win ? frac : 0, fillTone: 'present' };
    }
    if (mark.status === 'late') {
      const when = mark.marked_at ?? mark.register_at;
      const at = when ? clockAt(when) : null;
      return { ...base, ...live, kind: 'late', tone: 'late',
        pill: mark.minutes_late ? t('day.pill.late', { n: mark.minutes_late }) : t('day.pill.lateNoMins'),
        pillTime: at, pillTimeLabel: at ? t('day.pillTimeMarked', { time: at }) : null,
        headline: t('day.head.late'), line1: lesson,
        line2: mark.minutes_late ? t('day.lateLine', { n: mark.minutes_late }) : t('day.lateLineNoMins'), fill: win ? frac : 0, fillTone: 'late' };
    }
    if (mark.status === 'absent') {
      return { ...base, ...live, kind: 'absent', tone: 'absent', pill: t('day.pill.absent'), headline: t('day.head.absent'),
        line1: t('day.absentLine'), line2: '', action: 'absence-note' };
    }
    return { ...base, ...live, kind: 'excused', tone: 'neutral', pill: t('day.pill.excused'), headline: t('day.head.excused'), line1: t('day.excusedLine'), line2: '' };
  }

  if (!win) {
    return { ...base, kind: 'unknown', tone: 'neutral', pill: t('day.pill.schoolDay'), headline: t('day.head.unknown'), line1: t('day.unknownLine'), line2: '' };
  }
  if (before) {
    return { ...base, kind: 'before', tone: 'neutral', pill: t('day.pill.before'), pillTime: clock(win.start), pillTimeLabel: t('day.pillTimeStarts', { time: clock(win.start) }),
      headline: t('day.head.before'), line1: firstLine(day.lessons), line2: t('day.beforeLine'), orb: 0 };
  }
  return { ...base, kind: 'waiting', tone: 'neutral', pill: t('day.pill.waiting'), headline: t('day.head.waiting'),
    line1: lessonLine(day.lessons, n), line2: t('day.waitingLine'), orb: frac, orbLabel: nowLabel };
}

/** The bus strip's words: "Departs 3:15 PM" and the trip status, never a made-up "On time". */
export function busWords(bus: DayBus): { departs: string | null; status: string | null; tone: 'good' | 'watch' | 'neutral' } {
  const departs = bus.departs ? t('day.busDeparts', { time: clock(minutesOf(bus.departs)) }) : null;
  switch (bus.trip_status) {
    case 'active':
      return bus.delay_minutes ? { departs, status: t('day.bus.late', { n: bus.delay_minutes }), tone: 'watch' } : { departs, status: t('day.bus.onTime'), tone: 'good' };
    case 'scheduled': return { departs, status: t('day.bus.scheduled'), tone: 'neutral' };
    case 'completed': return { departs, status: t('day.bus.completed'), tone: 'neutral' };
    case 'cancelled': return { departs, status: t('day.bus.cancelled'), tone: 'watch' };
    default: return { departs, status: null, tone: 'neutral' };
  }
}

/** "JR" from a child's first and last name. */
export function initialsOf(first: string, last: string): string {
  return `${first.trim().charAt(0)}${last.trim().charAt(0)}`.toUpperCase();
}

/** The pill's shorter word for a narrow phone (still the word, never colour alone). */
export function pillShort(state: Pick<DayState, 'kind' | 'pill'>): string {
  switch (state.kind) {
    case 'present': return t('day.pillShort.present');
    case 'late': return t('day.pill.lateNoMins');
    case 'excused': return t('day.pillShort.excused');
    case 'waiting': return t('day.pillShort.waiting');
    default: return state.pill;
  }
}
