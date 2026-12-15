// Is the active school a primary school (grades 1 to 6)? Primary schools get
// a simpler app: parents, teachers and the admin only (children do not sign in).
import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { whenScreenReady } from './ready';

export type SchoolKind = 'primary' | 'secondary';
const cache = new Map<string, SchoolKind>();
const asking = new Map<string, Promise<SchoolKind | null>>();

/** One request per school per page load, however many parts of the screen ask. */
function ask(id: string): Promise<SchoolKind | null> {
  let p = asking.get(id);
  if (!p) {
    p = Promise.resolve(supabase.rpc('my_school_kind', { p_school: id })).then(({ data, error }) => {
      if (error) {
        asking.delete(id);
        return null;
      }
      const k: SchoolKind = data === 'primary' ? 'primary' : 'secondary';
      cache.set(id, k);
      try {
        localStorage.setItem(KEY + id, k);
      } catch {
        /* kept in memory */
      }
      return k;
    }, () => {
      asking.delete(id);
      return null;
    });
    asking.set(id, p);
  }
  return p;
}
// Kept on the device too (only a school id and "primary" or "secondary";
// nothing personal), so screens do not wait for it on the next visit.
const KEY = 'scholarhelm-school-kind:';
function saved(id: string): SchoolKind | null {
  try {
    const v = localStorage.getItem(KEY + id);
    return v === 'primary' || v === 'secondary' ? v : null;
  } catch {
    return null;
  }
}

export function useSchoolKind(schoolId: string | undefined | null): SchoolKind | null {
  const [kind, setKind] = useState<SchoolKind | null>(() => (schoolId ? cache.get(schoolId) ?? saved(schoolId) : null));
  useEffect(() => {
    if (!schoolId) return setKind(null);
    const hit = cache.get(schoolId);
    if (hit) return setKind(hit);
    const before = saved(schoolId);
    if (before) setKind(before);
    let alive = true;
    // With a saved answer, check it again only once the screen shows, so it never slows a screen down.
    void (before ? whenScreenReady() : Promise.resolve()).then(() => ask(schoolId)).then((k) => {
      if (!alive) return;
      // As before: no answer counts as a secondary school, for this visit only.
      if (k) setKind(k);
      else if (!before) setKind('secondary');
    });
    return () => {
      alive = false;
    };
  }, [schoolId]);
  return kind;
}
