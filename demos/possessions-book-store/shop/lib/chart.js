// Data for the owner's "money each day" column chart (drawn with HTML/CSS so the
// labels stay readable at phone width). Values are integer cents.
const { dayLabel, jmToday } = require('./util');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDay = (day) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

function niceStep(max, count = 4) {
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
}

// J$0 / J$2,000 / J$10K / J$1.5M (full under 10,000; compact on an axis that reaches it)
function axisMoney(cents, compact) {
  const v = cents / 100;
  if (!compact) return 'J$' + v.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (v >= 1e6) return 'J$' + +(v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return 'J$' + +(v / 1e3).toFixed(1) + 'K';
  return 'J$' + v;
}

function dailyChart(daily) {
  const today = jmToday();
  const max = Math.max(0, ...daily.map((d) => d.cents));
  const step = max > 0 ? niceStep(max) : 100000; // nothing sold yet: a J$0 – J$4,000 scale
  const top = max > 0 ? step * Math.ceil(max / step) : step * 4;
  const compact = top >= 1000000; // J$10,000 and up
  const ticks = [];
  for (let v = 0; v <= top + 1; v += step) ticks.push({ label: axisMoney(v, compact), pct: (v / top) * 100 });
  const maxIdx = max > 0 ? daily.findIndex((d) => d.cents === max) : -1;
  const cols = daily.map((d, i) => ({
    ...d,
    label: d.label || dayLabel(d.day),
    pct: top ? (d.cents / top) * 100 : 0,
    storePct: top && d.store != null ? (d.store / top) * 100 : 0,
    onlinePct: top && d.online != null ? (d.online / top) * 100 : 0,
    isMax: i === maxIdx,
    isToday: d.day === today,
    short: d.short || shortDay(d.day),
    // a date under every 7th column (counting back from the end); every 14th on phones. Months: every one (every 2nd on phones)
    x: d.month ? ((daily.length - 1 - i) % 2 === 0 ? 'all' : 'wide') : daily.length <= 8 ? 'all' : (daily.length - 1 - i) % 14 === 0 ? 'all' : (daily.length - 1 - i) % 7 === 0 ? 'wide' : '',
  }));
  return { ticks, cols, max, top };
}

// One calm line for the last 7 days (an SVG drawn on the server). Values are integer cents.
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' });
function weekLine(days, { w = 560, h = 160, padX = 16, padTop = 24, padBottom = 28 } = {}) {
  const max = Math.max(0, ...days.map((d) => d.cents));
  const top = max > 0 ? niceStep(max, 2) * Math.ceil(max / niceStep(max, 2)) : 100000;
  const n = days.length;
  const x = (i) => padX + (n <= 1 ? 0 : (i * (w - padX * 2)) / (n - 1));
  const y = (c) => padTop + (h - padTop - padBottom) * (1 - c / top);
  const pts = days.map((d, i) => ({ ...d, x: +x(i).toFixed(1), y: +y(d.cents).toFixed(1), wd: WEEKDAY.format(new Date(d.day + 'T12:00:00Z')), isToday: d.day === jmToday() }));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  const area = `${line} L${pts[pts.length - 1].x} ${h - padBottom} L${pts[0].x} ${h - padBottom} Z`;
  return { w, h, pts, line, area, base: h - padBottom, total: days.reduce((a, d) => a + d.cents, 0), best: max > 0 ? pts.find((p) => p.cents === max) : null };
}

module.exports = { dailyChart, axisMoney, weekLine };
