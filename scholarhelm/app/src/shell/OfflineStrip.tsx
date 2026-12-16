// Shown at the top whenever the phone has no signal.
import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { t } from '../lib/i18n';

export function useOnline(): boolean {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export function OfflineStrip() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-warn-50 px-4 py-2 text-caption font-semibold text-ink">
      <WifiOff aria-hidden="true" className="size-4" />
      {t('sOfflineStrip.youReOfflineSome')}
    </div>
  );
}
