// Server-rendered SVG column charts. Each column has a focusable hit area
// carrying its values for the hover/focus tooltip in public/js/app.js, and
// every chart page also offers the same numbers as a table.

// Charts are drawn at the width they're shown at (a full-width card or a
// half-width one) so the axis text stays a readable size.
const M = { top: 18, right: 8, bottom: 26, left: 56 };
const BAR_MAX = 24;
const RADIUS = 4;

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function niceStep(raw) {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * pow;
}

function scale(max) {
  if (!(max > 0)) return { max: 4, step: 1 };
  const step = niceStep(max / 4);
  return { max: Math.ceil(max / step) * step, step };
}

function compact(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return `${+(n / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e4) return `${+(n / 1e3).toFixed(0)}K`;
  return Math.round(n).toLocaleString("en-US");
}

// Column with a 4px rounded top and a square foot on the baseline.
function columnPath(x, y, w, h, roundTop = true) {
  if (h <= 0) return "";
  const r = roundTop ? Math.min(RADIUS, h, w / 2) : 0;
  return `M${x},${y + h}V${y + r}${r ? `Q${x},${y} ${x + r},${y}` : ""}H${x + w - r}${r ? `Q${x + w},${y} ${x + w},${y + r}` : ""}V${y + h}Z`;
}

// points: [{ label, labelLong, values: [n, ...] }]
// series: [{ name, color }] (bottom of the stack first)
function columns({ points, series, format = compact, ariaLabel, width = 720, height = 240 }) {
  const W = width;
  const H = height;
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const totals = points.map((p) => p.values.reduce((s, v) => s + Math.max(0, v), 0));
  const { max, step } = scale(Math.max(0, ...totals));
  const band = plotW / points.length;
  const barW = Math.min(BAR_MAX, band * 0.6);
  const y = (v) => M.top + plotH - (v / max) * plotH;

  const parts = [];
  // Recessive hairline grid with clean tick values.
  for (let v = 0; v <= max + step / 2; v += step) {
    const yy = Math.round(y(v)) + 0.5;
    parts.push(`<line x1="${M.left}" x2="${W - M.right}" y1="${yy}" y2="${yy}" class="${v === 0 ? "viz-base" : "viz-grid"}" vector-effect="non-scaling-stroke"/>`);
    parts.push(`<text x="${M.left - 8}" y="${yy + 4}" text-anchor="end" class="viz-tick">${esc(compact(v))}</text>`);
  }

  const lastWithData = totals.reduce((idx, t, i) => (t > 0 ? i : idx), -1);
  points.forEach((p, i) => {
    const cx = M.left + band * i + band / 2;
    const x = cx - barW / 2;
    let base = 0;
    const topIndex = p.values.reduce((idx, v, k) => (v > 0 ? k : idx), -1);
    p.values.forEach((v, k) => {
      if (v <= 0) return;
      const y0 = y(base);
      const y1 = y(base + v);
      // 2px surface gap between stacked segments.
      const gap = base > 0 ? 2 : 0;
      const d = columnPath(x, y1, barW, y0 - y1 - gap, k === topIndex);
      if (d) parts.push(`<path d="${d}" fill="${series[k].color}" class="viz-mark"/>`);
      base += v;
    });
    parts.push(`<text x="${cx}" y="${H - 8}" text-anchor="middle" class="viz-tick">${esc(p.label)}</text>`);
    if (i === lastWithData) {
      // Direct label on the latest column only, in the axis's short form.
      parts.push(`<text x="${cx}" y="${y(totals[i]) - 6}" text-anchor="middle" class="viz-value">${esc(compact(totals[i]))}</text>`);
    }
    const tip = {
      title: p.labelLong || p.label,
      rows: series.map((s, k) => ({ label: s.name, value: format(p.values[k] || 0), color: s.color })),
    };
    if (series.length > 1) tip.rows.push({ label: "Total", value: format(totals[i]) });
    parts.push(
      `<rect x="${M.left + band * i}" y="${M.top}" width="${band}" height="${plotH}" class="viz-hit" tabindex="0" data-tip="${esc(JSON.stringify(tip))}" aria-label="${esc(`${tip.title}: ${tip.rows.map((r) => `${r.label} ${r.value}`).join(", ")}`)}"/>`
    );
  });

  return `<svg viewBox="0 0 ${W} ${H}" class="viz" style="max-width:${W}px" role="img" aria-label="${esc(ariaLabel || "Column chart")}">${parts.join("")}</svg>`;
}

module.exports = { columns, compact };
