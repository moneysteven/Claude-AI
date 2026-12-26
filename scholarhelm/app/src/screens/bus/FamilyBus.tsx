// Bus (parents and students). Owner, 14 December 2026 (V12 makeover):
// "Bus = map only for now." There is no live bus until the schools fit
// GPS trackers, so this screen no longer reads the driver's phone. It
// opens the map on the family's school, shows the school's pin, and one
// calm line about live tracking.
// - The schools come from my_school_places(): the read rules only return
//   the schools the signed-in person belongs to. No other schools' pins
//   are visible to a family (privacy rule from V10), so none are shown.
// - Stage 4 (owner, 26 December 2026): the map opens centred on the
//   school at street zoom, with its name, and shows only that school. A
//   parent with children at two schools switches between those two only.
//   A school with no pin is never placed: no map, "Location not
//   confirmed". An approximate pin says "Approximate location".
// - The driver tables and functions are kept for when trackers arrive.
// - Map pictures come from OpenStreetMap's free tile server, which sees the
//   area being looked at (not who is looking). See SECURITY-REVIEW.
//   [Owner to fill in: map tile provider for scale]
// - V18 (16 Dec): the map itself is in SchoolMap.tsx, styled like a phone map.
import { useState } from 'react';
import { Bus } from 'lucide-react';
import { Loadable } from '../../design';
import { EmptyIllustrated } from '../../design/bold';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import SchoolMap from './SchoolMap';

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

export const NO_TRACKERS_LINE = t('bus.noTrackers');

/** A school has a pin only when both coordinates are there; nothing is guessed. */
export function hasPin(p: Pick<SchoolPlace, 'lat' | 'lng'>): boolean {
  return p.lat !== null && p.lng !== null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng));
}

function SchoolSwitch({ rows, current, onPick }: { rows: SchoolPlace[]; current: string; onPick: (id: string) => void }) {
  if (rows.length < 2) return null;
  return (
    <div role="tablist" aria-label={t('bus.switchSchools')} className="sh-seg mt-3">
      {rows.map((r) => (
        <button key={r.school_id} role="tab" type="button" aria-selected={r.school_id === current} onClick={() => onPick(r.school_id)}>{r.school_name}</button>
      ))}
    </div>
  );
}

export default function FamilyBus() {
  const places = useRpc<SchoolPlace[]>('my_school_places');
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="sr-only">{t('bus.title')}</h1>
      <Loadable state={places}>
        {(rows) => {
          if (rows.length === 0) {
            return (
              <EmptyIllustrated kind="caught-up" title={t('bus.noSchool')}>{`${t('bus.noSchoolBody')} ${NO_TRACKERS_LINE}`}</EmptyIllustrated>
            );
          }
          const sel = rows.find((r) => r.school_id === picked) ?? rows[0]!;
          if (!hasPin(sel)) {
            return (
              <section aria-label={t('bus.sheet')} className="space-y-3">
                <SchoolSwitch rows={rows} current={sel.school_id} onPick={setPicked} />
                <EmptyIllustrated kind="caught-up" title={t('bus.noPin')}>{`${t('bus.noPinBody', { school: sel.school_name })} ${NO_TRACKERS_LINE}`}</EmptyIllustrated>
              </section>
            );
          }
          const pin = { id: sel.school_id, name: sel.school_name, lat: Number(sel.lat), lng: Number(sel.lng), approx: sel.is_approx };
          return (
            <div className="sh-fullmap">
              <SchoolMap key={sel.school_id} pins={[pin]} />
              <section aria-label={t('bus.sheet')}
                className="sh-bus-sheet fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-20 mx-auto max-w-lg rounded-[24px] px-5 py-4 lg:bottom-4">
                <div className="flex items-center gap-3.5">
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-fill text-ink"><Bus className="size-6" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="sh-display block text-title-sm leading-tight">{t('bus.sheet')}</span>
                    <span className="block truncate text-meta text-ink-600">{sel.school_name}</span>
                  </span>
                </div>
                <SchoolSwitch rows={rows} current={sel.school_id} onPick={setPicked} />
                <p className="mt-3 text-body">{NO_TRACKERS_LINE}</p>
                {sel.is_approx && <p className="mt-2 text-caption text-ink-600"><b>{t('bus.approx')}.</b> {t('bus.approxBody', { school: sel.school_name })}</p>}
                {sel.is_demo_pin && <p className="mt-2 text-caption text-ink-600">{t('bus.demoPin')}</p>}
                <p className="mt-2 text-footnote text-ink-600">{t('bus.mapCredit')}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{t('bus.osm')}</a></p>
              </section>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
