// Warm Jamaican morning sunlight at the top of the parent's Home (Checkpoint 3):
// #F6DFB0 melting through #FBF4E4 into the ivory canvas, faint sun rays from
// above the header and very faint leaf silhouettes behind the arc. Drawn here
// (no pictures, nothing downloaded) and coloured only by tokens; at Night the
// light is a very subtle warm glow on the dark canvas. It sits behind the
// page and scrolls with it.
import { createPortal } from 'react-dom';

const RAYS = Array.from({ length: 23 }, (_, i) => -66 + i * 6);

export function HomeSky() {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="sh-sky" aria-hidden="true" data-sky="">
      <svg className="sh-sky-art" viewBox="0 0 400 620" preserveAspectRatio="xMidYMin slice">
        <g className="sh-sky-rays">
          {RAYS.map((deg) => {
            const a = (deg * Math.PI) / 180;
            return <line key={deg} x1="200" y1="-30" x2={200 + Math.sin(a) * 700} y2={-30 + Math.cos(a) * 700} strokeWidth={deg % 12 === 0 ? 7 : 3} />;
          })}
        </g>
        <g className="sh-sky-leaves">
          <path d="M-30 520c40-90 95-150 150-178-22 70-75 140-150 178z" />
          <path d="M-12 300c30-60 70-96 104-108-14 48-52 92-104 108z" />
          <path d="M18 168c4-52 26-92 52-116 6 46-12 92-52 116z" />
          <path d="M430 470c-44-80-96-128-150-146 24 66 78 124 150 146z" />
          <path d="M420 250c-26-56-64-92-102-104 14 48 52 90 102 104z" />
          <path d="M376 160c-2-48-20-86-44-110-8 42 8 86 44 110z" />
        </g>
      </svg>
    </div>,
    document.body,
  );
}
