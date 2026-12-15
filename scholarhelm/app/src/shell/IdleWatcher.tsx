// Signs the person out after the school's chosen minutes without use.
// One minute before, it asks "Still there?".
// Owner decision: admins 15 minutes, teachers and drivers 30, students
// 24 hours, families 7 days. A driver is never signed out while their
// route is running. The server is asked; with no signal, the driver
// stays signed in (a driver mid-route must never lose the roster).
import { supabase } from '../lib/supabase';
import { isNetworkError } from '../lib/offlineCache';
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { awayAtStart, idleState, lastActivity, markActivity } from '../lib/idle';
import { lastProofAt } from '../lib/reauth';

const DEFAULT_MINUTES: Record<string, number> = {
  school_admin: 15, ministry_viewer: 15, teacher: 30, driver: 30, parent: 60 * 24, student: 60 * 24,
};

export function IdleWatcher() {
  const { active, signOut, session } = useAuth();
  const minutes = active?.settings?.timeout_minutes ?? DEFAULT_MINUTES[active?.role ?? 'student'] ?? 30;
  const started = useRef(Date.now());
  const [warning, setWarning] = useState(false);
  const [seconds, setSeconds] = useState(60);
  const isDriver = active?.role === 'driver';
  const onRoute = useRef<{ at: number; value: boolean; asking: boolean }>({ at: 0, value: false, asking: false });

  useEffect(() => {
    // Opened again after longer than the limit (families: 7 days)? Signed out
    // straight away. Supabase's own inactivity limit is a paid feature, so the
    // app enforces it (docs/THREAT-MODEL.md).
    if (!isDriver && awayAtStart(minutes * 60_000, lastProofAt(session?.access_token))) {
      void signOut('idle');
      return;
    }
    markActivity();
    let last = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - last > 5000) {
        last = now;
        markActivity(now);
      }
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      const s = idleState(lastActivity(started.current), Date.now(), minutes);
      if (isDriver && (s.warning || s.expired)) {
        const r = onRoute.current;
        if (r.value) {
          // On route: count it as activity, so the driver is never interrupted.
          markActivity();
          setWarning(false);
          if (Date.now() - r.at > 60_000) r.at = 0; // re-check at most once a minute
          if (r.at) return;
        }
        if (!r.asking && Date.now() - r.at > 60_000) {
          r.asking = true;
          void supabase.rpc('driver_on_route').then(({ data, error }) => {
            r.asking = false;
            r.at = Date.now();
            if (!error) r.value = data === true;
            else if (isNetworkError(error.message)) r.value = true;
          }, () => {
            r.asking = false;
            r.at = Date.now();
            r.value = true; // no signal: keep the driver signed in
          });
          return;
        }
        if (r.asking) return;
      }
      if (s.expired) {
        void signOut('idle');
        return;
      }
      setWarning(s.warning);
      setSeconds(Math.ceil(s.remainingMs / 1000));
    }, 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minutes, signOut, isDriver]);

  return (
    <Dialog
      open={warning}
      title="Still there?"
      onClose={() => markActivity()}
      actions={
        <>
          <Button variant="secondary" onClick={() => signOut('user')}>
            Sign out now
          </Button>
          <Button
            onClick={() => {
              markActivity();
              setWarning(false);
            }}
          >
            Stay signed in
          </Button>
        </>
      }
    >
      <p aria-live="assertive">
        To protect your information, you will be signed out in {seconds} second{seconds === 1 ? '' : 's'}.
      </p>
    </Dialog>
  );
}
