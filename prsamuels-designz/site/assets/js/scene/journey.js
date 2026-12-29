/* The camera path and where every chart is at each moment.
   p is scroll progress, 0 to 1. Units are metres in the classroom:
   the chart wall is the plane z = 0, the floor is y = 0. */

export const CHART = { w: .72, h: 1.112, gap: .075 };
const ROW = [2.60, 1.40];

/* Wall groups, two rows each, read column by column. */
const DESK = [
  ['NUMBERS', ['k-numbers-10', 'g1-tens-ones', 'k-count-20', 'g3-fractions', 'g3-times', 'g5-fdp']],
  ['GEOMETRY', ['k-shapes', 'g4-angles', 'g2-sides', 'g6-circle']],
  ['MEASUREMENT', ['g1-time-hour', 'g5-area', 'g2-time', 'g3-length']],
];
const PHONE = [
  ['NUMBERS', ['k-numbers-10', 'g3-times']],
  ['GEOMETRY', ['k-shapes', 'g4-angles', 'g2-sides', 'g6-circle']],
  ['MEASUREMENT', ['g1-time-hour', 'g5-area']],
];
/* Band 4: one chart for each grade, in order. */
export const LINEUP = [['k-shapes', 'Kindergarten'], ['g1-time-hour', 'Grade 1'], ['g2-sides', 'Grade 2'], ['g3-times', 'Grade 3'], ['g4-angles', 'Grade 4'], ['g5-area', 'Grade 5'], ['g6-circle', 'Grade 6']];

export function wallLayout(phone) {
  const groups = phone ? PHONE : DESK;
  const step = CHART.w + CHART.gap, split = phone ? .06 : .16;
  const cols = groups.reduce((n, [, ids]) => n + ids.length / 2, 0);
  const width = cols * step - CHART.gap + split * (groups.length - 1);
  let x = -width / 2;
  const charts = [], strips = [];
  for (const [name, ids] of groups) {
    const n = ids.length / 2, w = n * step - CHART.gap;
    strips.push({ name, x: x + w / 2, y: ROW[0] + CHART.h / 2 + .24, w });
    ids.forEach((id, i) => charts.push({ id, x: x + CHART.w / 2 + Math.floor(i / 2) * step, y: ROW[i % 2] }));
    x += w + split;
  }
  return { charts, strips, width };
}

/* Camera keys: time, position, look-at point, focus distance. */
export const CAMERA = {
  desk: [
    [0, [.55, 1.72, 10.3], [-1.75, 1.95, 0], 10],
    [.12, [.2, 1.72, 9.7], [-1.75, 1.95, 0], 9.7],
    [.24, [-2.5, 1.55, 5.7], [-2.45, 2.2, 0], 5.6],
    [.36, [-1.5, 1.7, 5.3], [-1.75, 2.2, 0], 5.3],
    [.46, [.3, 1.95, 6], [-.3, 1.95, 0], 3.7],
    [.58, [.1, 1.9, 6.4], [-.1, 1.9, 0], 4],
    [.68, [0, 1.9, 7.7], [0, 2.2, 0], 6.7],
    [.8, [0, 1.9, 7.5], [0, 2.2, 0], 6.5],
    [.92, [0, 1.75, 8.1], [0, 1.68, 0], 8.1],
    [1, [0, 1.75, 7.9], [0, 1.68, 0], 7.9],
  ],
  phone: [
    [0, [.5, 1.9, 10.6], [0, .54, 0], 10],
    [.12, [.3, 1.9, 10], [0, .72, 0], 10],
    [.24, [-1.3, 1.7, 6.2], [-.75, 1.62, 0], 6],
    [.36, [-.3, 1.8, 6], [.1, 1.65, 0], 6],
    [.46, [.2, 2, 6.8], [0, 1.6, 0], 4],
    [.58, [0, 2, 7], [0, 1.6, 0], 4],
    [.68, [0, 1.9, 10], [0, 1.25, 0], 9.8],
    [.8, [0, 1.9, 9.8], [0, 1.25, 0], 9.6],
    [.92, [0, 1.8, 10], [0, .95, 0], 10],
    [1, [0, 1.8, 9.8], [0, .95, 0], 10],
  ],
};

/* Smooth curve through the keys (cubic Hermite, uneven times). */
export function sample(keys, p, read, out) {
  let i = keys.findIndex((k) => k[0] > p);
  if (i < 0) i = keys.length - 1;
  i = Math.max(1, i);
  const at = (j) => keys[Math.min(keys.length - 1, Math.max(0, j))];
  const a = at(i - 1), b = at(i), span = b[0] - a[0], t = Math.min(1, Math.max(0, (p - a[0]) / span));
  const slope = (j) => (j <= 0 || j >= keys.length - 1 ? null : [at(j - 1), at(j + 1)]);
  const sa = slope(i - 1), sb = slope(i), t2 = t * t, t3 = t2 * t;
  for (let n = 0; n < out.length; n++) {
    const v = (k) => read(k)[n];
    const ma = sa ? ((v(sa[1]) - v(sa[0])) / (sa[1][0] - sa[0][0])) * span * .7 : 0;
    const mb = sb ? ((v(sb[1]) - v(sb[0])) / (sb[1][0] - sb[0][0])) * span * .7 : 0;
    out[n] = (2 * t3 - 3 * t2 + 1) * v(a) + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * v(b) + (t3 - t2) * mb;
  }
  return out;
}

