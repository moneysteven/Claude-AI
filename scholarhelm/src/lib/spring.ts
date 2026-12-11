/**
 * Spring motion, described the way Apple describes it (SwiftUI's spring):
 *  - response: roughly how long one swing takes, in seconds (lower is quicker);
 *  - damping: 1 settles with no bounce; below 1 overshoots a little and settles.
 *
 * Browsers cannot run a spring directly, so this works out the spring's curve and
 * hands it to the browser as a CSS linear() easing with the matching duration.
 * Browsers without linear() get a close cubic-bezier instead.
 */
import { motion } from '../design/tokens';

export interface SpringSpec {
  response: number;
  damping: number;
}

/** Position of a spring released at 0 and settling at 1, after t seconds. */
export function springAt({ response, damping }: SpringSpec, t: number): number {
  const w0 = (2 * Math.PI) / response;
  if (damping >= 1) return 1 - (1 + w0 * t) * Math.exp(-w0 * t);
  const wd = w0 * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * w0 * t) * (Math.cos(wd * t) + ((damping * w0) / wd) * Math.sin(wd * t));
}

/** How long the spring takes to settle within 0.1% of its end, in milliseconds. */
export function springDuration(spec: SpringSpec): number {
  let settled = 0;
  for (let t = 0; t <= 5; t += 0.001) if (Math.abs(1 - springAt(spec, t)) >= 0.001) settled = t;
  return Math.ceil(settled * 1000);
}

/** The CSS linear() points for the spring, sampled evenly across its duration. */
export function springPoints(spec: SpringSpec, samples = 40): number[] {
  const seconds = springDuration(spec) / 1000;
  const points = Array.from({ length: samples + 1 }, (_, i) => Math.round(springAt(spec, (i / samples) * seconds) * 10000) / 10000);
  points[0] = 0;
  points[samples] = 1;
  return points;
}

const supportsLinear = () => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('transition-timing-function', 'linear(0, 1)');

/** Timing for element.animate(): the spring's duration and its easing. */
export function spring(spec: SpringSpec): { duration: number; easing: string } {
  const duration = springDuration(spec);
  const easing = supportsLinear() ? `linear(${springPoints(spec).join(', ')})` : spec.damping < 1 ? motion.spring : motion.ease;
  return { duration, easing };
}
