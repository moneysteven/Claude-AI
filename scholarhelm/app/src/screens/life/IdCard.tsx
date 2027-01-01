// The digital ID card.
//
// Stage 2, Checkpoint 3 (Friday 1 January 2027) made it for the student: the school crest, the student's
// name, grade and class, and the school's student number. The owner's decisions of the same day:
//   * The card never shows the parent-linking code. It shows the student's school-only ID code
//     (ID-XXXX-XXXX-XXXX) as a QR, for attendance, the library, the canteen and the gate. That code can never
//     link a parent, and the school admin can reissue it if the card is lost. The permanent parent code stays
//     on the student's Me screen and on the private printed linking slip only.
//   * A parent sees each child's card (initials, name, grade, class, school) with no QR and no code at all,
//     and can report it lost, which alerts the school office. The student can report it lost too.
// No photo: the app has no student photos, so the card shows initials. The card's corners stay at 24 px.
import { useState } from 'react';
import { ShieldCheck, TriangleAlert } from 'lucide-react';
import { Alert, Button, Dialog, EmptyState, HowItWorks, Loadable, PageHeader, TextField } from '../../design';
import { Avatar } from '../../design/Avatar';
import { Crest } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { useRpc } from '../../lib/useRpc';
import { friendlyError, supabase } from '../../lib/supabase';
import { formatDay, formatTime } from '../../lib/format';
import { t } from '../../lib/i18n';
import { QrImage } from '../children/ParentCodeCard';
import { KidChips, kidName, useFamilyKids, useKid } from './familyKids';

interface MyIdCode { student_id: string; code: string; version: number; issued_at: string }
interface FamilyCard {
  student_id: string; first_name: string; last_name: string; initials: string;
  grade: number | null; class: string | null; school_id: string; school: string; short_code: string;
  lost_report: { id: string; reported_at: string } | null;
}

export default function IdCard() {
  const { active } = useAuth();
  return active?.role === 'student' ? <StudentIdCard /> : <FamilyIdCards />;
}

