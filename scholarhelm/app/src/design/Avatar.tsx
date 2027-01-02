// The one initials avatar (owner, Thursday 31 December 2026, the alignment pass: "make one shared Avatar
// component used everywhere"). The letters sit in the exact middle of the circle both ways: a grid that
// centres one item, line-height 1, tabular figures, and the text box trimmed to the capitals (CSS
// text-box: trim-both cap alphabetic; an older engine gets a measured 0.5 px nudge instead), so capital
// initials are centred on their own height and not on the line's. The letters are 40% of the circle.
// The gold ring is a box-shadow (a 2 px gap in the surface colour, then gold out to 3.75 px), so it never
// moves the letters and is perfectly even all round. Styles: .sh-avatar in styles.css.
// Master fix Checkpoint 2 (Saturday 2 January 2027): the letters are then moved by their measured ink offset
// (design/optical.ts), so SW, JW, TW, MW, PH and C sit within 0.5 px of the centre on both axes.
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { opticalOffset } from './optical';

/** Two letters from a full name ("Kemar Demo" gives "KD"), or from a first and last name. */
export function initialsFrom(name: string | null | undefined, last?: string | null): string {
  if (last !== undefined) return `${(name ?? '').trim().charAt(0)}${(last ?? '').trim().charAt(0)}`.toUpperCase();
  return (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');
}

export interface AvatarProps {
  /** The full name; the initials are worked out from it. */
  name?: string | null;
  /** Initials to show as they are (when the caller already has them). */
  initials?: string;
  /** The circle's size in px (the letters are 40% of it). */
  size?: number;
  /** 'neutral': a soft grey circle; 'accent': the brand emerald (children and teachers). */
  tone?: 'neutral' | 'accent';
  /** The thin gold ring with a 2 px gap. */
  ring?: boolean;
  className?: string;
  /** Something pinned to the circle's edge (a small badge); it does not move the letters. */
  children?: ReactNode;
}

export function Avatar({ name, initials, size = 36, tone = 'neutral', ring = false, className = '', children }: AvatarProps) {
  const letters = initials ?? initialsFrom(name);
  const txt = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = txt.current;
    if (!el) return;
    const apply = () => {
      const v = opticalOffset(el);
      if (!v) return;
      el.style.setProperty('--av-dx', `${v.dx}px`);
      el.style.setProperty('--av-dy', `${v.dy}px`);
    };
    apply();
    if (document.fonts?.ready) void document.fonts.ready.then(apply);
  }, [letters, size]);
  return (
    <span aria-hidden="true" data-avatar="" data-tone={tone} data-ring={ring ? '' : undefined}
      className={`sh-avatar ${className}`} style={{ '--av-size': `${size}px` } as CSSProperties}>
      <span ref={txt} className="sh-avatar-txt">{letters}</span>
      {children}
    </span>
  );
}
