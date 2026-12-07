// Small data helpers shared by the attendance screens.
import { supabase } from '../../lib/supabase';

export type Mark = 'present' | 'absent' | 'late' | 'excused';

export interface Pupil {
  id: string;
  first_name: string;
  last_name: string;
  preferred_name: string | null;
  student_number: string;
}

export interface AbsenceNote {
  id: string;
  student_id: string;
  from_date: string;
  to_date: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  review_comment: string | null;
  created_at: string;
  photo_path?: string | null;
}

export const MARK_LABEL: Record<Mark, string> = { present: 'Present', absent: 'Absent', late: 'Late', excused: 'Excused' };

export function displayName(p: Pick<Pupil, 'first_name' | 'last_name' | 'preferred_name'>): string {
  return `${p.preferred_name || p.first_name} ${p.last_name}`;
}

export async function pupilsOfClass(classId: string): Promise<Pupil[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, first_name, last_name, preferred_name, student_number')
    .eq('class_id', classId)
    .eq('status', 'enrolled')
    .is('deleted_at', null)
    .order('last_name')
    .order('first_name');
  if (error) throw error;
  return (data as Pupil[]) ?? [];
}

export async function pupilsById(ids: string[]): Promise<Map<string, Pupil>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase
    .from('students')
    .select('id, first_name, last_name, preferred_name, student_number')
    .in('id', [...new Set(ids)]);
  if (error) throw error;
  return new Map(((data as Pupil[]) ?? []).map((p) => [p.id, p]));
}

/** Days before `date` (YYYY-MM-DD), as YYYY-MM-DD. */
export function daysBefore(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** The exceptions list the server wants: only pupils who are not present. */
export function exceptionsFrom(marks: Record<string, Mark>): { student_id: string; status: Mark }[] {
  return Object.entries(marks)
    .filter(([, m]) => m !== 'present')
    .map(([student_id, status]) => ({ student_id, status }));
}
