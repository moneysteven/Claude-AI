// Signs the person out after the school's chosen minutes without use.
// One minute before, it asks "Still there?".
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog } from '../design';
import { useAuth } from '../auth/AuthProvider';
import { idleState, lastActivity, markActivity } from '../lib/idle';

const DEFAULT_MINUTES: Record<string, number> = {
  school_admin: 15, ministry_viewer: 15, teacher: 30, driver: 30, parent: 60 * 24, student: 60 * 24,
};

export function IdleWatcher() {
  const { active, signOut } = useAuth();
  const minutes = active?.settings?.timeout_minutes ?? DEFAULT_MINUTES[active?.role ?? 'student'] ?? 30;
  const started = useRef(Date.now());
  const [warning, setWarning] = useState(false);
  const [seconds, setSeconds] = useState(60);

  useEffect(() => {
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
  }, [minutes, signOut]);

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
