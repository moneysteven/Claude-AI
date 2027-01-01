// Stage 2, Checkpoint 3: the children a parent (or the student themselves) can see, with their class and
// grade, for the Uniform and booklist, ID card and Revision screens. The row rules return only the
// family's own students.
import { useCallback, useEffect, useState } from 'react';
import { Chip, ChipRow } from '../../design';
import { setSelectedChild, useSelectedChild } from '../../lib/child';
import { friendlyError, supabase } from '../../lib/supabase';
import { t } from '../../lib/i18n';

export interface FamilyKid {
  id: string;
  school_id: string;
  first_name: string;
  preferred_name: string | null;
  last_name: string;
  student_number: string | null;
  class_name: string | null;
  grade_level: number | null;
}

export function useFamilyKids(): { data: FamilyKid[] | null; error: string | null; loading: boolean; reload: () => void } {
  const [data, setData] = useState<FamilyKid[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    void supabase.from('students').select('id, school_id, first_name, preferred_name, last_name, student_number, classes(name, grade_level)')
      .is('deleted_at', null).order('first_name')
      .then(({ data: rows, error: e }) => {
        if (!live) return;
        if (e) setError(friendlyError(e));
        else setData(((rows ?? []) as unknown as (Omit<FamilyKid, 'class_name' | 'grade_level'> & { classes: { name: string; grade_level: number } | null })[])
          .map((r) => ({ ...r, class_name: r.classes?.name ?? null, grade_level: r.classes?.grade_level ?? null })));
      });
    return () => { live = false; };
  }, [tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, error, loading: !data && !error, reload };
}

export const kidName = (k: FamilyKid) => k.preferred_name || k.first_name;

/** Chips to choose a child when the family has more than one; nothing for one child. */
export function KidChips({ kids, selected }: { kids: FamilyKid[]; selected: string | null }) {
  if (kids.length < 2) return null;
  return (
    <ChipRow label={t('family.chooseChild')}>
      {kids.map((k) => (
        <Chip key={k.id} selected={k.id === selected} onClick={() => setSelectedChild(k.id)} data-kid-chip={kidName(k)}>{kidName(k)}</Chip>
      ))}
    </ChipRow>
  );
}

export function useKid(kids: FamilyKid[] | null): FamilyKid | null {
  const id = useSelectedChild((kids ?? []).map((k) => k.id));
  return kids?.find((k) => k.id === id) ?? null;
}
