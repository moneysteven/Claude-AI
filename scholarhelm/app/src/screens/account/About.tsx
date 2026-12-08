import { BrandMark, Card, PageHeader } from '../../design/v2';
import { useAppStatus } from '../../shell/DemoBanner';

export default function About() {
  const status = useAppStatus();
  return (
    <>
      <PageHeader title="About" />
      <Card>
        <div className="space-y-4">
          <BrandMark />
          <p>Attendance, homework, messages and bus safety for Jamaican schools.</p>
          <p>Made by Steven Lewis, Steven Scale Solutions.</p>
          <p className="text-sec text-fg-2">Version {import.meta.env.VITE_APP_VERSION ?? '0.4.0'} · {status?.live_mode ? 'Live' : 'Demo mode: fake data only'}</p>
        </div>
      </Card>
    </>
  );
}
