// Meet Conroy · "Created by MeetConroy.si": the ONE small credit on every document the app makes for the person (the owner,
// 27 December 2026: "things live invoice etc, that will be created from the app let's put the attention to the app and say
// created by meetconroy.si"; docs/CHANGES-2026-12-27.md "Shop page, document credit and Smart wording").
//
//   import { CREDIT_SITE, CREDIT_URL, creditText, pdfCredit, creditLines, fitCredit } from './credit.js';
//   creditText()          → "Created by MeetConroy.si" in the language in use: t('Created by {site}'), so every language
//                           puts the name where it belongs ("{site} द्वारा बनाया गया", "由 {site} 创建"); the name itself is
//                           never translated
//   creditText('en')      → always the English words (a plain-text copy whose other words are English: chat and notes)
//   pdfCredit(doc, line, x, y, { align, bold })
//                         → draws one line of a jsPDF page that holds the name (the credit alone, or a longer line such as
//                           "Payments by Whop · tashasbeauty.com · Created by MeetConroy.si"), the name as a link to
//                           https://meetconroy.si (a link annotation over it); → the width drawn. In a right-to-left page
//                           (makePDF mirrors Arabic) the pieces sit right to left and the link follows the name; an
//                           Arabic line on a page that is not mirrored (the QR sign) is laid from its right end
//   creditLines(doc, line, maxW, { bold, max = 2 })
//                         → a footer too long for one line, in at most two: the credit's words never split or cut, a
//                           break at a " · " first, no line starting or ending with "·", the business's own part cut
//                           short with "…" only when two lines are not enough (makePDF's footer)
//   fitCredit(own, credit, measure, max)
//                         → one line that ends with the whole credit, `own` cut short with "…" to the room left (the
//                           receipt picture's footer, measured by its canvas)
//
// Where: makePDF() puts it in every footer (js/downloads.js; spec.footer may hold it inside a longer sentence, as the CRM's
// reports do, and makePDF adds it to a footer that lacks it), so invoices, quotes, receipts, reports (the health check, the
// Monday report, the Daily Target, the CRM's reports, Run my business), chat and notes PDFs and Conroy's Brain carry it; the
// QR sign PDF (js/qr-art.js), the receipt picture and the invoice preview on screen (js/views/invoice.js), and the text copies
// of chats and notes and the receipt as text write it too. Never on what a seller sells or publishes under their business
// name (promo pictures, clips, captions, e-books, the shop page and its QR sign for a product, websites and apps from the
// builder: plan v2 item 140, "paid work has no badge or watermark") and never on data files (CSV, JSON, ZIP, vCard).
// Never the "Powered by" line: that line is for screens only (js/powered.js).
import { t } from './i18n.js';

export const CREDIT_SITE = 'MeetConroy.si';
export const CREDIT_URL = 'https://meetconroy.si';

/** "Created by MeetConroy.si" in the language in use, or always in English with creditText('en'). */
export function creditText(lang) {
  // a literal t('…') so tools/extract_strings.js collects it; {site} is the name, never a translator's
  return lang === 'en' ? `Created by ${CREDIT_SITE}` : t('Created by {site}', { site: CREDIT_SITE });
}

/**
 * Draw `line` at (x, y) (y is the baseline) in the doc's current font and colour, with the name as a link to
 * https://meetconroy.si. A line without the name is drawn as it is. bold: the name a step bolder than the words.
 * → the width drawn (user units).
 */
