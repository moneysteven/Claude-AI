// The small school mark at the top of every signed-in screen (owner, 28 December 2026: "I don't
// want the D in a shield. I rather you put maybe like a mini school icon there"). A school
// building drawn here (no letter, no shield, no picture, nothing downloaded) on a rounded
// emerald tile, like an iOS app icon. The name it carries is always the person's own school
// (src/lib/schoolName.ts), never a fixed one.
import { t } from '../lib/i18n';

/** The school building's shapes (24 x 24): a pediment roof, four columns and a base. */
const ROOF = 'M12 2.6 21.4 7.7a.9.9 0 0 1-.43 1.7H3.03a.9.9 0 0 1-.43-1.7z';
const BARS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [4.6, 10.8, 2.4, 7.4, 0.9], [8.9, 10.8, 2.4, 7.4, 0.9], [12.7, 10.8, 2.4, 7.4, 0.9], [17, 10.8, 2.4, 7.4, 0.9], [2.6, 19.4, 18.8, 2.2, 1.1],
];

/** A school building: a pediment roof, four columns and a base, filled like an SF Symbol. */
export function SchoolGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="sh-school-glyph" data-school-glyph="">
      <path d={ROOF} fill="currentColor" />
      {BARS.map(([x, y, w, h, r]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={r} fill="currentColor" />)}
    </svg>
  );
}

/**
 * The same school building made with DOM calls, for map pins that live outside Preact (MapLibre
 * markers, the plain 2D map). 29 December 2026: the Map's school pin uses this, not a shield.
 */
export function schoolGlyphElement(size = 22): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of [['width', String(size)], ['height', String(size)], ['viewBox', '0 0 24 24'], ['aria-hidden', 'true'], ['focusable', 'false'], ['class', 'sh-school-glyph'], ['data-school-glyph', '']]) svg.setAttribute(k!, v!);
  const roof = document.createElementNS(ns, 'path');
  roof.setAttribute('d', ROOF);
  roof.setAttribute('fill', 'currentColor');
  svg.appendChild(roof);
  for (const [x, y, w, h, r] of BARS) {
    const rect = document.createElementNS(ns, 'rect');
    for (const [k, v] of [['x', x], ['y', y], ['width', w], ['height', h], ['rx', r]] as const) rect.setAttribute(k, String(v));
    rect.setAttribute('fill', 'currentColor');
    svg.appendChild(rect);
  }
  return svg;
}

/**
 * The school building on a rounded tile. With a name it is a labelled picture ("School: Demo
 * Primary School"); without one it is decoration next to a name that is already written out.
 */
export function SchoolBadge({ name, size = 28 }: { name?: string | null; size?: number }) {
  const label = name ? t('school.badge', { school: name }) : undefined;
  return (
    <span className="sh-school-badge" data-school-badge="" style={{ width: size, height: size, borderRadius: Math.round(size * 0.29) }}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <SchoolGlyph size={Math.round(size * 0.6)} />
    </span>
  );
}
