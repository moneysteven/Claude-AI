// The phone tab bar (at most 5 tabs), Checkpoint 2 of the owner's final
// locked design prompt: a floating Liquid Glass pill above the home
// indicator, thin outline icons over small labels, the selected tab emerald
// and bold, the others grey. Computers use the side bar.
//
// Friday 1 January 2027 (owner: "smooth iOS gliding, no glitch, only 60 fps"):
// one glass capsule glides from tab to tab, as on iPhone. It moves with
// transform only, so the phone's graphics chip runs it even while the next
// screen is being drawn. It starts moving the moment a finger lands (before
// the tap finishes and the new screen begins), and the finger can slide it
// along the bar: tabs it passes tick, letting go opens the one under it.
// Reduce Motion: the capsule jumps. A light haptic on each change.
import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import type { NavItem } from '../lib/nav';
import { t } from '../lib/i18n';
import { tap } from '../lib/haptics';

const PAD = 6; // the dock's side padding, as in styles.css (.sh-tabbar.sh-dock)

export function TabBar({ tabs, activeIndex }: { tabs: NavItem[]; activeIndex: number }) {
  const navigate = useNavigate();
  const bar = useRef<HTMLUListElement>(null);
  const glide = useRef<HTMLSpanElement>(null);
  // The tab the capsule is heading for: set on touch, cleared once the route catches up.
  const [pending, setPending] = useState<number | null>(null);
  const drag = useRef<{ id: number; x0: number; moved: boolean; over: number; swallow: boolean } | null>(null);
  useEffect(() => { setPending(null); }, [activeIndex]);
  const shown = pending ?? activeIndex;

  const geometry = () => {
    const r = bar.current!.getBoundingClientRect();
    return { left: r.left + PAD, w: (r.width - PAD * 2) / tabs.length };
  };
  const onPointerDown = (e: React.PointerEvent<HTMLUListElement>) => {
    if (e.button !== 0) return;
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-tab-index]');
    const i = a ? Number(a.dataset.tabIndex) : shown;
    drag.current = { id: e.pointerId, x0: e.clientX, moved: false, over: i, swallow: false };
    if (i !== shown) setPending(i); // glide now, before the tap ends and the next screen starts drawing
  };
  const onPointerMove = (e: React.PointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved && Math.abs(e.clientX - d.x0) < 8) return;
    const g = geometry();
    if (!d.moved) { d.moved = true; bar.current!.setPointerCapture?.(e.pointerId); bar.current!.dataset.dragging = ''; }
    const x = Math.max(0, Math.min((tabs.length - 1) * g.w, e.clientX - g.left - g.w / 2));
    glide.current!.style.transform = `translate3d(${x.toFixed(1)}px,0,0) scale(1.08,1.12)`;
    const over = Math.max(0, Math.min(tabs.length - 1, Math.round(x / g.w)));
    if (over !== d.over) { d.over = over; setPending(over); void tap('tab'); }
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLUListElement>, cancel: boolean) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.moved) { if (cancel) setPending(null); return; } // a plain tap: the link's own click opens it
    delete bar.current!.dataset.dragging;
    glide.current!.style.transform = '';
    swallowClick.current = true;
    if (cancel) { setPending(null); return; }
    setPending(d.over);
    if (d.over !== activeIndex) navigate(tabs[d.over]!.to);
  };
  const swallowClick = useRef(false);

  return (
    <nav aria-label={t('shell.mainNav')} className="sh-dock-wrap fixed inset-x-0 bottom-0 z-30 lg:hidden">
      <ul
        ref={bar}
        className="sh-tabbar sh-dock sh-glass relative mx-auto flex"
        style={{ '--n': tabs.length, '--i': Math.max(0, shown) } as React.CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerEnd(e, false)}
        onPointerCancel={(e) => onPointerEnd(e, true)}
        onClickCapture={(e) => { if (swallowClick.current) { swallowClick.current = false; e.preventDefault(); e.stopPropagation(); } }}
      >
        <span ref={glide} aria-hidden="true" className="sh-dock-glide" data-hidden={shown < 0 ? '' : undefined} />
        {tabs.map((tab, i) => {
          const on = i === activeIndex;
          const lit = i === shown;
          return (
            <li key={tab.to} className="relative min-w-0 flex-1">
              <NavLink
                to={tab.to}
                data-tab-index={i}
                aria-current={on ? 'page' : undefined}
                onClick={() => { if (!on) void tap('tab'); }}
                className={`sh-dock-tab flex min-h-[56px] flex-col items-center justify-center gap-[3px] text-footnote no-underline hover:no-underline ${
                  lit ? 'font-semibold text-accent' : 'font-medium text-ink-600'
                }`}
              >
                <span aria-hidden="true" className="sh-tab-icon">
                  <tab.icon className="size-[24px]" strokeWidth={1.75} />
                </span>
                <span className="max-w-full truncate px-0.5 text-center">{tab.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
