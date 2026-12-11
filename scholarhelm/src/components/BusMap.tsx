/**
 * The bus map (mockup 04).
 *
 * STAGE 0 STAND-IN: this is a drawing in the map's quiet style (land, water,
 * white roads, parks), not real streets. Stage 2 replaces it with OpenStreetMap
 * based tiles, chosen by the owner, with the attribution kept visible.
 *
 * Map rule M1–M3: it draws only the child's own school, the route, its stops
 * and the bus. No other school is ever passed in.
 */
import { icon } from '../design/tokens';
import { Icon } from './Icon';

type Stop = { id: string; name: string; x: number; y: number };

const W = 390;
const H = 422;

export function BusMap({
  stops,
  via = [],
  bus,
  myStopId,
  myStopLabel,
  schoolLabel,
  label,
}: {
  stops: Stop[];
  /** Bends in the road between stops (route geometry, not stops). */
  via?: Array<{ x: number; y: number; after: string }>;
  bus: { x: number; y: number };
  myStopId: string;
  myStopLabel: string;
  schoolLabel: string;
  label: string;
}) {
  const school = stops.at(-1)!;
  const route = [stops[0]!, bus, ...stops.slice(1).flatMap((s, i) => [s, ...via.filter((v) => v.after === s.id && i < stops.length - 2)])];
  // Smooth path through the route points.
  let d = `M${route[0]!.x},${route[0]!.y}`;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!;
    const b = route[i]!;
    const mx = (a.x + b.x) / 2;
    d += ` C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
  }
  const mine = stops.find((s) => s.id === myStopId)!;
  return (
    <div class="sh-map" role="img" aria-label={label}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width={W} height={H} fill="var(--c-map-land)" />
        {/* Parks */}
        <rect x="30" y="120" width="80" height="60" fill="var(--c-map-park)" />
        <rect x="250" y="128" width="110" height="22" fill="var(--c-map-park)" />
        {/* Water */}
        <path d={`M0,${H - 40} Q60,${H - 52} 130,${H - 28} L130,${H} L0,${H} Z`} fill="var(--c-map-water)" />
        {/* Roads */}
        <g stroke="var(--c-map-road)" fill="none" stroke-linecap="round">
          <path d="M-10,232 C90,236 180,232 250,214 S350,184 400,182" stroke-width="14" />
          <path d="M-10,306 C120,302 260,304 400,312" stroke-width="12" />
          <path d="M-10,92 C120,90 260,92 400,96" stroke-width="8" />
          <path d="M40,160 L330,170" stroke-width="7" />
          <path d="M70,-10 L80,430" stroke-width="8" />
          <path d="M182,-10 L172,430" stroke-width="9" />
          <path d="M258,-10 L262,430" stroke-width="7" />
          <path d="M120,40 L112,430" stroke-width="6" />
          <path d="M340,-10 L360,430" stroke-width="6" />
          <path d="M230,-10 L242,60" stroke-width="10" />
        </g>
        {/* Route */}
        <path d={d} fill="none" stroke="var(--c-accent)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
        {/* Stops (not the school, which has its own pin) */}
        {stops.slice(0, -1).map((s) =>
          s.id === myStopId ? (
            <circle cx={s.x} cy={s.y} r="7.5" fill="var(--c-card)" stroke="var(--c-accent)" stroke-width="3.5" />
          ) : (
            <circle cx={s.x} cy={s.y} r="5.5" fill="var(--c-card)" stroke="var(--c-accent)" stroke-width="2.5" />
          ),
        )}
        {/* Bus */}
        <circle cx={bus.x} cy={bus.y} r="26" fill="var(--c-map-halo)" />
        <circle cx={bus.x} cy={bus.y} r="19" fill="var(--c-card)" />
        <circle cx={bus.x} cy={bus.y} r="16" fill="var(--c-accent)" />
        <foreignObject x={bus.x - icon.row / 2} y={bus.y - icon.row / 2} width={icon.row} height={icon.row}>
          <span class="sh-map-bus-icon">
            <Icon name="bus" size="row" />
          </span>
        </foreignObject>
        {/* Labels: only this child's stop and this child's school */}
        <foreignObject x={mine.x - 80} y={mine.y - 46} width="160" height="34">
          <span class="sh-map-label-wrap">
            <span class="sh-map-label">{myStopLabel}</span>
          </span>
        </foreignObject>
        <foreignObject x={school.x - 26} y={school.y - 17} width={W - (school.x - 26)} height="40">
          <span class="sh-map-school">
            <span class="sh-map-school__icon">
              <Icon name="school" size="row" />
            </span>
            {schoolLabel}
          </span>
        </foreignObject>
      </svg>
    </div>
  );
}
