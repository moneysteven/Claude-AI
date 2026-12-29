/* The camera path and where every chart is at each moment.
   p is scroll progress, 0 to 1. Units are metres in the classroom:
   the chart wall is the plane z = 0, the floor is y = 0. */

export const CHART = { w: .72, h: 1.112 };

/* How the charts hang: one large chart is the focal point, small ones keep it
   company. id, x, y, size. Phones show three, larger. */
const PAIR = .68, FOCAL = 1.55, STEP = 1.115, HALF = .484;
export const HANG = {
  desk: [
    ['k-shapes', 0, 2.3, FOCAL], ['k-numbers-10', -STEP, 2.3 + HALF, PAIR], ['g2-plant', STEP, 2.3 + HALF, PAIR],
    ['g3-fractions', -STEP, 2.3 - HALF, PAIR], ['g5-solar', STEP, 2.3 - HALF, PAIR],
  ],
  phone: [['k-shapes', -.4, 3.35, FOCAL], ['g2-plant', .715, 3.35 + HALF, PAIR], ['g3-fractions', .715, 3.35 - HALF, PAIR]],
};

/* Camera keys: time, position, look-at point. */
export const CAMERA = {
  desk: [
    [0, [-.72, 2.2, 6.7], [-.98, 2.2, 0]],
    [.14, [-.86, 2.2, 6.45], [-.95, 2.22, 0]],
    [.28, [-.95, 2.24, 5.55], [-.7, 2.26, 0]],
    [.4, [-.5, 2.24, 5.8], [-.5, 2.26, 0]],
    [.56, [-.2, 2.22, 6.1], [-.3, 2.24, 0]],
    [.72, [.05, 2.2, 6.9], [0, 2.3, 0]],
    [.82, [.04, 2.15, 6.9], [0, 2.22, 0]],
    [.93, [0, 1.95, 7.25], [0, 1.74, 0]],
    [1, [0, 1.95, 7.15], [0, 1.74, 0]],
  ],
  phone: [
    [0, [.14, 2.6, 9.5], [0, 2.42, 0]],
    [.14, [.08, 2.6, 9.3], [0, 2.45, 0]],
    [.28, [-.25, 2.7, 8.8], [0, 2.62, 0]],
    [.4, [-.1, 2.7, 8.9], [0, 2.62, 0]],
    [.56, [.05, 2.7, 9.0], [0, 2.6, 0]],
    [.72, [.05, 2.6, 9.4], [0, 2.6, 0]],
    [.82, [.03, 2.6, 9.4], [0, 2.6, 0]],
    [.93, [0, 2.6, 9.3], [0, 2.62, 0]],
    [1, [0, 2.6, 9.2], [0, 2.62, 0]],
  ],
};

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

/* The lift-off: three charts ease forward into a clear diagonal, each with its
   own space. id: across, up (both -1 to 1 in the frame), distance, turn, tip. */
export const FLOAT = {
  desk: { 'k-numbers-10': [-.10, -.16, 4.7, .13, .02], 'k-shapes': [.36, .0, 5.25, -.05, .01], 'g2-plant': [.80, .16, 4.7, -.16, -.02] },
  phone: { 'g2-plant': [-.58, .58, 7.9, .14, .02], 'k-shapes': [.39, .31, 8.5, -.07, .01], 'g3-fractions': [-.58, .02, 7.9, .14, -.02] },
};

/* The calm line-up: one even row. */
export const ROW = {
  desk: { order: ['k-numbers-10', 'k-shapes', 'g2-plant', 'g3-fractions', 'g5-solar'], y: 1.92, z: .3, gap: .3, size: 1 },
  phone: { order: ['k-shapes', 'g2-plant', 'g3-fractions'], y: 3.12, z: .3, gap: .13, size: .78 },
};

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
