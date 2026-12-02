// #conroy · Conroy chat (master prompt section 7 item 4). Owned by the conroy builder; CSS lives in css/views/conroy.css
// under .v-conroy. Contract: docs/VIEW-CONTRACT.md.
//
// What lives here:
//   - a full-height chat: the living Conroy mark (hero + sticky bar) follows the conversation:
//     idle → listening (blue ripples) → thinking (neural pulses) → speaking (spark pulses per word) → success (gold glint)
//   - replies stream in. Inside a claude.ai Artifact with the `sample` capability, Conroy answers for real
//     (called only on Send, never on load). Otherwise, or on any refusal, scripted replies that are labelled "Demo reply".
//   - "Lowest usage" pill + Build mode switch (Build mode = the bigger model tier live, bigger jobs in the demo)
//   - the draft in the composer saves itself (mc-conroy-draft) and the chat is kept (mc-conroy-thread)
//   - mic: there is no real microphone in the preview, so listening is simulated, with typed input and tap-to-say phrases
//   - caption cards: Copy · Send to Auto Post · Download (TXT / PNG / ZIP through the shared Download sheet)
//   - menu: Download chat (TXT / PDF, real files), Privacy, Start a new chat
//   - deep links: #conroy?voice=1 starts listening; #conroy?ask=<text> pre-fills the composer
//   - toasts (shell ones, e.g. the DEMO badge) are lifted above the composer dock with ui.setShell({ toastLift })

import { icon } from '../icons.js';
import * as data from '../data.js';
import { esc, store, announce, openSheet, openDownloadSheet, haptic, reduceMotion, wait, setShell } from '../ui.js';
import { makePDF, makeZip, slug, MIME } from '../downloads.js';

export const meta = { title: 'Conroy', tabbar: false, back: 'home' };

const { DEMO } = data;
const TZ = data.TZ || 'America/Jamaica';
const KEY_THREAD = 'conroy-thread', KEY_DRAFT = 'conroy-draft', KEY_BUILD = 'conroy-build', KEY_OUTBOX = 'conroy-autopost-outbox';
const PERMANENT = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'session_expired']);
const STOP_SVG = '<svg class="cx-go__i" data-i="stop" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2.6" fill="currentColor"/></svg>';

/* ------------------------------------------------------------------ small helpers */
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const hhmm = ms => timeFmt.format(new Date(ms)).replace(/[\s ]*([AP])M$/i, (m, a) => a.toLowerCase() + 'm');
const dayOf = ms => data.jaParts(new Date(ms)).iso;
const dayLabel = iso => data.relDay(iso);
let uidN = 0;
const uid = () => `m${Date.now().toString(36)}${(uidN++).toString(36)}`;
const svc = id => DEMO.services.find(s => s.id === id);
const SP = () => data.jmd(svc('silk-press')?.price || 4500);
const firstName = n => String(n || '').split(' ')[0];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function hoursText(k) {
  const s = (DEMO.hours[k] || [])[0];
  return s ? `${data.fmtTime(s[0])} to ${data.fmtTime(s[1])}` : '';
}
function nextOpenDays(n) {
  const out = []; let iso = data.jaToday();
  for (let i = 0; i < 14 && out.length < n; i++) { iso = data.addDays(iso, 1); const k = DAY_KEYS[data.weekday(iso)]; if ((DEMO.hours[k] || []).length) out.push(k); }
  return out;
}

