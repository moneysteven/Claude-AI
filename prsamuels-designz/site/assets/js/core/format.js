export const money = (n, currency = 'JMD') => `${currency} $${Number(n).toLocaleString('en-JM')}`;

const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/* Use on every value that goes into an HTML string. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => map[c]);
/* Order references and account numbers, in the font with the slashed zero. */
export const code = (s) => `<span class="code">${esc(s)}</span>`;

/* A dialling link for any number. Ten digits are Jamaica and the +1 area. */
export const phoneKey = (s = '') => s.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const abroad = (s) => /^\s*\+(?!\s*1)/.test(s);
export const goodPhone = (s = '') => (abroad(s) ? /^[2-9]\d{7,14}$/.test(s.replace(/\D/g, '')) : /^[2-9]\d{2}[2-9]\d{6}$/.test(phoneKey(s)));
export const dial = (s = '') => { const d = phoneKey(s); return abroad(s) ? `+${s.replace(/\D/g, '')}` : d.length === 10 ? `+1${d}` : d; };

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