export function pdfCredit(doc, line, x, y, { align = 'left', bold = false } = {}) {
  const s = String(line ?? ''), at = s.indexOf(CREDIT_SITE);
  if (at < 0) { doc.text(s, x, y, align === 'left' ? undefined : { align }); return doc.getTextWidth(s); }
  const font = doc.getFont(), weight = bold ? 'bold' : font.fontStyle;
  const named = fn => { doc.setFont(font.fontName, weight); try { return fn(); } finally { doc.setFont(font.fontName, font.fontStyle); } };
  // the runs in reading order: the words around the name go down in runs split at each " · ", each placed by the font's
  // own widths (a viewer that stands in a font of its own for Helvetica, with a wider "·", then cannot push "Created by"
  // into the name), and the name itself. The spaces at a run's edges are runs of their own, placed as the font's spaces
  // and never drawn: words in another script are drawn as a picture, and a space at the end of an Arabic picture lands on
  // the far side of it, so "أُنشئ بواسطة" touched the name
  const runs = [];
  const words = p => p.split(/(\s*·\s*)/).forEach(r => {
    const [, a, core, b] = r.match(/^(\s*)([\s\S]*?)(\s*)$/);
    [a, core, b].forEach(q => { if (q) runs.push({ s: q, w: doc.getTextWidth(q) }); });
  });
  words(s.slice(0, at)); runs.push({ s: CREDIT_SITE, name: true, w: named(() => doc.getTextWidth(CREDIT_SITE)) }); words(s.slice(at + CREDIT_SITE.length));
  const total = runs.reduce((a, r) => a + r.w, 0);
  // which way the runs go: in reading order from the left; a right-to-left line (Arabic) on a page that is not mirrored
  // (the QR sign) from its right end, so it still reads right to left (makePDF mirrors an Arabic page itself: there each
  // run placed at x lands at W − x, and the runs already read right to left)
  const back = rtlLine(s) && doc.__mcDir !== 'rtl';
  const start = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  const size = doc.getFontSize() / doc.internal.scaleFactor;
  let xx = back ? start + total : start;
  runs.forEach(r => {
    const rx = back ? xx - r.w : xx;
    if (r.name) {
      named(() => doc.text(r.s, rx, y));
      // the link box covers the name from a little above its capitals to a little below its baseline
      doc.link(rx, y - size * 0.9, r.w, size * 1.2, { url: CREDIT_URL });
    } else if (r.s.trim()) doc.text(r.s, rx, y);
    xx = back ? xx - r.w : xx + r.w;
  });
  return total;
}

/**
 * A footer line that holds the credit, broken into at most `max` lines `maxW` wide (the doc's current font; bold: the name
 * drawn a step bolder, as pdfCredit draws it). Each line then goes to pdfCredit. The credit is laid out first: its words
 * ("Created by MeetConroy.si" in the language in use) never split across two lines and are never cut. A line breaks at a
 * " · " before it breaks between words, and a line never starts or ends with the "·". When the words still need more
 * lines, the business's own part (everything but the credit's part: "Payments by Whop", its website) is cut short with
 * "…", never the credit or the sentence it sits in (the CRM's "Check it with your accountant before you file.").
 * → [line, …] (a line that fits stays one line, exactly as given)
 */