/* Conroy's text → safe HTML: paragraphs, "- " bullets, numbered lists. Markdown emphasis is dropped. */
function formatText(t) {
  const clean = String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^#{1,6}\s+/gm, '').replace(/\r/g, '');
  return clean.split(/\n{2,}/).map(block => {
    const lines = block.split('\n').filter(l => l.trim());
    if (!lines.length) return '';
    if (lines.every(l => /^\s*[-•*]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${esc(l.replace(/^\s*[-•*]\s+/, ''))}</li>`).join('')}</ul>`;
    if (lines.every(l => /^\s*\d+[.)]\s+/.test(l))) return `<ol>${lines.map(l => `<li>${esc(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`).join('')}</ol>`;
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('');
}

/* Live answers mark caption drafts like [[CAPTION]] … [[/CAPTION]] (asked for in the rules turn). */
function parseLive(text) {
  const src = String(text || '');
  const drafts = []; let body = '', partial = null, last = 0;
  const re = /\[\[CAPTION\]\]([\s\S]*?)(\[\[\/CAPTION\]\]|$)/g; let m;
  while ((m = re.exec(src))) {
    body += src.slice(last, m.index);
    if (m[2]) { const c = m[1].trim(); if (c) drafts.push(c); last = re.lastIndex; }
    else { partial = m[1].trim(); last = src.length; break; }
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  if (last < src.length) body += src.slice(last);
  body = body.replace(/\[\[?\/?[A-Z]*\]?$/, '').replace(/\n{3,}/g, '\n\n').trim();
  return { body, drafts, partial };
}

/* ------------------------------------------------------------------ the demo brain (scripted, from DEMO only) */
function captionFor(k, { price = false, short = false } = {}) {
  const day = data.DAY_NAMES[k], hrs = hoursText(k);
  const close = (DEMO.hours[k] || [])[0]?.[1];
  const ws = data.jmd(svc('wash-set')?.price || 3000), tr = data.jmd(svc('treatment')?.price || 2500);
  if (!hrs) return null;
  if (k === 'sun') {
    if (short) return `Silk Press Sunday, ${hrs}. ${price ? SP() + '. ' : ''}Book on WhatsApp.${price ? '' : ' [YOUR PRICE]'}`;
    return price ? `Silk Press Sunday is here. Sleek, shiny, swing-ready hair, every Sunday ${hrs}. Silk press ${SP()}. Book your chair on WhatsApp.`
      : `Silk Press Sunday is here. Sleek, shiny, swing-ready hair, every Sunday ${hrs}. Book your chair on WhatsApp. [YOUR PRICE]`;
  }
  if (k === 'thu' || k === 'fri') {
    if (short) return `${day}: open till ${data.fmtTime(close)}. Silk press ${SP()}. Book on WhatsApp.`;
    return `${day} we're open till ${data.fmtTime(close)}. Come get your hair done after work: wash & set ${ws}, silk press ${SP()}. Book your chair on WhatsApp.`;
  }
  if (k === 'sat') {
    if (short) return `Saturday ${hrs}. Book your chair on WhatsApp.`;
    return `Saturday ${hrs}. Silk press, braids and treatments, all under one roof. Message us on WhatsApp to book your chair.`;
  }
  if (k === 'tue') return short ? `Treatment Tuesday: deep treatment ${tr}. Book on WhatsApp.` : `Treatment Tuesday: give your hair a drink. Deep treatment with steam, ${tr}. Open ${hrs}. Book on WhatsApp.`;
  return short ? `${day} reset: deep treatment ${tr}. Book on WhatsApp.` : `Midweek reset: deep treatment with steam, ${tr}. Open ${day} ${hrs}. Book your chair on WhatsApp.`;
}
const capDraft = (k, opts = {}) => ({ kind: 'caption', label: data.DAY_NAMES[k], day: k, price: !!opts.price || k !== 'sun', short: !!opts.short,
  caption: captionFor(k, opts), media: k === 'sun' ? 'promo-silk-press' : null });

function priceListCaption() {
  const by = id => data.jmd(svc(id)?.price || 0);
  return `Price list at ${DEMO.business.name}: Silk Press ${by('silk-press')} · Wash & Set ${by('wash-set')} · Braids from ${by('braids')} · Deep Treatment ${by('treatment')} · Trim ${by('trim')}. Book your chair on WhatsApp.`;
}
function owedInvoices() {
  return DEMO.invoices.filter(i => i.status === 'overdue' || i.status === 'sent')
    .map(i => ({ ...i, total: data.invoiceTotal(i), age: data.daysBetween(i.issued, data.jaToday()) })).sort((a, b) => b.age - a.age);
}
function reminderFor(inv) {
  return { kind: 'message', label: `Reminder for ${inv.client}`, invoice: inv.id,
    caption: `Hi ${firstName(inv.client)}, hope you're good. Just a friendly reminder that invoice ${inv.id} for ${data.jmd(inv.total)} is still open. Let me know if you have any questions. Thanks so much. ${DEMO.business.owner}` };
}
function dayIn(t) {
  const m = t.match(/\b(sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?\b/);
  if (!m) return null;
  const w = m[1];
  return w.startsWith('sun') ? 'sun' : w.startsWith('mon') ? 'mon' : w.startsWith('tu') ? 'tue' : w.startsWith('we') ? 'wed' : w.startsWith('th') ? 'thu' : w.startsWith('fr') ? 'fri' : 'sat';
}

function demoReply(raw, S) {
  const t = ` ${String(raw).toLowerCase().replace(/[’`]/g, "'")} `;
  const lastC = [...S.thread].reverse().find(m => m.from === 'conroy' && m.status !== 'thinking');
  const lastCap = [...S.thread].reverse().flatMap(m => (m.drafts || []).filter(d => d.kind === 'caption').slice(-1)).find(Boolean);
  const yes = /\b(yes|yeah|yah|ya|yep|sure|ok|okay|go ahead|do it|please do|put (it|that|di|the)|add (it|the|di))\b/.test(t);
  const B = S.build;

  // follow-ups on the last thing Conroy offered
  if (yes && lastC?.ask) {
    const ask = lastC.ask;
    if (ask === 'price-in-post') return { text: `Done. Here it is with the price in, so people don't have to ask first.`, drafts: [capDraft('sun', { price: true })], chips: ['Make it shorter', 'Write one for Thursday'] };
    if (ask === 'price-post') return { text: `Here's a price list post. Pin it to your profile too, so nobody has to ask.`, drafts: [{ kind: 'caption', label: 'Price list', caption: priceListCaption() }], chips: ['Write a Sunday post', 'How mi a do today?'] };
    if (ask === 'miss-you') return { text: `Here's a short one you can send on WhatsApp. Warm, no pressure.`, drafts: [{ kind: 'message', label: 'We miss you', caption: `Hi! It's ${DEMO.business.owner} from ${DEMO.business.name}. We miss you. Your chair is ready whenever you are. Message me here to book.` }], chips: ['Who owe mi money?'] };
    if (ask === 'reminder') { const o = owedInvoices(); return { text: `Here's a friendly reminder for ${o[0].client}. Copy it into WhatsApp, or download it.`, drafts: [reminderFor(o[0])], links: [{ label: `Open ${o[0].id}`, href: `#invoice?id=${o[0].id}`, icon: 'receipt' }] }; }
    if (ask === 'tuesday') return { text: `Here's one for Tuesday.`, drafts: [capDraft('tue')], chips: ['Make it shorter'] };
  }
  if (/\b(no|nah|not now|later|mi good|i'm good|im good)\b/.test(t) && lastC?.ask) return { text: `No problem. I'm right here when you need me.`, chips: ['Write a Sunday post', 'How mi a do today?'] };

  // shorter / price tweaks on the last caption
  if (/\b(shorter|short|cut it|less words|mek it short|make it short|too long)\b/.test(t) && lastCap) {
    const k = lastCap.day || 'sun';
    const d = lastCap.day ? capDraft(k, { price: lastCap.price, short: true }) : { ...lastCap, caption: lastCap.caption.split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.') };
    return { text: `Shorter, same feel:`, drafts: [d], chips: lastCap.price ? ['Write one for Thursday'] : [`Put ${SP()} in`, 'Write one for Thursday'] };
  }
  if (/\b(put|add|show|include)\b.*\b(price|j\$|cost)\b/.test(t) && lastCap?.day) {
    return { text: `Price is in. Here you go:`, drafts: [capDraft(lastCap.day, { price: true, short: lastCap.short })], chips: ['Make it shorter'] };
  }

  // a message to a client by name ("Text Shanique bout Sunday", "Remind Natalie fi pay")
  const who = DEMO.clients.find(c => t.includes(` ${firstName(c.name).toLowerCase()}`));
  if (who && /\b(text|message|msg|tell|ask|remind|send|write|whatsapp|call|link)\b/.test(t)) {
    const inv = owedInvoices().find(i => i.client === who.name);
    if (inv && /\b(pay|paid|owe|owing|money|invoice|bill|remind)\b/.test(t)) return { text: `Here's a friendly reminder for ${who.name}. ${data.jmd(inv.total)} is still open on ${inv.id} (sample).`, drafts: [reminderFor(inv)], links: [{ label: `Open ${inv.id}`, href: `#invoice?id=${inv.id}`, icon: 'receipt' }] };
    const k = dayIn(t), hrs = k ? hoursText(k) : '';
    const topic = k && hrs ? `We're open ${data.DAY_NAMES[k]} ${hrs}.${who.note && /sunday morning/i.test(who.note) && k === 'sun' ? ' Want your usual morning chair?' : ' Want me to save you a chair?'}`
      : `It's been a little while since your last ${who.service.toLowerCase()}. Want me to save you a chair this week?`;
    return { text: `Here's a short message for ${firstName(who.name)}. Copy it into WhatsApp.${who.note ? ` Your notes say "${who.note}" (sample).` : ''}`,
      drafts: [{ kind: 'message', label: `For ${who.name}`, caption: `Hi ${firstName(who.name)}, it's ${DEMO.business.owner} from ${DEMO.business.name}. ${topic} Message me back and I'll book you in.` }], chips: ['Who owe mi money?'] };
  }

  // posts, captions, promos
  if (/\b(post|caption|promo|promote|flyer|advert|ad|ads|tell people|instagram|facebook|status|announce|market)\b/.test(t)) {
    if (/\b(price list|prices)\b/.test(t)) return { text: `Here's a price list post. Pin it to your profile too, so nobody has to ask.`, drafts: [{ kind: 'caption', label: 'Price list', caption: priceListCaption() }] };
    if (B) {
      const days = nextOpenDays(3);
      return { text: `Build mode is on, so I planned a bit more: a post for each of your next three open days. Each one is ready to copy, send to Auto Post or download.`, drafts: days.map(k => capDraft(k)), chips: ['Make them shorter', 'Who owe mi money?'] };
    }
    const k = dayIn(t) || 'sun';
    if (!(DEMO.hours[k] || []).length) return { text: `You're closed on ${data.DAY_NAMES[k]}s (sample hours). Want a post for Tuesday instead?`, ask: 'tuesday', chips: ['Yes, do Tuesday', 'No, mi good'] };
    const intro = k === 'sun' ? `Got you, Tasha. Here's a Sunday post you can use.` : `Here's one for ${data.DAY_NAMES[k]}. Copy it, send it to Auto Post, or download it.`;
    return { text: intro, drafts: [capDraft(k)], chips: k === 'sun' ? [`Put ${SP()} in`, 'Make it shorter'] : ['Make it shorter', 'Write a Sunday post'] };
  }

  // money owed / invoices / reminders
  if (/\b(owe|owing|invoice|invoices|bill|unpaid|pay me|payment|paid|remind|reminder|quote)\b/.test(t)) {
    const o = owedInvoices(), sum = o.reduce((s, i) => s + i.total, 0);
    const lines = o.map(i => `- ${i.client}: ${data.jmd(i.total)} (${i.id}, ${i.status === 'overdue' ? 'overdue' : 'sent'})`).join('\n');
    if (B) return { text: `Build mode is on, so I wrote a friendly reminder for each one. ${data.jmd(sum)} is still owed (sample):\n\n${lines}`, drafts: o.map(reminderFor), links: [{ label: 'Open Quotes & Invoices', href: '#invoice', icon: 'receipt' }] };
    return { text: `${o.length} invoices are still open, ${data.jmd(sum)} in all (sample):\n\n${lines}\n\nWant me to write a friendly reminder for ${o[0].client}? Theirs is the oldest.`, ask: 'reminder', chips: ['Yes, write it', 'Not now'], links: [{ label: 'Open Quotes & Invoices', href: '#invoice', icon: 'receipt' }] };
  }

  // prices
  if (/\b(how much|price|prices|cost|charge|rate|rates|wah it cost)\b/.test(t)) {
    const list = DEMO.services.map(s => `- ${s.name}: ${data.jmd(s.price)}`).join('\n');
    if (B) return { text: `Your price list (sample):\n\n${list}\n\nBuild mode is on, so here's a price post too. People ask before they book, so this saves you replies.`, drafts: [{ kind: 'caption', label: 'Price list', caption: priceListCaption() }] };
    return { text: `Your price list (sample):\n\n${list}\n\nWant a price list post? People ask the price before they book.`, ask: 'price-post', chips: ['Yes, make a price post', 'Make an invoice'] };
  }

  // daily target
  if (/\b(target|sales|mek today|make today|made today|how (mi|me|i|wi|we) (a |deh |doing|do)|how am i doing|how's business|how is business|money today)\b/.test(t)) {
    const T = DEMO.target, left = Math.max(0, T.goal - T.sofar), pct = Math.round((T.sofar / T.goal) * 100), n = Math.ceil(left / (svc('silk-press')?.price || 4500));
    return { text: `You're at ${data.jmd(T.sofar)} of your ${data.jmd(T.goal)} target today (sample). That's ${pct}%. ${left ? `${n === 1 ? 'One more silk press' : `${n === 2 ? 'Two' : n} more silk presses`} would get you there.` : 'You hit it. Well done.'}`, chips: ['Write a post to fill a chair', "What's slowing me down?"] };
  }

  // bottlenecks
  if (/\b(slow|slowing|bottleneck|problem|wrong|improve|better|grow|stuck|week)\b/.test(t)) {
    const b = DEMO.bottlenecks.items[0];
    return { text: `The biggest one this week (sample): ${b.title.toLowerCase()}. ${b.impact}.\n\nEasy fix: ${b.fix}`, links: [{ label: 'See the Monday report', href: '#home', icon: 'chart' }], chips: ['Write a Sunday post', 'Run a health check'] };
  }
  if (/\bhealth\b/.test(t)) return { text: `Good idea. The health check looks at money, customers, marketing and time, then gives you three things to work on.`, links: [{ label: 'Run a Business health check', href: '#health', icon: 'pulse' }] };

  // hours
  if (/\b(hours|open|close|closing|what time|wha time|when)\b/.test(t)) {
    const list = data.DAY_ORDER.map(k => `- ${data.DAY_NAMES[k]}: ${hoursText(k) || 'closed'}`).join('\n');
    return { text: `Your hours (sample):\n\n${list}`, chips: ['Write a Sunday post'] };
  }

  // clients
  if (/\b(client|clients|customer|customers|regular|regulars)\b/.test(t)) {
    const away = DEMO.clients.filter(c => data.daysBetween(c.last, data.jaToday()) > 21);
    const top = [...DEMO.clients].sort((a, b) => b.visits - a.visits)[0];
    return { text: `You have ${DEMO.clients.length} clients in your list (sample). ${top.name} comes the most, ${top.visits} visits.${away.length ? ` ${away.map(c => c.name).join(' and ')} haven't been in for over three weeks. Want a friendly "we miss you" message for them?` : ''}`, ask: away.length ? 'miss-you' : null, chips: away.length ? ['Yes, write it', 'Not now'] : [] };
  }

  // invoice making
  if (/\b(make|new|create|send)\b.*\b(invoice|quote)\b/.test(t)) return { text: `Quotes & Invoices makes the PDF right on your phone. Then you send it on WhatsApp.`, links: [{ label: 'Make an invoice', href: '#invoice', icon: 'receipt' }] };

  // hello, thanks
  if (/\b(hi|hello|hey|wah gwaan|wha gwaan|whaap|yo|morning|mornin|good morning|afternoon|evening|evenin|yuh good|you good|how are you|wah deh)\b/.test(t)) return { text: `${data.greeting().word}, Tasha. I'm good, thanks. What are we working on today?`, chips: ['Write a Sunday post', 'How mi a do today?', 'Who owe mi money?'] };
  if (/\b(thank|thanks|tanks|thx|bless|blessings|respect|appreciate|nice|great|perfect)\b/.test(t)) return { text: `Anytime, Tasha. I'm right here.`, chips: ['Write one for Thursday', "What's slowing me down?"] };

  return { text: `Got you. This is a demo, so I only know a few things here: posts, prices, hours, invoices, your clients, your daily target and what's slowing the business. Try one of these.`, chips: ['Write a Sunday post', 'How mi a do today?', 'Who owe mi money?'] };
}
// Quick-reply chips that are really links, not messages
const CHIP_LINKS = { 'Make an invoice': '#invoice', 'Run a health check': '#health' };

/* ------------------------------------------------------------------ live rules (no system role: a leading user turn) */
function rulesTurn(S) {
  const B = DEMO.business;
  const svcs = DEMO.services.map(s => `${s.name} ${data.jmd(s.price)} (${s.mins} min${s.note ? ', ' + s.note : ''})`).join('; ');
  const hrs = data.DAY_ORDER.map(k => `${data.DAY_NAMES[k]} ${hoursText(k) || 'closed'}`).join('; ');
  const owed = owedInvoices().map(i => `${i.id} ${i.client} ${data.jmd(i.total)} ${i.status}, issued ${i.age} days ago`).join('; ');
  const T = DEMO.target;
  const bn = DEMO.bottlenecks.items.map(b => `${b.rank}) ${b.title}: ${b.impact}. Fix: ${b.fix}`).join(' ');
  const clients = DEMO.clients.map(c => `${c.name} (${c.visits} visits, last ${data.daysBetween(c.last, data.jaToday())} days ago, ${c.service})`).join('; ');
  return [
    `You are Conroy, the AI business best friend inside the Meet Conroy app (meetconroy.si), made in Jamaica for small-business owners and founders. You are chatting with ${B.owner}, owner of ${B.name} in ${B.area}.`,
    `IMPORTANT: this is a DEMO business. Every number below is sample data. Never present it as real outside this chat.`,
    `VOICE: a warm, sharp best friend who knows business. Short sentences. Plain words a 12-year-old can follow. Light Jamaican warmth only in a greeting (for example "Mornin'"), never forced. Never judgy, never salesy, no fake urgency, no hype. No emoji. Plain text only: no headings, no tables, no bold. If a list helps, use at most 5 short lines that start with "- ".`,
    `PATOIS: ${B.owner} may write in Jamaican Patois. Understand it fully and answer in plain, warm English. Never correct her and never translate her words back to her.`,
    S.build ? `MODE: Build mode is ON. She wants a bigger job done: you may use up to 200 words, lay out steps, and give up to 3 caption drafts.`
      : `MODE: Lowest usage mode. Keep answers under 70 words. One caption draft at most.`,
    `FACTS: Only use the business data below. If you do not know a price, number or fact, say so plainly and suggest she adds it. Never make up stats, reviews or results. Never quote Meet Conroy plan prices or usage numbers. Money looks like J$4,500 (JMD) or US$9.`,
    `CAPTIONS: when she asks for a social media post, caption or promo, write each ready-to-post caption between a line [[CAPTION]] and a line [[/CAPTION]]. Under 280 characters, no emoji, at most 2 hashtags. If a price is unknown write [YOUR PRICE]. Put a one-line intro before the caption.`,
    `APP: Things she can open in the app: Quotes & Invoices (makes a PDF on her phone to send on WhatsApp), Auto Post (schedules posts), Business health check, Business Card, QR codes, Smart Notes, Library. Everything she makes can be downloaded, and downloading never uses her plan.`,
    `TODAY: ${data.eyebrowDate().toLowerCase()} in Jamaica (America/Jamaica time).`,
    `BUSINESS DATA (sample): Services and prices: ${svcs}. Opening hours: ${hrs}. Today's target ${data.jmd(T.goal)}, made so far ${data.jmd(T.sofar)}, ${T.bookings} bookings. Open invoices: ${owed}. This week's bottlenecks: ${bn} Clients: ${clients}.`,
    `Reply to her latest message now.`,
  ].join('\n\n');
}

/* ------------------------------------------------------------------ mount */
export function mount(root, ctx) {
  const reduce = ctx.reduceMotion || reduceMotion();
  const B = DEMO.business;
  const S = {
    thread: loadThread(),
    build: store.get(KEY_BUILD, false) === true,
    busy: false, listening: false, saying: false, presence: 'idle', ctl: null, liveOff: false, privacyOk: false,
  };
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  ctx.onCleanup(() => { timers.forEach(clearTimeout); S.ctl?.abort(); });

  // Warm the capability lookup (asks nothing, spends nothing). sample() itself is only called on Send.
  const samplePromise = (() => { try { return window.claude && typeof window.claude.use === 'function' ? Promise.resolve(window.claude.use('sample')).catch(() => null) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } })();

  const heroSize = ctx.isDesktop() ? 168 : 140;
  const starters = ['Write a post for Sunday', 'How mi a do today?', 'Who owe mi money?', "What's slowing me down?"];
  const sayThese = ['Mi need a post fi Thursday', 'How mi a do today?', 'Who owe mi money?'];

  root.innerHTML = `
  <div class="cx" data-presence="idle">
    <header class="cx-hero" aria-labelledby="cx-title">
      <div class="ambient" aria-hidden="true"></div>
      <div class="cx-hero__stage" style="--m:${heroSize}px">
        <svg class="cx-orbit" viewBox="0 0 200 200" aria-hidden="true">
          <circle class="cx-orbit__r1" cx="100" cy="100" r="97"/>
          <circle class="cx-orbit__r2" cx="100" cy="100" r="88" pathLength="100"/>
          <g class="cx-orbit__pads"><circle cx="100" cy="3" r="2.6"/><circle cx="197" cy="100" r="2"/><circle cx="31.4" cy="168.6" r="2.2"/><circle cx="168.6" cy="31.4" r="1.6"/></g>
        </svg>
        <conroy-mark class="cx-hero__mark" size="${heroSize}" state="idle"></conroy-mark>
        <p class="cx-presence" aria-hidden="true"><span class="cx-presence__dot"></span><span data-presence-text>Here for you</span></p>
      </div>
      <div class="cx-hero__words">
        <p class="eyebrow eyebrow--gold eyebrow--diamond cx-hero__eyebrow">Your business best friend</p>
        <h1 class="display cx-title" id="cx-title"><span class="mask"><span>Talk to me,</span></span><span class="mask"><span><span class="gold">Tasha.</span></span></span></h1>
        <p class="cx-hero__lede">Ask in plain words or Patois. I keep it short, and anything I make is yours to download.</p>
      </div>
      <div class="cx-side">
        <p class="eyebrow">Try asking</p>
        <div class="cx-side__starters">${starters.map(s => `<button type="button" class="chip chip--neural" data-act="send" data-text="${esc(s)}">${icon('sparkle')}<span>${esc(s)}</span></button>`).join('')}</div>
        <p class="eyebrow cx-side__dl-eyebrow">This chat</p>
        <div class="cx-side__dl">
          <button type="button" class="btn btn--ghost btn--sm" data-act="dl-chat" data-fmt="txt">${icon('download')}<span>Download TXT</span></button>
          <button type="button" class="btn btn--ghost btn--sm" data-act="dl-chat" data-fmt="pdf">${icon('pdf')}<span>Download PDF</span></button>
        </div>
      </div>
    </header>

    <div class="cx-main">
      <div class="cx-bar">
        <div class="cx-bar__id" aria-hidden="true">
          <conroy-mark size="40" state="idle"></conroy-mark>
          <span class="cx-bar__who"><span class="cx-bar__name">Conroy</span><span class="cx-bar__status" data-presence-text>Here for you</span></span>
        </div>
        <p class="eyebrow cx-bar__label">Conversation</p>
        <span class="pill cx-usage" data-usage></span>
        <div class="cx-menu-wrap">
          <button type="button" class="btn btn--icon btn--quiet cx-menu-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="cx-menu" aria-label="Chat options">${icon('more')}</button>
          <div class="cx-menu" id="cx-menu" role="menu" aria-label="Chat options" hidden>
            <button type="button" role="menuitem" tabindex="-1" data-act="dl-chat" data-fmt="txt">${icon('file')}<span>Download chat <span class="cx-menu__fmt">TXT</span></span></button>
            <button type="button" role="menuitem" tabindex="-1" data-act="dl-chat" data-fmt="pdf">${icon('pdf')}<span>Download chat <span class="cx-menu__fmt">PDF</span></span></button>
            <button type="button" role="menuitem" tabindex="-1" data-act="privacy">${icon('shield')}<span>Privacy</span></button>
            <hr class="cx-menu__rule">
            <button type="button" role="menuitem" tabindex="-1" data-act="new-chat">${icon('refresh')}<span>Start a new chat</span></button>
          </div>
        </div>
      </div>

      <h2 class="sr-only" id="cx-conv">Conversation with Conroy</h2>
      <ol class="cx-thread" role="log" aria-live="off" aria-labelledby="cx-conv"></ol>

      <form class="cx-dock" novalidate>
        <div class="cx-dock__card">
        <div class="cx-privacy" role="group" aria-labelledby="cx-pv-t" hidden>
          <span class="icon-tile icon-tile--neural">${icon('shield')}</span>
          <div class="cx-privacy__text"><p class="cx-privacy__title" id="cx-pv-t">Private details</p><p class="cx-privacy__sub" data-pv-what>It has a phone number in it. Send it to Conroy anyway?</p></div>
          <div class="cx-privacy__acts"><button type="button" class="btn btn--quiet btn--sm" data-act="pv-edit">Edit first</button><button type="button" class="btn btn--solid btn--sm" data-act="pv-send">Send anyway</button></div>
        </div>
        <div class="cx-listen" hidden>
          <div class="cx-wave" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<span style="--i:${i};--h:${(0.22 + 0.78 * Math.sin(Math.PI * (i + 0.5) / 28)).toFixed(2)}"></span>`).join('')}</div>
          <p class="cx-listen__title" role="status"><span class="neural-text">Listening</span></p>
          <p class="cx-listen__note">This preview has no microphone. Type what you'd say, or tap one to say it:</p>
          <div class="chips chips--scroll cx-listen__say" role="group" aria-label="Things to say">${sayThese.map(s => `<button type="button" class="chip chip--neural" data-act="say" data-text="${esc(s)}">${icon('mic')}<span>${esc(s)}</span></button>`).join('')}</div>
        </div>
        <div class="cx-mode">
          <button type="button" class="switch" role="switch" aria-checked="${S.build}" aria-labelledby="cx-bm-l" aria-describedby="cx-bm-d" data-act="build"><span class="switch__track"></span></button>
          <p class="cx-mode__text"><span class="cx-mode__label" id="cx-bm-l">Build mode</span><span class="cx-mode__desc" id="cx-bm-d"></span></p>
        </div>
        <div class="cx-field">
          <span class="cx-saved" aria-hidden="true">${icon('check', { size: 14 })}<span data-saved-text>Draft saved</span></span>
          <label class="sr-only" for="cx-input">Message Conroy</label>
          <textarea class="cx-input" id="cx-input" rows="1" enterkeyhint="send" autocomplete="off" placeholder="Message Conroy"></textarea>
          <button type="button" class="btn btn--gold btn--icon cx-go" data-mode="mic" aria-label="Talk to Conroy">
            ${icon('mic', { cls: 'cx-go__i' })}${icon('send', { cls: 'cx-go__i' })}${STOP_SVG}${icon('close', { cls: 'cx-go__i' })}
          </button>
        </div>
        </div>
      </form>
    </div>
  </div>`;

  const $ = s => root.querySelector(s);
  const cx = $('.cx'), hero = $('.cx-hero'), thread = $('.cx-thread'), bar = $('.cx-bar');
  const input = $('#cx-input'), go = $('.cx-go'), dock = $('.cx-dock'), listen = $('.cx-listen'), privacy = $('.cx-privacy');
  const marks = [...root.querySelectorAll('.cx-hero__mark, .cx-bar__id conroy-mark')];
  const saved = $('.cx-saved'), savedText = $('[data-saved-text]');
  const menuBtn = $('.cx-menu-btn'), menu = $('#cx-menu');
  const sig = { signal: ctx.signal };
  // keep shell toasts above the composer dock (it changes height: listening, privacy, keyboard)
  if ('ResizeObserver' in window) {
    const lift = () => setShell({ toastLift: dock.getBoundingClientRect().height + 8 });
    const ro = new ResizeObserver(lift); ro.observe(dock); lift();
    ctx.onCleanup(() => ro.disconnect());
  }

  // tag the four morphing icons of the main button (mic → send → stop → close)
  const iconOrder = ['mic', 'send', 'stop', 'close'];
  go.querySelectorAll('svg').forEach((s, i) => { s.classList.add('cx-go__i'); if (!s.dataset.i) s.dataset.i = iconOrder[i]; });

  /* ---------------------------------------------------------------- presence (marks + status text) */
  const PRESENCE_TEXT = { idle: 'Here for you', thinking: 'Thinking…', speaking: 'Writing…', listening: 'Listening…' };
  function setPresence(p) {
    S.presence = p;
    cx.dataset.presence = p;
    marks.forEach(m => { m.state = p; });
    root.querySelectorAll('[data-presence-text]').forEach(el => { el.textContent = PRESENCE_TEXT[p] || PRESENCE_TEXT.idle; });
  }
  function glint() { setPresence('idle'); marks.forEach(m => m.success?.()); }   // status reads "Here for you" while the gold glint plays
  const speakPulse = () => marks.forEach(m => m.speak?.(.45 + Math.random() * .55));

  /* ---------------------------------------------------------------- usage pill + Build mode */
  function syncBuild() {
    const sw = $('[data-act="build"]');
    sw.setAttribute('aria-checked', String(S.build));
    $('#cx-bm-d').textContent = S.build ? 'On: for bigger jobs. Uses more of your plan.' : 'Off: quick answers, lowest usage.';
    const pill = $('[data-usage]');
    pill.className = `pill cx-usage ${S.build ? 'pill--gold' : 'pill--neural'}`;
    pill.innerHTML = S.build ? `${icon('hammer')}<span>Build mode</span>` : `${icon('bolt')}<span>Lowest usage</span>`;
    cx.classList.toggle('is-build', S.build);
  }
  syncBuild();

  /* ---------------------------------------------------------------- thread rendering */
  function mediaOf(d) { return d.media ? data.findLibrary(d.media) : null; }
  function draftHTML(m, d, i) {
    const lib = mediaOf(d), isCap = d.kind !== 'message';
    const sent = (m.sent || []).includes(i);
    const eyebrow = isCap ? 'Caption draft' : 'Message draft';
    return `<article class="card card--neural cx-draft${d.partial ? ' is-writing' : ''}" data-di="${i}">
      <div class="cx-draft__head">
        <p class="eyebrow eyebrow--neural">${icon(isCap ? 'sparkle' : 'message-share', { size: 14 })}<span>${esc(eyebrow)}</span></p>
        ${lib ? '<span class="pill pill--caps pill--gold">Sample</span>' : ''}
      </div>
      <div class="cx-draft__body">
        ${lib ? `<figure class="cx-draft__media"><img src="${esc(lib.thumb?.w480 || lib.src)}" width="480" height="600" alt="${esc(lib.title)}, sample image" loading="lazy" decoding="async"></figure>` : ''}
        <p class="cx-draft__text">${esc(d.caption)}${d.partial ? '<span class="cx-caret" aria-hidden="true"></span>' : ''}</p>
      </div>
      ${d.partial ? '' : `<p class="cx-draft__meta tnum">${[isCap ? d.label : d.label || '', `${d.caption.length} characters`, lib ? 'image attached' : ''].filter(Boolean).map(esc).join(' · ')}</p>
      <div class="cx-draft__acts">
        <button type="button" class="btn btn--ghost btn--sm" data-act="copy" data-mid="${m.id}" data-di="${i}">${icon('copy')}<span>Copy</span></button>
        ${isCap ? (sent ? `<a class="btn btn--ghost btn--sm is-done" href="#autopost">${icon('check')}<span>In Auto Post · Open</span></a>`
          : `<button type="button" class="btn btn--ghost btn--sm" data-act="autopost" data-mid="${m.id}" data-di="${i}">${icon('autopost')}<span>Send to Auto Post</span></button>`) : ''}
        <button type="button" class="btn btn--solid btn--sm cx-draft__dl" data-act="dl-draft" data-mid="${m.id}" data-di="${i}">${icon('download')}<span>Download</span></button>
      </div>`}
    </article>`;
  }
  function conroyBody(m) {
    if (m.status === 'thinking') {
      return `<div class="cx-think" aria-hidden="true">
        <svg class="cx-think__net" viewBox="0 0 72 24"><path d="M4 14 18 6l14 12 14-10 14 8 8-6"/>${[[4, 14], [18, 6], [32, 18], [46, 8], [60, 16], [68, 10]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.6" style="--i:${i}"/>`).join('')}</svg>
        <span class="cx-think__txt">Thinking</span></div>`;
    }
    const txt = m.text ? formatText(m.text) : '';
    const caret = m.status === 'streaming' && !m.partialDraft ? '<span class="cx-caret" aria-hidden="true"></span>' : '';
    let html = txt ? txt.replace(/<\/(p|li)>((?:<\/[uo]l>)?)$/, `${caret}</$1>$2`) : (caret ? `<p>${caret}</p>` : '');
    if (m.stopped && !m.text) html = `<p class="cx-muted">You stopped this answer. Ask again any time.</p>`;
    const drafts = [...(m.drafts || [])];
    if (m.partialDraft != null) drafts.push({ kind: 'caption', caption: m.partialDraft, partial: true });
    if (drafts.length) html += `<div class="cx-drafts">${drafts.map((d, i) => draftHTML(m, d, i)).join('')}</div>`;
    if (m.status === 'done' && m.links?.length) html += `<div class="cx-links">${m.links.map(l => `<a class="btn btn--ghost btn--sm" href="${esc(l.href)}">${icon(l.icon || 'arrow-right')}<span>${esc(l.label)}</span></a>`).join('')}</div>`;
    if (m.truncated) html += `<p class="cx-muted">That answer was cut short. Ask for less at a time.</p>`;
    return html;
  }
  function tagFor(m) {
    if (m.seed) return '<span class="cx-tag">Sample</span>';
    if (m.demo) return '<span class="cx-tag">Demo reply</span>';
    if (m.live) return '<span class="cx-tag cx-tag--live">Live</span>';
    return '';
  }
  function messageHTML(m, isLast) {
    if (m.from === 'tasha') {
      return `<li class="cx-msg cx-msg--tasha" data-id="${m.id}">
        <p class="sr-only">You said:</p>
        <div class="cx-bubble">${formatText(m.text)}</div>
        <p class="cx-msg__time tnum"><time datetime="${new Date(m.at).toISOString()}">${hhmm(m.at)}</time>${m.voice ? ` · ${icon('mic', { size: 13 })}said` : ''}</p>
      </li>`;
    }
    const chips = isLast && m.status === 'done' && m.chips?.length
      ? `<div class="chips cx-quick" role="group" aria-label="Quick replies">${m.chips.map(c => CHIP_LINKS[c]
        ? `<a class="chip chip--neural" href="${CHIP_LINKS[c]}">${icon('arrow-up-right')}<span>${esc(c)}</span></a>`
        : `<button type="button" class="chip chip--neural" data-act="send" data-text="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
    return `<li class="cx-msg cx-msg--conroy${m.status === 'thinking' ? ' is-thinking' : ''}" data-id="${m.id}">
      <div class="cx-msg__head">
        <conroy-mark size="30" static></conroy-mark>
        <span class="cx-msg__name">Conroy</span>
        <time class="cx-msg__when tnum" datetime="${new Date(m.at).toISOString()}">${hhmm(m.at)}</time>
        ${tagFor(m)}
      </div>
      <div class="cx-msg__body"${m.status !== 'done' ? ' aria-busy="true"' : ''}>${conroyBody(m)}</div>
      ${chips}
    </li>`;
  }
  function dividerHTML(iso, seed) {
    const lbl = dayLabel(iso);
    return `<li class="cx-day" role="presentation"><span>${esc(lbl)}${seed ? ' · Sample chat' : ''}</span></li>`;
  }
  function emptyHTML() {
    return `<li class="cx-empty">
      <p class="cx-empty__title">A fresh <span class="gold">start.</span></p>
      <p class="cx-empty__sub">Ask me anything about the business, in plain words or Patois.</p>
      <div class="chips cx-quick" role="group" aria-label="Ideas to start">${starters.slice(0, 3).map(s => `<button type="button" class="chip chip--neural" data-act="send" data-text="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    </li>`;
  }
  function renderThread() {
    if (!S.thread.length) { thread.innerHTML = emptyHTML(); return; }
    let html = '', lastDay = '';
    S.thread.forEach((m, i) => {
      const d = dayOf(m.at);
      if (d !== lastDay) { html += dividerHTML(d, m.seed); lastDay = d; }
      html += messageHTML(m, i === S.thread.length - 1);
    });
    thread.innerHTML = html;
  }
  function appendMessage(m) {
    thread.querySelector('.cx-empty')?.remove();
    thread.querySelectorAll('.cx-quick').forEach(q => q.remove());
    const prev = S.thread[S.thread.length - 2];
    let html = '';
    if (!prev || dayOf(prev.at) !== dayOf(m.at)) html += dividerHTML(dayOf(m.at), m.seed);
    html += messageHTML(m, true);
    thread.insertAdjacentHTML('beforeend', html);
    const li = thread.lastElementChild;
    if (!reduce) li.classList.add('is-new');
    return li;
  }
  function updateMessage(m, { final = false } = {}) {
    const li = thread.querySelector(`[data-id="${m.id}"]`); if (!li) return;
    if (final) {
      const tmp = document.createElement('template'); tmp.innerHTML = messageHTML(m, S.thread[S.thread.length - 1] === m).trim();
      const nu = tmp.content.firstElementChild;
      li.replaceWith(nu);
      if (!reduce) { nu.querySelectorAll('.cx-draft').forEach((c, i) => { c.style.setProperty('--i', i); c.classList.add('is-pop'); }); nu.querySelector('.cx-quick')?.classList.add('is-pop'); nu.querySelector('.cx-links')?.classList.add('is-pop'); }
      return;
    }
    li.classList.toggle('is-thinking', m.status === 'thinking');
    const body = li.querySelector('.cx-msg__body'); body.innerHTML = conroyBody(m);
  }

  /* ---------------------------------------------------------------- scrolling */
  const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 180;
  const toEnd = (smooth = true) => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' });

  /* ---------------------------------------------------------------- persistence */
  function loadThread() {
    const st = store.get(KEY_THREAD, null);
    if (st && st.v === 1 && Array.isArray(st.msgs)) {
      const ok = st.msgs.filter(m => m && (m.from === 'tasha' || m.from === 'conroy') && typeof m.text === 'string' && Number.isFinite(m.at))
        .map(m => ({ ...m, status: 'done', drafts: Array.isArray(m.drafts) ? m.drafts.filter(d => d && typeof d.caption === 'string') : [] }));
      if (ok.length || st.fresh) return ok;
    }
    return seedThread();
  }
  function seedThread() {
    const base = Date.parse(`${data.daysAgo(1)}T10:02:00-05:00`), offs = [0, 40, 190, 225];
    const sp = SP();
    return (DEMO.chat || []).map((m, i, arr) => ({
      id: 'seed-' + i, from: m.from, text: m.text, at: base + (offs[i] ?? i * 60) * 1000, seed: true, status: 'done',
      drafts: m.draft ? [{ kind: 'caption', label: 'Sunday', day: 'sun', price: false, caption: m.draft.caption, media: m.draft.media }] : [],
      chips: i === arr.length - 1 ? [`Yes, put ${sp} in`, 'Make it shorter', 'Write one for Thursday'] : [],
      ask: i === arr.length - 1 ? 'price-in-post' : null,
    }));
  }
  function saveThread(fresh = false) {
    const msgs = S.thread.filter(m => m.status === 'done').slice(-60).map(({ id, from, text, at, seed, demo, live, drafts, chips, links, ask, sent, voice, stopped }) =>
      ({ id, from, text, at, seed, demo, live, drafts, chips, links, ask, sent, voice, stopped }));
    store.set(KEY_THREAD, { v: 1, msgs, fresh: fresh || !msgs.length });
  }

  /* ---------------------------------------------------------------- composer: autosize, draft autosave, main button */
  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 168) + 'px'; }
  let draftT = 0;
  function onType() {
    autosize(); syncGo();
    clearTimeout(draftT);
    draftT = setTimeout(() => {
      const v = input.value;
      if (v.trim()) { store.set(KEY_DRAFT, v); showSaved('Draft saved'); } else { store.remove(KEY_DRAFT); saved.classList.remove('is-on'); }
    }, 380);
  }
  ctx.onCleanup(() => clearTimeout(draftT));
  let savedAnnounced = false;
  function showSaved(txt) {
    savedText.textContent = txt; saved.classList.remove('is-on'); void saved.offsetWidth; saved.classList.add('is-on');
    if (!savedAnnounced) { savedAnnounced = true; announce(`${txt}. Your message is kept even if you leave.`); }
  }
  function syncGo() {
    const mode = S.busy ? 'stop' : input.value.trim() ? 'send' : S.listening ? 'close' : 'mic';
    go.dataset.mode = mode;
    go.setAttribute('aria-label', { mic: 'Talk to Conroy', send: 'Send', stop: 'Stop the answer', close: 'Stop listening' }[mode]);
  }
  const restored = store.get(KEY_DRAFT, '');
  const asked = ctx.params.get('ask');
  if (asked) input.value = asked.slice(0, 500);
  else if (typeof restored === 'string' && restored.trim()) { input.value = restored; requestAnimationFrame(() => showSaved('Draft kept')); }
  requestAnimationFrame(autosize);
  syncGo();

  /* ---------------------------------------------------------------- privacy prompt (8.23): phone numbers, emails, card numbers */
  function sensitive(t) {
    if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{1,4}\b/.test(t)) return 'what looks like a card number';
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(t)) return 'an email address';
    if (/(\+?1[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}\b/.test(t)) return 'a phone number';
    return null;
  }
  let pendingPrivate = null;
  function askPrivacy(text, what) {
    pendingPrivate = text;
    $('[data-pv-what]').textContent = `This message has ${what} in it. Send it to Conroy anyway?`;
    privacy.hidden = false; dock.classList.add('has-privacy');
    requestAnimationFrame(() => privacy.querySelector('[data-act="pv-send"]').focus());
  }
  function closePrivacy() { privacy.hidden = true; dock.classList.remove('has-privacy'); pendingPrivate = null; }

  /* ---------------------------------------------------------------- send + reply */
  async function send(text, { voice = false, confirmed = false } = {}) {
    text = String(text || '').trim();
    if (!text || S.busy) return;
    if (!confirmed) { const w = sensitive(text); if (w) { askPrivacy(text, w); return; } }
    closePrivacy();
    if (S.listening) stopListening({ quiet: true });
    input.value = ''; autosize(); store.remove(KEY_DRAFT); saved.classList.remove('is-on'); clearTimeout(draftT);
    const me = { id: uid(), from: 'tasha', text, at: Date.now(), voice, status: 'done' };
    S.thread.push(me); appendMessage(me); haptic(8);
    await reply(text);
  }

  async function getSample() {
    if (S.liveOff) return null;
    return Promise.race([samplePromise, wait(2500).then(() => null)]);
  }
  function buildTurns() {
    const turns = [{ role: 'user', content: rulesTurn(S) }];
    const msgs = S.thread.filter(m => m.status === 'done' && (m.text || m.drafts?.length)).slice(-16);
    let budget = 24000;
    const mapped = msgs.map(m => {
      let c = m.text || '';
      if (m.from === 'conroy' && m.drafts?.length) c += m.drafts.map(d => `\n\n[[CAPTION]]\n${d.caption}\n[[/CAPTION]]`).join('');
      return { role: m.from === 'tasha' ? 'user' : 'assistant', content: c.trim() || '…' };
    }).reverse().filter(t => (budget -= t.content.length) > 0).reverse();
    while (mapped.length && mapped[mapped.length - 1].role !== 'user') mapped.pop();
    return turns.concat(mapped);
  }

  async function reply(text) {
    S.busy = true; syncGo();
    const msg = { id: uid(), from: 'conroy', text: '', at: Date.now(), status: 'thinking', drafts: [], chips: [], links: [] };
    S.thread.push(msg); appendMessage(msg);
    setPresence('thinking'); announce('Conroy is thinking');
    requestAnimationFrame(() => toEnd());
    const ctl = new AbortController(); S.ctl = ctl;
    let done = false;

    const s = await getSample();
    if (s && !ctl.signal.aborted) {
      try {
        let started = false;
        const res = await s(buildTurns(), {
          cache: false, signal: ctl.signal, modelTier: S.build ? 'default' : 'quick',
          onText: ({ text: whole }) => {
            const pin = nearBottom();
            if (!started) { started = true; msg.status = 'streaming'; setPresence('speaking'); }
            const p = parseLive(whole);
            msg.text = p.body; msg.drafts = p.drafts.map(c => ({ kind: 'caption', caption: c })); msg.partialDraft = p.partial;
            updateMessage(msg); speakPulse(); if (pin) toEnd(false);
          },
        });
        const p = parseLive(res.text);
        Object.assign(msg, { text: p.body, drafts: p.drafts.map(c => ({ kind: 'caption', caption: c })), partialDraft: null, live: true, truncated: !!res.truncated });
        done = true;
      } catch (e) {
        if (e && e.code === 'cancelled') { const p = parseLive(e.text || ''); Object.assign(msg, { text: p.body, drafts: p.drafts.map(c => ({ kind: 'caption', caption: c })), partialDraft: null, stopped: true, live: !!p.body }); done = true; }
        else { if (e && PERMANENT.has(e.code)) S.liveOff = true; msg.text = ''; msg.drafts = []; msg.partialDraft = null; }
      }
    }
    if (!done) {
      if (ctl.signal.aborted) { msg.stopped = true; }
      else {
        const r = demoReply(text, S);
        await sleep(reduce ? 120 : 650 + Math.min(700, text.length * 6), ctl.signal);
        if (!ctl.signal.aborted) {
          msg.status = 'streaming'; msg.demo = true; setPresence('speaking'); updateMessage(msg);
          await typeOut(r.text, t => { const pin = nearBottom(); msg.text = t; updateMessage(msg); speakPulse(); if (pin) toEnd(false); }, ctl.signal);
          if (!ctl.signal.aborted) Object.assign(msg, { text: r.text, drafts: r.drafts || [], chips: r.chips || [], links: r.links || [], ask: r.ask || null });
          else msg.stopped = true;
        } else msg.stopped = true;
      }
    }
    msg.status = 'done'; msg.partialDraft = null;
    const pin = nearBottom();
    updateMessage(msg, { final: true });
    S.busy = false; S.ctl = null; syncGo();
    if (msg.drafts?.length) glint(); else setPresence('idle');
    if (pin) requestAnimationFrame(() => toEnd());
    announce(`Conroy${msg.demo ? ', demo reply' : ''}: ${msg.text}${msg.drafts?.length ? ` Plus ${msg.drafts.length === 1 ? 'a draft' : msg.drafts.length + ' drafts'} with Copy, Send to Auto Post and Download.` : ''}`);
    saveThread();
  }
  function sleep(ms, signal) { return new Promise(r => { if (signal.aborted) return r(); const t = setTimeout(r, ms); signal.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true }); }); }
  async function typeOut(full, onUpdate, signal) {
    if (reduce) { onUpdate(full); return; }
    const parts = full.match(/\S+\s*/g) || [full];
    let out = '';
    for (let i = 0; i < parts.length; i++) {
      if (signal.aborted) return;
      out += parts[i];
      if (i % 2 === 1 || i === parts.length - 1) { onUpdate(out); await sleep(34 + Math.random() * 46, signal); }
    }
  }

  /* ---------------------------------------------------------------- listening (simulated: no real mic in the preview) */
  function startListening() {
    if (S.busy || S.listening) return;
    S.listening = true; closePrivacy();
    listen.hidden = false; dock.classList.add('is-listening');
    input.placeholder = "Or type what you'd say…";
    setPresence('listening'); syncGo();
    announce("Listening. This preview has no microphone, so type what you'd say, or pick a phrase to say it.");
    if (ctx.isDesktop()) input.focus({ preventScroll: true });
    else listen.querySelector('[data-act="say"]')?.focus({ preventScroll: true });
  }
  function stopListening({ quiet = false } = {}) {
    if (!S.listening) return;
    S.listening = false; S.saying = false;
    listen.hidden = true; dock.classList.remove('is-listening', 'is-hearing');
    input.placeholder = 'Message Conroy';
    if (!S.busy) setPresence('idle');
    syncGo();
    if (!quiet) announce('Stopped listening.');
  }
  async function say(phrase) {
    if (S.saying || S.busy) return;
    S.saying = true; dock.classList.add('is-hearing');
    input.value = ''; autosize();
    const words = phrase.split(' ');
    for (let i = 0; i < words.length; i++) {
      if (!S.listening) { S.saying = false; return; }
      input.value = words.slice(0, i + 1).join(' '); autosize(); syncGo(); speakPulse();
      await wait(reduce ? 0 : 150 + Math.random() * 110);
    }
    dock.classList.remove('is-hearing');
    await wait(reduce ? 0 : 520);
    if (!S.listening) { S.saying = false; return; }
    S.saying = false;
    send(input.value, { voice: true });
  }

  /* ---------------------------------------------------------------- menu (role="menu") */
  const items = () => [...menu.querySelectorAll('[role="menuitem"]')];
  function openMenu(focusLast = false) {
    menu.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); bar.classList.add('menu-open');
    const it = items(); (focusLast ? it[it.length - 1] : it[0]).focus();
    document.addEventListener('pointerdown', outside, true);
  }
  function closeMenu(refocus = true) {
    if (menu.hidden) return;
    menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); bar.classList.remove('menu-open');
    document.removeEventListener('pointerdown', outside, true);
    if (refocus) menuBtn.focus();
  }
  function outside(e) { if (!e.target.closest('.cx-menu-wrap')) closeMenu(false); }
  ctx.onCleanup(() => document.removeEventListener('pointerdown', outside, true));
  menuBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()), sig);
  menuBtn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(e.key === 'ArrowUp'); } }, sig);
  menu.addEventListener('keydown', e => {
    const it = items(), i = it.indexOf(document.activeElement);
    const to = { ArrowDown: (i + 1) % it.length, ArrowUp: (i - 1 + it.length) % it.length, Home: 0, End: it.length - 1 }[e.key];
    if (to != null) { e.preventDefault(); it[to].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'Tab') closeMenu(false);
  }, sig);

  /* ---------------------------------------------------------------- downloads (item 140) */
  const stamp = () => data.jaToday();
  function transcriptLines() {
    return S.thread.filter(m => m.status === 'done').map(m => ({
      who: m.from === 'tasha' ? B.owner : 'Conroy', when: `${dayLabel(dayOf(m.at))}, ${hhmm(m.at)}`,
      text: (m.text || (m.stopped ? '(stopped)' : '')) + (m.demo ? ' [demo reply]' : '') + (m.voice ? ' [said]' : ''),
      drafts: (m.drafts || []).map(d => ({ label: d.kind === 'message' ? (d.label || 'Message draft') : `Caption draft${d.label ? ' (' + d.label + ')' : ''}`, text: d.caption })),
    }));
  }
  function chatTXT() {
    const now = new Date();
    const L = ['MEET CONROY · CHAT WITH CONROY', `${B.name} (demo business, sample data)`,
      `Downloaded ${data.fmtDate(stamp(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${hhmm(now.getTime())} (Jamaica time)`, '', '─'.repeat(44), ''];
    const lines = transcriptLines();
    if (!lines.length) L.push('(This chat is empty.)', '');
    lines.forEach(l => {
      L.push(`${l.who} · ${l.when}`, l.text || '');
      l.drafts.forEach(d => L.push('', `  [${d.label}]`, ...d.text.split('\n').map(x => '  ' + x)));
      L.push('');
    });
    L.push('─'.repeat(44), 'This is a copy for you. Your chat stays in Meet Conroy.', "Downloading is free. It doesn't use your plan.", 'Made with Meet Conroy · meetconroy.si', '');
    return L.join('\r\n');
  }
  async function chatPDF() {
    const lines = transcriptLines();
    const rows = lines.map(l => [`${l.who}\n${l.when}`, [l.text, ...l.drafts.map(d => `${d.label}:\n${d.text}`)].filter(Boolean).join('\n\n')]);
    return makePDF({
      eyebrow: 'Chat transcript', title: 'Chat with Conroy', subtitle: `${B.name} · sample chat`,
      meta: [data.fmtDate(stamp(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), `${lines.length} messages`],
      blocks: [
        rows.length ? { table: { head: ['Who', 'Message'], rows, align: ['left', 'left'], widths: [1.25, 4] } } : { p: 'This chat is empty.' },
        { note: "This is a copy for you. Your chat stays in Meet Conroy. Downloading is free and doesn't use your plan." },
      ],
      footer: 'Made with Meet Conroy · meetconroy.si', sample: true,
    });
  }
  function openChatDownload(fmt = 'txt') {
    const txt = chatTXT(), n = S.thread.filter(m => m.status === 'done').length;
    openDownloadSheet({
      title: 'Chat with Conroy', subtitle: `${n} message${n === 1 ? '' : 's'} · sample chat`, thumb: { icon: 'chat' },
      formats: [
        { id: 'txt', label: 'TXT', ext: 'txt', mime: MIME.txt, filename: `chat-with-conroy-${stamp()}.txt`, sizeHint: new Blob([txt]).size, make: () => chatTXT() },
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: MIME.pdf, filename: `chat-with-conroy-${stamp()}.pdf`, make: () => chatPDF() },
      ],
      defaultFormat: fmt,
      note: 'A copy for you to keep. Your chat stays here too.',
    });
  }
  function findDraft(el) {
    const m = S.thread.find(x => x.id === el.dataset.mid); const d = m?.drafts?.[Number(el.dataset.di)];
    return { m, d, i: Number(el.dataset.di) };
  }
  function openDraftDownload(m, d) {
    const lib = mediaOf(d), isCap = d.kind !== 'message';
    const base = slug(`${d.label || (isCap ? 'post' : 'message')}-${isCap ? 'caption' : 'draft'}`);
    const text = d.caption.trim() + '\r\n';
    const formats = [];
    if (lib) formats.push({ id: 'zip', label: 'ZIP', ext: 'zip', mime: MIME.zip, filename: `${base}.zip`,
      make: () => makeZip([{ name: `${base}.txt`, data: text }, { name: `${slug(lib.title)}.png`, url: lib.src }]) });
    formats.push({ id: 'txt', label: 'TXT', ext: 'txt', mime: MIME.txt, filename: `${base}.txt`, sizeHint: new Blob([text]).size, make: () => text });
    if (lib) formats.push({ id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', filename: `${slug(lib.title)}.png`, url: lib.src });
    openDownloadSheet({
      title: isCap ? `${d.label ? d.label + ' post' : 'Post'} caption` : (d.label || 'Message draft'),
      subtitle: lib ? 'Caption from your chat · image is a sample' : 'From your chat with Conroy',
      thumb: lib ? { src: lib.thumb?.w480 || lib.src, alt: '' } : { icon: isCap ? 'note' : 'message-share' },
      formats, defaultFormat: lib ? 'zip' : 'txt',
      note: lib ? 'ZIP has the caption and the image together. PNG is the image alone, TXT the caption alone.' : '',
    });
  }
  async function copyText(t, btn) {
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {
      try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:-999px'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
    }
    const lbl = btn.querySelector('span');
    if (ok) {
      btn.classList.add('is-done'); lbl.textContent = 'Copied'; btn.querySelector('svg').outerHTML = icon('check'); haptic(10); announce('Copied. Paste it anywhere.');
      later(() => { if (!btn.isConnected) return; btn.classList.remove('is-done'); lbl.textContent = 'Copy'; btn.querySelector('svg').outerHTML = icon('copy'); }, 2200);
    } else {
      openSheet({ title: 'Copy the caption', eyebrow: 'Copy', body: `<p class="small muted">This browser blocked copying. Press and hold the text to copy it.</p><p class="cx-copybox">${esc(t)}</p>` });
    }
  }
  function sendToAutoPost(m, i, d) {
    const box = store.get(KEY_OUTBOX, []);
    const list = Array.isArray(box) ? box : [];
    list.push({ id: `${m.id}-${i}`, caption: d.caption, media: d.media || null, at: Date.now(), from: 'conroy' });
    store.set(KEY_OUTBOX, list.slice(-30));
    m.sent = [...new Set([...(m.sent || []), i])];
    saveThread();
    const card = thread.querySelector(`[data-id="${m.id}"] .cx-draft[data-di="${i}"]`);
    const btn = card?.querySelector('[data-act="autopost"]');
    if (btn) {
      const a = document.createElement('a'); a.className = 'btn btn--ghost btn--sm is-done is-pop'; a.href = '#autopost';
      a.innerHTML = `${icon('check')}<span>In Auto Post · Open</span>`; btn.replaceWith(a); a.focus();
    }
    haptic([10, 40, 16]); if (!S.busy && !S.listening) glint();
    announce('Sent to Auto Post as a draft. Open Auto Post to schedule it.');
  }

  /* ---------------------------------------------------------------- sheets: privacy, new chat */
  function privacySheet() {
    openSheet({
      title: 'Your chat, your call', eyebrow: 'Privacy', size: 'md',
      body: `<div class="cx-pv">
        <ul class="cx-pv__list" role="list">
          <li>${icon('download')}<span><strong>It's yours to keep.</strong> Download this chat any time as TXT or PDF. Downloading is free and doesn't use your plan.</span></li>
          <li>${icon('shield')}<span><strong>Private details get a check.</strong> If a message has a phone number, email or card number in it, Conroy asks before it's sent.</span></li>
          <li>${icon('check-circle')}<span><strong>A copy, not a delete.</strong> Downloading keeps a copy for you. It doesn't delete the chat or your account.</span></li>
          <li>${icon('user')}<span><strong>Everything else is in Account.</strong> Download all my data, and Delete my account, live there.</span></li>
        </ul>
        <p class="cx-pv__open">[Owner to fill in: how long chats are kept, and who can see them]</p>
      </div>`,
      foot: `<a class="btn btn--ghost btn--block" href="#account" data-sheet-close>${icon('user')}<span>Open Account</span></a>`,
    });
  }
  function newChatSheet() {
    const s = openSheet({
      title: 'Start a new chat?', eyebrow: 'New chat', size: 'sm',
      body: `<p class="cx-sheet-p">Want a copy of this one first? Downloading keeps a copy for you, and doesn't use your plan.</p>`,
      foot: `<button type="button" class="btn btn--ghost btn--block" data-nc="dl">${icon('download')}<span>Download this chat first</span></button>
             <button type="button" class="btn btn--solid btn--block" data-nc="go">${icon('refresh')}<span>Start a new chat</span></button>`,
    });
    s.foot.querySelector('[data-nc="dl"]').addEventListener('click', () => { s.close(); s.closed.then(() => openChatDownload('txt')); });
    s.foot.querySelector('[data-nc="go"]').addEventListener('click', () => {
      S.ctl?.abort(); S.thread = []; saveThread(true); renderThread(); setPresence('idle'); s.close();
      s.closed.then(() => { input.focus({ preventScroll: true }); announce('New chat started.'); });
    });
  }

  /* ---------------------------------------------------------------- events */
  input.addEventListener('input', onType, sig);
  input.addEventListener('keydown', e => {
    // the phone keyboard labels Enter "Send" (enterkeyhint), so Enter sends everywhere; Shift+Enter is a new line
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
    if (e.key === 'Escape' && S.listening) { e.preventDefault(); stopListening(); }
  }, sig);
  dock.addEventListener('submit', e => { e.preventDefault(); submit(); }, sig);
  function submit() { if (S.busy) return; if (input.value.trim()) send(input.value, { voice: S.listening }); }
  go.addEventListener('click', () => {
    const mode = go.dataset.mode;
    if (mode === 'stop') { S.ctl?.abort(); announce('Stopped.'); }
    else if (mode === 'send') submit();
    else if (mode === 'close') stopListening();
    else startListening();
  }, sig);
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && S.listening && !document.querySelector('.sheet-layer')) stopListening(); }, sig);

  root.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el || !root.contains(el)) return;
    const act = el.dataset.act;
    if (el.getAttribute('role') === 'menuitem') closeMenu(false);
    if (act === 'send') { send(el.dataset.text); }
    else if (act === 'say') say(el.dataset.text);
    else if (act === 'build') {
      S.build = !S.build; store.set(KEY_BUILD, S.build); syncBuild();
      announce(S.build ? 'Build mode on. For bigger jobs. Uses more of your plan.' : 'Build mode off. Quick answers, lowest usage.');
      if (S.build) { $('[data-usage]').classList.add('is-pop'); }
    }
    else if (act === 'dl-chat') openChatDownload(el.dataset.fmt);
    else if (act === 'privacy') privacySheet();
    else if (act === 'new-chat') newChatSheet();
    else if (act === 'pv-send') { const t = pendingPrivate; closePrivacy(); send(t, { confirmed: true, voice: S.listening }); }
    else if (act === 'pv-edit') { const t = pendingPrivate; closePrivacy(); input.value = t || input.value; autosize(); syncGo(); input.focus(); }
    else if (act === 'copy' || act === 'autopost' || act === 'dl-draft') {
      const { m, d, i } = findDraft(el); if (!d) return;
      if (act === 'copy') copyText(d.caption, el);
      else if (act === 'autopost') sendToAutoPost(m, i, d);
      else openDraftDownload(m, d);
    }
  }, sig);

  // the sticky bar shows Conroy's face once the hero mark has scrolled away (phones)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([en]) => { bar.classList.toggle('is-compact', !en.isIntersecting); }, { rootMargin: `-${64 + 56}px 0px 0px 0px` });
    io.observe($('.cx-hero__mark'));
    ctx.onCleanup(() => io.disconnect());
  }
  // keep the composer above the on-screen keyboard where visualViewport exists (phones)
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const onVV = () => { const gap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); cx.style.setProperty('--kb', gap > 80 ? gap + 'px' : '0px'); };
    vv.addEventListener('resize', onVV, sig);
  }
  // offline: a gentle note in the status (demo replies still work offline)
  const net = () => cx.classList.toggle('is-offline', navigator.onLine === false);
  addEventListener('online', net, sig); addEventListener('offline', net, sig); net();

  /* ---------------------------------------------------------------- first paint + the one orchestrated moment */
  renderThread();
  thread.querySelectorAll(':scope > li').forEach((li, i) => li.style.setProperty('--i', Math.min(i, 5)));
  if (!reduce) cx.classList.add('is-pre');
  const resumeAtEnd = S.thread.some(m => !m.seed);
  ctx.launch.then(() => {
    if (!root.isConnected) return;
    requestAnimationFrame(() => {
      cx.classList.remove('is-pre'); cx.classList.add('is-in');
      if (resumeAtEnd) toEnd(false);
      if (!reduce) {                                        // Conroy wakes: neural pulses, then a gold glint across the C
        setPresence('thinking');
        later(() => { if (S.presence === 'thinking' && !S.busy && !S.listening) glint(); }, 1250);
      }
      if (ctx.params.get('voice') === '1') later(startListening, reduce ? 0 : 900);
    });
  });
}
