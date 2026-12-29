/* The charts in an order, as small pictures: a folded strip and a full list. */
import { getItem, pic } from '../core/catalog.js';
import { esc, money, plural } from '../core/format.js';
import { icon } from './icon.js';

/* A picture when the chart is still in the shop, otherwise a plain sign. */
export const mini = (id) => { const p = getItem(id), src = p?.previews?.small; return `<span class="mini${p?.wide ? ' wide' : ''}">${src ? `<img src="${esc(pic(src))}" alt="" draggable="false">` : icon('frame')}</span>`; };

/* rows: [{ id, title, qty, unit, note, inside }] */
export const chartRows = (rows) => `<ul class="review">${rows.map((r) => `<li>${mini(r.id)}<span><strong>${esc(r.title)}</strong><small>${r.qty} x ${money(r.unit)}${r.inside ? `<br>${esc(r.inside.join(', '))}` : ''}${r.note ? `<br>Personalization: ${esc(r.note)}` : ''}</small></span><data>${money(r.qty * r.unit)}</data></li>`).join('')}</ul>`;

export function peek(rows, total) {
  const n = rows.reduce((t, r) => t + r.qty, 0), seen = rows.slice(0, 3);
  return `<details class="fold peek"><summary><span class="stacked">${seen.map((r) => mini(r.id)).join('')}${rows.length > 3 ? `<b>+${rows.length - 3}</b>` : ''}</span><span class="peek-text"><strong>${plural(n, 'chart')}</strong><small>Your charts</small></span><data>${money(total)}</data>${icon('down')}</summary>${chartRows(rows)}</details>`;
}
