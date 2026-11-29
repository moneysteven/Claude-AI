// The ring under a point, on the CPU (no warp): the true year band, for the year reader (3.2).
/** CPU twin of the shader's ring maths, without the warp: the true year band under a point. */
export function ringAt(x, y, W, H, pith, zoom) {
  const ax = W / H;
  const u = x / W;
  const v = y / H;
  const uz = pith[0] + (u - pith[0]) / zoom;
  const vz = pith[1] + (v - pith[1]) / zoom;
  const r = Math.hypot((uz - pith[0]) * ax, vz - pith[1]);
  const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([cx, cy]) => Math.hypot((cx - pith[0]) * ax, cy - pith[1]));
  const maxR = Math.max(...corners);
  return Math.floor((r * 61) / maxR);
}
