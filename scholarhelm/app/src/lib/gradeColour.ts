// The one shared grading colour (Checkpoint 2 of the owner's final locked
// design prompt, Saturday 26 December 2026): "Whatever percentage a ring,
// arc or bar is at decides its ONE solid colour ... Use one shared function
// for every grade, average, ring, bar and status colour. Never hardcode
// colours per screen."
//
//   75% to 100%  Good     solid Apple green   (#168A5F Day, #30D158 Night)
//   55% to 74%   Watch    solid Apple orange  (#E07A16 Day, #FF9F0A Night)
//   under 55%    Support  solid Apple red     (#D6362B Day, #FF453A Night)
//
// The cut-offs are the owner's defaults; each school's admin can change them
// in School settings, with separate cut-offs for attendance
// (public.grade_colour_cutoffs). The colours themselves are tokens in
// src/styles.css (--color-grade-*), so Day, Night and high contrast follow;
// this file only ever returns var(...) references. No gradients, anywhere.

export type Band = 'good' | 'watch' | 'support';
export type GradeKind = 'grade' | 'attendance';
export interface Cutoffs { good: number; watch: number }
export interface SchoolCutoffs { grade: Cutoffs; attendance: Cutoffs }

/** The owner's defaults, for marks and attendance alike, until a school sets its own. */
export const DEFAULT_CUTOFFS: SchoolCutoffs = { grade: { good: 75, watch: 55 }, attendance: { good: 75, watch: 55 } };

/** The word that goes next to the colour, so colour is never the only signal. */
export const BAND_WORD: Record<Band, string> = { good: 'Good', watch: 'Watch', support: 'Support' };

export interface GradeColour {
  band: Band;
  word: string;
  /** The solid fill for a ring, arc, bar or dot (the owner's exact hex, through its token). */
  colour: string;
  /** The same colour for words and numbers on the page (Day: a deeper shade that reads at 4.5:1). */
  ink: string;
}

/** The band for a percentage. 74.9 is Watch, 75 is Good; 54.9 is Support, 55 is Watch. */
export function bandFor(percent: number, cut: Cutoffs = DEFAULT_CUTOFFS.grade): Band {
  if (percent >= cut.good) return 'good';
  if (percent >= cut.watch) return 'watch';
  return 'support';
}

/**
 * The fill and ink token for each band, written out in full (29 December 2026). Tailwind v4 only
 * keeps a theme colour in the built CSS when it sees its whole name in the source, so a name built
 * from the band at run time left the Day red ink out and "Support" fell back to black. Never
 * build these names from pieces; src/styles.css also keeps them with `@theme static`.
 */
export const BAND_FILL: Record<Band, string> = {
  good: 'var(--color-grade-good)',
  watch: 'var(--color-grade-watch)',
  support: 'var(--color-grade-support)',
};
export const BAND_INK: Record<Band, string> = {
  good: 'var(--color-grade-good-ink)',
  watch: 'var(--color-grade-watch-ink)',
  support: 'var(--color-grade-support-ink)',
};

function paint(band: Band): GradeColour {
  return { band, word: BAND_WORD[band], colour: BAND_FILL[band], ink: BAND_INK[band] };
}

/**
 * The one colour for a percentage: a mark, an average, a ring, a bar or an
 * attendance rate. `kind` picks the school's mark cut-offs or its separate
 * attendance cut-offs. Returns null when there is no number to colour.
 */
export function gradeColour(percent: number | null | undefined, kind: GradeKind = 'grade', cutoffs: SchoolCutoffs = DEFAULT_CUTOFFS): GradeColour | null {
  if (percent == null || !Number.isFinite(Number(percent))) return null;
  return paint(bandFor(Number(percent), cutoffs[kind]));
}

export type Registration = 'present' | 'on_time' | 'late' | 'absent';
const REG_BAND: Record<Registration, Band> = { present: 'good', on_time: 'good', late: 'watch', absent: 'support' };
const REG_WORD: Record<Registration, string> = { present: 'Present', on_time: 'On time', late: 'Late', absent: 'Absent' };

/** Registration: Present / On time green, Late orange, Absent red, each with its word. */
export function registrationColour(status: Registration): GradeColour {
  return { ...paint(REG_BAND[status]), word: REG_WORD[status] };
}

/** Checks one pair of cut-offs before it is sent (the same rules the server applies). Returns an error or null. */
export function cutoffError(good: string, watch: string, what: string): string | null {
  if (good.trim() === '' || watch.trim() === '') return `Give both ${what} cut-offs.`;
  const g = Number(good);
  const w = Number(watch);
  if (!Number.isFinite(g) || !Number.isFinite(w) || g < 0 || g > 100 || w < 0 || w > 100) return `The ${what} cut-offs must be from 0 to 100.`;
  if (g <= w) return `For ${what}, Good must start higher than Watch.`;
  return null;
}

/** The legend line: "Good · 75%+", "Watch · 55–74%", "Support · under 55%". */
export function legend(cut: Cutoffs = DEFAULT_CUTOFFS.grade): { band: Band; text: string }[] {
  const top = Number.isInteger(cut.good) ? cut.good - 1 : cut.good;
  return [
    { band: 'good', text: `Good · ${cut.good}%+` },
    { band: 'watch', text: `Watch · ${cut.watch}–${top}%` },
    { band: 'support', text: `Support · under ${cut.watch}%` },
  ];
}

/** A row of public.grade_colour_cutoffs, or nothing (the defaults). */
export function cutoffsFromRow(row: { grade_good_from: number | string; grade_watch_from: number | string; attendance_good_from: number | string; attendance_watch_from: number | string } | null | undefined): SchoolCutoffs {
  if (!row) return DEFAULT_CUTOFFS;
  return {
    grade: { good: Number(row.grade_good_from), watch: Number(row.grade_watch_from) },
    attendance: { good: Number(row.attendance_good_from), watch: Number(row.attendance_watch_from) },
  };
}
