// The parish and school picker (step 4, open question 9), as in the demo:
// choose a parish, then a school in it. Used on the student sign-in and
// the set-up page, so a student does not need to know the school code.
// The lists are public facts (school names and codes), served by the
// `set-up` Edge Function without a sign-in.
// Stage 4 (owner, 26 December 2026): parish, then Primary or High school,
// then the school. A parish lists only its own schools (the server asks
// for that parish alone); a school with no pin says "Location not
// confirmed"; a school whose level is not recorded is listed under both,
// in its own group, so nobody is locked out of signing in.
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, School as SchoolIcon } from 'lucide-react';
import { Alert, Badge, Button, Dialog, Skeleton, TextField } from '../design';
import { t, type StringKey } from '../lib/i18n';
import { callFunction } from '../lib/supabase';

export const PARISHES = ['kingston', 'st_andrew', 'st_thomas', 'portland', 'st_mary', 'st_ann', 'trelawny', 'st_james',
  'hanover', 'westmoreland', 'st_elizabeth', 'manchester', 'clarendon', 'st_catherine'] as const;

export type SchoolLevel = 'primary' | 'high' | 'other';
export interface DirSchool { name: string; short_code: string; primary: boolean; is_demo: boolean; level?: SchoolLevel; has_pin?: boolean }

/** The level of a school in the picker (older servers sent only `primary`). */
export function levelOf(s: DirSchool): SchoolLevel {
  return s.level ?? (s.primary ? 'primary' : 'high');
}

export function parishName(p: string): string {
  return t(`parish.${p}` as StringKey);
}

export function SchoolPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (code: string, name: string) => void }) {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [parish, setParish] = useState<string | null>(null);
  const [schools, setSchools] = useState<DirSchool[] | null>(null);
  const [level, setLevel] = useState<'primary' | 'high' | null>(null);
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
    setLevel(null);
    void callFunction<{ schools: DirSchool[] }>('set-up', { action: 'schools', parish }, true)
      .then((r) => (r.ok ? setSchools(r.data.schools) : setFailed(true)));
  }, [parish]);

  const match = (s: DirSchool) => s.name.toLowerCase().includes(q.trim().toLowerCase());
  const ofLevel = (schools ?? []).filter((s) => levelOf(s) === level);
  const others = (schools ?? []).filter((s) => levelOf(s) === 'other');
  const shown = ofLevel.filter(match);
  const shownOther = others.filter(match);
  const close = () => { setParish(null); setLevel(null); setFailed(false); onClose(); };
  const listTitle = parish ? t(level === 'primary' ? 'picker.primarySchools' : 'picker.highSchools', { parish: parishName(parish) }) : '';
  const row = (s: DirSchool) => (
    <li key={s.short_code}>
      <button type="button" onClick={() => { onPick(s.short_code, s.name); close(); }}
        className="flex min-h-12 w-full items-center gap-3 px-1 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2">
        <SchoolIcon size={18} aria-hidden="true" className="shrink-0 text-ink-600" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{s.name}</span>
          <span className="block text-caption text-ink-600">
            {s.short_code} · {levelOf(s) === 'primary' ? t('picker.primary') : levelOf(s) === 'high' ? t('picker.high') : t('picker.secondary')}
            {s.has_pin === false && <> · <span className="font-semibold" data-testid="no-pin">{t('picker.noPin')}</span></>}
          </span>
        </span>
        {s.is_demo && <Badge kind="neutral">{t('picker.demo')}</Badge>}
      </button>
    </li>
  );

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
        ) : !level ? (
          <>
            <Button variant="ghost" icon={ChevronLeft} onClick={() => setParish(null)}>{t('picker.back')}</Button>
            <h3 className="text-body font-semibold">{t('picker.typeStep')}</h3>
            <p className="text-caption text-ink-600">{parishName(parish)}</p>
            <div role="group" aria-label={t('picker.typeLabel')} className="grid grid-cols-2 gap-2">
              {(['primary', 'high'] as const).map((lv) => (
                <Button key={lv} variant="secondary" onClick={() => setLevel(lv)}>{lv === 'primary' ? t('picker.primary') : t('picker.high')}</Button>
              ))}
            </div>
            <p className="text-caption text-ink-600">{t('picker.typeHint')}</p>
          </>
        ) : (
          <>
            <Button variant="ghost" icon={ChevronLeft} onClick={() => setLevel(null)}>{t('picker.backToType', { parish: parishName(parish) })}</Button>
            <h3 className="text-body font-semibold">{listTitle}</h3>
            {schools && ofLevel.length + others.length > 6 && (
              <TextField label={t('picker.search')} value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} />
            )}
            {!schools && !failed ? <Skeleton lines={3} /> : shown.length === 0 && shownOther.length === 0 ? (
              <p className="text-ink-600">{ofLevel.length + others.length ? t('picker.noMatch') : t(level === 'primary' ? 'picker.noPrimary' : 'picker.noHigh')}</p>
            ) : (
              <>
                {shown.length > 0 && (
                  <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto" aria-label={listTitle}>
                    {shown.map(row)}
                  </ul>
                )}
                {shownOther.length > 0 && (
                  <>
                    <h4 className="pt-2 text-caption font-semibold text-ink-600">{t('picker.other', { parish: parishName(parish) })}</h4>
                    <p className="text-caption text-ink-600">{t('picker.otherHint')}</p>
                    <ul className="max-h-[30vh] divide-y divide-line overflow-y-auto" aria-label={t('picker.other', { parish: parishName(parish) })}>
                      {shownOther.map(row)}
                    </ul>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
