// The parish and school picker (step 4, open question 9), as in the demo:
// choose a parish, then a school in it. Used on the student sign-in and
// the set-up page, so a student does not need to know the school code.
// The lists are public facts (school names and codes), served by the
// `set-up` Edge Function without a sign-in.
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, School as SchoolIcon } from 'lucide-react';
import { Alert, Badge, Button, Dialog, Skeleton, TextField } from '../design';
import { t, type StringKey } from '../lib/i18n';
import { callFunction } from '../lib/supabase';

export const PARISHES = ['kingston', 'st_andrew', 'st_thomas', 'portland', 'st_mary', 'st_ann', 'trelawny', 'st_james',
  'hanover', 'westmoreland', 'st_elizabeth', 'manchester', 'clarendon', 'st_catherine'] as const;

interface DirSchool { name: string; short_code: string; primary: boolean; is_demo: boolean }

export function parishName(p: string): string {
  return t(`parish.${p}` as StringKey);
}

export function SchoolPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (code: string, name: string) => void }) {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [parish, setParish] = useState<string | null>(null);
  const [schools, setSchools] = useState<DirSchool[] | null>(null);
  const [q, setQ] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || counts) return;
    void callFunction<{ counts: Record<string, number> }>('set-up', { action: 'parishes' }, true)
      .then((r) => (r.ok ? setCounts(r.data.counts) : setFailed(true)));
  }, [open, counts]);

  useEffect(() => {
    if (!parish) return;
    setSchools(null);
    setQ('');
    void callFunction<{ schools: DirSchool[] }>('set-up', { action: 'schools', parish }, true)
      .then((r) => (r.ok ? setSchools(r.data.schools) : setFailed(true)));
  }, [parish]);

  const shown = (schools ?? []).filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()));
  const close = () => { setParish(null); setFailed(false); onClose(); };

  return (
    <Dialog open={open} title={t('picker.title')} onClose={close}
      actions={<Button variant="secondary" onClick={close}>{t('picker.close')}</Button>}>
      <div className="space-y-3" data-picker={parish ? 'school' : 'parish'}>
        {failed && <Alert tone="error" title={t('picker.failedTitle')}>{t('picker.failed')}</Alert>}
        {!parish ? (
          <>
            <h3 className="text-body font-semibold">{t('picker.parishStep')}</h3>
            {!counts && !failed ? (open ? <Skeleton lines={4} /> : null) : (
              <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto" aria-label={t('picker.parishStep')}>
                {PARISHES.map((p) => {
                  const n = counts?.[p] ?? 0;
                  return (
                    <li key={p}>
                      <button type="button" onClick={() => setParish(p)}
                        className="flex min-h-12 w-full items-center gap-3 px-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2">
                        <MapPin size={18} aria-hidden="true" className="shrink-0 text-ink-600" />
                        <span className="flex-1 font-semibold">{parishName(p)}</span>
                        <span className="text-caption text-ink-600">{n === 1 ? t('picker.oneSchool') : t('picker.schools', { n })}</span>
                        <ChevronRight size={18} aria-hidden="true" className="text-ink-600" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : (
          <>
            <Button variant="ghost" icon={ChevronLeft} onClick={() => setParish(null)}>{t('picker.back')}</Button>
            <h3 className="text-body font-semibold">{t('picker.schoolStep', { parish: parishName(parish) })}</h3>
            {schools && schools.length > 6 && (
              <TextField label={t('picker.search')} value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} />
            )}
            {!schools && !failed ? <Skeleton lines={3} /> : shown.length === 0 ? (
              <p className="text-ink-600">{schools?.length ? t('picker.noMatch') : t('picker.noSchools')}</p>
            ) : (
              <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto" aria-label={t('picker.schoolStep', { parish: parishName(parish) })}>
                {shown.map((s) => (
                  <li key={s.short_code}>
                    <button type="button" onClick={() => { onPick(s.short_code, s.name); close(); }}
                      className="flex min-h-12 w-full items-center gap-3 px-1 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2">
                      <SchoolIcon size={18} aria-hidden="true" className="shrink-0 text-ink-600" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{s.name}</span>
                        <span className="block text-caption text-ink-600">{s.short_code} · {s.primary ? t('picker.primary') : t('picker.secondary')}</span>
                      </span>
                      {s.is_demo && <Badge kind="neutral">{t('picker.demo')}</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
