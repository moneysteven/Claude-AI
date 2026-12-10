// The phone tab bar: frosted glass with a lens on the open tab. You can tap
// a tab, or press the bar and drag: the lens follows your finger, the icons
// under it grow and lift, and (in Chrome) what is under the lens bends like
// looking through glass. Let go and it springs to the nearest tab.
// Keyboard and screen readers still get plain links.
import { useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import type { NavItem } from '../lib/nav';

// A displacement map for the lens: red pushes sideways, green up and down,
// strongest near the rim, like the edge of a thick glass pill.
export const LENS_MAP = (() => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
<defs>
<linearGradient id="r" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#f00"/><stop offset=".25" stop-color="#800"/><stop offset=".75" stop-color="#800"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0f0"/><stop offset=".3" stop-color="#080"/><stop offset=".7" stop-color="#080"/><stop offset="1" stop-color="#000"/></linearGradient>
</defs>
<rect width="100" height="100" fill="#808080"/>
<rect width="100" height="100" fill="url(#r)" style="mix-blend-mode:screen"/>
<rect width="100" height="100" fill="url(#g)" style="mix-blend-mode:screen"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
})();

// Only Chromium can use an SVG filter as a backdrop filter.
export const CAN_REFRACT =
  typeof navigator !== 'undefined' &&
  /Chrome\//.test(navigator.userAgent) &&
  !/Edg\/|OPR\//.test(navigator.userAgent) &&
  typeof CSS !== 'undefined' &&
  CSS.supports('backdrop-filter', 'url(#a)');

const PAD = 4; // the bar's inner padding in px

interface Props {
  tabs: NavItem[];
  activeIndex: number;
}

export function GlassTabBar({ tabs, activeIndex }: Props) {
  const navigate = useNavigate();
  const barRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const drag = useRef<{ id: number; x0: number; moved: boolean; over: number; swallow: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  const n = tabs.length;
  const slot = width > 0 ? (width - PAD * 2) / n : 0;

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => setWidth(el.getBoundingClientRect().width);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Put the lens over a position (px from the bar's inner left edge, lens centre).
  function placeLens(centre: number) {
    const lens = lensRef.current;
    const bar = barRef.current;
    if (!lens || !bar || !slot) return;
    const lensW = slot * (drag.current?.moved ? 1.08 : 1);
    const min = lensW / 2;
    const max = width - PAD * 2 - lensW / 2;
    const c = Math.min(max, Math.max(min, centre));
    lens.style.width = `${lensW}px`;
    lens.style.transform = `translateX(${c - lensW / 2}px)`;
    // Icons near the lens grow and lift; the closer, the more.
    bar.querySelectorAll<HTMLElement>('.sh-tab-icon').forEach((icon, i) => {
      const d = Math.abs(slot * (i + 0.5) - c) / slot; // 0 = under the centre
      const k = Math.max(0, 1 - d * 1.25);
      icon.style.setProperty('--mag', drag.current?.moved ? String(1 + 0.38 * k) : '1');
      icon.style.setProperty('--lift', drag.current?.moved ? `${-6 * k}px` : '0px');
    });
  }

  function resetIcons() {
    barRef.current?.querySelectorAll<HTMLElement>('.sh-tab-icon').forEach((icon) => {
      icon.style.setProperty('--mag', '1');
      icon.style.setProperty('--lift', '0px');
    });
  }

  // When not dragging, the lens sits on the open tab.
  useLayoutEffect(() => {
    if (!drag.current) {
      const lens = lensRef.current;
      if (lens && slot) {
        lens.style.width = `${slot}px`;
        lens.style.transform = `translateX(${slot * activeIndex}px)`;
        lens.style.opacity = activeIndex >= 0 ? '1' : '0';
      }
    }
  }, [activeIndex, slot]);

  function xIn(e: React.PointerEvent) {
    const r = barRef.current!.getBoundingClientRect();
    return e.clientX - r.left - PAD;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { id: e.pointerId, x0: e.clientX, moved: false, over: activeIndex, swallow: false };
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !slot) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x0) < 6) return;
      d.moved = true;
      d.swallow = true;
      setDragging(true);
      try {
        barRef.current?.setPointerCapture(e.pointerId);
      } catch {
        /* capture is a nicety */
      }
      if (lensRef.current) lensRef.current.style.opacity = '1';
    }
    const x = xIn(e);
    placeLens(x);
    const over = Math.min(n - 1, Math.max(0, Math.floor(x / slot)));
    if (over !== d.over) {
      d.over = over;
      try {
        navigator.vibrate?.(8);
      } catch {
        /* not every phone can */
      }
    }
  }

  function endDrag(e: React.PointerEvent, cancelled: boolean) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
      const target = cancelled ? activeIndex : d.over;
      drag.current = { ...d, moved: false };
      resetIcons();
      setDragging(false);
      const lens = lensRef.current;
      if (lens && slot) {
        lens.style.width = `${slot}px`;
        lens.style.transform = `translateX(${slot * Math.max(0, target)}px)`;
      }
      if (!cancelled && target >= 0 && target !== activeIndex) navigate(tabs[target]!.to);
      // Keep the flag a moment so the click that follows a drag is ignored.
      window.setTimeout(() => {
        drag.current = null;
      }, 0);
    } else {
      drag.current = null;
    }
  }

  return (
    <nav
      ref={barRef}
      aria-label="Main"
      data-drag={dragging ? '' : undefined}
      data-refract={dragging && CAN_REFRACT ? '' : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
      onClickCapture={(e) => {
        if (drag.current?.swallow) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className="sh-tabbar fixed bottom-[calc(14px+env(safe-area-inset-bottom))] left-1/2 z-30 w-[min(520px,calc(100vw-24px))] -translate-x-1/2 rounded-full p-1 lg:hidden"
    >
      <div ref={lensRef} aria-hidden="true" className="sh-lens" />
      <ul className="relative flex">
        {tabs.map((t, i) => {
          const on = i === activeIndex;
          return (
            <li key={t.to} className="sh-tab-item flex-1">
              <NavLink
                to={t.to}
                draggable={false}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-footnote font-semibold no-underline hover:no-underline ${
                  on ? 'text-helm' : 'text-ink'
                }`}
              >
                <t.icon aria-hidden="true" className="sh-tab-icon size-6" />
                {t.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The glass filters every glass surface can use (Chrome only): the lens
 *  bends everything under it; the edge filter bends only near the rims, so
 *  content scrolling under the top bar and the tab bar curves at their edges. */
export function GlassFilters() {
  if (!CAN_REFRACT) return null;
  return (
    <svg aria-hidden="true" width="0" height="0" className="pointer-events-none absolute">
      <filter id="sh-lens-filter" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage href={LENS_MAP} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="18" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="sh-edge-filter" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage href={LENS_MAP} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="10" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
