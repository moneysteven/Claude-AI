// The active school's Good / Watch / Support cut-offs (Checkpoint 2), loaded
// once per school into a small shared store that every ring, bar and grade
// reads, so the colour comes from src/lib/gradeColour.ts with the school's own
// numbers. A school that has not set its own uses the owner's 75 / 55.
// (A store, not a context provider: wrapping the whole shell in a provider
// shifted Preact's useId numbering and gave two fields the same id.)
import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { cutoffsFromRow, DEFAULT_CUTOFFS, gradeColour, type GradeKind, type SchoolCutoffs } from './gradeColour';

const cache = new Map<string, SchoolCutoffs>();
const listeners = new Set<() => void>();

let active: string | null = null;

type CutoffsRow = { data: unknown; error: { message: string } | null };
const inflight = new Map<string, Promise<CutoffsRow>>();

/**
 * The school's cut-offs row. Two asks at the same moment (the shell's store and the School
 * settings card) share one request, so the page's other data does not wait for a free
 * connection on a slow signal. A later ask always goes to the server again.
 */
export function fetchCutoffsRow(school: string): Promise<CutoffsRow> {
  let p = inflight.get(school);
  if (!p) {
    p = Promise.resolve(supabase.from('grade_colour_cutoffs')
      .select('grade_good_from, grade_watch_from, attendance_good_from, attendance_watch_from').eq('school_id', school).maybeSingle())
      .then((r) => ({ data: r.data as unknown, error: r.error }), (e: unknown) => ({ data: null, error: { message: String((e as Error)?.message ?? e) } }))
      .finally(() => inflight.delete(school));
    inflight.set(school, p);
  }
  return p;
}

async function load(school: string): Promise<SchoolCutoffs> {
  const { data, error } = await fetchCutoffsRow(school);
  // An error (offline, or the school cannot be read) keeps the defaults: colour never blocks a screen.
  return error ? DEFAULT_CUTOFFS : cutoffsFromRow(data as Parameters<typeof cutoffsFromRow>[0]);
}

/** After the admin saves new cut-offs, every screen picks them up straight away. */
export function rememberCutoffs(school: string, c: SchoolCutoffs): void {
  cache.set(school, c);
  listeners.forEach((f) => f());
}

/** The shell names the active school; its cut-offs load once and every screen repaints. */
export function useActiveSchoolCutoffs(school: string | null | undefined): void {
  useEffect(() => {
    active = school ?? null;
    listeners.forEach((f) => f());
    if (!school || cache.has(school)) return;
    let live = true;
    void load(school).then((c) => { if (live) rememberCutoffs(school, c); });
    return () => { live = false; };
  }, [school]);
}

export function useCutoffs(): SchoolCutoffs {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  return (active && cache.get(active)) || DEFAULT_CUTOFFS;
}

/** The shared colour for a percentage, with the active school's cut-offs. */
export function useGradeColour(percent: number | null | undefined, kind: GradeKind = 'grade') {
  return gradeColour(percent, kind, useCutoffs());
}