/* Band 3: places in the frame, as [across, up, distance, turn, tip, roll].
   across and up run -1 to 1; the caption side is kept clear. */
export const FLOAT = {
  desk: [
    [.26, .10, 3.9, -.42, .1, .06], [.84, -.36, 3.5, -.5, -.12, -.07], [.66, .50, 4.8, -.34, .16, .05], [-.02, .58, 6, .3, .14, -.05], [.20, -.74, 5.2, -.24, -.2, .08],
    [1.0, .46, 4.3, -.6, .05, .06], [.54, -.60, 5.6, -.24, -.16, -.08], [-.34, .74, 5.4, .36, .22, .06], [-.70, .66, 4.6, .46, .2, -.08], [-1.02, .50, 4.0, .62, 0, .07],
    [-1.04, -.72, 4.2, .5, -.18, -.06], [.42, .86, 6.2, .3, .2, .06], [.06, -.30, 6.4, .2, -.1, -.05], [.56, .02, 6, -.24, .04, -.04],
  ],
  phone: [
    [-.42, .30, 4.2, .36, .08, .06], [.50, .52, 4.5, -.4, .12, -.07], [.42, -.02, 3.9, -.44, -.05, .06], [-.62, .80, 5.2, .4, .2, -.06],
    [.05, .86, 5.8, -.16, .2, .04], [-.86, -.10, 4.8, .5, -.08, .05], [.98, .16, 5.2, -.5, .04, -.05], [.10, .40, 5.8, .14, .06, .04],
  ],
};

/* Floating classroom objects, in front of the camera:
   time, across, up, distance, turn (x, y, z). */
export const PROPS = {
  desk: {
    globe: [[0, .87, -.60, 4.4], [.14, .92, -.64, 4.4], [.28, .88, -.62, 4.3], [.42, 1.6, -.7, 3.6], [.6, 1.6, .2, 4], [.72, .86, .60, 5.8], [.8, .88, .64, 5.8], [.92, .87, -.62, 5.2], [1, .87, -.62, 5.2]],
    pencil: [[0, .40, .66, 5], [.14, .30, .72, 5], [.28, -.42, .74, 4.4], [.42, -1.2, 1.5, 3.4], [.6, -1.4, .9, 3.6], [.72, -.86, .56, 5.2], [.8, -.88, .6, 5.2], [.92, .94, .34, 5.4], [1, .94, .34, 5.4]],
    ruler: [[0, -.90, -.90, 4], [.14, -.92, -.92, 4], [.28, .34, -.86, 4.2], [.42, 1.4, -1.6, 3.4], [.6, 1.4, -1.2, 3.6], [.72, .80, -.86, 5.2], [.82, .84, -.9, 5.2], [.92, -.93, .22, 5.6], [1, -.93, .22, 5.6]],
    book: [[0, .30, -.80, 4.7], [.14, .34, -.90, 4.7], [.28, .30, -1.6, 4], [.5, -.62, -1.7, 4], [.62, -.8, -1.4, 4], [.72, -.86, -1.0, 5.6], [.8, -.86, -1.02, 5.6], [.92, -.82, -.70, 5.2], [1, -.82, -.70, 5.2]],
  },
  phone: {
    globe: [[0, .74, .06, 9.4], [.14, .76, .04, 9], [.28, .66, -.12, 8], [.42, 1.9, 0, 6], [.6, 1.9, -.9, 6], [.72, .66, .80, 9], [.8, .68, .82, 9], [.92, .68, -.10, 9], [1, .68, -.10, 9]],
    pencil: [[0, -.40, .74, 8.4], [.14, -.36, .78, 8.2], [.28, -.5, 1.5, 6], [.42, .6, 1.5, 5], [.62, -1.4, 1, 6], [.72, -.55, .80, 9], [.8, -.55, .82, 9], [.92, .30, .80, 9.4], [1, .30, .80, 9.4]],
    ruler: [[0, 2, .9, 5], [.28, -.55, -.12, 8], [.4, -1.9, -.3, 7], [.72, -1.8, -.86, 6], [1, -1.8, -.6, 6]],
    book: [[0, -.70, .0, 9.2], [.14, -.76, .0, 9], [.28, -1.9, -.2, 6], [.6, -1.9, -.6, 5], [.8, -1.8, -.4, 6], [.92, -.58, -.11, 9.4], [1, -.58, -.11, 9.4]],
  },
};

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
/* Eases in, passes the mark a little, settles. */
export const settle = (t) => { t = clamp(t); return t === 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 7.2); };
