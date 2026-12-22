// #run · Run my business: the owner's desk (round 5 part D; docs/design-2026-12-22/business-os.md sections 1 to 5 and 9,
// os-feature-map.md, BUILD-BRIEF-preview-round5.md part D). Tab Home, Back Home. CSS: css/views/run.css (.v-run).
// Everything runs on this device. The sample salon's numbers are labelled Sample; anything the real app would connect to
// (calendars, inboxes, booking, sending, staff answers) is labelled Preview and does nothing here. Nothing here claims a
// live connection.
//   #run                         the desk: the one thing now, this week, hand-offs, departments, results, month, quarter
//   #run?view=week[&run=1]       Check my week (OS-01): the sample week, or "Tell me your week" for any other business
//   #run?view=board              the Hand-offs board (OS-02): move, remove with Undo, Give it to Conroy or to a person
//   #run?view=next               Plan my next week (OS-03): feeds Daily Target, "Book my week" is Preview
//   #run?view=guide[&id=|&note=] Show me once (OS-05): a guide from a Smart Note or typed steps (a "Quick guide")
//   #run?view=dept&id=<dept>     a department (OS-11 to OS-19): Conroy handles · Ready jobs · Guides
//   #run?view=friday             This week's results (OS-23)
//   #run?view=numbers            the numbers page (OS-24, the one numbers page of Insights)
// A ready job opens Conroy's chat with its question card: #conroy?job=<key> (js/ask.js OS_JOBS, part B's card).
// Waits use the Thinking Brain (js/thinking.js): the sample's week check and guide run their steps like part B's
// research; for any other business the work is local and instant, so the brain shows only past 300 ms.
import * as AQ from '../ask.js';
import { parseAmount } from '../amount.js';
import { countryInfo } from '../country.js';
import * as brain from '../brain.js';
import * as crm from '../crm.js';
import { makePDF, slug } from '../downloads.js';
import { createThinking, withThinking } from '../thinking.js';
import { t } from '../i18n.js';
import '../advice.js';            // an in-app tap on "Ask Conroy about this" asks at once (advice.armAsk)

export const meta = { title: 'Run my business' };

const DEPTS = ['comms', 'care', 'sales', 'finance', 'marketing', 'content', 'ops', 'hr', 'build'];
const STAGES = ['start', 'trying', 'running', 'well', 'ourway', 'stopped'];
const LABELS = ['stop', 'conroy', 'person', 'keep'];
const KINDS = ['work', 'meetings', 'admin', 'selling', 'posts', 'planning', 'fires', 'travel', 'family', 'rest'];
// the sample's set-up path (OS-11): which departments run, which are being set up
const SAMPLE_STATUS = { comms: 'on', care: 'on', sales: 'setup', finance: 'setup', marketing: 'on', content: 'off', ops: 'setup', hr: 'off', build: 'off' };

/** The words, in the language in use (every one through t(), so it is in all 19 dictionaries). */
function W() {
  return {
    dept: { comms: t('Communications'), care: t('Customer Service'), sales: t('Sales Team'), finance: t('Finance'), marketing: t('Marketing'),
      content: t('Content Creation'), ops: t('Operations'), hr: t('Human Resources'), build: t('Business Creation'), owner: t('Run my business') },
    covers: { comms: t('The inbox and admin'), care: t('Replies, welcomes, customers who might leave'), sales: t('Follow-ups, quotes and new leads'),
      finance: t('Money today and ahead'), marketing: t('Posts, ads, Auto Post'), content: t('Videos, scripts, reusing posts'),
      ops: t('Who does what, busy days, stock, team guides'), hr: t('Before you hire, job posts, first week'), build: t('What to sell next, websites and apps') },
    kind: { work: t('Doing the work'), meetings: t('Meetings'), admin: t('Messages and admin'), selling: t('Selling'), posts: t('Posts and videos'),
      planning: t('Planning'), fires: t('Putting out fires'), travel: t('Travel'), family: t('Family and personal'), rest: t('Rest') },
    most: { booking: t('Answering booking messages one by one'), fires: t('Putting out fires'), supplier: t('Supplier runs') },
    what: { booking: t('Booking replies with your open times and booking link'), invoices: t('Reminders for unpaid invoices'),
      pricepost: t('Friday price post in Auto Post'), supplier: t('Supplier order email, drafted for your OK'), prep: t('Washing and prep before braids'),
      stock: t('Monday stock count'), tuesday: t('Tuesday supplier call that repeats Monday’s email'), welcome: t('Welcome message for new clients'),
      comments: t('Replying to every comment on posts') },
    keep: { silk: t('Silk presses and braids'), consult: t('New-client consultations'), sunday: t('Your Sunday planning hour'), selling: t('Two weekday selling hours'),
      sellblock: t('Selling time for your main goal'), rest: t('Family and rest') },
    label: { stop: t('Stop it'), conroy: t('Give it to Conroy'), person: t('Give it to a person'), keep: t('Keep it') },
    stage: { start: t('To start'), trying: t('Trying'), running: t('Running'), well: t('Working well'), ourway: t('Our way'), stopped: t('Stopped') },
    status: { off: t('Not started'), setup: t('Setting up'), on: t('Running') },
  };
}

