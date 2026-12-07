// Letter grades from a school's own grading scale (set by the school
// admin in School settings). The scale is a list of bands: a band applies
// from its lowest percentage up to the next band.

export interface GradeBand { min_percent: number; letter: string; label: string | null }

/**
 * Used for a school until it sets its own scale (owner decision).
 * GUESS: a common percentage-to-letter scale. [Owner to fill in: each pilot school's own scale]
 */
export const DEFAULT_SCALE: GradeBand[] = [
  { min_percent: 80, letter: 'A', label: 'Excellent' },
  { min_percent: 70, letter: 'B', label: 'Good' },
  { min_percent: 60, letter: 'C', label: 'Satisfactory' },
  { min_percent: 50, letter: 'D', label: 'Needs improvement' },
  { min_percent: 0, letter: 'U', label: 'Ungraded' },
];

/** Highest band first, so the first band the percentage reaches wins. */
export function sortBands(bands: GradeBand[]): GradeBand[] {
  return [...bands].sort((a, b) => Number(b.min_percent) - Number(a.min_percent));
}

/** The letter for a percentage, or null when there is no scale or no mark. */
export function letterFor(percent: number | null, bands: GradeBand[]): GradeBand | null {
  if (percent == null || Number.isNaN(percent)) return null;
  for (const b of sortBands(bands)) if (percent >= Number(b.min_percent)) return b;
  return null;
}

/** Checks a scale before it is sent: the same rules the server applies. Returns an error message or null. */
export function scaleError(bands: { min_percent: string; letter: string }[]): string | null {
  if (bands.length === 0) return null; // No scale: only percentages are shown.
  if (bands.length > 15) return 'Use at most 15 grades.';
  const seenL = new Set<string>();
  const seenP = new Set<number>();
  for (const b of bands) {
    const letter = b.letter.trim().toUpperCase();
    if (!/^([A-Z][+-]?|[0-9])$/.test(letter)) return 'Each grade needs a letter like A, B+ or C-, or a single number like 1.';
    if (b.min_percent.trim() === '') return `Give the lowest percentage for ${letter}.`;
    const p = Number(b.min_percent);
    if (!Number.isFinite(p) || p < 0 || p > 100) return `The percentage for ${letter} must be from 0 to 100.`;
    if (seenL.has(letter)) return `The letter ${letter} is used twice.`;
    if (seenP.has(p)) return `Two grades start at ${p}%.`;
    seenL.add(letter);
    seenP.add(p);
  }
  if (!seenP.has(0)) return 'The lowest grade must start at 0%.';
  return null;
}
