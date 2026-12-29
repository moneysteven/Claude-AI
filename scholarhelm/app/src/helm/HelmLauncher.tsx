// @Helm (29 December 2026): the small floating glass "@Helm" button on every main screen, and
// "@Helm" typed in any notes or message box. Both open the @Helm sheet, which loads only when
// first opened, so no screen opens any slower. Mounted beside the frame in App.tsx.
//
// The button shows only when the server says @Helm is open to this person here (helm_status):
// not for an under-13 student, not when the school admin has switched it off for the school or
// the role, and not for a real school until the attorney has approved real data.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { t } from '../lib/i18n';
import { navFor } from '../lib/nav';
import { whenScreenReady } from '../lib/ready';
import { useSchoolKind } from '../lib/schoolKind';
import { isTabRoot } from '../shell/zoomNav';
import { fillBox, hasMention, helmStatus, isHelmRole, onHelmOpen, openHelm, withoutMention, type HelmStatus, type OpenRequest } from './helm';

import './helm.css';

const HelmSheet = lazy(() => import('./HelmSheet'));

export function HelmLauncher() {
  const { active } = useAuth();
  const location = useLocation();
  const kind = useSchoolKind(active?.school?.id);
  const role = active && isHelmRole(active.role) ? active.role : null;
  const school = active?.school?.id ?? null;
  const [status, setStatus] = useState<HelmStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [origin, setOrigin] = useState<OpenRequest['origin']>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef(0);

  // Ask once per school and role, after the screen has its content.
  useEffect(() => {
    setStatus(null);
    if (!role || !school) return;
    let live = true;
    void whenScreenReady().then(() => helmStatus(school, role)).then((s) => { if (live) setStatus(s); });
    return () => { live = false; };
  }, [role, school]);

  const available = !!status?.available && !!role && !!school;

  useEffect(() => onHelmOpen((r) => {
    setOrigin(r.origin ?? null);
    setLoaded(true);
    setOpen(true);
  }), []);

  // "@Helm" typed in a notes or message box opens the sheet; the word is taken back out of the box.
  useEffect(() => {
    if (!available) return;
    const onInput = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|)$/.test(el.type)))) return;
      if (el.closest('[data-helm-sheet]') || !hasMention(el.value)) return;
      window.setTimeout(() => {
        fillBox(el, withoutMention(el.value));
        openHelm({ origin: el });
      }, 0);
    };
    document.addEventListener('input', onInput, true);
    return () => document.removeEventListener('input', onInput, true);
  }, [available]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  const say = (text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  if (!available || !active) return null;
  const tabs = navFor(active.role, kind).map((tab) => tab.to);
  const main = isTabRoot(location.pathname, tabs);
  return (
    <>
      {main && !open && (
        <button type="button" data-helm-button="" onClick={() => openHelm()} aria-label={t('helm.open')}
          className="sh-helm-fab sh-glass">
          <Sparkles aria-hidden="true" className="size-[18px]" strokeWidth={2} />
          <span>{t('helm.name')}</span>
        </button>
      )}
      {toast && <p role="status" className="sh-helm-toast sh-glass">{toast}</p>}
      {loaded && (
        <Suspense fallback={null}>
          <HelmSheet open={open} role={role!} school={school!} origin={origin} status={status!}
            onStatus={(remaining) => setStatus((s) => (s ? { ...s, remaining } : s))}
            onPlaced={() => say(t('helm.draftPlaced'))}
            onClose={() => { setOpen(false); setOrigin(null); }} />
        </Suspense>
      )}
    </>
  );
}