function StudentIdCard() {
  const { active } = useAuth();
  const kids = useFamilyKids();
  const code = useRpc<MyIdCode>('my_student_id_code');
  return (
    <>
      <PageHeader title={t('idc.title')} subtitle={t('idc.subtitle')} />
      <Loadable state={kids}>
        {(list) => {
          const me = list.find((k) => k.id === code.data?.student_id) ?? list[0];
          if (!me) return <EmptyState icon={ShieldCheck} title={t('idc.none')} />;
          const full = `${kidName(me)} ${me.last_name}`;
          return (
            <div className="space-y-4">
              <article className="sh-id-card" aria-label={t('idc.cardLabel', { name: full })} data-id-card="">
                <header className="sh-id-head">
                  <Crest school={active?.school ?? null} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="sh-id-school block">{active?.school?.name}</span>
                    <span className="sh-id-kind block">{t('idc.kind')}</span>
                  </span>
                </header>
                <div className="sh-id-body">
                  <Avatar name={full} size={64} tone="accent" ring />
                  <div className="min-w-0 flex-1">
                    <p className="sh-id-name" data-id-name="">{full}</p>
                    <dl className="sh-id-facts">
                      <div><dt>{t('idc.grade')}</dt><dd className="sh-num">{me.grade_level ?? '-'}</dd></div>
                      <div><dt>{t('idc.class')}</dt><dd>{me.class_name ?? '-'}</dd></div>
                      <div><dt>{t('idc.number')}</dt><dd className="sh-num" data-id-number="">{me.student_number ?? '-'}</dd></div>
                    </dl>
                  </div>
                </div>
                <Loadable state={code} lines={4}>
                  {(c) => (
                    <div className="sh-id-qr" data-school-id="">
                      <span className="sh-id-kind sh-id-qr-kind">{t('idc2.schoolId')}</span>
                      <QrImage kind="school-id" text={c.code} label={t('idc2.qrLabel', { code: c.code })} />
                      <p className="sh-id-code sh-num" data-id-code="">{c.code}</p>
                      <p className="text-caption text-ink-600">
                        {t('idc2.uses')} <span className="sh-num" data-id-version="">{t('idc2.version', { n: c.version })}</span>
                      </p>
                    </div>
                  )}
                </Loadable>
              </article>
              <p className="flex items-start gap-2 text-caption text-ink-600">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{t('idc2.private')}</span>
              </p>
              <ReportLost studentId={me.id} name={kidName(me)} reportedAt={null} />
              <HowItWorks id="idcard-how">
                <p>{t('idc2.how1')}</p>
                <p className="mt-2">{t('idc2.how2')}</p>
                <p className="mt-2">{t('idc2.how3')}</p>
              </HowItWorks>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}

function FamilyIdCards() {
  const cards = useRpc<FamilyCard[]>('family_id_cards');
  const kids = useFamilyKids();
  const kid = useKid(kids.data);
  return (
    <>
      <PageHeader title={t('idc.title')} subtitle={t('idc2.parentSubtitle')} />
      <Loadable state={cards}>
        {(list) => {
          if (list.length === 0) return <EmptyState icon={ShieldCheck} title={t('sup.noChildren')} />;
          const card = list.find((c) => c.student_id === kid?.id) ?? list[0]!;
          const full = `${card.first_name} ${card.last_name}`;
          return (
            <div className="space-y-4">
              {kids.data && <KidChips kids={kids.data} selected={card.student_id} />}
              <article className="sh-id-card" aria-label={t('idc2.cardLabelParent', { name: full })} data-id-card="" data-family-card={card.first_name}>
                <header className="sh-id-head">
                  <Crest school={{ name: card.school, short_code: card.short_code }} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="sh-id-school block">{card.school}</span>
                    <span className="sh-id-kind block">{t('idc.kind')}</span>
                  </span>
                </header>
                <div className="sh-id-body">
                  <Avatar name={full} size={64} tone="accent" ring />
                  <div className="min-w-0 flex-1">
                    <p className="sh-id-name" data-id-name="">{full}</p>
                    <dl className="sh-id-facts sh-id-facts-2">
                      <div><dt>{t('idc.grade')}</dt><dd className="sh-num">{card.grade ?? '-'}</dd></div>
                      <div><dt>{t('idc.class')}</dt><dd>{card.class ?? '-'}</dd></div>
                    </dl>
                  </div>
                </div>
                <p className="sh-id-nocode" data-no-code="">
                  <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
                  <span>{t('idc2.noCode')}</span>
                </p>
              </article>
              <ReportLost key={card.student_id} studentId={card.student_id} name={card.first_name}
                reportedAt={card.lost_report?.reported_at ?? null} onDone={cards.reload} />
              <HowItWorks id="idcard-parent-how">
                <p>{t('idc2.parentHow1')}</p>
                <p className="mt-2">{t('idc2.parentHow2')}</p>
                <p className="mt-2">{t('idc2.parentHow3')}</p>
              </HowItWorks>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}

/** "Report card lost": a confirm step, then a receipt with the date and time the office was told. */
function ReportLost({ studentId, name, reportedAt, onDone }: { studentId: string; name: string; reportedAt: string | null; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [where, setWhere] = useState('');
  const [receipt, setReceipt] = useState<{ at: string; already: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function send() {
    setBusy(true);
    setProblem(null);
    const { data, error } = await supabase.rpc('report_id_card_lost', { p_student: studentId, p_note: where.trim() || null });
    setBusy(false);
    setOpen(false);
    if (error) { setProblem(friendlyError(error)); return; }
    const r = data as { reported_at: string; already: boolean };
    setReceipt({ at: r.reported_at, already: r.already });
    onDone?.();
  }
  if (receipt) {
    return (
      <div data-lost-receipt="">
        <Alert tone="success" title={t('idc2.receiptTitle')}>
          {receipt.already
            ? t('idc2.already', { date: formatDay(receipt.at) })
            : t('idc2.receipt', { date: formatDay(receipt.at), time: formatTime(receipt.at), name })}
        </Alert>
      </div>
    );
  }
  if (reportedAt) {
    return <p className="sh-id-lost text-caption" data-lost-reported="">{t('idc2.lostOn', { date: formatDay(reportedAt) })}</p>;
  }
  return (
    <>
      <Button variant="secondary" full icon={TriangleAlert} onClick={() => setOpen(true)} data-report-lost="">{t('idc2.reportLost')}</Button>
      {problem && <Alert tone="error" title={t('kids.notDone')}>{problem}</Alert>}
      <Dialog open={open} title={t('idc2.confirmTitle', { name })} onClose={() => setOpen(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t('idc2.cancel')}</Button>
            <Button busy={busy} onClick={() => void send()} data-confirm-lost="">{t('idc2.confirm')}</Button>
          </>
        }>
        <div className="space-y-3">
          <p>{t('idc2.confirmBody', { name })}</p>
          <TextField label={t('idc2.confirmNote')} value={where} maxLength={300} onChange={(e) => setWhere(e.currentTarget.value)} />
        </div>
      </Dialog>
    </>
  );
}
