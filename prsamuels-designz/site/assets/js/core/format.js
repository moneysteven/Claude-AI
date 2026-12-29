export const money = (n, currency = 'JMD') => `${currency} $${Number(n).toLocaleString('en-JM')}`;

const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/* Use on every value that goes into an HTML string. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => map[c]);
/* Order references and account numbers, in the font with the slashed zero. */
export const code = (s) => `<span class="code">${esc(s)}</span>`;

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
