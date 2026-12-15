// Which child a parent is looking at, shared by Home and Timetable and kept
// on this phone (only an id, no name). Falls back to the first child.
import { useEffect, useState } from 'react';

const KEY = 'sh.child';
const listeners = new Set<(id: string | null) => void>();
let current: string | null = (() => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
})();

export function setSelectedChild(id: string) {
  current = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* private mode: remembered for this visit only */
  }
  listeners.forEach((f) => f(id));
}

/** The selected child's id, if it is one of `ids`; otherwise the first. */
export function useSelectedChild(ids: string[]): string | null {
  const [id, setId] = useState<string | null>(current);
  useEffect(() => {
    listeners.add(setId);
    return () => {
      listeners.delete(setId);
    };
  }, []);
  return id && ids.includes(id) ? id : (ids[0] ?? null);
}