export function creditLines(doc, line, maxW, { bold = false, max = 2 } = {}) {
  const s = String(line ?? '').trim();
  if (!s) return [];
  const font = doc.getFont();
  let extra = 0;                                         // how much wider the name is in bold
  if (bold && s.includes(CREDIT_SITE)) {
    doc.setFont(font.fontName, 'bold'); extra = doc.getTextWidth(CREDIT_SITE); doc.setFont(font.fontName, font.fontStyle);
    extra -= doc.getTextWidth(CREDIT_SITE);
  }
  const wOf = l => doc.getTextWidth(l) + (l.includes(CREDIT_SITE) ? extra : 0);
  const fits = l => wOf(l) <= maxW + 0.01;
  if (fits(s) || max < 2) return [s];
  const phrase = creditText();
  // a segment's units, split at its spaces but never inside the credit's words (or, where a sentence puts the name its
  // own way, inside the name); a unit wider than a whole line (a long address, a sentence written without spaces) is
  // broken by the doc itself, the name kept whole
  const unitsOf = seg => {
    let keep = seg.indexOf(phrase), len = phrase.length;
    if (keep < 0) { keep = seg.indexOf(CREDIT_SITE); len = CREDIT_SITE.length; }
    const out = []; let from = 0;
    const push = (u, sep) => {
      if (!u) return;
      if (fits(u)) { out.push({ s: u, sep }); return; }
      const k = u.indexOf(CREDIT_SITE);
      const bits = k < 0 ? [u] : [u.slice(0, k), CREDIT_SITE, u.slice(k + CREDIT_SITE.length)];
      bits.filter(Boolean).forEach((b, i) => (b === CREDIT_SITE ? [b] : doc.splitTextToSize(b, maxW))
        .forEach((p, j) => out.push({ s: p, sep: i === 0 && j === 0 ? sep : '' })));
    };
    for (let i = 0; i <= seg.length; i++) {
      if (i < seg.length && (seg[i] !== ' ' || (keep >= 0 && i > keep && i < keep + len))) continue;
      push(seg.slice(from, i), out.length ? ' ' : null); from = i + 1;
    }
    return out;
  };
  const SEP = ' · ', segs = s.split(SEP);
  const pack = list => {                                 // greedy: as much on each line as fits
    const lines = []; let cur = '';
    list.forEach(u => {
      const next = cur ? cur + (u.sep ?? SEP) + u.s : u.s;
      if (cur && !fits(next)) { lines.push(cur); cur = u.s; } else cur = next;
    });
    if (cur) lines.push(cur);
    return lines;
  };
  const all = pack(segs.flatMap(unitsOf));
  if (all.length <= max) return all;
  // too long: the credit's part first, whole; the business's own part in the lines left over, cut short with "…"
  const ci = segs.findIndex(x => x.includes(CREDIT_SITE));
  if (ci < 0) return all.slice(0, max - 1).concat(clipTo(doc, all.slice(max - 1).join(' '), maxW, wOf));
  const mine = pack(unitsOf(segs[ci]));
  if (mine.length >= max) return mine.slice(0, max - 1).concat(clipTo(doc, mine.slice(max - 1).join(' '), maxW, wOf, true));
  const rest = segs.filter((_, i) => i !== ci).flatMap(unitsOf), room = max - mine.length;
  const own = pack(rest);
  const head = own.length <= room ? own : own.slice(0, room - 1).concat(clipTo(doc, own.slice(room - 1).join(SEP), maxW, wOf));
  return ci === 0 ? mine.concat(head) : head.concat(mine);
}
/** s cut short with "…" to fit maxW; keepName: never cut inside the name (cut the words after it instead) */
function clipTo(doc, s, maxW, wOf, keepName = false) {
  if (wOf(s) <= maxW + 0.01) return s;
  const floor = keepName && s.includes(CREDIT_SITE) ? s.indexOf(CREDIT_SITE) + CREDIT_SITE.length : 0;
  const a = Array.from(s);
  let n = a.length;
  while (n > 0 && Array.from(s).slice(0, n).join('').length > floor && wOf(a.slice(0, n).join('').replace(/[\s·]+$/, '') + '…') > maxW + 0.01) n--;
  const cut = a.slice(0, n).join('').replace(/[\s·]+$/, '');
  return cut ? `${cut}…` : '';
}

/**
 * One line that ends with the credit, fitted to `max` with `measure` (a canvas's measureText width, or any other):
 * `own` (the business's part, "Payments by Whop · tashasbeauty.com") is cut short with "…" to the room the credit leaves;
 * the credit itself is never cut. The receipt picture draws its footer with it. → the line
 */
export function fitCredit(own, credit, measure, max) {
  own = String(own ?? '').trim(); credit = String(credit ?? creditText());
  const tail = own ? ` · ${credit}` : credit;
  if (!own || measure(own + tail) <= max) return own + tail;
  const room = max - measure(tail), a = Array.from(own);
  let n = a.length;
  while (n > 0 && measure(a.slice(0, n).join('').replace(/[\s·]+$/, '') + '…') > room) n--;
  const cut = a.slice(0, n).join('').replace(/[\s·]+$/, '');
  return cut ? `${cut}…${tail}` : credit;
}

const RTL_CH = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
/** true when the first letter of s is written right to left (Arabic, Hebrew) */
function rtlLine(s) {
  for (const ch of String(s)) { if (RTL_CH.test(ch) || ch === '\u200F') return true; if (ch === '\u200E' || /\p{L}/u.test(ch)) return false; }
  return false;
}
