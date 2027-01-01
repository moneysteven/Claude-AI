import { BrandMark, Card, PageHeader } from '../../design';
import { isLive } from '../../lib/demoMode';
import { useAppStatus } from '../../shell/DemoBanner';
import { t } from '../../lib/i18n';

export default function About() {
  const status = useAppStatus();
  return (
    <>
      <PageHeader title={t('sAbout.about')} />
      <Card>
        <div className="space-y-4">
          <BrandMark photo />
          <p>{t('sAbout.attendanceHomeworkMessagesAnd')}</p>
          <p>{t('sAbout.madeByStevenLewis')}</p>
          <p className="text-caption text-ink-600">{t('sAbout.version')} {import.meta.env.VITE_APP_VERSION ?? '0.4.0'} · {isLive(status) ? 'Live' : 'Demo mode: fake data only'}</p>
        </div>
      </Card>
    </>
  );
}
