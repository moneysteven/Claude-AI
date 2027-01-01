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
// Stage 4 (owner's "Helm AI living character" prompt, Friday 1 January 2027): the pill is now Helm, the
// living character, in a round 44 pt button (the character is drawn at 40 pt on small phones; the tap
// target stays 44 pt). VoiceOver: "Helm AI assistant". Tap: a squash-and-bounce "boing", then Helm AI
// opens in immersive mode. Long-press, right-click or the menu key: it leans in and the quick actions
// pop out (New chat, Voice mode, Morning brief, Customise). A small dot shows when a brief, reminder or
// watch is waiting (Needs you), and the first open of the day gets a little wave.
//
// The button shows only when the server says Helm AI is open to this person here (helm_status):
// not for an under-13 student, not when the school admin has switched it off for the school or
// the role, and not for a real school until the attorney has approved real data.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { t } from '../lib/i18n';
import { navFor } from '../lib/nav';
import { prefersReducedMotion } from '../lib/prefs';
import { whenScreenReady } from '../lib/ready';
import { useSchoolKind } from '../lib/schoolKind';
import { supabase } from '../lib/supabase';
import { isTabRoot } from '../shell/zoomNav';
import { fillBox, hasMention, helmStatus, isHelmRole, onHelmOpen, openHelm, withoutMention, type HelmStatus, type OpenRequest } from './helm';
import { HelmCharacter } from './character/HelmCharacter';
import { helmClearNeeds, helmReact } from './character/bus';
import type { HelmEngine } from './character/engine';
import { getLook, loadLook, onLook, type Look } from './character/look';
import { QuickActions } from './QuickActions';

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
  // Stage 4: how the opening went (New chat, Voice mode), the look, and the quick actions menu.
  const [how, setHow] = useState<{ fresh?: boolean; voice?: boolean; n: number }>({ n: 0 });
  const [look, setLook] = useState<Look>(getLook);
  const [menu, setMenu] = useState(false);
  const engine = useRef<HelmEngine | null>(null);
  const btn = useRef<HTMLButtonElement | null>(null);
  const navigate = useNavigate();
  const small = useSmallPhone();
  useEffect(() => onLook(() => setLook(getLook())), []);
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
    setHow((h) => ({ fresh: r.fresh, voice: r.voice, n: h.n + 1 }));
    setLoaded(true);
    setOpen(true);
    setMenu(false);
    helmClearNeeds();
  }), []);

  // Stage 4: this person's saved look (Customise), once Helm AI is available here.
  useEffect(() => { if (available && school) void loadLook(school); }, [available, school]);

  // Stage 4, Part 3: "Needs you": a morning brief, a reminder or a watch waiting (unread) gives a small dot;
  // the first open of the day gets a little wave with happy eyes.
  useEffect(() => {
    if (!available || !active) return;
    let live = true;
    const today = new Date().toISOString().slice(0, 10);
    let waved = false;
    try { waved = localStorage.getItem('sh.helm.waved') === today; } catch { /* storage off */ }
    const timer = window.setTimeout(() => {
      if (!live) return;
      if (!waved) { helmReact('wave'); try { localStorage.setItem('sh.helm.waved', today); } catch { /* storage off */ } }
    }, 900);
    void supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null).in('kind', ['helm_brief', 'helm_reminder', 'helm_watch'])
      .then(({ count }) => { if (live && (count ?? 0) > 0) window.setTimeout(() => live && helmReact('needs'), 2_400); });
    return () => { live = false; window.clearTimeout(timer); };
  }, [available, active?.membership_id, school]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Tap: the boing, then open. Long-press (half a second), right-click or the menu key: the quick actions.
  const press = useRef<{ timer: number; long: boolean } | null>(null);
  function tap() {
    if (press.current?.long) { press.current = null; return; }
    helmReact('boing');
    if (prefersReducedMotion()) openHelm();
    else window.setTimeout(() => openHelm(), 220);
  }
  function showMenu() {
    helmReact('lean');
    setMenu(true);
  }

  if (!available || !active) return null;
  const tabs = navFor(active.role, kind).map((tab) => tab.to);
  const main = isTabRoot(location.pathname, tabs);
  const name = active.school?.name ?? '';
  return (
    <>
      {main && !open && slot && createPortal(
        <button type="button" ref={btn} data-helm-button="" data-helm-place={slot.dataset.helmSlot} onClick={tap} aria-label={t('s4.button')}
          aria-haspopup="menu" aria-expanded={menu}
          onPointerDown={(e) => {
            if (e.button > 0) return;
            const p = { timer: 0, long: false };
            p.timer = window.setTimeout(() => { p.long = true; showMenu(); }, 500);
            press.current = p;
          }}
          onPointerUp={() => { if (press.current) window.clearTimeout(press.current.timer); }}
          onPointerLeave={() => { if (press.current && !press.current.long) { window.clearTimeout(press.current.timer); press.current = null; } }}
          onContextMenu={(e) => { e.preventDefault(); if (press.current) window.clearTimeout(press.current.timer); press.current = { timer: 0, long: true }; showMenu(); }}
          onKeyDown={(e) => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); showMenu(); } }}
          className="sh-helm-pill sh-helm-avatar sh-glass">
          <HelmCharacter size={small ? 40 : 44} look={look} name={look.nickname || name} engineRef={engine} />
          <span className="sh-helm-word sr-only">{t('helm.name')}</span>
        </button>,
        slot,
      )}
      {menu && btn.current && (
        <QuickActions anchor={btn.current} role={role!} onClose={() => setMenu(false)}
          onPick={(what) => {
            setMenu(false);
            if (what === 'new') openHelm({ fresh: true });
            else if (what === 'voice') openHelm({ voice: true });
            else if (what === 'brief') openHelm({ ask: t('s3.q.brief') });
            else navigate('/settings/helm-customise');
          }} />
      )}
      {toast && <p role="status" className="sh-helm-toast sh-glass">{toast}</p>}
      {loaded && (
        <Suspense fallback={null}>
          <HelmSheet open={open} role={role!} school={school!} schoolName={active.school?.name ?? ''} origin={origin} status={status!} first={first} how={how} look={look}
            onStatus={(remaining) => setStatus((s) => (s ? { ...s, remaining } : s))}
            onPlaced={() => say(t('helm.draftPlaced'))}
            onClose={() => { setOpen(false); setOrigin(null); }} />
        </Suspense>
      )}
    </>
  );
}

/** Small phones (320 to 360 pt wide): the character is drawn at 40 pt, inside the same 44 pt target. */
function useSmallPhone(): boolean {
  const q = '(max-width: 360px)';
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const on = () => setSmall(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return small;
}
