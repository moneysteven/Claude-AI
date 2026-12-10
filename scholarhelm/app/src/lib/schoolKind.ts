// Is the active school a primary school (grades 1 to 6)? Primary schools get
// a simpler app: parents, teachers and the admin only (children do not sign in).
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type SchoolKind = 'primary' | 'secondary';
const cache = new Map<string, SchoolKind>();

export function useSchoolKind(schoolId: string | undefined | null): SchoolKind | null {
  const [kind, setKind] = useState<SchoolKind | null>(() => (schoolId ? cache.get(schoolId) ?? null : null));
  useEffect(() => {
    if (!schoolId) return setKind(null);
    const hit = cache.get(schoolId);
    if (hit) return setKind(hit);
    let alive = true;
    void supabase.rpc('my_school_kind', { p_school: schoolId }).then(({ data }) => {
      const k: SchoolKind = data === 'primary' ? 'primary' : 'secondary';
      cache.set(schoolId, k);
      if (alive) setKind(k);
    });
    return () => {
      alive = false;
    };
  }, [schoolId]);
  return kind;
}
