// Small helpers shared by the staff routes.
const flash = (req, type, text) => { req.session.flash = { type, text }; };
const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const notFound = (res, what, back) => res.status(404).render('message', { title: `${what} not found`, message: `That ${what.toLowerCase()} doesn’t exist any more.`, back });
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const sendCsv = (res, name, rows) => res.type('text/csv').set('Content-Disposition', `attachment; filename="${name}"`).send('﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n');
const wantsJson = (req) => /json/.test(req.get('accept') || '');
// tabs for a section: [[href, label, count?]] -> [{href,label,count,here}]
function tabs(req, list) {
  const cur = (req.baseUrl + (req.path === '/' ? '' : req.path)).replace(/\/+$/, '');
  const hit = list.map(([href]) => href.split('?')[0]).filter((h) => cur === h || cur.startsWith(h + '/')).sort((a, b) => b.length - a.length)[0];
  return list.map(([href, label, count]) => ({ href, label, count, here: href.split('?')[0] === hit }));
}
module.exports = { flash, asArray, notFound, csvCell, sendCsv, wantsJson, tabs };
