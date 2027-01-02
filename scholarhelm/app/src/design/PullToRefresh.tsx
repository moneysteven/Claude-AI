// Pull to refresh (master fix Checkpoint 3, Saturday 2 January 2027) on the main feeds: the family's Home,
// the teacher's Today and the admin's Today.
//
// On a touch screen, at the top of the page, pulling down brings a small glass circle out from under the top
// bar; its arrow turns as you pull. Past 64 px it says "Let go to refresh"; letting go spins it and every card
// on the screen loads again (refreshScreen in lib/useRpc.ts), then it slides back. Transform and opacity only,
// written straight to the element (no re-render per finger move), so it stays at 60 fps.
import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { refreshScreen } from '../lib/useRpc';
import { t } from '../lib/i18n';

const ARM = 64;
const MAX = 96;

export function PullToRefresh() {
  const el = useRef<HTMLDivElement | null>(null);
  const [label, setLabel] = useState<'' | 'pull' | 'release' | 'refreshing'>('');

  useEffect(() => {
    if (!window.matchMedia?.('(pointer: coarse)').matches) return;
    let y0 = -1;
    let x0 = 0;
    let dist = 0;
    let busy = false;
    let timer = 0;
    const node = () => el.current;
    const paint = (d: number) => {
      const n = node();
      if (!n) return;
      n.style.transform = `translate3d(-50%, ${Math.round(d - 48)}px, 0)`;
      n.style.opacity = String(Math.min(1, d / 40));
      n.style.setProperty('--pull-turn', `${Math.min(180, (d / ARM) * 180)}deg`);
    };
    const settle = () => {
      const n = node();
      if (!n) return;
      n.dataset.settling = '';
      paint(0);
      window.setTimeout(() => { if (node()) delete node()!.dataset.settling; }, 260);
    };
    const start = (e: TouchEvent) => {
      if (busy || e.touches.length !== 1 || window.scrollY > 0 || document.querySelector('dialog[open]')) { y0 = -1; return; }
      y0 = e.touches[0]!.clientY;
      x0 = e.touches[0]!.clientX;
      dist = 0;
    };
    const move = (e: TouchEvent) => {
      if (y0 < 0 || busy) return;
      const dy = e.touches[0]!.clientY - y0;
      const dx = Math.abs(e.touches[0]!.clientX - x0);
      if (dy <= 0 || window.scrollY > 0 || dx > dy) { if (dist) { dist = 0; settle(); setLabel(''); } return; }
      dist = Math.min(MAX, dy * 0.5);
      paint(dist);
      setLabel(dist >= ARM ? 'release' : 'pull');
    };
    const end = () => {
      if (y0 < 0 || busy) return;
      y0 = -1;
      if (dist < ARM) { dist = 0; settle(); setLabel(''); return; }
      busy = true;
      setLabel('refreshing');
      const n = node();
      if (n) { n.dataset.settling = ''; n.dataset.refreshing = ''; }
      paint(56);
      refreshScreen();
      timer = window.setTimeout(() => {
        busy = false;
        dist = 0;
        if (node()) delete node()!.dataset.refreshing;
        settle();
        setLabel('');
      }, 900);
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', end, { passive: true });
    window.addEventListener('touchcancel', end, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', end);
    };
  }, []);

  return (
    <div ref={el} className="sh-pull" aria-hidden={label ? undefined : 'true'} data-pull-refresh="">
      <ArrowDown className="sh-pull-arrow size-5" strokeWidth={2.2} aria-hidden="true" />
      <span className="sh-pull-spin" aria-hidden="true" />
      <span className="sr-only" role="status">
        {label === 'refreshing' ? t('pull.refreshing') : label === 'release' ? t('pull.release') : label === 'pull' ? t('pull.label') : ''}
      </span>
    </div>
  );
}