export function mount(root, ctx) {
  const { data, DEMO, ui, icon, esc, biz } = ctx;
  const sample = !!biz.sample;
  const reduce = ctx.reduceMotion;
  const view = ctx.params.get('view') || 'hub';
  const w = W();
  const today = data.jaToday();
  const cur = sample ? 'JMD' : String(biz.currency || 'JMD').toUpperCase();
  const M = n => data.money(Math.round(n), cur);
  const K = s => `run-${s}-${biz.id}`;
  const later = (fn, ms) => { const id = setTimeout(fn, ms); ctx.onCleanup(() => clearTimeout(id)); return id; };
  const wait = ms => new Promise(r => later(r, ms));
  const SAMPLE = `<span class="pill pill--caps pill--gold">${esc(t('Sample'))}</span>`;
  const PREVIEW = `<span class="pill pill--caps">${esc(t('Preview'))}</span>`;
  const keep = s => `<span translate="no"><bdi>${esc(s)}</bdi></span>`;          // the person's own words, as written
  const hrs = n => t('{n} h', { n: String(n) });
  // a forward arrow (or a back chevron) points the reading way: components.css flips [data-mirror] in right to left
  const arrow = (name, o) => icon(name, o).replace('<svg ', '<svg data-mirror ');
  // the business as stored now: a card answered on this screen saves facts after ctx.biz was read (D-03)
  const prof = () => (sample ? biz : ctx.business?.get?.(biz.id) || biz);
  const same = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  /** a line cut at a word edge with "…", never mid-word (D-20) */
  const clip = (s, n = 60) => { const x = String(s || '').trim(); if (x.length <= n) return x; const c = x.slice(0, n - 1); const at = c.lastIndexOf(' '); return `${(at > n * 0.5 ? c.slice(0, at) : c).replace(/[\s,;:.-]+$/, '')}…`; };

  /* ---------------------------------------------------------------- state (per business, on this device) */
  const board = () => { const b = ui.store.get(K('board'), null); return Array.isArray(b) ? b : (sample ? DEMO.handoffs.map(h => ({ ...h })) : []); };
  const saveBoard = b => ui.store.set(K('board'), b);
  const lastWeek = () => { const v = ui.store.get(K('week'), null); return v && typeof v === 'object' ? v : (sample ? sampleWeek() : null); };
  /** a saved fact in the words of the language in use: a tapped answer by its tap's label now, a typed one as typed */
  function factText(key, vars = {}) {
    const r = AQ.factRec(prof(), key); if (!r || r.stale) return '';
    const tap = r.id && AQ.BANK[key]?.taps ? (AQ.BANK[key].taps({ ...hourVars(), ...vars }) || []).find(x => x.id === r.id) : null;
    return tap && !tap.value ? tap.label : String(r.value);
  }
  /** every amount written in a text ("J$1,000 to J$3,000" → [1000, 3000]); each number read on its own, never glued */
  const amountsIn = s => (String(s || '').match(/\d(?:[\d.,\u00A0\u202F]*\d)?/g) || []).map(x => parseAmount(x)).filter(r => r.ok && r.cents > 0).map(r => r.cents / 100);
  /** The owner's hour (D-02): { amount, text, range } or null. amount is the one number the estimates use: the middle of
   *  a range they tapped ("J$1,000 to J$3,000" → about J$2,000), the floor of "More than", half of "Under"; a typed
   *  amount only when it holds one number (two numbers are a range: their middle). text is what they said. */
  function hourInfo() {
    if (sample) return { amount: DEMO.hourValue.amount, text: M(DEMO.hourValue.amount), est: true };
    const r = AQ.factRec(prof(), 'biz.hour_value'); if (!r || r.stale) return null;
    const [a, b] = hourAB(), text = factText('biz.hour_value');
    if (r.id === 'lo') return { amount: Math.round(a / 2), text, range: true };
    if (r.id === 'mid') return { amount: Math.round((a + b) / 2), text, range: true };
    if (r.id === 'hi') return { amount: b, text, range: true };
    const n = amountsIn(r.value);
    return { amount: n.length === 1 ? n[0] : n.length >= 2 ? Math.round((n[0] + n[1]) / 2) : 0, text, range: n.length >= 2 };
  }
  const hourOf = () => hourInfo()?.amount || 0;
  const goalOf = () => (sample ? t(DEMO.week.goal) : factText('biz.main_goal'));
  /* guides made on this device (Show me once: typed steps or a Smart Note), per business (D-06); the sample's own guide too */
  const myGuides = () => { const g = ui.store.get(K('guides'), []); return Array.isArray(g) ? g.filter(x => x && x.id && x.note) : []; };
  const allGuides = () => [...(sample ? DEMO.guides : []), ...myGuides()];
  const guideById = id => (id ? allGuides().find(g => g.id === id) || null : null);
  /** keep a guide just made (the same title replaces the older one); a board card with the same words gets it */
  function saveGuide(note, { from = 'typed', noteId = '' } = {}) {
    const gs = myGuides(), k = same(note.title), i = gs.findIndex(g => same(g.note.title) === k);
    const g = { id: i >= 0 ? gs[i].id : `mg-${Date.now().toString(36)}`, dept: 'ops', made: today, from, noteId,
      note: { title: String(note.title).slice(0, 80), transcript: String(note.transcript || '').slice(0, 4000) } };
    if (i >= 0) gs.splice(i, 1);
    gs.unshift(g); ui.store.set(K('guides'), gs.slice(0, 30));
    const b = board(), h = b.find(x => same(whatPlain(x)) === k && (!x.guide || !guideById(x.guide)));
    if (h) { h.guide = g.id; saveBoard(b); }
    return g;
  }
  function sampleWeek() {
    const W0 = DEMO.week;
    const list = { stop: [], conroy: [], person: [], keep: [] };
    DEMO.handoffs.filter(h => ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7'].includes(h.id)).forEach(h => list[h.label].push({ what: h.what, hours: h.hours, dept: h.dept, id: h.id }));
    DEMO.keep.forEach(k => list.keep.push({ what: k, keep: true }));
    return { sample: true, from: W0.from, to: W0.to, hours: W0.hours, goalHours: W0.goalHours, kinds: W0.kinds, most: W0.most, planned: W0.planned, list };
  }
  const whatText = it => (it.text ? keep(it.text) : esc((it.keep ? w.keep[it.what] : w.what[it.what]) || it.what || ''));
  const whatPlain = it => it.text || (it.keep ? w.keep[it.what] : w.what[it.what]) || it.what || '';

  /* ---------------------------------------------------------------- shared pieces */
  const head = ({ eyebrow, title, lede = '', pills = '' }) => `
    <header class="rn-head">
      ${view === 'hub' ? '' : `<a class="btn btn--quiet btn--sm rn-up" href="#run">${icon('chevron-left', { size: 18 })}<span>${esc(t('Run my business'))}</span></a>`}
      <div class="rn-head__eyes"><p class="eyebrow eyebrow--gold">${esc(eyebrow)}</p>${pills}</div>
      <h1 class="display display--h2 rn-head__title" tabindex="-1">${title}</h1>
      ${lede ? `<p class="lede rn-head__lede">${lede}</p>` : ''}
    </header>`;
  const status = d => (sample ? SAMPLE_STATUS[d] : ui.store.get(K('dept'), {})[d] || 'off');
  const nextDept = () => DEPTS.find(d => status(d) !== 'on') || null;
  const deptBadge = d => `<span class="pill rn-st rn-st--${status(d)}">${esc(w.status[status(d)])}</span>${d === nextDept() ? `<span class="pill pill--gold rn-next">${esc(t('Next'))}</span>` : ''}`;
  const dlSlot = (k, variant = 'ghost') => `<span data-dl="${k}" data-variant="${variant}"></span>`;
  function bindDls(map) {
    root.querySelectorAll('[data-dl]').forEach(slot => {
      const k = slot.dataset.dl, fn = map[k]; if (!fn) return;
      slot.outerHTML = ui.dlButton({ label: t('Download PDF'), variant: slot.dataset.variant || 'ghost', size: 'sm', attrs: `data-dl-k="${k}"` });
      const btn = root.querySelector(`[data-dl-k="${k}"]`);
      ctx.onCleanup(ui.bindDownload(btn, async () => ({ filename: `${slug(fn.name())}${sample ? '-sample' : ''}.pdf`, mime: 'application/pdf', data: await fn.make() }), { name: fn.name() }));
    });
  }
  const pdf = spec => makePDF({ business: biz, sample, ...spec, eyebrow: sample ? `${spec.eyebrow} · ${t('Sample')}` : spec.eyebrow });
  /** a wait with the Thinking Brain: the sample steps through like part B's research; anything else follows the 300 ms rule */
  async function brainRun(host, { label, steps, work }) {
    if (!sample) return withThinking(work, { host, size: 'medium', label });
    const tb = createThinking({ size: 'medium', label, steps, slowAfter: 'off', delay: 0 });
    host.replaceChildren(tb);
    for (let i = 1; i <= steps.length; i++) { await wait(reduce ? 500 : 650); if (!root.isConnected) return null; tb.step = i; }
    const out = await work();
    await tb.done?.();
    return out;
  }
  const jobRow = j => `<li><a class="list-row rn-job" href="${j.href || `#conroy?job=${encodeURIComponent(j.key)}`}">
      <span class="icon-tile">${icon('sparkle')}</span>
      <span class="list-row__body"><span class="list-row__title">${esc(j.title())}</span><span class="list-row__sub rn-job__get">${esc(j.get())}</span></span>
      ${icon('chevron-right', { cls: 'list-row__chev' })}</a></li>`;

  /* ---------------------------------------------------------------- the views */
  const VIEWS = { hub, week, board: boardView, next: nextView, guide: guideView, dept: deptView, friday: fridayView, numbers: numbersView };
  (VIEWS[view] || hub)();
  root.addEventListener('click', onClick, { signal: ctx.signal });

  /* ================================================================ the desk (OS-20) */
  function hub() {
    const B = board(), wk = lastWeek();
    const count = l => B.filter(h => h.label === l && h.stage !== 'stopped').length + (l === 'keep' && wk ? wk.list.keep.length : 0);
    const runningN = B.filter(h => ['running', 'well', 'ourway'].includes(h.stage)).length;
    const R = DEMO.results;
    const isFri = data.weekday(today) === 5;
    root.innerHTML = `<div class="rn">
      ${head({ eyebrow: t('Your desk'), title: esc(t('Run my business')), pills: sample ? SAMPLE : '',
        lede: esc(sample ? t('One place to see your week, what Conroy handles for you, and what to hand off next.') : t('Start with one check of your week. I’ll show you where the hours go and what to hand off first.')) })}
      <section class="card card--gold rn-now" aria-labelledby="rn-now-h">
        <p class="eyebrow eyebrow--gold">${esc(t('Right now'))}</p>
        <h2 class="rn-now__h" id="rn-now-h">${esc(sample ? t('Three drafts wait for your OK') : t('Check your week first'))}</h2>
        <p class="rn-now__s">${esc(sample ? t('Three booking replies. Read them, change anything, then send.') : t('It takes a few minutes. Type or paste what you did last week.'))}</p>
        <a class="btn btn--gold btn--sm" href="${sample ? '#run?view=dept&id=comms&focus=needs' : '#run?view=week'}">${arrow('arrow-right')}<span>${esc(sample ? t('Check them') : t('Check my week'))}</span></a>
      </section>

      <div class="rn-grid">
        <section class="card rn-week" aria-labelledby="rn-wk-h">
          <div class="rn-sec-head"><h2 class="rn-h2" id="rn-wk-h">${esc(t('This week'))}</h2>${sample ? SAMPLE : ''}</div>
          <ul class="rn-rhythm" role="list">
            <li><a class="list-row" href="#run?view=week${wk ? '' : '&run=1'}"><span class="icon-tile">${icon('calendar')}</span>
              <span class="list-row__body"><span class="list-row__title">${esc(t('Check my week'))}</span>
              <span class="list-row__sub">${esc(wk ? t('Done. {hours} hours checked.', { hours: String(wk.hours) }) : t('Not done yet'))}</span></span>${icon('chevron-right', { cls: 'list-row__chev' })}</a></li>
            <li><a class="list-row" href="#run?view=board"><span class="icon-tile">${icon('bolt')}</span>
              <span class="list-row__body"><span class="list-row__title">${esc(t('Conroy working'))}</span>
              <span class="list-row__sub">${esc(runningN === 1 ? t('Hand-offs running: {n}', { n: '1' }) : t('Hand-offs running: {n}', { n: String(runningN) }))}</span></span>${icon('chevron-right', { cls: 'list-row__chev' })}</a></li>
            <li><a class="list-row" href="#run?view=friday"><span class="icon-tile">${icon('chart')}</span>
              <span class="list-row__body"><span class="list-row__title">${esc(t('This week’s results'))}</span>
              <span class="list-row__sub">${esc(sample ? (isFri ? t('Ready now') : t('Ready on Friday')) : t('After your first hand-off'))}</span></span>${icon('chevron-right', { cls: 'list-row__chev' })}</a></li>
          </ul>
        </section>

        <section class="card rn-hand" aria-labelledby="rn-ho-h">
          <div class="rn-sec-head"><h2 class="rn-h2" id="rn-ho-h">${esc(t('Hand-offs board'))}</h2>${sample ? SAMPLE : ''}</div>
          <ul class="rn-four" role="list">${LABELS.map(l => `<li class="rn-four__i rn-four__i--${l}"><span class="rn-four__n tnum">${count(l)}</span><span class="rn-four__l">${esc(w.label[l])}</span></li>`).join('')}</ul>
          <a class="btn btn--ghost btn--sm" href="#run?view=board">${icon('grid')}<span>${esc(t('Open the board'))}</span></a>
        </section>
      </div>

      <section class="rn-depts" aria-labelledby="rn-dp-h">
        <div class="rn-sec-head"><div><p class="eyebrow eyebrow--gold">${esc(t('In this order'))}</p><h2 class="display display--h3" id="rn-dp-h">${esc(t('Set up your departments'))}</h2></div>${sample ? SAMPLE : ''}</div>
        <ol class="rn-dlist" role="list">${DEPTS.map((d, i) => `<li><a class="list-row rn-dept" href="#run?view=dept&id=${d}">
          <span class="rn-dept__n tnum" aria-hidden="true">${i + 1}</span>
          <span class="list-row__body"><span class="list-row__title">${esc(w.dept[d])}</span><span class="list-row__sub">${esc(w.covers[d])}</span></span>
          <span class="rn-dept__st">${deptBadge(d)}</span>${icon('chevron-right', { cls: 'list-row__chev' })}</a></li>`).join('')}</ol>
      </section>

      <div class="rn-grid">
        <section class="card rn-results" aria-labelledby="rn-rs-h">
          <div class="rn-sec-head"><h2 class="rn-h2" id="rn-rs-h">${esc(t('Results'))}</h2>${sample ? SAMPLE : ''}</div>
          ${sample ? `<dl class="rn-stats">
            <div><dt>${esc(t('Hours given back (estimate)'))}</dt><dd class="tnum">${esc(hrs(R.hoursBack))}</dd></div>
            <div><dt>${esc(t('Money in this week'))}</dt><dd class="tnum">${esc(M(R.moneyIn))}</dd></div></dl>`
            : `<p class="rn-empty">${esc(t('Your results show here once Conroy has handled something for you.'))}</p>`}
          <div class="rn-acts"><a class="btn btn--ghost btn--sm" href="#run?view=friday">${icon('chart')}<span>${esc(t('This week’s results'))}</span></a>
            <a class="btn btn--ghost btn--sm" href="#run?view=numbers">${icon('target')}<span>${esc(t('Your numbers'))}</span></a></div>
        </section>

        <section class="card rn-once" aria-labelledby="rn-so-h">
          <h2 class="rn-h2" id="rn-so-h">${esc(t('Show me once'))}</h2>
          <p class="rn-muted">${esc(t('Do a job once while you talk, or type the steps. I’ll make a guide anyone can follow.'))}</p>
          <a class="btn btn--ghost btn--sm" href="#run?view=guide">${icon('note')}<span>${esc(t('Show me once'))}</span></a>
        </section>
      </div>

      <section class="rn-jobs" aria-labelledby="rn-oj-h">
        <h2 class="display display--h3" id="rn-oj-h">${esc(t('Ready jobs'))}</h2>
        <ul class="rn-joblist" role="list">${AQ.jobsOf('owner').map(jobRow).join('')}</ul>
      </section>

      <div class="rn-grid" data-focus-at="month">
        <section class="card rn-month" aria-labelledby="rn-mq-h">
          <div class="rn-sec-head"><h2 class="rn-h2" id="rn-mq-h">${esc(t('Month check'))}</h2>${sample ? SAMPLE : ''}</div>
          <p class="rn-muted">${esc(t('The month-end checklist, the team’s wins and the ideas box, on one page.'))}</p>
          <div class="rn-acts" data-wait="month">${dlSlot('month')}</div>
        </section>
        <section class="card rn-quarter" aria-labelledby="rn-q-h">
          <div class="rn-sec-head"><h2 class="rn-h2" id="rn-q-h">${esc(t('Your quarter'))}</h2>${sample ? SAMPLE : ''}</div>
          <p class="rn-muted">${esc(t('What changed since your starting points, and the next three hand-offs.'))}</p>
          <p class="rn-q" id="rn-q-goal">${esc(t('Next quarter’s main goal?'))}</p>
          <div class="chips" role="group" aria-labelledby="rn-q-goal">
            ${goalOf() ? `<button type="button" class="chip" data-act="goal-keep" aria-pressed="false">${ui.keepAsWritten(t('Keep: {goal}', { goal: goalOf() }), sample ? [] : [goalOf()])}</button>` : ''}
            <a class="chip" href="#brain?tab=business">${esc(t('Change'))}</a></div>
          <div class="rn-acts" data-wait="quarter">${dlSlot('quarter')}</div>
        </section>
      </div>

      ${sample ? `<section class="card rn-team" aria-labelledby="rn-tc-h">
        <div class="rn-sec-head"><h2 class="rn-h2" id="rn-tc-h">${esc(t('Team check-in'))}</h2><span class="rn-pills">${SAMPLE}${PREVIEW}</span></div>
        <p class="rn-muted">${esc(t('Once a month your team can answer three short questions, or skip them. You see themes and counts only, never names.'))}</p>
        <ul class="rn-themes" role="list">
          <li><span>${esc(t('How was your workload this month?'))}</span><span class="rn-themes__a">${esc(t('About right: 3 · Too much: 2'))}</span></li>
          <li><span>${esc(t('What slowed you down?'))}</span><span class="rn-themes__a">${esc(t('Waiting on answers: 3 · Not enough guides: 2'))}</span></li>
          <li><span>${esc(t('What job could Conroy take from you?'))}</span><span class="rn-themes__a">${esc(t('These answers go to the Ideas box.'))}</span></li>
        </ul>
        <p class="rn-note">${esc(t('Preview: in the real app'))}</p>
      </section>` : ''}
    </div>`;
    bindDls({
      month: { name: () => t('Month check'), make: () => waitFor('month', t('Making your month check…'), monthPDF) },
      quarter: { name: () => t('Quarter report'), make: () => waitFor('quarter', t('Making your quarter report…'), quarterPDF) },
    });
    if (ctx.params.get('focus') === 'month') ctx.launch.then(() => root.querySelector('[data-focus-at="month"]')?.scrollIntoView({ block: 'start' }));
  }
  /** a PDF that takes a moment: the button's own small brain shows, with the words of that wait */
  function waitFor(k, label, make) {
    const btn = root.querySelector(`[data-dl-k="${k}"]`);
    return withThinking(make, { host: btn, label });
  }

  /* ================================================================ Check my week (OS-01) */
  function week() {
    root.innerHTML = `<div class="rn rn--week">
      ${head({ eyebrow: t('Run my business'), title: esc(t('Check my week')), pills: sample ? SAMPLE : '' })}
      <div class="rn-stage" data-stage aria-live="polite"></div>
    </div>`;
    const stage = root.querySelector('[data-stage]');
    const wk = lastWeek();
    if (sample) {
      if (ctx.params.get('run') === '1') runSample(stage); else paintWeek(stage, wk);
      return;
    }
    const keys = ['biz.main_goal', 'biz.hour_value', 'biz.best_work'];
    const plan = AQ.needed('owner.week', { profile: prof(), ctx: { keys, vars: hourVars() } });
    if (wk && ctx.params.get('run') !== '1') { paintWeek(stage, wk); return; }
    if (plan) {
      AQ.card(stage, plan, { signal: ctx.signal }).then(({ answers }) => {
        AQ.save(prof(), answers, plan);
        tellWeek(stage);
      });
    } else tellWeek(stage);
  }
  function hourAB() { return cur === 'JMD' ? [1000, 3000] : [10, 30]; }
  function hourVars() { const [a, b] = hourAB(); return { hourA: M(a), hourB: M(b) }; }
  async function runSample(stage) {
    const res = await brainRun(stage, { label: t('Checking your week…'),
      steps: [t('Reading your week'), t('Sorting each block'), t('Finding where your time slipped away'), t('Writing your hand-off list')], work: async () => sampleWeek() });
    if (!res || !root.isConnected) return;
    try { history.replaceState(history.state, '', '#run?view=week'); } catch (e) {}
    paintWeek(stage, res);
    ui.announce(t('Your week check is ready.'));
  }
  /** "Tell me your week" (typed or pasted), for any business but the sample; "Connect your calendar" is Preview */
  function tellWeek(stage) {
    stage.innerHTML = `<section class="card rn-tell" aria-labelledby="rn-tell-h">
      <h2 class="rn-h2" id="rn-tell-h">${esc(t('Tell me your week'))}</h2>
      <p class="rn-muted" id="rn-tell-d">${esc(t('One line for each thing you did, with about how long it took. For example: “Answered messages, 6 hours”. Say as much as you like.'))}</p>
      <form class="rn-tell__form" data-tell novalidate>
        <label class="sr-only" for="rn-tell-x">${esc(t('Tell me your week'))}</label>
        <textarea class="textarea rn-tell__x" id="rn-tell-x" rows="8" aria-describedby="rn-tell-d" translate="no">${esc(ui.store.get(K('week-draft'), '') || '')}</textarea>
        <div class="rn-acts">
          <button type="submit" class="btn btn--gold">${icon('check')}<span>${esc(t('Check my week'))}</span></button>
          <button type="button" class="btn btn--ghost" data-act="preview" aria-describedby="rn-cal-n">${icon('calendar')}<span>${esc(t('Connect your calendar'))}</span></button>
        </div>
        <p class="rn-note" id="rn-cal-n">${esc(t('Preview: in the real app'))}</p>
      </form>
    </section>`;
    const form = stage.querySelector('[data-tell]'), x = form.querySelector('textarea');
    x.addEventListener('input', () => ui.store.set(K('week-draft'), x.value), { signal: ctx.signal });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const txt = x.value.trim();
      if (!txt) { ui.toast(t('Type a few lines about your week first.'), { icon: 'info' }); x.focus(); return; }
      const res = await withThinking(() => sortWeek(txt), { host: form.querySelector('[type="submit"]'), label: t('Checking your week…') });
      ui.store.set(K('week'), res);
      // the hand-off list arrives on the board as "To start" (kept on this device). A week checked again replaces only the
      // cards an earlier week put in "To start": a card the owner moved stays where it is, and its line is not added twice
      const b = board().filter(h => !(h.fromWeek && h.stage === 'start'));
      const onBoard = new Set(b.map(h => same(whatPlain(h)))), stamp = Date.now().toString(36);
      ['stop', 'conroy', 'person'].forEach(l => res.list[l].forEach((it, i) => {
        const k = same(it.text); if (!k || onBoard.has(k)) return; onBoard.add(k);
        b.push({ id: `w-${stamp}-${l}-${i}`, text: it.text, label: l, stage: 'start', hours: it.hours, dept: it.dept, kind: it.kind, fromWeek: true });
      }));
      saveBoard(b);
      paintWeek(stage, res);
      ui.announce(t('Your week check is ready.'));
      stage.querySelector('h2')?.focus?.();
    }, { signal: ctx.signal });
  }
  /** the local keyword sorter (business-os.md 5.1): each line → a kind and hours; then the four labels */
  function sortWeek(txt) {
    const RX = [
      ['meetings', /\b(meeting|meetings|zoom|call with|catch-?up)\b/i],
      ['fires', /\b(fix|fixed|fixing|problem|emergency|fire|fires|complain|complaint|broke|broken|urgent|redo)\b/i],
      ['admin', /\b(e-?mails?|messages?|whatsapp|texts?|invoices?|admin|paperwork|bank|bills?|accounts?|receipts?|booking|bookings|replies|reply|calls? back)\b/i],
      ['selling', /\b(sell|selling|sales|pitch|quotes?|leads?|prospect)\b/i],
      ['posts', /\b(posts?|posting|videos?|instagram|tiktok|facebook|content|reels?|photos?)\b/i],
      ['planning', /\b(plan|planning|strategy|goals?|budget)\b/i],
      ['travel', /\b(drive|driving|travel|supplier|suppliers|bus|taxi|pick ?up|errands?|market run|deliver(y|ies)?)\b/i],
      ['family', /\b(family|kids?|children|church|school run|personal)\b/i],
      ['rest', /\b(rest|sleep|gym|lunch|break|holiday)\b/i],
    ];
    const lines = txt.split(/\n|;/).map(s => s.trim()).filter(Boolean).slice(0, 300);
    const items = lines.map(l => {
      const m = l.match(/(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hours?|horas?|heures?|stunden?)\b/i) || l.match(/(\d+(?:[.,]\d+)?)\s*$/);
      const hours = m ? Math.min(80, parseFloat(m[1].replace(',', '.'))) : 1;
      const kind = (RX.find(([, rx]) => rx.test(l)) || ['work'])[0];
      return { text: clip(l.replace(/[,:-]?\s*\d+(?:[.,]\d+)?\s*(h|hr|hrs|hours?)?\s*$/i, '') || l, 60), hours, kind };
    });
    const byKind = KINDS.map(k => [k, Math.round(items.filter(i => i.kind === k).reduce((n, i) => n + i.hours, 0) * 10) / 10]).filter(([k, h]) => h > 0 || ['selling', 'planning'].includes(k));
    const counted = items.filter(i => !['family', 'rest'].includes(i.kind));
    const total = Math.round(counted.reduce((n, i) => n + i.hours, 0) * 10) / 10;
    const goalH = Math.round(items.filter(i => ['selling', 'planning'].includes(i.kind)).reduce((n, i) => n + i.hours, 0) * 10) / 10;
    const awayKinds = ['admin', 'fires', 'meetings', 'travel', 'posts'];
    const most = items.filter(i => awayKinds.includes(i.kind)).sort((a, b) => b.hours - a.hours).slice(0, 3).map(i => ({ text: i.text, hours: i.hours }));
    // business-os.md 1.3: a fire is not cancelled, it gets a guide and a person (Show me once); only meetings and calls
    // are offered "Help me stop it" (a short message to shorten or cancel)
    const to = { admin: 'conroy', posts: 'conroy', travel: 'person', meetings: 'stop', fires: 'person', work: 'keep', selling: 'keep', planning: 'keep' };
    const dept = { admin: 'comms', posts: 'marketing', travel: 'ops', meetings: 'comms', fires: 'ops', work: 'ops', selling: 'sales', planning: 'build' };
    const list = { stop: [], conroy: [], person: [], keep: [] };
    items.filter(i => to[i.kind]).forEach(i => list[to[i.kind]].push({ text: i.text, hours: i.hours, dept: dept[i.kind], kind: i.kind }));
    const mon = data.mondayOf(today);
    return { typed: true, from: data.addDays(mon, -7), to: data.addDays(mon, -1), hours: total, goalHours: goalH, kinds: byKind, mostTyped: most, list };
  }
  function paintWeek(stage, wk) {
    const H = hourInfo(), hour = H?.amount || 0, goal = goalOf();
    const max = Math.max(1, ...wk.kinds.map(([, h]) => h));
    const away = Math.max(0, Math.round((wk.hours - wk.goalHours) * 10) / 10);
    const most = wk.sample ? wk.most.map(([k, h]) => ({ label: esc(w.most[k]), h })) : (wk.mostTyped || []).map(m => ({ label: keep(m.text), h: m.hours }));
    // the goal's hours are the Selling and Planning bars, so the top line and the bars never disagree (D-19)
    const top = wk.sample
      ? (wk.goalHours ? t("Last week you worked {hours} hours. {goal} went to this quarter's goal. {most} went to answering booking messages one by one. Hand those to me first.", { hours: String(wk.hours), goal: String(wk.goalHours), most: String(wk.most[0][1]) })
        : t("Last week you worked {hours} hours. None of them went to this quarter's goal. {most} went to answering booking messages one by one. Hand those to me first.", { hours: String(wk.hours), most: String(wk.most[0][1]) }))
      : most.length ? (wk.goalHours ? t("Last week you worked {hours} hours. {goal} went to this quarter's goal. Most of the rest went to the work below. Hand those to me first.", { hours: String(wk.hours), goal: String(wk.goalHours) })
        : t("Last week you worked {hours} hours. None of them went to this quarter's goal. Most of them went to the work below. Hand those to me first.", { hours: String(wk.hours) }))
        : t('Last week you worked {hours} hours.', { hours: String(wk.hours) });
    const noTime = ['selling', 'planning'].filter(k => !(wk.kinds.find(([kk]) => kk === k) || [0, 0])[1]);
    const dates = `${data.fmtDate(wk.from, { day: 'numeric', month: 'short' })} – ${data.fmtDate(wk.to, { day: 'numeric', month: 'short' })}`;
    // only what is really there (D-03): a fact not given yet is left out, never "?" with "(you said)"
    const basedOn = wk.sample
      ? t('Based on: your calendar {dates} · your hour about {amount} (my estimate, after costs) · main goal: {goal} (you said)', { dates, amount: M(hour), goal })
      : H && goal ? t('Based on: the week you told me · your hour: {hour} (you said) · main goal: {goal} (you said)', { hour: H.text, goal })
        : H ? t('Based on: the week you told me · your hour: {hour} (you said)', { hour: H.text })
          : goal ? t('Based on: the week you told me · main goal: {goal} (you said)', { goal }) : t('Based on: the week you told me');
    const basedKeep = wk.sample ? [] : [H?.text, goal].filter(Boolean);
    const itemRow = (l, it) => `<li class="rn-ho rn-ho--${l}">
        <div class="rn-ho__t"><span class="rn-ho__what">${whatText(it)}</span>
          ${it.hours ? `<span class="rn-ho__meta tnum">${esc(t('{n} h a week', { n: String(it.hours) }))}${it.dept ? ` · ${esc(w.dept[it.dept])}` : ''}${hour && it.hours ? ` · ${esc(t('about {amount} (estimate)', { amount: M(it.hours * hour) }))}` : ''}</span>` : ''}</div>
        ${l === 'keep' ? `<span class="rn-ho__keep">${esc(t('Protected in your next week'))}</span>`
          : `<button type="button" class="btn btn--ghost btn--sm" data-act="${l}" data-id="${esc(it.id || '')}" data-what="${esc(whatPlain(it))}">${esc(l === 'stop' ? t('Help me stop it') : w.label[l])}</button>`}
      </li>`;
    stage.innerHTML = `
      <p class="rn-top">${esc(top)}</p>
      <section class="card rn-block" aria-labelledby="rn-k-h">
        <div class="rn-sec-head"><h2 class="rn-h2" id="rn-k-h" tabindex="-1">${esc(t('Where your week went'))}</h2>${wk.sample ? SAMPLE : ''}</div>
        <ul class="rn-bars" role="list">${wk.kinds.map(([k, h]) => `<li><span class="rn-bars__k">${esc(w.kind[k])}</span><span class="bar"><span style="--v:${h / max}"></span></span><span class="rn-bars__h tnum">${esc(hrs(h))}</span></li>`).join('')}</ul>
      </section>
      <div class="rn-grid">
        <section class="card rn-block" aria-labelledby="rn-g-h">
          <h2 class="rn-h2" id="rn-g-h">${esc(t('On your goal'))}</h2>
          <p>${esc(wk.goalHours ? t('{a} hours moved your main goal. {b} did not.', { a: String(wk.goalHours), b: String(away) }) : t('None of your {b} hours moved your main goal.', { b: String(away) }))}</p>
          <h3 class="rn-h3">${esc(t('Was it the plan or the week?'))}</h3>
          <p>${esc(wk.sample ? t('You planned {n} hours for selling and planning. All of them were pushed aside by fires and messages.', { n: String(wk.planned) })
            : wk.goalHours ? t('Some time went to your main goal. Protect more of it next week.') : t('No time was planned for your main goal.'))}</p>
        </section>
        <section class="card rn-block" aria-labelledby="rn-m-h">
          <div class="rn-sec-head"><h2 class="rn-h2" id="rn-m-h">${esc(t('Where the most hours went'))}</h2>${wk.sample ? SAMPLE : ''}</div>
          ${most.length ? `<ol class="rn-most" role="list">${most.map(m => `<li><span>${m.label}</span><span class="tnum rn-most__c">${esc(hrs(m.h))}${hour ? ` · ${esc(t('about {amount} (estimate)', { amount: M(m.h * hour) }))}` : ''}</span></li>`).join('')}</ol>` : `<p class="rn-muted">${esc(t('Nothing took hours away from your goal.'))}</p>`}
          <h3 class="rn-h3">${esc(t('Got no time this week'))}</h3>
          <p>${esc(wk.sample ? t('No time went to selling this week, and that is your main goal.') : noTime.length ? noTime.map(k => t('No time went to {kind} this week.', { kind: w.kind[k].toLowerCase() })).join(' ') : t('Every part of your goal got some time.'))}</p>
        </section>
      </div>
      <section class="rn-list" aria-labelledby="rn-l-h">
        <div class="rn-sec-head"><h2 class="display display--h3" id="rn-l-h">${esc(t('Your hand-off list'))}</h2>${wk.sample ? SAMPLE : ''}</div>
        <div class="rn-four-cols">${LABELS.map(l => `<section class="card rn-lab rn-lab--${l}" aria-labelledby="rn-lab-${l}">
          <h3 class="rn-lab__h" id="rn-lab-${l}">${esc(w.label[l])} <span class="tnum rn-lab__n">${wk.list[l].length}</span></h3>
          ${wk.list[l].length ? `<ul class="rn-hos" role="list">${wk.list[l].map(it => itemRow(l, it)).join('')}</ul>` : `<p class="rn-muted">${esc(t('Nothing here this week.'))}</p>`}
        </section>`).join('')}</div>
      </section>
      <p class="rn-based">${ui.keepAsWritten(basedOn, basedKeep)} <button type="button" class="btn btn--icon btn--quiet rn-why" data-act="hour-why" aria-label="${esc(t('How I worked out your hour'))}" aria-expanded="false" aria-controls="rn-hour">?</button>${wk.sample ? '' : ` <a href="#brain?tab=business">${esc(t('Change'))}</a>`}</p>
      <p class="rn-hourwhy" id="rn-hour" hidden>${esc(hourWhy())}</p>
      <section class="card card--neural rn-nextstep" aria-labelledby="rn-n-h">
        <h2 class="rn-h2" id="rn-n-h">${esc(wk.sample ? t('Next, I’ll set up your first hand-off: booking replies.') : t('Next, I’ll help you hand off the first thing on your list.'))}</h2>
        <div class="rn-acts">
          ${wk.sample ? `<button type="button" class="btn btn--solid btn--sm" data-act="conroy" data-id="h1">${arrow('arrow-right')}<span>${esc(t('Go'))}</span></button>` : `<a class="btn btn--solid btn--sm" href="#run?view=board">${arrow('arrow-right')}<span>${esc(t('Go'))}</span></a>`}
          <a class="btn btn--ghost btn--sm" href="#run?view=next">${icon('calendar')}<span>${esc(t('Plan my next week'))}</span></a>
          ${dlSlot('week')}
          ${wk.sample ? `<a class="btn btn--quiet btn--sm" href="#run?view=week&run=1">${icon('refresh')}<span>${esc(t('Check again'))}</span></a>` : `<button type="button" class="btn btn--quiet btn--sm" data-act="week-again">${icon('refresh')}<span>${esc(t('Check again'))}</span></button>`}
        </div>
      </section>`;
    bindDls({ week: { name: () => t('Check my week'), make: () => weekPDF(wk, { top, basedOn, most }) } });
  }
  function hourWhy() {
    if (sample) { const H = DEMO.hourValue; return t('{in} in − {out} out = {net}, over {hours} hours = about {amount} an hour.', { in: M(H.in), out: M(H.out), net: M(H.in - H.out), hours: String(H.hours), amount: M(H.amount) }); }
    const H = hourInfo();
    if (!H) return t('I have no records to work it out from yet, so I used no hour value.');
    return H.range || (H.amount && H.amount !== amountsIn(H.text)[0]) ? t('You told me: {value}. For the estimates I used about {amount} an hour.', { value: H.text, amount: M(H.amount) })
      : H.amount ? t('You told me: {value}. Your own figure always wins over my estimate.', { value: H.text }) : t('You told me: {value}. I could not read one amount in it, so I used no hour value.', { value: H.text });
  }
  async function weekPDF(wk, { top, basedOn, most }) {
    const hour = hourOf();
    return pdf({ eyebrow: t('Check my week'), title: t('Where your week went'), subtitle: `${data.fmtDate(wk.from, { day: 'numeric', month: 'short' })} – ${data.fmtDate(wk.to, { day: 'numeric', month: 'short', year: 'numeric' })}`,
      blocks: [{ p: top },
        { h: t('Where your week went') }, { table: { head: [t('Kind of work'), t('Hours')], rows: wk.kinds.map(([k, h]) => [w.kind[k], String(h)]) } },
        { h: t('Where the most hours went') }, { list: most.map(m => `${m.label.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')}: ${hrs(m.h)}${hour ? ` · ${t('about {amount} (estimate)', { amount: M(m.h * hour) })}` : ''}`) },
        { h: t('Your hand-off list') },
        ...LABELS.flatMap(l => (wk.list[l].length ? [{ h: w.label[l] }, { list: wk.list[l].map(it => `${whatPlain(it)}${it.hours ? ` · ${t('{n} h a week', { n: String(it.hours) })}` : ''}`) }] : [])),
        { note: basedOn }] });
  }

  /* ================================================================ the Hand-offs board (OS-02) */
  function boardView() {
    const B = board();
    root.innerHTML = `<div class="rn rn--board">
      ${head({ eyebrow: t('Run my business'), title: esc(t('Hand-offs board')), pills: sample ? SAMPLE : '',
        lede: esc(t('Every job you hand off, and how far along it is. Move one when it changes, or take it off the board.')) })}
      ${B.length ? `<div class="rn-cols">${STAGES.map(s => {
        const xs = B.filter(h => h.stage === s);
        return `<section class="rn-col" aria-labelledby="rn-c-${s}"><h2 class="rn-col__h" id="rn-c-${s}" tabindex="-1">${esc(w.stage[s])} <span class="tnum rn-col__n">${xs.length}</span></h2>
          ${xs.length ? `<ul class="rn-cards" role="list">${xs.map(cardHTML).join('')}</ul>` : `<p class="rn-muted rn-col__none">${esc(t('Nothing here.'))}</p>`}</section>`;
      }).join('')}</div>`
        : `<section class="card rn-emptycard"><h2 class="rn-h2" tabindex="-1">${esc(t('Nothing on the board yet'))}</h2><p class="rn-muted">${esc(t('Check your week first. Your hand-off list lands here.'))}</p>
          <a class="btn btn--gold btn--sm" href="#run?view=week">${icon('calendar')}<span>${esc(t('Check my week'))}</span></a></section>`}
      <p class="sr-only" role="status" aria-live="polite" data-said></p>
    </div>`;
  }
  function cardHTML(h) {
    const before = h.id === 'h1' && sample ? `<p class="rn-card__sp tnum">${esc(t('Before: {a} hours a week. Now: about {b} hour checking.', { a: String(h.hours), b: String(h.now) }))}</p>` : '';
    const act = !['start', 'trying'].includes(h.stage) ? '' : h.label === 'conroy' ? `<button type="button" class="btn btn--quiet btn--sm" data-act="conroy" data-id="${esc(h.id)}" data-what="${esc(whatPlain(h))}">${esc(w.label.conroy)}</button>`
      : h.label === 'person' ? `<button type="button" class="btn btn--quiet btn--sm" data-act="person" data-id="${esc(h.id)}" data-what="${esc(whatPlain(h))}">${esc(w.label.person)}</button>`
        : h.label === 'stop' ? `<button type="button" class="btn btn--quiet btn--sm" data-act="stop" data-id="${esc(h.id)}" data-what="${esc(whatPlain(h))}">${esc(t('Help me stop it'))}</button>` : '';
    return `<li class="card rn-card" data-id="${esc(h.id)}">
      <p class="rn-card__t" tabindex="-1">${whatText(h)}</p>
      <p class="rn-card__m"><span class="pill rn-lp rn-lp--${h.label}">${esc(w.label[h.label])}</span>${h.dept ? `<span>${esc(w.dept[h.dept])}</span>` : ''}${h.person ? `<span translate="no"><bdi>${esc(h.person)}</bdi></span>` : ''}${h.hours ? `<span class="tnum">${esc(t('{n} h a week', { n: String(h.hours) }))}</span>` : ''}</p>
      ${before}
      <div class="rn-card__acts">${act}
        <button type="button" class="btn btn--ghost btn--sm" data-act="move" data-id="${esc(h.id)}">${esc(t('Move'))}</button>
        <button type="button" class="btn btn--quiet btn--sm" data-act="remove" data-id="${esc(h.id)}">${esc(t('Remove from the board'))}</button></div>
    </li>`;
  }
  function moveSheet(id) {
    const B = board(), h = B.find(x => x.id === id); if (!h) return;
    const sh = ui.openSheet({ title: t('Move to…'), eyebrow: whatPlain(h), size: 'sm',
      body: `<fieldset class="rn-move"><legend class="sr-only">${esc(t('Move to…'))}</legend>${STAGES.map(s => `<label class="rn-move__o"><input type="radio" name="rn-stage" value="${s}"${s === h.stage ? ' checked' : ''}><span>${esc(w.stage[s])}</span></label>`).join('')}</fieldset>`,
      foot: `<button type="button" class="btn btn--gold btn--block" data-move-go>${esc(t('Move it'))}</button>` });
    const el = sh?.sheet;
    el?.querySelector('[data-move-go]')?.addEventListener('click', () => {
      const to = el.querySelector('input[name="rn-stage"]:checked')?.value; if (!to) return;
      const was = h.stage, b = board(), x = b.find(y => y.id === id); if (!x) return;
      x.stage = to; saveBoard(b);
      boardView();
      const said = t('Moved to {stage}.', { stage: w.stage[to] });
      ui.toast(said, { tone: 'success', action: { label: t('Undo'), onClick: () => { const c = board(), y = c.find(z => z.id === id); if (y) { y.stage = was; saveBoard(c); boardView(); focusCard(id); } } } });
      // the app is inert while the sheet is open, so the moved card takes the focus once it has closed (D-07)
      if (sh?.closed) { sh.closed.then(() => focusCard(id)); sh.close(); } else focusCard(id);
    });
  }
  /** keyboard focus after the board repaints: the card's title, else its column's heading, else the page heading */
  function focusCard(id, stage) {
    if (!root.isConnected) return;
    const el = (id && root.querySelector(`.rn-card[data-id="${CSS.escape(id)}"] .rn-card__t`)) || (stage && root.querySelector(`#rn-c-${stage}`))
      || root.querySelector('.rn-emptycard h2') || root.querySelector('h1');
    el?.focus({ preventScroll: false });
  }
  function removeCard(id) {
    const b = board(), i = b.findIndex(x => x.id === id); if (i < 0) return;
    // the card after it in the same column takes the focus, else the one before, else the column's heading (D-07)
    const col = b.filter(x => x.stage === b[i].stage), at = col.findIndex(x => x.id === id);
    const next = col[at + 1] || col[at - 1] || null;
    const [gone] = b.splice(i, 1); saveBoard(b); boardView();
    ui.toast(t('Removed from the board.'), { action: { label: t('Undo'), onClick: () => { const c = board(); c.splice(Math.min(i, c.length), 0, gone); saveBoard(c); boardView(); focusCard(gone.id); } } });
    focusCard(next?.id, gone.stage);
  }

  /* ---------------------------------------------------------------- Give it to Conroy (OS-06), a person (OS-07), stop it */
  function conroySheet(id, what) {
    const booking = id === 'h1' || /booking/i.test(what);
    const rows = booking
      ? [[t('When'), t('a customer asks for open times')], [t('I’ll'), t('reply with your open times and your booking link')], [t('I’ll ask you first'), t('if they ask for a discount or complain')], [t('You’ll see'), t('every reply in your log, with Undo')]]
      : [[t('When'), t('it comes up')], [t('I’ll'), t('do it the way you showed me')], [t('I’ll ask you first'), t('if anything is unusual')], [t('You’ll see'), t('every step in your log, with Undo')]];
    const names = (sample ? DEMO.clients : []).slice(0, 3).map(c => c.name);
    const sh = ui.openSheet({ title: t('When this happens'), eyebrow: what, size: 'md',
      body: `<dl class="rn-when">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <div class="rn-test" data-test hidden></div>
        <p class="rn-note" data-on-note hidden><span class="pill pill--caps">${esc(t('In the real app'))}</span> ${esc(t('Turning it on happens in the real app. Here, nothing is sent.'))}</p>`,
      foot: `<div class="rn-acts"><button type="button" class="btn btn--ghost" data-try>${esc(t('Try it first'))}</button><button type="button" class="btn btn--gold" data-on>${esc(t('Turn it on'))}</button></div>` });
    const el = sh?.sheet; if (!el) return;
    el.querySelector('[data-try]')?.addEventListener('click', () => {
      const box = el.querySelector('[data-test]'); box.hidden = false;
      box.innerHTML = `<p class="rn-test__h">${esc(t('Test run: nothing was sent.'))}${sample ? ` ${SAMPLE}` : ''}</p>
        ${names.length && booking ? `<ul role="list">${names.map((n, i) => `<li>${ui.keepAsWritten(t('{name} asked for open times. I would have replied with {times} and your booking link.', { name: n, times: [['10:00', '14:00'], ['11:00', '15:00'], ['12:00', '16:00']][i].map(data.timeIn).join(', ') }), [n])}</li>`).join('')}</ul>`
          : `<p>${esc(t('With no messages on this device yet, the test run has nothing to try. Nothing was sent.'))}</p>`}`;
      ui.announce(t('Test run: nothing was sent.'));
    });
    el.querySelector('[data-on]')?.addEventListener('click', () => { const n = el.querySelector('[data-on-note]'); n.hidden = false; ui.announce(t('Turning it on happens in the real app. Here, nothing is sent.')); });
  }
  function stopSheet(what) {
    const draft = sample ? 'Hi, can we keep to Monday’s email for orders and drop the Tuesday call? Thanks, Tasha.' : '';
    const sh = ui.openSheet({ title: t('Help me stop it'), eyebrow: what, size: 'sm',
      body: `<p>${esc(t('Here’s a short message to shorten or cancel it. Nothing is sent until you confirm.'))}</p>
        ${draft ? `<p class="rn-draft" translate="no">${esc(draft)}</p>` : `<p class="rn-draft" translate="no">${esc(t('Hi, can we drop this one and keep in touch by message instead? Thanks.'))}</p>`}
        <p class="rn-note" data-sent hidden>${esc(t('Preview: in the real app'))}</p>`,
      foot: `<button type="button" class="btn btn--gold btn--block" data-send>${esc(t('Confirm and send'))}</button>` });
    const el = sh?.sheet;
    el?.querySelector('[data-send]')?.addEventListener('click', () => { el.querySelector('[data-sent]').hidden = false; ui.announce(t('Preview: in the real app')); });
  }
  /** the guide that goes with a job: the board card's own, else a guide made here with the same words (D-06) */
  const guideFor = (id, what) => {
    const h = board().find(x => x.id === id);
    return guideById(h?.guide) || (sample && /stock count/i.test(what) ? guideById('g1') : null)
      || allGuides().find(g => same(g.note.title) === same(what)) || null;
  };
  function personSheet(id, what, given = null) {
    const org = crm.get(biz.id);
    const people = org ? crm.people(org).filter(p => p.id !== 'owner' && p.name) : [];
    const g = given || guideFor(id, what);
    const sh = ui.openSheet({ title: t('Give it to a person'), eyebrow: what, size: 'md',
      body: `<fieldset class="rn-move"><legend class="rn-q">${esc(t('Who will do it?'))}</legend>
          ${people.map(p => `<label class="rn-move__o"><input type="radio" name="rn-who" value="${esc(p.id)}"><span translate="no"><bdi>${esc(p.name)}</bdi></span>${p.departmentName ? `<span class="rn-muted">${esc(p.departmentName)}</span>` : ''}</label>`).join('')}
          <label class="rn-move__o"><input type="radio" name="rn-who" value="outside"${people.length ? '' : ' checked'}><span>${esc(t('Someone outside the app'))}</span></label></fieldset>
        ${people.length ? '' : `<p class="rn-muted">${esc(t('Add your team in the CRM to give tasks inside the app.'))} <a href="#crm">${esc(t('CRM & Accounting'))}</a></p>`}
        <fieldset class="rn-move rn-when-due" data-due><legend class="rn-q">${esc(t('By when?'))}</legend>
          <label class="rn-move__o"><input type="radio" name="rn-due" value="0" checked><span>${esc(t('Today'))}</span></label>
          <label class="rn-move__o"><input type="radio" name="rn-due" value="5"><span>${esc(t('This week'))}</span></label></fieldset>
        <p class="rn-muted">${g ? ui.keepAsWritten(t('The guide goes with it: {title}', { title: g.note.title }), [g.note.title]) : esc(t('No guide yet. Show me once, and the guide goes with it.'))}</p>
        <div class="rn-out" data-out hidden></div>`,
      foot: `<button type="button" class="btn btn--gold btn--block" data-give>${esc(t('Give it'))}</button>` });
    const el = sh?.sheet; if (!el) return;
    el.querySelector('[data-give]')?.addEventListener('click', () => {
      const who = el.querySelector('input[name="rn-who"]:checked')?.value;
      if (!who) { ui.toast(t('Pick who will do it.'), { icon: 'info' }); return; }
      if (who === 'outside') { outsideCheck(el.querySelector('[data-out]'), g); return; }
      const p = people.find(x => x.id === who); const due = data.addDays(today, Number(el.querySelector('input[name="rn-due"]:checked')?.value || 0));
      // the guide's name only when it says something the job's name does not (D-20)
      const title = !g ? what : same(g.note.title) === same(what) ? `${what} · ${t('Guide')}` : `${what} · ${t('Guide')}: ${g.note.title}`;
      const rowId = crm.addRow(biz.id, 'tasks', { title, ownerId: who, due, done: false });
      const b = board(), card = b.find(x => x.id === id); if (card) { card.person = p.name; if (g && !card.guide) card.guide = g.id; saveBoard(b); }
      sh?.close?.();
      // toast() keeps the name as written itself: the plain sentence goes in, never HTML (D-01)
      ui.toast(t('Given to {name}. It’s in their tasks.', { name: p.name.replace(/\.$/, '') }), { keep: [p.name.replace(/\.$/, '')], tone: 'success', action: rowId ? { label: t('Undo'), onClick: () => crm.removeRow(biz.id, 'tasks', rowId) } : undefined });
    });
  }
  /** Before a guide leaves the app (OS-07): customer names and phone numbers are found and shown; [Hide these] first */
  function outsideCheck(box, g) {
    box.hidden = false;
    if (!g) { box.innerHTML = `<p>${esc(t('Make a guide first, so they know what to do.'))}</p><a class="btn btn--ghost btn--sm" href="#run?view=guide">${esc(t('Show me once'))}</a>`; return; }
    const m = mentions(g.note.transcript);
    box.innerHTML = `<p class="rn-q" role="status">${esc(mentionLine(m.names.length, m.phones.length))}</p>
      <div class="rn-acts"><button type="button" class="btn btn--solid btn--sm" data-hide="1">${esc(t('Hide these'))}</button><button type="button" class="btn btn--ghost btn--sm" data-hide="0">${esc(t('Keep them'))}</button></div>
      <div data-share hidden><p class="rn-muted">${esc(t('A private link that ends after 30 days is in the real app.'))} ${PREVIEW}</p><span data-gdl></span></div>`;
    box.querySelectorAll('[data-hide]').forEach(b => b.addEventListener('click', () => {
      const hide = b.dataset.hide === '1';
      box.querySelectorAll('[data-hide]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const share = box.querySelector('[data-share]'); share.hidden = false;
      const slot = share.querySelector('[data-gdl]');
      slot.innerHTML = ui.dlButton({ label: t('Download PDF'), variant: 'gold', size: 'sm' });
      ui.bindDownload(slot.querySelector('.dl'), async () => ({ filename: `${slug(g.note.title)}-guide${sample ? '-sample' : ''}.pdf`, mime: 'application/pdf', data: await guidePDF(quickGuide(g.note.transcript, { hide }), g.note.title) }), { name: g.note.title });
      ui.announce(hide ? t('Hidden. The guide shows no names or numbers.') : t('Kept as written.'));
    }));
  }
  /** phone numbers written in a text (D-18): 7 digits or more with the usual marks (+, brackets, spaces, dots,
   *  dashes), on one line: 876-555-0188, 555-0188, +1 (876) 555-0188, (876) 555 0188, +44 20 7946 0958. Never a date. */
  function mentions(txt) {
    const names = [...new Set([...(sample ? DEMO.clients.map(c => c.name) : []), ...((crm.get(biz.id)?.customers || []).map(c => c.name))].filter(n => n && txt.includes(n)))];
    return { names, phones: phonesIn(txt) };
  }
  function mentionLine(n, m) {
    if (n && m) return n === 1 ? (m === 1 ? t('This guide mentions {n} customer and {m} phone number.', { n: '1', m: '1' }) : t('This guide mentions {n} customer and {m} phone numbers.', { n: '1', m: String(m) }))
      : (m === 1 ? t('This guide mentions {n} customers and {m} phone number.', { n: String(n), m: '1' }) : t('This guide mentions {n} customers and {m} phone numbers.', { n: String(n), m: String(m) }));
    if (n) return n === 1 ? t('This guide mentions {n} customer.', { n: '1' }) : t('This guide mentions {n} customers.', { n: String(n) });
    if (m) return m === 1 ? t('This guide mentions {m} phone number.', { m: '1' }) : t('This guide mentions {m} phone numbers.', { m: String(m) });
    return t('This guide mentions no customers or phone numbers.');
  }

  /* ================================================================ Plan my next week (OS-03) */
  function nextView() {
    const mon = data.addDays(data.mondayOf(today), 7);
    const days = data.DAY_ORDER.map((k, i) => ({ k, iso: data.addDays(mon, i), blocks: sample ? (DEMO.plan[k] || []) : starterPlan(k) }));
    const block = ([what, a, b]) => `<li class="rn-blk rn-blk--${what === 'sellblock' || what === 'sunday' || what === 'selling' ? 'goal' : what === 'rest' ? 'rest' : 'keep'}"><span class="rn-blk__t tnum">${a ? `${esc(data.timeIn(a))}–${esc(data.timeIn(b))}` : ''}</span><span>${esc(w.keep[what] || w.what[what] || what)}</span></li>`;
    root.innerHTML = `<div class="rn rn--next">
      ${head({ eyebrow: t('Run my business'), title: esc(t('Plan my next week')), pills: sample ? SAMPLE : '',
        lede: esc(t('Your protected time goes in first. Everything else fits around it. Each day’s protected time shows in that day’s Daily Target, so there is no new list.')) })}
      ${sample ? `<p class="rn-muted">${esc(t('Conroy handles your booking replies every day.'))}</p>` : ''}
      <ol class="rn-days" role="list">${days.map(d => `<li class="card rn-day"><h2 class="rn-day__h">${esc(data.fmtDate(d.iso, { weekday: 'long', day: 'numeric', month: 'short' }))}</h2>
        ${d.blocks.length ? `<ul class="rn-blks" role="list">${d.blocks.map(block).join('')}</ul>` : `<p class="rn-muted">${esc(sample ? t('Closed') : t('Nothing protected yet.'))}</p>`}</li>`).join('')}</ol>
      <div class="rn-acts rn-acts--end">${dlSlot('next', 'gold')}
        <button type="button" class="btn btn--ghost btn--sm" data-act="preview" aria-describedby="rn-book-n">${icon('calendar')}<span>${esc(t('Book my week'))}</span></button>
        <span class="rn-note" id="rn-book-n">${esc(t('Preview: in the real app'))}</span></div>
    </div>`;
    bindDls({ next: { name: () => t('Plan my next week'), make: () => pdf({ eyebrow: t('Plan my next week'), title: t('Plan my next week'),
      subtitle: `${data.fmtDate(mon, { day: 'numeric', month: 'short' })} – ${data.fmtDate(data.addDays(mon, 6), { day: 'numeric', month: 'short', year: 'numeric' })}`,
      blocks: [{ table: { head: [t('Day'), t('Protected time')], rows: days.map(d => [data.fmtDate(d.iso, { weekday: 'long', day: 'numeric', month: 'short' }), d.blocks.map(([x, a, b]) => `${a ? `${data.timeIn(a)}–${data.timeIn(b)} ` : ''}${w.keep[x] || w.what[x] || x}`).join(' · ') || (sample ? t('Closed') : '—')]) } },
        { note: t('Each day’s protected time shows in that day’s Daily Target, so there is no new list.') }] }) } });
  }
  function starterPlan(k) {
    const wk = lastWeek(); if (!wk) return [];
    const open = String(AQ.fact(biz, 'biz.open_days') || '').toLowerCase();
    if (open ? !open.includes(k) : ['sat', 'sun'].includes(k)) return [['rest']];
    return k === 'tue' || k === 'thu' ? [['sellblock', '09:00', '10:00']] : [];
  }

  /* ================================================================ Show me once (OS-05) */
  /** The local guide (a "Quick guide"): steps split from the sentences, a checklist from the verbs, "If …" lines as
   *  tricky cases and "Do not / Never" lines as what never to do. hide: customer names and phone numbers masked. */
  function quickGuide(txt, { hide = false } = {}) {
    let s = String(txt || '');
    if (hide) { const m = mentions(s); m.names.forEach(n => { s = s.split(n).join(t('a customer')); }); m.phones.forEach(p => { s = s.split(p).join(t('a phone number')); }); }
    // split into sentences, but not after a single capital (an initial, like "Shanique B.")
    const ss = s.split(/(?<=[a-z0-9\])”"'][.!?])\s+|\n+/).map(x => x.trim()).filter(Boolean);
    const tricky = ss.filter(x => /^(if|unless)\b/i.test(x));
    const never = ss.filter(x => /^(do not|don't|never)\b/i.test(x));
    const steps = ss.filter(x => !tricky.includes(x) && !never.includes(x));
    // a checklist line is the step's main clause: a leading "Every Monday…, " or "When…, " goes; a long one stops at a
    // joining word ("by", "so", "for"…) inside the first 10 words, never in the middle of a phrase like "by the"
    const check = steps.map(x => {
      const parts = x.replace(/[.!?]+$/, '').split(/,\s+/);
      let c = parts.length > 1 && /^(every|each|before|after|when|on|first|then)\b/i.test(parts[0]) ? parts[1] : parts[0];
      const w = c.split(/\s+/);
      if (w.length > 10) {
        const cut = w.slice(0, 10).reduce((at, word, i) => (i >= 3 && /^(by|for|so|and|then|with|before|after|because|while|until|to)$/i.test(word) ? i : at), 10);
        c = w.slice(0, cut).join(' ');
      }
      return c.charAt(0).toUpperCase() + c.slice(1);
    }).filter(Boolean);
    return { steps, check, tricky, never };
  }
  function guideView() {
    const gid = ctx.params.get('id'), nid = ctx.params.get('note');
    let note = null, sampleG = null;
    if (gid) { sampleG = guideById(gid); note = sampleG?.note || null; }
    else if (nid) {
      const n = sample ? DEMO.notes.find(x => x.id === nid) : (ui.store.get(`notes-mine-${biz.id}`, []) || []).find(x => x.id === nid);
      if (n) note = { title: n.title || t('Your note'), transcript: n.transcript || n.text || '' };
    }
    if (!note) return guideStart();
    root.innerHTML = `<div class="rn rn--guide">
      ${head({ eyebrow: t('Show me once'), title: keep(note.title), pills: `<span class="rn-pills">${sample ? SAMPLE : ''}<span class="pill pill--caps">${esc(t('Quick guide'))}</span></span>` })}
      <div class="rn-stage" data-gstage aria-live="polite"></div></div>`;
    const stage = root.querySelector('[data-gstage]');
    brainRun(stage, { label: t('Making your guide…'), steps: [t('Listening to your recording'), t('Writing the steps'), t('Making the checklist')], work: async () => quickGuide(note.transcript) })
      .then(G => { if (G && root.isConnected) paintGuide(stage, G, note, sampleG || saveGuide(note, { from: 'note', noteId: nid })); });
  }
  /** g: the guide as kept (DEMO's g1 or one made here), so "Give it to a person" sends this very guide (D-06) */
  function paintGuide(stage, G, note, g) {
    const owner = (biz.owner || '').split(/\s+/)[0] || t('the owner');
    const card = g ? board().find(h => h.guide === g.id) : null;
    const made = g?.from === 'typed' ? t('Made from the steps you typed: {title}', { title: note.title }) : t('Made from your Smart Note: {title}', { title: note.title });
    stage.innerHTML = `
      <p class="rn-muted">${ui.keepAsWritten(made, [note.title])}</p>
      <div class="rn-grid">
        <section class="card rn-block" aria-labelledby="rn-gs-h"><h2 class="rn-h2" id="rn-gs-h" tabindex="-1">${esc(t('Steps'))}</h2>
          <ol class="rn-steps" translate="no">${G.steps.map(s => `<li><bdi>${esc(s)}</bdi></li>`).join('')}</ol></section>
        <section class="card rn-block" aria-labelledby="rn-gc-h"><h2 class="rn-h2" id="rn-gc-h">${esc(t('Checklist'))}</h2>
          <ul class="rn-check" role="list">${G.check.map((c, i) => `<li><label class="rn-check__o"><input type="checkbox" id="rn-ck-${i}"><span translate="no"><bdi>${esc(c)}</bdi></span></label></li>`).join('')}</ul></section>
      </div>
      ${G.tricky.length ? `<section class="card rn-block" aria-labelledby="rn-gt-h"><h2 class="rn-h2" id="rn-gt-h">${esc(t('Tricky cases'))}</h2><ul translate="no">${G.tricky.map(s => `<li><bdi>${esc(s)}</bdi></li>`).join('')}</ul></section>` : ''}
      ${G.never.length ? `<section class="card rn-block" aria-labelledby="rn-gn-h"><h2 class="rn-h2" id="rn-gn-h">${esc(t('Never do this'))}</h2><ul translate="no">${G.never.map(s => `<li><bdi>${esc(s)}</bdi></li>`).join('')}</ul></section>` : ''}
      <p class="rn-muted">${ui.keepAsWritten(t('Not sure? Ask {name}.', { name: owner }), [owner])}</p>
      <div class="rn-acts">${dlSlot('guide', 'gold')}
        <button type="button" class="btn btn--ghost btn--sm" data-act="person" data-id="${esc(card?.id || (g?.id === 'g1' ? 'h6' : ''))}" data-guide="${esc(g?.id || '')}" data-what="${esc(card ? whatPlain(card) : note.title)}">${icon('users')}<span>${esc(t('Give it to a person'))}</span></button></div>`;
    bindDls({ guide: { name: () => note.title, make: () => guidePDF(G, note.title) } });
    ui.announce(t('Your guide is ready.'));
  }
  function guidePDF(G, title) {
    return pdf({ eyebrow: t('Quick guide'), title, blocks: [{ h: t('Steps') }, { ol: G.steps }, { h: t('Checklist') }, { list: G.check },
      ...(G.tricky.length ? [{ h: t('Tricky cases') }, { list: G.tricky }] : []), ...(G.never.length ? [{ h: t('Never do this') }, { list: G.never }] : []),
      { note: t('Made on this device from your own words. Check it before you share it.') }] });
  }
  function guideStart() {
    const notes = sample ? DEMO.notes : (ui.store.get(`notes-mine-${biz.id}`, []) || []);
    root.innerHTML = `<div class="rn rn--guide">
      ${head({ eyebrow: t('Run my business'), title: esc(t('Show me once')), pills: sample ? SAMPLE : '',
        lede: esc(t('Show me a job once and I’ll write a guide anyone can follow: the steps, a checklist, tricky cases and who to ask.')) })}
      ${sample ? `<a class="card card--interactive rn-gcard" href="#run?view=guide&id=g1"><span class="icon-tile icon-tile--neural">${icon('note')}</span>
        <span><span class="rn-gcard__t" translate="no">${esc(DEMO.guides[0].note.title)}</span><span class="rn-muted">${esc(t('A guide made from a Smart Note'))} · ${esc(t('Sample'))}</span></span></a>` : ''}
      <div class="rn-grid rn-grid--3">
        <section class="card rn-way"><h2 class="rn-h2">${esc(t('Record it'))}</h2><p class="rn-muted">${esc(t('Talk while you do the job, like showing someone. Then tap “Make a guide from this” on the note.'))}</p>
          <a class="btn btn--ghost btn--sm" href="#notes">${icon('mic')}<span>${esc(t('Open Smart Notes'))}</span></a></section>
        <section class="card rn-way"><h2 class="rn-h2" id="rn-type-h">${esc(t('Tell me the steps'))}</h2>
          <form data-steps novalidate><label class="sr-only" for="rn-steps-x">${esc(t('Tell me the steps'))}</label>
            <textarea class="textarea" id="rn-steps-x" rows="5" translate="no" aria-labelledby="rn-type-h"></textarea>
            <label class="field"><span class="label">${esc(t('Title'))}</span><input class="input" name="title" maxlength="80" translate="no"></label>
            <button type="submit" class="btn btn--solid btn--sm">${icon('wand')}<span>${esc(t('Make my guide'))}</span></button></form></section>
        <section class="card rn-way"><h2 class="rn-h2">${esc(t('Photos'))}</h2><p class="rn-muted">${esc(t('Snap each step, up to 12 photos.'))}</p><p class="rn-note">${esc(t('Preview: in the real app'))}</p></section>
      </div>
      ${notes.length ? `<section class="rn-jobs" aria-labelledby="rn-fn-h"><h2 class="rn-h2" id="rn-fn-h">${esc(t('From your Smart Notes'))}</h2>
        <ul class="rn-joblist" role="list">${notes.slice(0, 6).map(n => `<li><a class="list-row" href="#run?view=guide&note=${encodeURIComponent(n.id)}"><span class="icon-tile">${icon('note')}</span><span class="list-row__body"><span class="list-row__title" translate="no">${esc(n.title || '')}</span><span class="list-row__sub">${esc(t('Make a guide from this'))}</span></span>${icon('chevron-right', { cls: 'list-row__chev' })}</a></li>`).join('')}</ul></section>` : ''}
    </div>`;
    const f = root.querySelector('[data-steps]');
    f.addEventListener('submit', e => {
      e.preventDefault();
      const txt = f.querySelector('textarea').value.trim(), title = f.querySelector('input').value.trim() || t('My guide');
      if (!txt) { ui.toast(t('Type the steps first, one per line.'), { icon: 'info' }); f.querySelector('textarea').focus(); return; }
      let stage = root.querySelector('[data-typed-guide]');
      if (!stage) { stage = document.createElement('div'); stage.className = 'rn-stage'; stage.dataset.typedGuide = ''; root.querySelector('.rn').append(stage); }
      const note = { title, transcript: txt };
      paintGuide(stage, quickGuide(txt), note, saveGuide(note, { from: 'typed' }));
      stage.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      stage.querySelector('h2')?.focus();
    }, { signal: ctx.signal });
  }

  /* ================================================================ a department (OS-11 to OS-19) */
  function deptView() {
    const d = DEPTS.includes(ctx.params.get('id')) ? ctx.params.get('id') : 'comms';
    const hs = board().filter(h => h.dept === d && h.stage !== 'stopped');
    const guides = allGuides().filter(g => g.dept === d);
    const R = DEMO.results, lead = sample ? DEMO.clients[1]?.name : '';
    const extra = !sample ? '' : d === 'comms' ? commsHTML() : d === 'finance' ? `<div class="card rn-money"><div class="rn-sec-head"><h3 class="rn-h3">${esc(t('Money today'))}</h3>${SAMPLE}</div>
        <p class="tnum">${esc(t('Yesterday {in} came in and {out} went out. You have about {total} across Whop, cash and the bank (as you logged it).', { in: M(R.money.in), out: M(R.money.out), total: M(R.money.total) }))}</p>
        <p>${esc(t('One thing looks unusual.'))} <button type="button" class="btn btn--quiet btn--sm" data-act="see-why" aria-expanded="false" aria-controls="rn-why">${esc(t('See why'))}</button></p>
        <p class="rn-why-x" id="rn-why" hidden>${esc(t('Two payments of {amount} went to the same supplier on the same day. It may be on purpose. Check the receipts before you pay again.', { amount: M(3100) }))}</p></div>` : '';
    root.innerHTML = `<div class="rn rn--dept">
      ${head({ eyebrow: t('Department'), title: esc(w.dept[d]), pills: `<span class="rn-pills">${deptBadge(d)}${sample ? SAMPLE : ''}</span>`, lede: esc(w.covers[d]) })}
      <section class="rn-part" aria-labelledby="rn-ch-h">
        <h2 class="display display--h3" id="rn-ch-h">${esc(t('Conroy handles'))}</h2>
        ${extra}
        ${hs.length ? `<ul class="rn-cards rn-cards--row" role="list">${hs.map(h => `<li class="card rn-card"><p class="rn-card__t">${whatText(h)}</p>
          <p class="rn-card__m"><span class="pill rn-lp rn-lp--${h.label}">${esc(w.label[h.label])}</span><span class="pill">${esc(w.stage[h.stage])}</span>${h.person ? `<span translate="no"><bdi>${esc(h.person)}</bdi></span>` : ''}</p>
          ${h.id === 'h1' && sample ? `<p class="rn-card__sp tnum">${esc(t('Before: {a} hours a week. Now: about {b} hour checking.', { a: String(h.hours), b: String(h.now) }))}</p>` : ''}</li>`).join('')}</ul>`
          : `<p class="rn-muted">${esc(t('Nothing handed off here yet.'))}</p>`}
      </section>
      <section class="rn-part" aria-labelledby="rn-rj-h">
        <h2 class="display display--h3" id="rn-rj-h">${esc(t('Ready jobs'))}</h2>
        ${d === 'sales' && lead ? `<div class="card card--neural rn-sugg"><p class="eyebrow eyebrow--neural">${esc(t('Suggested'))}</p>
          <p class="rn-sugg__t">${ui.keepAsWritten(t('Call plan for {name}', { name: lead }), [lead])}</p>
          <a class="btn btn--solid btn--sm" href="#conroy?job=sales.callback">${icon('sparkle')}<span>${esc(t('Make it now'))}</span></a></div>` : ''}
        <ul class="rn-joblist" role="list">${AQ.jobsOf(d === 'marketing' ? 'marketing' : d).map(jobRow).join('')}</ul>
      </section>
      <section class="rn-part" aria-labelledby="rn-gd-h">
        <h2 class="display display--h3" id="rn-gd-h">${esc(t('Guides'))}</h2>
        ${guides.length ? `<ul class="rn-joblist" role="list">${guides.map(g => `<li><a class="list-row" href="#run?view=guide&id=${encodeURIComponent(g.id)}"><span class="icon-tile">${icon('note')}</span><span class="list-row__body"><span class="list-row__title" translate="no">${esc(g.note.title)}</span><span class="list-row__sub">${esc(t('Quick guide'))}${g.person ? ` · <span translate="no">${esc(g.person)}</span>` : ''}</span></span>${icon('chevron-right', { cls: 'list-row__chev' })}</a></li>`).join('')}</ul>` : `<p class="rn-muted">${esc(t('No guides here yet.'))}</p>`}
        <a class="btn btn--ghost btn--sm" href="#run?view=guide">${icon('note')}<span>${esc(t('Show me once'))}</span></a>
      </section>
      <nav class="rn-deptnav" aria-label="${esc(t('Departments'))}"><ul class="chips" role="list">${DEPTS.map(x => `<li><a class="chip${x === d ? ' is-on' : ''}" href="#run?view=dept&id=${x}"${x === d ? ' aria-current="page"' : ''}>${esc(w.dept[x])}</a></li>`).join('')}</ul></nav>
    </div>`;
    // the hub's "Check them": straight to the drafts that wait for an OK
    if (ctx.params.get('focus') === 'needs') ctx.launch.then(() => { const h = root.querySelector('#rn-needs-h'); if (!h) return; h.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); h.focus({ preventScroll: true }); });
  }
  /** Communications: the four piles plus receipts and alerts (OS-12), sample counts; nothing is connected */
  function commsHTML() {
    const piles = [[t('Needs you'), 3], [t('Give to a person'), 2], [t('Just so you know'), 4], [t('Nothing to answer'), 9], [t('Receipts and alerts'), 12]];
    const T = data.timeIn;
    const needs = DEMO.clients.slice(1, 4).map((c, i) => {
      const name = c.name.split(' ')[0];
      return { who: c.name, what: [t('Asks for a Saturday silk press'), t('Wants to move Thursday to Friday'), t('Asks if you have braids on Sunday')][i],
        draft: [t('Good day {name}, Saturday is open at {a} or {b} for a silk press. Which one suits you?', { name, a: T('10:00'), b: T('14:00') }),
          t('Good day {name}, yes, we can move you to Friday. {a} or {b} is open. Which one suits you?', { name, a: T('11:00'), b: T('15:00') }),
          t('Good day {name}, Sunday is open for braids at {a}. Reply yes and the chair is yours.', { name, a: T('12:00') })][i] };
    });
    return `<div class="card rn-inbox"><div class="rn-sec-head"><h3 class="rn-h3">${esc(t('Your inbox, sorted'))}</h3><span class="rn-pills">${SAMPLE}${PREVIEW}</span></div>
      <ul class="rn-piles" role="list">${piles.map(([k, n]) => `<li><span class="tnum rn-piles__n">${n}</span><span>${esc(k)}</span></li>`).join('')}</ul>
      <h4 class="rn-h4" id="rn-needs-h" tabindex="-1">${esc(t('Needs you'))}</h4>
      <ul class="rn-needs" role="list" aria-labelledby="rn-needs-h">${needs.map((x, i) => `<li data-draft="${i}"><span class="rn-needs__w" translate="no"><bdi>${esc(x.who)}</bdi></span><span>${esc(x.what)}</span>
        <p class="rn-draft" translate="no" data-draft-x>${ui.keepAsWritten(x.draft, [x.who.split(' ')[0]])}</p>
        <label class="sr-only" for="rn-dx-${i}">${esc(t('Change the reply'))}</label><textarea class="textarea rn-draft__edit" id="rn-dx-${i}" rows="3" translate="no" hidden>${esc(x.draft)}</textarea>
        <span class="rn-muted">${esc(t('Reply drafted. It waits for your OK.'))}</span>
        <div class="rn-acts"><button type="button" class="btn btn--solid btn--sm" data-act="send-draft">${esc(t('Send as is'))}</button>
          <button type="button" class="btn btn--ghost btn--sm" data-act="change-draft" aria-expanded="false" aria-controls="rn-dx-${i}">${esc(t('Change'))}</button>
          <button type="button" class="btn btn--quiet btn--sm" data-act="preview">${icon('calendar')}<span>${esc(t('Find a time'))}</span></button></div></li>`).join('')}</ul>
      <p class="rn-note" role="status" aria-live="polite" data-sent-note></p></div>`;
  }

  /* ================================================================ This week's results, Friday (OS-23) */
  function fridayView() {
    const R = DEMO.results;
    if (!sample) {
      root.innerHTML = `<div class="rn rn--friday">${head({ eyebrow: t('Run my business'), title: esc(t('This week’s results')) })}
        ${fridayCard()}
        <a class="btn btn--gold btn--sm" href="#run?view=week">${icon('calendar')}<span>${esc(t('Check my week'))}</span></a></div>`;
      return;
    }
    const seen = ui.store.get('run-review-notice', false);
    root.innerHTML = `<div class="rn rn--friday">
      ${head({ eyebrow: t('Run my business'), title: esc(t('This week’s results')), pills: SAMPLE })}
      ${seen ? '' : `<p class="rn-notice" role="note">${icon('info', { size: 18 })}<span>${esc(t('The app counts how long checking takes, to work out the time Conroy saves you.'))}</span></p>`}
      ${fridayCard()}
      <section class="rn-part" aria-labelledby="rn-cm-h">
        <div class="rn-sec-head"><h2 class="display display--h3" id="rn-cm-h">${esc(t('What you changed most'))}</h2>${SAMPLE}</div>
        <ul class="rn-changed" role="list">${R.changed.map(c => `<li class="card rn-chg" data-chg="${c.id}">
          <p class="rn-chg__k">${esc(t('Conroy wrote'))}</p><p class="rn-chg__from" translate="no">${esc(t(c.from))}</p>
          <p class="rn-chg__k">${esc(t('You sent'))}</p><p class="rn-chg__to" translate="no">${esc(t(c.to))}</p>
          <p class="rn-chg__rule" data-rule hidden translate="no">${esc(t(c.rule))}</p>
          <div class="rn-acts"><button type="button" class="btn btn--solid btn--sm" data-act="remember" data-id="${c.id}">${icon('brain')}<span>${esc(t('Remember this'))}</span></button>
            <button type="button" class="btn btn--quiet btn--sm" data-act="sum" data-id="${c.id}">${esc(t('Sum it up for me'))}</button></div></li>`).join('')}</ul>
      </section>
      <section class="card card--neural rn-onemore" aria-labelledby="rn-om-h">
        <h2 class="rn-h2" id="rn-om-h">${esc(t('Next week, hand me one more thing: the supplier order email.'))}</h2>
        <div class="rn-acts"><button type="button" class="btn btn--solid btn--sm" data-act="conroy" data-id="h4" data-what="${esc(w.what.supplier)}">${esc(t('Set it up'))}</button>
          <button type="button" class="btn btn--quiet btn--sm" data-act="not-now">${esc(t('Not now'))}</button>${dlSlot('friday')}</div>
      </section>
    </div>`;
    if (!seen) ui.store.set('run-review-notice', true);
    bindDls({ friday: { name: () => t('This week’s results'), make: () => waitFor('friday', t('Getting this week’s results…'), fridayPDF) } });
  }
  /** the Friday card: its first line is the Friday question (plan 8.31.6), so there is only one Friday card */
  function fridayCard() {
    const R = DEMO.results, ans = ui.store.get(K(`friday-${data.mondayOf(today)}`), '');
    const A = { well: t('Yes, it went well'), quiet: t('Yes, not much happened'), not: t('Not yet') };
    const reply = { well: t('Good. I’ll keep doing what worked.'), quiet: t('Thanks. Next week I’ll try a different time to post.'), not: t('No problem. It’s on Monday’s list.') };
    return `<section class="card rn-fri" aria-labelledby="rn-fq">
      <p class="rn-fri__q" id="rn-fq">${esc(t('Did you post it? How did it go?'))}</p>
      <div class="chips" role="group" aria-labelledby="rn-fq">${Object.entries(A).map(([k, v]) => `<button type="button" class="chip" data-act="fri" data-k="${k}" aria-pressed="${ans === k}">${esc(v)}</button>`).join('')}</div>
      <p class="rn-fri__r" role="status" aria-live="polite" data-fri-r>${ans ? esc(reply[ans]) : ''}</p>
      ${sample ? `<dl class="rn-stats rn-stats--4">
        <div><dt>${esc(t('Hours given back (estimate)'))}</dt><dd class="tnum">${esc(hrs(R.hoursBack))}</dd></div>
        <div><dt>${esc(t('Drafts sent as written'))}</dt><dd class="tnum">${esc(t('{a} of {b}', { a: String(R.drafts[0]), b: String(R.drafts[1]) }))}</dd></div>
        <div class="rn-stats__wide"><dt>${esc(t('Reply speed'))}</dt><dd class="tnum">${esc(t('About 10 minutes, was about 5 hours'))}</dd></div>
        <div><dt>${esc(t('Money in'))}</dt><dd class="tnum">${esc(M(R.moneyIn))}</dd></div>
      </dl>
      <p class="rn-muted">${esc(t('Linked to Conroy’s work: {amount}, including {n} unpaid invoices paid after reminders.', { amount: M(R.moneyLinked), n: String(R.invoicesPaid) }))} ${SAMPLE}</p>`
        : `<p class="rn-muted">${esc(t('Your results show here once Conroy has handled something for you.'))}</p>`}
    </section>`;
  }
  function fridayPDF() {
    const R = DEMO.results;
    return pdf({ eyebrow: t('This week’s results'), title: t('This week’s results'),
      blocks: [{ kv: [[t('Hours given back (estimate)'), hrs(R.hoursBack)], [t('Drafts sent as written'), t('{a} of {b}', { a: String(R.drafts[0]), b: String(R.drafts[1]) })],
        [t('Reply speed'), t('About 10 minutes, was about 5 hours')], [t('Money in'), M(R.moneyIn)], [t('Linked to Conroy’s work'), M(R.moneyLinked)]] },
        { h: t('What you changed most') }, { table: { head: [t('Conroy wrote'), t('You sent')], rows: R.changed.map(c => [t(c.from), t(c.to)]) } }] });
  }

  /* ================================================================ the numbers page (OS-24) */
  function numbersView() {
    const N = DEMO.results.numbers;
    const label = Object.fromEntries(N.map(n => [n.k, numberLabel(n.k)]));
    root.innerHTML = `<div class="rn rn--numbers">
      ${head({ eyebrow: t('Insights'), title: esc(t('Your numbers')), pills: sample ? SAMPLE : '', lede: esc(t('One card for each number: this week, the last 4 weeks, your goal, and what it means in plain words.')) })}
      ${sample ? `<ul class="rn-nums" role="list">${N.map(n => {
        const fig = n.unit ? M(n.now) : String(n.now);
        const s = numberSentence(n, M);
        return `<li class="card rn-num${s.warn ? ' is-warn' : ''}"><div class="rn-sec-head"><h2 class="rn-h3">${esc(label[n.k])}</h2>${SAMPLE}</div>
          <p class="rn-num__v tnum">${esc(fig)}</p>
          ${spark(n.weeks)}
          ${n.goal ? `<p class="rn-muted tnum">${esc(t('Goal: {goal}', { goal: n.unit ? M(n.goal) : String(n.goal) }))}</p>` : ''}
          <p class="rn-num__s">${s.warn ? `${icon('alert', { size: 16 })}<span class="sr-only">${esc(t('Warning'))}: </span>` : ''}${esc(s.text)}</p>
          <a class="btn btn--quiet btn--sm" href="#conroy?ask=${encodeURIComponent(t('Explain my {what} number: {sentence}', { what: label[n.k].toLowerCase(), sentence: s.text }))}&send=1&num=${n.k}">${icon('chat')}<span>${esc(t('Ask Conroy about this'))}</span></a></li>`;
      }).join('')}</ul>
      <div class="rn-acts">${dlSlot('numbers', 'gold')}</div>`
        : `<section class="card rn-emptycard"><h2 class="rn-h2">${esc(t('Your numbers show here as you log sales, customers and posts.'))}</h2><a class="btn btn--ghost btn--sm" href="#money">${esc(t('Money'))}</a></section>`}
    </div>`;
    if (sample) bindDls({ numbers: { name: () => t('Your numbers'), make: () => pdf({ eyebrow: t('Insights'), title: t('Your numbers'),
      blocks: [{ table: { head: [t('Number'), t('This week'), t('Last 4 weeks'), t('What it means')], rows: N.map(n => [label[n.k], n.unit ? M(n.now) : String(n.now), n.weeks.map(v => (n.unit ? M(v) : String(v))).join(' → '), numberSentence(n, M).text]) } }] }) } });
  }
  function spark(vals) {
    const max = Math.max(...vals), min = Math.min(...vals), r = max - min || 1;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${28 - ((v - min) / r) * 24}`).join(' ');
    return `<svg class="rn-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  /* ================================================================ month and quarter (OS-27, OS-29), sample PDFs */
  const orNone = xs => (xs.length ? xs : [t('Nothing here yet.')]);
  function monthPDF() {
    const tax = sample ? 'GCT' : countryInfo(biz.country || 'JM').salesTax;
    return pdf({ eyebrow: t('Month check'), title: t('Month check'), subtitle: data.fmtDate(today, { month: 'long', year: 'numeric' }),
      blocks: [{ h: t('Month-end checklist') }, { list: [t('Check that every sale is logged'), t('Match the money in the bank with your records'), t('Chase invoices that are still open'), t('Take a photo of every receipt'), t('Set aside money for {tax}', { tax })] },
        { h: t('Team wins') }, { list: orNone(board().filter(h => ['running', 'well', 'ourway'].includes(h.stage)).map(h => `${whatPlain(h)} · ${w.stage[h.stage]}`)) },
        { h: t('Ideas box') }, { list: sample ? [t('Confirm tomorrow’s bookings the evening before')] : [t('Nothing here yet.')] },
        { note: t('Run a Business health check once a month to see what changed.') }] });
  }
  function quarterPDF() {
    const R = DEMO.results, B = board();
    return pdf({ eyebrow: t('Quarter report'), title: t('Quarter report'),
      blocks: [...(sample ? [{ kv: [[t('Hours given back (estimate)'), hrs(R.hoursBack)], [t('Money in'), M(R.moneyIn)], [t('Linked to Conroy’s work'), M(R.moneyLinked)],
        [t('Reply speed'), t('About 10 minutes, was about 5 hours')], [t('Drafts sent as written'), t('{a} of {b}', { a: String(R.drafts[0]), b: String(R.drafts[1]) })]] }] : []),
        { h: t('Hand-offs running') }, { list: orNone(B.filter(h => ['running', 'well', 'ourway'].includes(h.stage)).map(h => `${whatPlain(h)} · ${w.stage[h.stage]}`)) },
        { h: t('What to stop') }, { list: orNone(B.filter(h => h.label === 'stop' && h.stage !== 'stopped').map(whatPlain)) },
        { h: t('Next quarter’s main goal?') }, { p: goalOf() || t('Nothing here yet.') },
        { note: t('The hours given back become protected time in your next week, so fires do not eat them.') }] });
  }

  /* ================================================================ taps */
  function onClick(e) {
    const el = e.target.closest('[data-act]'); if (!el || !root.contains(el)) return;
    const act = el.dataset.act, id = el.dataset.id || '', what = el.dataset.what || whatPlain(board().find(h => h.id === id) || {});
    if (act === 'move') moveSheet(id);
    else if (act === 'remove') removeCard(id);
    else if (act === 'conroy') conroySheet(id, what);
    else if (act === 'person') personSheet(id, what, guideById(el.dataset.guide));
    else if (act === 'stop') stopSheet(what);
    else if (act === 'preview') ui.toast(t('Preview: in the real app'), { icon: 'info' });
    else if (act === 'send-draft') {
      const n = root.querySelector('[data-sent-note]'); if (n) n.textContent = t('Sending happens in the real app.');
      ui.toast(t('Sending happens in the real app.'), { icon: 'info', quiet: true });
    }
    else if (act === 'change-draft') {
      const li = el.closest('[data-draft]'), box = li?.querySelector('textarea'); if (!box) return;
      const open = box.hidden; box.hidden = !open; li.querySelector('[data-draft-x]').hidden = open; el.setAttribute('aria-expanded', String(open));
      if (open) box.focus();
      else { li.querySelector('[data-draft-x]').textContent = box.value; el.focus(); }
    }
    else if (act === 'hour-why') { const p = root.querySelector('#rn-hour'); p.hidden = !p.hidden; el.setAttribute('aria-expanded', String(!p.hidden)); }
    else if (act === 'see-why') { const p = root.querySelector('#rn-why'); p.hidden = !p.hidden; el.setAttribute('aria-expanded', String(!p.hidden)); }
    else if (act === 'week-again') { ui.store.remove(K('week')); week(); }
    else if (act === 'goal-keep') { el.setAttribute('aria-pressed', 'true'); ui.toast(t('Kept: {goal}', { goal: goalOf() }), { tone: 'success', keep: sample ? [] : [goalOf()] }); }
    else if (act === 'not-now') { ui.toast(t('Okay. I’ll ask again next week.')); el.closest('.rn-onemore')?.remove(); root.querySelector('h1')?.focus(); }
    else if (act === 'fri') {
      ui.store.set(K(`friday-${data.mondayOf(today)}`), el.dataset.k);
      el.parentElement.querySelectorAll('[data-act="fri"]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      const reply = { well: t('Good. I’ll keep doing what worked.'), quiet: t('Thanks. Next week I’ll try a different time to post.'), not: t('No problem. It’s on Monday’s list.') };
      const r = el.closest('.rn-fri')?.querySelector('[data-fri-r]'); if (r) r.textContent = reply[el.dataset.k];
    }
    else if (act === 'sum') {
      // the summary takes the focus before its button goes, so a keyboard or screen reader stays in place (D-07)
      const r = el.closest('[data-chg]')?.querySelector('[data-rule]'); if (!r) return;
      r.hidden = false; r.tabIndex = -1; r.focus(); el.remove();
    }
    else if (act === 'remember') {
      const c = DEMO.results.changed.find(x => x.id === id); if (!c) return;
      const rec = brain.isOn() ? brain.remember({ businessId: biz.id, topic: 'preferences', title: t('How you like things'), text: t(c.rule), source: { kind: 'manual', label: 'Home' }, sample: true }) : null;
      el.disabled = true; el.querySelector('span').textContent = t('Remembered');
      ui.toast(brain.isOn() ? t("Saved to Conroy's Brain") : t('Memory is off. Turn it on in Conroy’s Brain to keep this.'), { tone: brain.isOn() ? 'success' : 'default',
        action: rec ? { label: t('Undo'), onClick: () => { brain.forget(rec.id); el.disabled = false; el.querySelector('span').textContent = t('Remember this'); } } : undefined });
    }
  }
}

/* ---------------------------------------------------------------- the numbers page's words (OS-24), shared with Conroy's
   chat, which explains one number from the same row when "Ask Conroy about this" is tapped (#conroy?ask=…&num=<k>) */
export const numberLabel = k => ({ sales: t('Sales'), newCustomers: t('New customers'), leads: t('Leads and won leads'), replies: t('Replies waiting'),
  owed: t('Money owed'), posts: t('Posts published'), stock: t('Stock warnings') }[k] || '');
/** one whole sentence per number (never pieced together), with words as well as colour for warnings; M formats money */
export function numberSentence(n, M) {
  switch (n.k) {
    case 'sales': return n.now < n.goal ? { text: t('Behind your goal by {amount} in sales.', { amount: M(n.goal - n.now) }), warn: false } : { text: t('Your sales reached your goal.') };
    case 'newCustomers': { const g = n.goal - n.now; return g > 0 ? { text: g === 1 ? t('Behind your goal by 1 new customer.') : t('Behind your goal by {n} new customers.', { n: String(g) }) } : { text: t('You reached your goal for new customers.') }; }
    case 'leads': return { text: t('{won} of {n} leads won this week.', { won: String(n.won), n: String(n.now) }) };
    case 'replies': return { text: t('{n} replies waiting, down from {m} four weeks ago.', { n: String(n.now), m: String(n.weeks[0]) }) };
    case 'owed': return { text: t('{amount} is still owed to you, down from {was}.', { amount: M(n.now), was: M(n.weeks[0]) }), warn: true };
    case 'posts': return n.now >= n.goal ? { text: t('On your goal: {n} posts this week.', { n: String(n.now) }) } : { text: t('Behind your goal by {n} posts.', { n: String(n.goal - n.now) }) };
    case 'stock': return { text: n.now === 1 ? t('1 thing is low on stock. Reorder it this week.') : t('{n} things are low on stock. Reorder them this week.', { n: String(n.now) }), warn: n.now > 0 };
    default: return { text: '' };
  }
}
/** The phone numbers in a guide's text, in the ways people write them: 876-555-0188, 8765550188, +1 (876) 555-0188,
 *  (876) 555 0188, 555-0188, +44 20 7946 0958. At least 7 digits; a date (2026-12-22) is not one (D-18). */
export function phonesIn(txt) {
  return (String(txt || '').match(/(?:\+|\()?\d[\d \t\u00A0().-]{4,}\d/g) || []).map(x => x.trim())
    .filter(x => (x.match(/\d/g) || []).length >= 7 && !/^\d{4}-\d{2}-\d{2}$/.test(x));
}
