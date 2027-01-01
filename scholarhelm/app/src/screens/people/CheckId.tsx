// "Check an ID code" for teachers and the school admin (owner, Friday 1 January 2027): type a student's
// school ID code (or use a barcode scanner that types it) for attendance, the library, the canteen or the
// gate. Only students of the caller's own school are found; a parent code never works here. Each check is
// written in the school's log (public.lookup_student_id_code). No camera on this screen.
import { useState, type FormEvent } from 'react';
import { ScanLine, TriangleAlert, UserRound } from 'lucide-react';
import { Alert, Button, HowItWorks, PageHeader, Segmented, TextField } from '../../design';
import { friendlyError, supabase } from '../../lib/supabase';
import { normaliseIdCode } from '../../lib/idCode';
import { t } from '../../lib/i18n';

type Purpose = 'check' | 'attendance' | 'library' | 'canteen' | 'gate';
const PURPOSES: Purpose[] = ['check', 'attendance', 'library', 'canteen', 'gate'];
interface Found {
  found: true; first_name: string; last_name: string; class: string | null; grade: number | null;
  student_number: string | null; enrolled: boolean; lost_reported: boolean; card_version: number;
}
interface NotFound { found: false; reason: 'no_match' | 'replaced'; message: string }

export default function CheckId() {
  const [code, setCode] = useState('');
  const [purpose, setPurpose] = useState<Purpose>('check');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Found | NotFound | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function check(e: FormEvent) {
    e.preventDefault();
    setResult(null);
    setProblem(null);
    const norm = normaliseIdCode(code);
    if (!norm) { setProblem(t('chk.notCode')); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('lookup_student_id_code', { p_code: norm, p_purpose: purpose });
    setBusy(false);
    if (error) setProblem(friendlyError(error));
    else setResult(data as Found | NotFound);
  }
  return (
    <>
      <PageHeader title={t('chk.title')} subtitle={t('chk.subtitle')} />
      <div className="space-y-4">
        <form className="space-y-3" onSubmit={(e) => void check(e)} data-check-id="">
          <Segmented label={t('chk.purpose')} name="check-purpose" value={purpose} onChange={(v) => setPurpose(v)}
            options={PURPOSES.map((p) => ({ value: p, text: t(`chk.purpose.${p}`) }))} />
          <TextField label={t('chk.code')} help={t('chk.codeHint')} value={code} maxLength={24} autoCapitalize="characters"
            autoComplete="off" spellCheck={false} onChange={(e) => setCode(e.currentTarget.value)} />
          <Button type="submit" icon={ScanLine} busy={busy}>{t('chk.go')}</Button>
        </form>
        {problem && <Alert tone="error" title={t('kids.notDone')}>{problem}</Alert>}
        {result?.found === false && (
          <div data-check-result="not-found"><Alert tone="error" title={t('chk.notFound')}>{result.message}</Alert></div>
        )}
        {result?.found === true && (
          <div className="sh-card rounded-card border border-line p-4" data-check-result="found">
            <p className="mb-2 text-caption font-semibold text-good">{t('chk.found')}</p>
            <p className="flex items-center gap-3">
              <UserRound aria-hidden="true" className="size-6 shrink-0 text-ink-600" />
              <span className="min-w-0 flex-1">
                <span className="block text-title-sm font-semibold" data-check-name="">{result.first_name} {result.last_name}</span>
                <span className="block text-caption text-ink-600">
                  {[result.class, result.grade ? t('chk.grade', { n: result.grade }) : null, result.student_number ? t('chk.number', { n: result.student_number }) : null]
                    .filter(Boolean).join(' · ')}
                </span>
              </span>
            </p>
            {result.lost_reported && (
              <p className="mt-3 flex items-start gap-2 text-caption font-semibold text-warn" data-check-lost="">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span>{t('chk.lost')}</span>
              </p>
            )}
            {!result.enrolled && <p className="mt-2 text-caption font-semibold text-danger">{t('chk.notEnrolled')}</p>}
          </div>
        )}
        <HowItWorks id="check-id-how">
          <p>{t('chk.how1')}</p>
          <p className="mt-2">{t('chk.how2')}</p>
        </HowItWorks>
      </div>
    </>
  );
}
