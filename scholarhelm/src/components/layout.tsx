/**
 * Layout: the device container, the scrolling screen, the floating tab bar,
 * the bottom sheet and the phone-preview chrome used on the design page.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { Icon, type IconName } from './Icon';
import { cx } from './ui';
import { haptic } from '../lib/haptics';
import { useInPreview, useUid } from '../lib/preview';
import { go } from '../lib/notify';

/* ------------------------------------------------------------------ */
/* Device and screen                                                    */
/* ------------------------------------------------------------------ */

export function Device({ preview, chrome, children, label }: { preview?: boolean; chrome?: boolean; children: ComponentChildren; label?: string }) {
  return (
    <div class={cx('sh-device', preview && 'sh-device--preview')} aria-label={label} role={label ? 'region' : undefined}>
      {children}
      {chrome && <PreviewChrome />}
    </div>
  );
}

export function Screen({
  children,
  tabs = true,
  wide,
  fill,
  footer,
  backdrop,
  mainId = 'main',
}: {
  children: ComponentChildren;
  /** A decorative layer behind the whole screen (Sign In only). */
  backdrop?: ComponentChildren;
  tabs?: boolean;
  wide?: boolean;
  /** Stretch the content to the screen height (sign-in, driver). */
  fill?: boolean;
  /** The screen ends in a sticky footer that clears the tab bar itself. */
  footer?: boolean;
  mainId?: string;
}) {
  const preview = useInPreview();
  const cls = cx('sh-screen', 'sh-screen-in', !tabs && 'sh-screen--no-tabs', wide && 'sh-screen--wide', fill && 'sh-screen--fill', footer && 'sh-screen--footer');
  return (
    <div class={cx('sh-scroll', backdrop != null && 'sh-scroll--backdrop')}>
      {backdrop}
      {preview ? (
        <div class={cls}>{children}</div>
      ) : (
        <main id={mainId} class={cls} tabIndex={-1}>
          {children}
        </main>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tab bar                                                              */
/* ------------------------------------------------------------------ */

export type Tab = { id: string; label: string; icon: IconName; href?: string };

/** Hides the tab bar while the on-screen keyboard is open. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const check = () => setOpen(vv.height < window.innerHeight * 0.75);
    vv.addEventListener('resize', check);
    return () => vv.removeEventListener('resize', check);
  }, []);
  return open;
}

export function TabBar({
  tabs,
  selected,
  onSelect,
}: {
  tabs: Tab[];
  selected: string;
  onSelect?: (id: string) => void;
}) {
  const preview = useInPreview();
  const keyboardOpen = useKeyboardOpen();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const select = (i: number, focus = false) => {
    const tab = tabs[i]!;
    if (tab.id !== selected) haptic('light');
    onSelect?.(tab.id);
    // Inside the design page the tabs only show their pressed state; they never navigate away.
    if (tab.href && !preview) go(tab.href);
    if (focus) refs.current[i]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === selected);
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    select(next, true);
  };
  const bar = (
      <div class="sh-tabbar" role="tablist" aria-label="Sections" data-hidden={keyboardOpen ? 'true' : 'false'} onKeyDown={onKeyDown}>
        {tabs.map((t, i) => {
          const isSel = t.id === selected;
          return (
            <button
              type="button"
              role="tab"
              ref={(el) => {
                refs.current[i] = el;
              }}
              class="sh-tab"
              aria-selected={isSel}
              tabIndex={isSel ? 0 : -1}
              onClick={() => select(i)}
            >
              <span class="sh-tab__icon">
                <Icon name={t.icon} size="tab" />
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
  );
  return preview ? bar : <nav aria-label="Main">{bar}</nav>;
}

export const PARENT_TABS: Tab[] = [
  { id: 'today', label: 'Today', icon: 'today', href: '#/s/parent-today' },
  { id: 'children', label: 'Children', icon: 'people', href: '#/s/parent-children' },
  { id: 'bus', label: 'Bus', icon: 'bus', href: '#/s/parent-bus' },
  { id: 'messages', label: 'Messages', icon: 'messages', href: '#/s/parent-messages' },
  { id: 'more', label: 'More', icon: 'more', href: '#/s/parent-more' },
];

export const STUDENT_TABS: Tab[] = [
  { id: 'today', label: 'Today', icon: 'today', href: '#/s/student-today' },
  { id: 'timetable', label: 'Timetable', icon: 'calendar', href: '#/s/student-timetable' },
  { id: 'work', label: 'Work', icon: 'document', href: '#/s/student-work' },
  { id: 'grades', label: 'Grades', icon: 'marks', href: '#/s/student-grades' },
  { id: 'more', label: 'More', icon: 'more', href: '#/s/student-more' },
];

export const TEACHER_TABS: Tab[] = [
  { id: 'register', label: 'Register', icon: 'register', href: '#/s/teacher-register' },
  { id: 'classes', label: 'Classes', icon: 'calendar', href: '#/s/teacher-classes' },
  { id: 'marks', label: 'Marks', icon: 'marks', href: '#/s/teacher-marks' },
  { id: 'messages', label: 'Messages', icon: 'messages', href: '#/s/teacher-messages' },
  { id: 'more', label: 'More', icon: 'more', href: '#/s/teacher-more' },
];

export const ADMIN_TABS: Tab[] = [
  { id: 'today', label: 'Today', icon: 'today', href: '#/s/admin-today' },
  { id: 'people', label: 'People', icon: 'people', href: '#/s/admin-people' },
  { id: 'transport', label: 'Transport', icon: 'bus', href: '#/s/admin-transport' },
  { id: 'notices', label: 'Notices', icon: 'messages', href: '#/s/admin-notices' },
  { id: 'more', label: 'More', icon: 'more', href: '#/s/admin-more' },
];

/** Ministry viewer (Part 3 and 6.1): totals only. A proposal for the owner's approval. */
export const MINISTRY_TABS: Tab[] = [
  { id: 'overview', label: 'Overview', icon: 'today', href: '#/s/ministry-overview' },
  { id: 'attendance', label: 'Attendance', icon: 'trend', href: '#/s/ministry-attendance' },
  { id: 'transport', label: 'Transport', icon: 'bus', href: '#/s/ministry-transport' },
  { id: 'safety', label: 'Safety', icon: 'privacy', href: '#/s/ministry-safety' },
  { id: 'reports', label: 'Reports', icon: 'document', href: '#/s/ministry-reports' },
];

/* ------------------------------------------------------------------ */
/* Bottom sheet: radius 28, grabber, drag to dismiss, dimmed backdrop   */
/* ------------------------------------------------------------------ */

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ComponentChildren }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; dy: number; t: number } | null>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useUid('sheet-title');
  // The sheet is drawn at the phone frame (.sh-device), so a sheet opened from inside
  // a screen still covers the whole phone, tab bar included.
  const anchor = useRef<HTMLSpanElement>(null);
  const [host, setHost] = useState<Element | null>(null);
  useLayoutEffect(() => setHost(anchor.current?.closest('.sh-device') ?? null), []);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const sheet = sheetRef.current;
    const focusable = () =>
      Array.from(sheet?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter(
        (el) => !el.hasAttribute('disabled'),
      );
    requestAnimationFrame(() => (sheet?.querySelector<HTMLElement>('h2') ?? focusable()[0])?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab') {
        const els = focusable();
        if (!els.length) return;
        const first = els[0]!;
        const last = els[els.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);

  const marker = <span ref={anchor} hidden />;
  if (!open) return marker;

  const onPointerDown = (e: PointerEvent) => {
    drag.current = { startY: e.clientY, dy: 0, t: performance.now() };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!drag.current || !sheetRef.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.startY);
    sheetRef.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !sheetRef.current) return;
    const velocity = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > sheetRef.current.offsetHeight * 0.3 || velocity > 0.6) onClose();
    else sheetRef.current.style.transform = '';
  };

  const layer = (
    <div class="sh-sheet-layer">
      <div class="sh-scrim" onClick={onClose} aria-hidden="true" />
      <div class="sh-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={sheetRef}>
        <button
          type="button"
          class="sh-grabber"
          aria-label="Close"
          onClick={onClose}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        <h2 class="t-title sh-sheet__title" id={titleId} tabIndex={-1}>
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
  return (
    <>
      {marker}
      {host ? createPortal(layer, host) : layer}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Phone preview chrome (design page and screenshots only)              */
/* ------------------------------------------------------------------ */

/** A drawn iPhone status bar and home indicator, so screens can sit beside the mockups. Not part of the real app. */
export function PreviewChrome() {
  return (
    <>
      <div class="sh-statusbar" aria-hidden="true">
        <span>9:41</span>
        <svg width="72" height="14" viewBox="0 0 72 14" fill="currentColor">
          <rect x="0" y="9" width="3.2" height="4" rx="1" />
          <rect x="4.8" y="6.5" width="3.2" height="6.5" rx="1" />
          <rect x="9.6" y="4" width="3.2" height="9" rx="1" />
          <rect x="14.4" y="1.5" width="3.2" height="11.5" rx="1" />
          <path d="M29.5 3.2a9.8 9.8 0 0 1 7 2.9l1.3-1.3a11.7 11.7 0 0 0-16.6 0l1.3 1.3a9.8 9.8 0 0 1 7-2.9Zm0 3.6a6.2 6.2 0 0 1 4.4 1.8l1.3-1.3a8 8 0 0 0-11.4 0l1.3 1.3a6.2 6.2 0 0 1 4.4-1.8Zm0 3.6c.7 0 1.3.3 1.8.7l-1.8 1.9-1.8-1.9c.5-.4 1.1-.7 1.8-.7Z" />
          <rect x="45" y="1.5" width="23" height="11" rx="3.2" fill="none" stroke="currentColor" stroke-opacity=".4" />
          <rect x="47" y="3.5" width="19" height="7" rx="1.8" />
          <rect x="69" y="5" width="1.6" height="4" rx=".8" fill-opacity=".4" />
        </svg>
      </div>
      <div class="sh-home-indicator" aria-hidden="true" />
    </>
  );
}
