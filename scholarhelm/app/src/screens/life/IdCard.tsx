// Stage 2, Checkpoint 3 (Friday 1 January 2027): the student's digital ID card. The school crest, the
// student's name, grade and class, the school's student number, and the student's permanent parent code
// (SH-XXXX-XXXX-XX) as a QR, the same QR as My Parent Code on Me. No photo: the card shows initials
// (no real photos of real children). Only the student sees it, because only the student can read
// their own code.
import { ShieldCheck } from 'lucide-react';
import { EmptyState, HowItWorks, Loadable, PageHeader } from '../../design';
import { Avatar } from '../../design/Avatar';
import { Crest } from '../../design/bold';
import { useAuth } from '../../auth/AuthProvider';
import { useRpc } from '../../lib/useRpc';
import { t } from '../../lib/i18n';
import { QrImage } from '../children/ParentCodeCard';
import { kidName, useFamilyKids } from './familyKids';

interface MyCode { student_id: string; first_name: string; code: string }

export default function IdCard() {
  const { active } = useAuth();
  const kids = useFamilyKids();
  const code = useRpc<MyCode>('student_parent_code');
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
                    <div className="sh-id-qr">
                      <QrImage text={c.code} label={t('qr.qrLabel', { code: c.code })} />
                      <p className="sh-id-code sh-num" data-id-code="">{c.code}</p>
                    </div>
                  )}
                </Loadable>
              </article>
              <p className="flex items-start gap-2 text-caption text-ink-600">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{t('idc.private')}</span>
              </p>
              <HowItWorks id="idcard-how">
                <p>{t('idc.how1')}</p>
                <p className="mt-2">{t('idc.how2')}</p>
              </HowItWorks>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}
