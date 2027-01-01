// Helm AI (29 December 2026): the small glass "Helm AI" button on every main screen, and
// "@Helm" typed in any notes or message box. Both open the Helm AI sheet, which loads only when
// first opened, so no screen opens any slower. Mounted beside the frame in App.tsx.
//
// Stage 1 Checkpoint 1 (owner's all-in-one prompt, 31 December 2026): the button is no longer
// floating over the screen. It is a compact frosted pill in the top bar ([data-helm-slot="bar"],
// AppShell.tsx), next to the bell, so it never covers a grade word, a quick action, a chevron or
// the map's credits. On the full-screen Map on phones (no top bar there) it docks as a round glass
// button with the map's own buttons ([data-helm-slot="map"], LiveMap.tsx).
//
// The button shows only when the server says Helm AI is open to this person here (helm_status):
// not for an under-13 student, not when the school admin has switched it off for the school or
// the role, and not for a real school until the attorney has approved real data.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  const [first, setFirst] = useState<{ text: string; n: number } | null>(null);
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
    if (r.ask) setFirst((f) => ({ text: r.ask!, n: (f?.n ?? 0) + 1 }));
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

  // Stage 3, Part 8: the morning brief notification opens /today?helm=brief: open Helm AI and ask for it.
  // The wish is kept until Helm AI is available, so a screen that tidies its address first does not lose it.
  const wantBrief = useRef(false);
  if (new URLSearchParams(location.search).get('helm') === 'brief') wantBrief.current = true;
  useEffect(() => {
    if (!available || !wantBrief.current) return;
    wantBrief.current = false;
    openHelm({ ask: t('s3.q.brief') });
  }, [available, location.search]);

  // Where the button sits: the top bar's slot; on the family Home (its own top pills, no bar) the
  // slot between those pills; on the full-screen map (no top bar on phones) the map's slot; on a screen
  // with no top bar at all (the parent's Progress on phones) the top right of the page. Followed as screens change.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!available) { setSlot(null); return; }
    let raf = 0;
    const pick = () => {
      raf = 0;
      const shown = (el: Element | null) => !!el && el.isConnected && (el.parentElement?.getClientRects().length ?? 0) > 0;
      const map = document.querySelector<HTMLElement>('[data-helm-slot="map"]');
      const bar = document.querySelector<HTMLElement>('[data-helm-slot="bar"]');
      const home = document.querySelector<HTMLElement>('[data-helm-slot="home"]');
      const page = document.querySelector<HTMLElement>('[data-helm-slot="page"]');
      const next = shown(bar) ? bar : shown(home) ? home : shown(map) ? map : shown(page) ? page : null;
      setSlot((cur) => (cur === next ? cur : next));
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(pick); };
    pick();
    const watch = new MutationObserver(soon);
    watch.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', soon);
    return () => { watch.disconnect(); window.removeEventListener('resize', soon); if (raf) cancelAnimationFrame(raf); };
  }, [available, location.pathname]);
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
      {main && !open && slot && createPortal(
        <button type="button" data-helm-button="" data-helm-place={slot.dataset.helmSlot} onClick={() => openHelm()} aria-label={t('helm.open')}
          className="sh-helm-pill sh-glass">
          <Sparkles aria-hidden="true" className="size-[18px]" strokeWidth={2} />
          <span className="sh-helm-word">{t('helm.name')}</span>
        </button>,
        slot,
      )}
      {toast && <p role="status" className="sh-helm-toast sh-glass">{toast}</p>}
      {loaded && (
        <Suspense fallback={null}>
          <HelmSheet open={open} role={role!} school={school!} schoolName={active.school?.name ?? ''} origin={origin} status={status!} first={first}
            onStatus={(remaining) => setStatus((s) => (s ? { ...s, remaining } : s))}
            onPlaced={() => say(t('helm.draftPlaced'))}
            onClose={() => { setOpen(false); setOrigin(null); }} />
        </Suspense>
      )}
    </>
  );
}
