// Motion tokens. Mirrored in src/css/tokens.css (tests/motion-tokens.test.js keeps them in sync).
import { spring as springGenerator } from 'motion';

export const ease = {
  outExpo: [0.16, 1, 0.3, 1], // --ease-out-expo
  inOut: [0.65, 0, 0.35, 1], // --ease-in-out
  press: [0.2, 0, 0, 1], // --ease-press
};

export const spring = {
  soft: { type: 'spring', stiffness: 170, damping: 26, mass: 1 }, // reveals, sheets
  snappy: { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }, // buttons, toggles
  lazy: { type: 'spring', stiffness: 90, damping: 20, mass: 1.2 }, // large images
};

/** Durations in seconds (motion's unit). */
export const duration = {
  press: 0.16,
  ui: 0.32,
  reveal: 0.7,
  seal: 1.6,
};

/** Stagger between siblings, and the most siblings that ever stagger. */
export const stagger = { step: 0.06, max: 8 };

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Seconds of delay for item i in a staggered group (capped at `stagger.max` steps). */
export const staggerDelay = (i, step = stagger.step) => Math.min(i, stagger.max - 1) * step;

/**
 * Turn a spring into a CSS `linear()` easing plus the time it takes to settle, so CSS
 * transitions move exactly like the JS springs. Semi-implicit Euler at 1 ms steps.
 */
export function springToCSS({ stiffness, damping, mass }, samples = 24) {
  const dt = 0.001;
  let x = 0;
  let v = 0;
  let t = 0;
  let settledAt = 0;
  const points = [];
  for (let i = 0; i < 5000; i++) {
    const a = (-stiffness * (x - 1) - damping * v) / mass;
    v += a * dt;
    x += v * dt;
    t += dt;
    points.push([t, x]);
    if (Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.01) {
      if (!settledAt) settledAt = t;
      if (t - settledAt > 0.05) break;
    } else settledAt = 0;
  }
  const total = settledAt;
  const stops = [];
  for (let i = 0; i <= samples; i++) {
    const at = (total * i) / samples;
    const p = points.find((q) => q[0] >= at) || points[points.length - 1];
    let value = i === 0 ? 0 : i === samples ? 1 : Number(p[1].toFixed(4));
    const pct = i === 0 || i === samples ? '' : ` ${Number(((i / samples) * 100).toFixed(1))}%`;
    stops.push(`${value}${pct}`);
  }
  return { easing: `linear(${stops.join(', ')})`, ms: Math.round(total * 1000) };
}

/**
 * motion/mini (WAAPI) takes the spring *generator* as `type`, not the string "spring".
 * waapi(spring.soft) keeps the token values and swaps in the generator.
 */
export const waapi = (s) => ({ ...s, type: springGenerator });
