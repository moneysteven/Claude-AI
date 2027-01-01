// "Demo data - not real" label, shown on every screen until the owner
// turns on live mode in the database. The app never turns it on.
// Step 2b: a small pill centred under the top bar (direction B and C).
// Checkpoint 3: on the parent's Home (no top bar) it is a small quiet pill under the header pills.
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AppStatus } from '../lib/types';
import { t } from '../lib/i18n';
import { isLive } from '../lib/demoMode';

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
  // Signed in, the account details already carry it, so no extra request.
  const fromCtx = useContext(AppStatusContext);
  const [status, setStatus] = useState<AppStatus | null>(cached);
  useEffect(() => {
    if (cached || fromCtx) return;
    let live = true;
    void loadAppStatus().then((s) => {
      if (live && s) setStatus(s);
    });
    return () => {
      live = false;
    };
  }, [fromCtx]);
  return fromCtx ?? status;
}

/** The app status from the signed-in account details (set by the shell). */
export const AppStatusContext = createContext<AppStatus | null>(null);

export function DemoBanner() {
  const status = useAppStatus();
  // Until we know, assume demo: it is safer to show the warning than to hide it.
  // Checkpoint 4: live only when the build (DEMO_MODE) and the database both say live.
  if (isLive(status)) return null;
  return (
    <div className="sh-demo-wrap relative z-40 flex justify-center pb-4 pt-1 lg:pt-4">
      <span data-demo-pill="" className="rounded-full bg-gold px-2 py-[3px] text-caption font-semibold text-gold-ink" role="note">
        {status?.banner ?? t('demo.label')}
      </span>
    </div>
  );
}
