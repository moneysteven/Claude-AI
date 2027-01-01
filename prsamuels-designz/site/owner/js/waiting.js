/* The shape of each dashboard screen while its data is on the way. */
import { esc } from '../../assets/js/core/format.js';
import { read } from '../../assets/js/core/storage.js';

const bar = (w) => `<i class="sh w${w}"></i>`, times = (n, s) => s.repeat(n);
// An order or request: name, two lines, the amount and its status.
const row = `<li class="sk" aria-hidden="true"><span class="who"><span><strong>${bar(3)}</strong><small>${bar(5)}</small><small>${bar(3)}</small></span></span><span class="cost">${bar(4)}</span><i class="sh tag-sh"></i></li>`;
const chart = `<li class="sk" aria-hidden="true"><i class="grip"></i><span class="who"><span class="thumb"><i class="sh sheet"></i></span><span><strong>${bar(4)}</strong><small>${bar(5)}</small></span></span><span class="cost">${bar(4)}</span><i class="sh tag-sh"></i><i class="icon-btn"><i class="sh dot"></i></i><i class="icon-btn"><i class="sh dot"></i></i></li>`;
const printed = `<li class="print sk" aria-hidden="true"><span class="preview wall"><i class="sh sheet"></i></span><h3>${bar(4)}</h3><p class="bits">${bar(3)}</p><div class="print-state"><i class="sh tag-sh"></i></div><div class="print-foot"><span class="cost">${bar(4)}</span></div></li>`;
const bundle = `<li class="sk" aria-hidden="true"><i class="grip"></i><span class="who"><span class="thumb"><i class="sh sheet"></i></span><span><strong>${bar(4)}</strong><small>${bar(3)}</small></span></span><span class="cost">${bar(4)}</span><i class="sh tag-sh"></i></li>`;
const grade = `<li class="card-glass sk grade-sh" aria-hidden="true"><strong>${bar(3)}</strong><small>${bar(2)}</small></li>`;
const option = `<li class="sk option-sh" aria-hidden="true"><i class="sh disc-sh"></i><span class="who"><span><strong>${bar(4)}</strong></span></span><span class="cost">${bar(4)}</span></li>`;
export const waitingRows = (n = 3) => times(n, row);
const list = (n, one = row, cls = '') => `<ul class="rows card-glass${cls}">${times(n, one)}</ul>`;
const top = (title, { action, sub, back } = {}) => `<header class="top">${back ? '<i class="round glass"></i>' : ''}<div><h1 tabindex="-1">${title ? esc(title) : `<span class="sk">${bar(3)}</span>`}</h1>${sub ? `<p class="sk">${bar(3)}</p>` : ''}</div>${action ? '<div class="top-act sk"><i class="sh btn-bar act-sh"></i></div>' : ''}</header>`;
const finder = (n) => `<div class="finder always sk"><i class="sh field-sh find"></i>${times(n, '<i class="sh field-sh pick-sh"></i>')}</div>`;
const tabs = '<div class="scroller sk"><div class="checks">' + times(6, '<i class="sh tab-sh"></i>') + '</div></div>';
const panel = (n) => `<section class="card-glass stack sk"><h2>${bar(3)}</h2>${times(n, `<div class="line-sh">${bar(3)}${bar(2)}</div>`)}</section>`;
const set = (n) => `<section class="set"><h2><span class="sk">${bar(2)}</span></h2>${list(n, option)}</section>`;
export const waitingDetail = (title) => top(title, { back: true, sub: true }) + `<section class="card-glass sk next-sh"><div><small>${bar(2)}</small><h2>${bar(3)}</h2><p>${bar(3)}</p></div><i class="sh btn-bar act-sh"></i></section><div class="cols"><div class="stack">${panel(4)}${panel(3)}</div><div class="stack">${panel(2)}${panel(2)}</div></div>`;

const SCREENS = {
  home: () => `${top('', { action: true, sub: true })}<ul class="tiles">${times(4, `<li class="sk"><a class="card-glass"><strong>${bar(2)}</strong><span>${bar(4)}</span></a></li>`)}</ul><div class="cols"><section class="card-glass"><h2><span class="sk">${bar(3)}</span></h2><ul class="rows">${times(4, row)}</ul></section>${panel(8)}</div>`,
  orders: () => top('Orders', { action: true }) + finder(1) + tabs + list(6),
  requests: () => top('Requests') + finder(0) + tabs + list(6),
  charts: () => { const grid = read('owner-charts', {})?.view !== 'list', shelf = (n) => `<section class="shelf"><h2 class="shelf-head sk"><span class="fold-sh">${bar(2)}</span></h2>${grid ? `<ul class="prints">${times(n, printed)}</ul>` : list(n, chart, ' sort')}</section>`;
    return top('Charts', { action: true, sub: true }) + `<dl class="tally card-glass sk">${times(4, `<div><dt>${bar(4)}</dt><dd>${bar(2)}</dd></div>`)}</dl>` + finder(2).replace(' always', '').replace('</div>', '<i class="sh field-sh views-sh"></i></div>') + tabs + `<div class="shelves">${shelf(4)}${shelf(4)}</div>`; },
  grades: () => top('Grades and subjects', { sub: true }) + `<ul class="grades-sh">${times(7, grade)}</ul>`,
  bundles: () => top('Bundles', { action: true, sub: true }) + list(3, bundle, ' sort bundles-sh'),
  website: () => top('Website') + tabs + `<div class="editor one"><section class="set"><h2><span class="sk">${bar(2)}</span></h2><div class="card-glass stack sk">${times(5, '<i class="sh field-sh"></i>')}</div></section></div>`,
  settings: () => top('Settings') + `<div class="editor one"><div class="stack">${set(6)}${set(2)}</div></div>`,
};
export const waitingScreen = ([name, id]) => `<div class="screen" aria-busy="true"><p class="sr-only" role="status">Loading</p>${id && !['show', 'orders'].includes(id) && name !== 'website' ? waitingDetail() : (SCREENS[name] || SCREENS.home)()}</div>`;
export const waitingDoor = `<div class="sk door-hold" aria-hidden="true"><h1>${bar(4)}</h1><i class="sh field-sh"></i><i class="sh field-sh"></i><i class="sh btn-bar"></i></div>`;
