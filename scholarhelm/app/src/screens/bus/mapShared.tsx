// Shared by the Map tab (LiveMap.tsx) and the bus map kept for later
// (BusLiveMap.tsx): the person's own schools and the two-school switch.
import { t } from '../../lib/i18n';

/** A school the signed-in person belongs to, with its pin (my_school_places: only their own schools). */
export interface SchoolPlace {
  school_id: string;
  school_name: string;
  parish: string;
  lat: number | string | null;
  lng: number | string | null;
  label: string | null;
  is_demo_pin: boolean;
  is_approx: boolean;
}

/** Stage 4: a school has a pin only when both coordinates are there; nothing is guessed. */
export function hasPin(p: Pick<SchoolPlace, 'lat' | 'lng'>): boolean {
  return p.lat !== null && p.lng !== null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng));
}

/** A parent with children at two schools switches between those two only. */
export function Switcher({ rows, current, onPick }: { rows: SchoolPlace[]; current: string; onPick: (id: string) => void }) {
  if (rows.length < 2) return null;
  return (
    <div role="tablist" aria-label={t('bus.switchSchools')} className="sh-seg mt-4">
      {rows.map((r) => (
        <button key={r.school_id} role="tab" type="button" aria-selected={r.school_id === current} onClick={() => onPick(r.school_id)}>{r.school_name}</button>
      ))}
    </div>
  );
}
