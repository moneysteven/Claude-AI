// The PATH attendance watchlist (Stage 1, Checkpoint 3, item 9; Friday 1 January 2027): students
// whose attendance this term is under 85%, or close to it (85% to 89%), so the school can help the
// family early. School admins only (public.path_watchlist checks, and logs each look).
// ScholarHelm JA does not store who receives PATH; the list is by attendance alone.
import { useState } from 'react';
import { Chip, ChipRow, Card, Loadable } from '../../design';
import { formatDay, formatPercent } from '../../lib/format';
import { t, tn } from '../../lib/i18n';
import { useRpc } from '../../lib/useRpc';
import { SelectField } from '../academics/shared';

export interface PathRow { student_id: string; name: string; class_id: string | null; class: string | null; percent: number; days: number; missed: number; band: 'below' | 'approaching' }
interface PathList { term: { name: string; starts_on: string; ends_on: string } | null; line: number; students: PathRow[]; classes: { id: string; name: string }[] }

export function filterPath(rows: PathRow[], band: 'all' | 'below' | 'approaching', classId: string): PathRow[] {
  return rows.filter((r) => (band === 'all' || r.band === band) && (!classId || r.class_id === classId));
}

export function PathWatchlist({ schoolId }: { schoolId: string }) {
  const state = useRpc<PathList>('path_watchlist', { p_school: schoolId });
  const [band, setBand] = useState<'all' | 'below' | 'approaching'>('all');
  const [classId, setClassId] = useState('');
  return (
    <Card title={t('path.title')}>
      <Loadable state={state} lines={4}>
        {(l) => {
          const rows = filterPath(l.students, band, classId);
          const below = l.students.filter((r) => r.band === 'below').length;
          return (
            <div className="space-y-4" data-path-watchlist="">
              <p className="text-ink-600">{t('path.sub')}</p>
              {l.term && <p className="text-caption text-ink-600">{t('path.term', { term: l.term.name, from: formatDay(l.term.starts_on) })} · {t('path.count', { below, near: l.students.length - below })}</p>}
              <ChipRow label={t('path.band')}>
                <Chip selected={band === 'all'} onClick={() => setBand('all')}>{t('path.all')}</Chip>
                <Chip selected={band === 'below'} onClick={() => setBand('below')} data-path-band="below">{t('path.below')}</Chip>
                <Chip selected={band === 'approaching'} onClick={() => setBand('approaching')} data-path-band="approaching">{t('path.approaching')}</Chip>
              </ChipRow>
              {l.classes.length > 1 && (
                <SelectField label={t('path.class')} value={classId} onChange={setClassId}>
                  <option value="">{t('path.allClasses')}</option>
                  {l.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectField>
              )}
              {rows.length === 0 ? <p className="text-ink-600" data-path-empty="">{l.students.length === 0 ? t('path.empty') : t('path.emptyFilter')}</p> : (
                <ul className="divide-y divide-line">
                  {rows.map((r) => (
                    <li key={r.student_id} className="flex items-center gap-4 py-2" data-path-row={r.band}>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{r.name}</span>
                        <span className="block text-caption text-ink-600">{[r.class, tn('path.missed', r.missed, { days: r.days })].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className={`sh-path-pct sh-num ${r.band === 'below' ? 'sh-path-below' : 'sh-path-near'}`}>
                        <span aria-hidden="true" className="sh-path-dot" />{formatPercent(r.percent)}
                        <span className="sr-only"> · {r.band === 'below' ? t('path.below') : t('path.approaching')}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        }}
      </Loadable>
    </Card>
  );
}
