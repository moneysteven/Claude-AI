// "Demo data - not real" banner, shown on every screen until the owner
// turns on live mode in the database. The app never turns it on.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AppStatus } from '../lib/types';

let cached: AppStatus | null = null;

export function useAppStatus(): AppStatus | null {
  const [status, setStatus] = useState<AppStatus | null>(cached);
  useEffect(() => {
    if (cached) return;
    supabase.rpc('app_status').then(({ data }) => {
      if (data) {
        cached = data as AppStatus;
        setStatus(cached);
      }
    });
  }, []);
  return status;
}

export function DemoBanner() {
  const status = useAppStatus();
  // Until we know, assume demo: it is safer to show the warning than to hide it.
  if (status?.live_mode) return null;
  return (
    <div className="bg-gold px-4 py-1.5 text-center text-caption font-semibold text-black" role="note">
      {status?.banner ?? 'Demo data - not real'}
    </div>
  );
}
