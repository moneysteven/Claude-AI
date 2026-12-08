// Shown at the top whenever the phone has no signal.
import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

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
    <div role="status" className="flex items-center justify-center gap-2 border-b border-rule bg-warning-bg px-4 py-1 text-center text-sec text-warning">
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      <span><span className="font-semibold">You're offline.</span> Some things will not load until the signal is back.</span>
    </div>
  );
}
