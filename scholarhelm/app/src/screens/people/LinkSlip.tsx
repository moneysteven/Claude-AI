// The school admin's printed parent link slip for ONE student (Checkpoint 6, owner, 28 December
// 2026: "Young pupils without a login: YES, let School Admins print the student's permanent QR/link
// code slip so parents of primary/infant school kids can still scan and link immediately").
// Opened from People, Students, the Parents button on a student. The code comes from
// admin_student_link_slip, which only that student's school admins can call and which writes each
// print request in the audit log. The slip has the school, the student's name, the class, the QR
// (drawn on the phone, as on the student's own My Parent Code), the code and short steps for the
// parent. Never the date of birth. It opens the browser's print dialog; nothing is downloaded or
// saved. One student only: there is no class or whole-school version.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowLeft, Printer } from 'lucide-react';
import { Alert, Button, ButtonLink, PageHeader, Skeleton } from '../../design';
import { friendlyError, supabase } from '../../lib/supabase';
import { QrImage } from '../children/ParentCodeCard';
import { t } from '../../lib/i18n';
import './linkslip.css';

export interface SlipData { student_id: string; school: string; first_name: string; last_name: string; class: string | null; code: string }

/** The slip itself: black on white whatever the theme, so it prints and scans cleanly. */
export function Slip({ d }: { d: SlipData }) {
  return (
    <section className="sh-link-slip" data-link-slip="" aria-label={t('slip.title')}>
      <p className="sh-link-slip-school">{d.school}</p>
      <h2 className="sh-link-slip-title">{t('slip.title')}</h2>
      <dl className="sh-link-slip-who">
        <div><dt>{t('slip.student')}</dt><dd data-slip-name="">{d.first_name} {d.last_name}</dd></div>
        <div><dt>{t('slip.class')}</dt><dd>{d.class ?? t('slip.noClass')}</dd></div>
      </dl>
      <QrImage text={d.code} label={t('slip.qrLabel', { code: d.code })} />
      <p className="sh-link-slip-code" data-slip-code="">{d.code}</p>
      <p className="sh-link-slip-steps">{t('slip.steps')}</p>
    </section>
  );
}

export default function LinkSlip() {
  const [params] = useSearchParams();
  const student = params.get('student');
  const [data, setData] = useState<SlipData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const asked = useRef(false);

  // Every print request goes through the server, so each one is checked and audit-logged.
  const printSlip = useCallback(async (first: boolean) => {
    if (!student) return;
    setBusy(true);
    const { data: d, error: e } = await supabase.rpc('admin_student_link_slip', { p_student: student });
    setBusy(false);
    if (e) { setError(friendlyError(e)); setData(null); return; }
    setError(null);
    setData(d as SlipData);
    // Let the QR draw before the print dialog opens.
    window.setTimeout(() => window.print(), first ? 400 : 100);
  }, [student]);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void printSlip(true);
  }, [printSlip]);

  return (
    <>
      <PageHeader title={t('slip.pageTitle')} />
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" data-print-hide="">
          <ButtonLink to="/people" variant="secondary" icon={ArrowLeft}>{t('slip.back')}</ButtonLink>
          {data && <Button icon={Printer} busy={busy} onClick={() => void printSlip(false)} data-print-slip="">{t('slip.print')}</Button>}
        </div>
        {!student && <Alert tone="info" title={t('slip.noStudent')} />}
        {error && <Alert tone="error" title={t('kids.notDone')}>{error}</Alert>}
        {student && !data && !error && <Skeleton lines={6} />}
        {data && (
          <>
            <p className="text-caption text-ink-600" data-print-hide="">{t('slip.onScreen')}</p>
            <div data-print-area=""><Slip d={data} /></div>
          </>
        )}
      </div>
    </>
  );
}
