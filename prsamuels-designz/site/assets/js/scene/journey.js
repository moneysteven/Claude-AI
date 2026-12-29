/* Where everything is at each moment of the hero. p is scroll progress, 0 to 1.
   Charts are placed in the frame, not in a room, so every composition fits every
   screen: x and y run from the centre in frame heights, h is the chart's height
   as a share of the frame, d is how far away it is, then turn, tip and roll. */

export const CHART = { w: .72, h: 1.112, r: .05, depth: .034 };

/* Left to right along the arc. The middle one is the focal point. */
export const CHARTS = {
  desk: ['g3-compass', 'g2-plant', 'k-numbers-10', 'k-shapes', 'g3-fractions', 'g5-solar', 'g4-water'],
  phone: ['g2-plant', 'k-numbers-10', 'k-shapes', 'g3-fractions', 'g5-solar'],
};

/* When one arrangement turns into the next. */
export const BEATS = { ring: [.1, .31], hall: [.47, .67], rest: [.74, .92] };

/* Each arrangement returns { x, y, h, d, turn, tip, roll, show } for a chart.
   s is its place on the arc: 0 in the middle, negative to the left.
   room: free space left by the words, top and bottom, as shares of the frame. */
export const POSES = {
  desk: {
    arc(s, room) {
      const a = Math.abs(s), tall = Math.min(.56, 1 - room.arc - .125), mid = .5 - room.arc - .03 - tall / 2;
      return [
        { x: 0, y: mid, h: tall, d: 6 },
        { x: .37, y: mid - .012, h: tall * .72, d: 7.6, turn: -.42 },
        { x: .56, y: mid + .13, h: tall * .56, d: 9.2, turn: -.6, roll: .03 },
        { x: .675, y: mid + .39, h: tall * .43, d: 11, turn: -.74, roll: .06 },
      ][a];
    },
    ring(s, room) { return carousel(s, { y: .5 - room.ring - .06 - .3, h: .55, step: .39, reach: .76, d: 5.6 }); },
    hall(s) {
      const a = Math.abs(s);
      if (!a) return { x: 0, y: .05, h: .2, d: 17, show: 0 };
      return [0, { x: .37, y: -.3, h: .24, d: 11, turn: -.3 }, { x: .45, y: .2, h: .34, d: 8, turn: -.5 }, { x: .6, y: -.13, h: .45, d: 5.6, turn: -.6 }][a];
    },
    rest(s, room) {
      const a = Math.abs(s), top = .11, tall = Math.min(.42, room.rest - top - .06);
      return { x: Math.sign(s) * (.272 * a - .017 * a * a), y: .5 - top - tall / 2 - .03 + a * a * .009, h: tall * (1 - a * .09), d: 6.6 + a * 1.1, turn: -.2 * a };
    },
  },
  phone: {
    arc(s, room) {
      const a = Math.abs(s), top = room.arc + .035, tall = Math.min(.375, 1 - room.foot - top - .085), mid = .5 - top - tall / 2;
      return [
        { x: 0, y: mid - .012, h: tall, d: 6 },
        { x: .133, y: mid - .02, h: tall * .7, d: 7.8, turn: -.5 },
        { x: .165, y: mid + .15, h: tall * .42, d: 10, turn: -.6, roll: .05 },
      ][a];
    },
    ring(s, room) { return carousel(s, { y: .5 - room.ring - .06 - .22, h: .42, step: .15, reach: .17, d: 5.6 }); },
    hall(s) {
      const a = Math.abs(s);
      if (!a) return { x: 0, y: .05, h: .1, d: 17, show: 0 };
      return [0, { x: .112, y: .285, h: .235, d: 7, turn: -.34 }, { x: .112, y: -.23, h: .235, d: 7, turn: -.34 }][a];
    },
    rest(s, room) {
      const a = Math.abs(s), top = .115, tall = Math.min(.36, room.rest - top - .05);
      return [
        { x: 0, y: .5 - top - tall / 2, h: tall, d: 6 },
        { x: .13, y: .5 - top - tall / 2, h: tall * .7, d: 7.6, turn: -.46 },
        { x: .172, y: .5 - top - tall / 2 + .02, h: tall * .46, d: 9.6, turn: -.62 },
      ][a];
    },
  },
};

/* Charts pass by one after another on a curve that bends away at both sides. */
function carousel(s, { y, h, step, reach, d }) {
  const a = Math.abs(s), far = 1 - 1 / (1 + a * .42);
  return { x: Math.sign(s) * reach * (1 - Math.exp(-a * step / reach * 1.25)), y: y + far * .03, h: h * (1 - far * .75), d: d + a * 1.5, turn: -Math.min(1, a * .42), show: 1 - ease((a - 2.6) / 1) };
}

/* The camera glides through the pearls and rings: time, position, look-at. */
export const CAMERA = [
  [0, [0, 0, 0], [0, 0, -10]], [.2, [.25, .1, -1.1], [.1, 0, -11]], [.42, [.7, .25, -3.2], [.2, .1, -13]],
  [.62, [.2, .1, -5.4], [-.1, 0, -15]], [.82, [-.3, -.1, -6.8], [0, 0, -17]], [1, [0, 0, -7.4], [0, 0, -17.4]],
];

/* Turns keys into one continuous curve, prepared once so that reading it
   makes no garbage. A natural cubic spline: speed AND acceleration
   are continuous, so the camera never kinks. */
export function track(keys, read) {
  const n = keys.length, m = read(keys[0]).length, t = keys.map((k) => k[0]);
  const ys = [], ms = [];
  for (let c = 0; c < m; c++) {
    const y = keys.map((k) => read(k)[c]), s = new Array(n).fill(0);
    const u = new Array(n).fill(0), z = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i];
      const l = 2 * (t[i + 1] - t[i - 1]) - h0 * u[i - 1];
      u[i] = h1 / l; z[i] = (6 * ((y[i + 1] - y[i]) / h1 - (y[i] - y[i - 1]) / h0) - h0 * z[i - 1]) / l;
    }
    const d2 = new Array(n).fill(0);
    for (let i = n - 2; i > 0; i--) d2[i] = z[i] - u[i] * d2[i + 1];
    for (let i = 0; i < n - 1; i++) { const h = t[i + 1] - t[i]; s[i] = (y[i + 1] - y[i]) / h - h * (2 * d2[i] + d2[i + 1]) / 6; }
    const h = t[n - 1] - t[n - 2]; s[n - 1] = (y[n - 1] - y[n - 2]) / h + h * (d2[n - 2] + 2 * d2[n - 1]) / 6;
    ys.push(y); ms.push(s);
  }
  return (p, out) => {
    let i = 0;
    while (i < n - 2 && p > t[i + 1]) i++;
    const h = t[i + 1] - t[i], x = Math.min(1, Math.max(0, (p - t[i]) / h)), x2 = x * x, x3 = x2 * x;
    for (let c = 0; c < m; c++) out[c] = (2 * x3 - 3 * x2 + 1) * ys[c][i] + (x3 - 2 * x2 + x) * h * ms[c][i] + (3 * x2 - 2 * x3) * ys[c][i + 1] + (x3 - x2) * h * ms[c][i + 1];
    return out;
  };
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
