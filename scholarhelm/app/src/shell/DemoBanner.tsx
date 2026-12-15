// "Demo data - not real" banner, shown on every screen until the owner
// turns on live mode in the database. The app never turns it on.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AppStatus } from '../lib/types';

let cached: AppStatus | null = null;
let pending: Promise<AppStatus | null> | null = null;

/** One request per page load, however many screens ask. */
function loadAppStatus(): Promise<AppStatus | null> {
  pending ??= Promise.resolve(supabase.rpc('app_status')).then(({ data }) => {
    if (data) cached = data as AppStatus;
    else pending = null; // try again next time
    return cached;
  }, () => {
    pending = null;
    return null;
  });
  return pending;
}

export function useAppStatus(): AppStatus | null {
  const [status, setStatus] = useState<AppStatus | null>(cached);
  useEffect(() => {
    if (cached) return;
    let live = true;
    void loadAppStatus().then((s) => {
      if (live && s) setStatus(s);
    });
    return () => {
      live = false;
    };
  }, []);
  return status;
}

export function DemoBanner() {
  const status = useAppStatus();
  // Until we know, assume demo: it is safer to show the warning than to hide it.
  if (status?.live_mode) return null;
  return (
    <div className="relative z-40 bg-gold px-4 py-1.5 text-center text-caption font-semibold text-on-gold" role="note">
      {status?.banner ?? 'Demo data - not real'}
    </div>
  );
}
