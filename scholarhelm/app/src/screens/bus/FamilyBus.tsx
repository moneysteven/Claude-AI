// Bus (parents and students). Owner, 14 December 2026 (V12 makeover):
// "Bus = map only for now." There is no live bus until the schools fit
// GPS trackers, so this screen no longer reads the driver's phone. It
// opens the map centred on the family's school (or schools), shows each
// school's pin, and one calm line about live tracking.
// - The pins come from my_school_pins(): the read rules only return the
//   schools the signed-in person belongs to. No other schools' pins are
//   visible to a family (privacy rule from V10), so none are shown.
// - The driver tables and functions are kept for when trackers arrive.
// - Map pictures come from OpenStreetMap's free tile server, which sees the
//   area being looked at (not who is looking). See SECURITY-REVIEW.
//   [Owner to fill in: map tile provider for scale]
// - V18 (16 Dec): the map itself is in SchoolMap.tsx, styled like a phone map.
import { Bus } from 'lucide-react';
import { Loadable } from '../../design';
import { EmptyIllustrated } from '../../design/bold';
import { t } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import SchoolMap from './SchoolMap';

export interface SchoolPin {
  school_id: string;
  school_name: string;
  lat: number;
  lng: number;
  label: string | null;
  is_demo_pin: boolean;
}

export const NO_TRACKERS_LINE = t('bus.noTrackers');

export default function FamilyBus() {
  const pins = useRpc<SchoolPin[]>('my_school_pins');
  return (
    <>
      <h1 id="page-title" tabIndex={-1} className="sr-only">{t('bus.title')}</h1>
      <Loadable state={pins}>
        {(rows) => {
          const list = rows.map((r) => ({ id: r.school_id, name: r.school_name, lat: Number(r.lat), lng: Number(r.lng) }));
          if (list.length === 0) {
            return (
              <EmptyIllustrated kind="caught-up" title={t('bus.noSchool')}>{`${t('bus.noSchoolBody')} ${NO_TRACKERS_LINE}`}</EmptyIllustrated>
            );
          }
          return (
            <div className="sh-fullmap">
              <SchoolMap pins={list} />
              <section aria-label={t('bus.sheet')}
                className="sh-bus-sheet fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-20 mx-auto max-w-lg rounded-[24px] px-5 py-4 lg:bottom-4">
                <div className="flex items-center gap-3.5">
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-fill text-ink"><Bus className="size-6" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="sh-display block text-title-sm leading-tight">{t('bus.sheet')}</span>
                    <span className="block truncate text-meta text-ink-600">{list.map((p) => p.name).join(' · ')}</span>
                  </span>
                </div>
                <p className="mt-3 text-body">{NO_TRACKERS_LINE}</p>
                {rows.some((r) => r.is_demo_pin) && <p className="mt-2 text-caption text-ink-600">{t('bus.demoPin')}</p>}
                <p className="mt-2 text-footnote text-ink-600">{t('bus.mapCredit')}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">{t('bus.osm')}</a></p>
              </section>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
