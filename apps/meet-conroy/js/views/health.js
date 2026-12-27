// #health · Business health check. Owned by the documents builder (round 2). Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/health.css (.v-health).
// Works for any business:
//   - The sample salon: a short scan (the brain thinking inside a scanner ring, four areas ticking, skippable) → the
//     sample report from js/data.js (DEMO.health).
//   - Any other business: eight quick questions (two per area: money, customers, marketing, time; "readiness" wording
//     for a business that is starting or still being found). The score comes ONLY from the answers, computed here.
//     Conroy writes the three findings with AI when it can (js/ai.js; the scanner shows while that real work runs,
//     with "Show my report now"); otherwise the local findings for those answers. Saved on this phone per business.
// Both end on the report (score ring, areas, findings) and a real Download PDF in the house document style.
//   #health?run=1     a new check (Home's "Run a Business health check")
//   #health           this business's last report if there is one, otherwise a new check
//   #health?report=1  straight to the report (sample) / the last report
// Reduced motion: no scan, no count-ups; everything at once.
import { makePDF } from '../downloads.js';
import { fitDisplay, store } from '../ui.js';
import * as business from '../business.js';
import { ask, available } from '../ai.js';
import { addMade } from '../made.js';
import { t } from '../i18n.js';
import { rulesFor } from '../advice.js';

export const meta = { title: 'Business health check' };

const AREA = {
  money: { name: 'Money', icon: 'money', doing: 'Reading your invoices and sales' },
  customers: { name: 'Customers', icon: 'users', doing: 'Looking at your regulars and bookings' },
  marketing: { name: 'Marketing', icon: 'sparkle', doing: 'Checking your posts and messages' },
  time: { name: 'Time', icon: 'clock', doing: 'Counting your open hours' },
};
// the scan's status line, whole, through t() (the crawl caught whichever one was showing, so the list changed run to run)
const DOING = { money: () => t('Reading your invoices and sales…'), customers: () => t('Looking at your regulars and bookings…'),
  marketing: () => t('Checking your posts and messages…'), time: () => t('Counting your open hours…') };
const AREAS = ['money', 'customers', 'marketing', 'time'];
const verdict = s => (s >= 80 ? 'Strong' : s >= 70 ? 'Good' : s >= 60 ? 'Okay' : 'Needs work');
// the sample's scan: short (CHANGES 0.2), skippable, and it never stands in front of anything the person asked for
const STEP_START = 100, STEP_GAP = 260, STEP_LEN = 360;

/* ------------------------------------------------------------------ the questions (score = the answers, nothing else) */
const A3 = (a, b, c) => [[a, 100], [b, 55], [c, 15]];
const Q_RUNNING = [
  { id: 'm1', area: 'money', q: 'Do you write down every sale and every cost?', opts: A3('Every day', 'Now and then', 'Not yet'),
    good: ['You know your numbers', 'You keep a record of what comes in and what goes out. That makes every other decision easier.'],
    fix: ['Write down every sale', 'Without a record it is hard to know what really makes you money. Note each sale and each cost the same day, even in a phone note.', 'Tonight, write down every sale and cost from today.'] },
  { id: 'm2', area: 'money', q: 'Do customers pay you on time?', opts: A3('Almost always', 'Some are late', 'Often late'),
    good: ['Customers pay on time', 'Money comes in when it should. Keep sending clear invoices with a due date.'],
    fix: ['Money comes in late', 'Late payments squeeze your week. Send a clear invoice with a due date, and a friendly reminder on day three.', 'Send one invoice today with a due date on it.'] },
  { id: 'c1', area: 'customers', q: 'Do customers come back to you?', opts: A3('Most do', 'Some do', 'Not many yet'),
    good: ['Your customers come back', 'People return to you. That is the strongest sign a business is doing something right.'],
    fix: ['Bring customers back', 'A customer who comes back costs less than a new one. A thank-you message and a reason to return go a long way.', 'Message three past customers this week with a reason to come back.'] },
  { id: 'c2', area: 'customers', q: 'How fast do you answer messages from customers?', opts: A3('Within the hour', 'The same day', 'It can take days'),
    good: ['You answer fast', 'Quick replies win sales, and customers feel looked after.'],
    fix: ['Answer faster', 'People who wait often buy somewhere else. A quick auto-reply with your hours and prices keeps them with you.', 'Set an auto-reply on WhatsApp with your hours and prices.'] },
  { id: 'k1', area: 'marketing', q: 'Do you post about your business every week?', opts: A3('Every week', 'Sometimes', 'Rarely'),
    good: ['You show up every week', 'Regular posts keep your business in people’s minds.'],
    fix: ['Show up every week', 'People forget a business they do not see. Two simple posts a week keep you in mind.', 'Plan two posts for this week. I can write them with you.'] },
  { id: 'k2', area: 'marketing', q: 'Do your posts show your prices?', opts: A3('Always', 'Sometimes', 'Never'),
    good: ['Your prices are clear', 'People can decide fast because they know what things cost.'],
    fix: ['Prices are hard to find', 'When people have to ask the price, many go quiet. Put the price in your posts and pin a price list.', 'Put the price in your next post.'] },
  { id: 't1', area: 'time', q: 'Do you know your busiest and quietest hours?', opts: A3('Yes, clearly', 'Roughly', 'Not really'),
    good: ['You know your busy hours', 'You can plan stock, help and offers around the quiet times.'],
    fix: ['Learn your busy hours', 'Knowing when it is busy and when it is quiet helps you plan stock, help and offers.', 'For one week, note how many customers come each hour.'] },
  { id: 't2', area: 'time', q: 'Do you get at least one day off a week?', opts: A3('Yes', 'Some weeks', 'No'),
    good: ['You make time to rest', 'Rest keeps you sharp for the busy days.'],
    fix: ['Make time to rest', 'A tired owner makes costly mistakes. Even half a day off a week helps you think clearly.', 'Pick one half-day this week to step away.'] },
];
const Q_READY = [
  { id: 's1', area: 'money', q: 'Do you know what each thing you sell costs you to make or do?', opts: A3('Yes, for each one', 'Roughly', 'Not yet'),
    good: ['You know your costs', 'You know what each thing costs you, so your prices can cover it.'],
    fix: ['Know your costs', 'Your price has to cover what each one costs you, plus your time. Work out the cost of each thing first.', 'List what goes into one item and what each part costs.'] },
  { id: 's2', area: 'money', q: 'Do you have a price for each thing you will sell?', opts: A3('Yes', 'Some of them', 'Not yet'),
    good: ['Your prices are set', 'Every thing you sell has a price. Customers can say yes quickly.'],
    fix: ['Set your first prices', 'Pick a price for each thing: your cost, plus your time, plus a profit. You can change it later.', 'Write a price next to each thing you will sell.'] },
  { id: 's3', area: 'customers', q: 'Do you know who your first customers will be?', opts: A3('Yes, by name', 'I have an idea', 'Not yet'),
    good: ['You know your first customers', 'You already know who to sell to first. That is a real head start.'],
    fix: ['Find your first ten customers', 'Your first customers are usually people you already know, and the people they know.', 'Write down ten people who might buy, and why.'] },
  { id: 's4', area: 'customers', q: 'Have you asked people if they would buy it?', opts: A3('Yes, five or more', 'One or two', 'Not yet'),
    good: ['You asked before you built', 'Talking to buyers early saves time and money.'],
    fix: ['Ask before you build', 'A few honest conversations can save you months. Ask people what they would pay and what would make them buy.', 'Ask five people this week. Write down what they say.'] },
  { id: 's5', area: 'marketing', q: 'Do you have a name and a look (colours, a logo)?', opts: A3('Yes', 'Working on it', 'Not yet'),
    good: ['You have a name and a look', 'People can remember you and recognise you.'],
    fix: ['Give it a name and a look', 'A clear name and one or two colours make you easy to remember. Keep it simple.', 'Pick a name and one colour. I can make your business card with them.'] },
  { id: 's6', area: 'marketing', q: 'Is there a page or account where people can find you?', opts: A3('Yes', 'Setting it up', 'Not yet'),
    good: ['People can find you', 'You have a place where buyers can see what you sell.'],
    fix: ['Be easy to find', 'A WhatsApp Business profile or one social page is enough to start. Put your prices and how to order on it.', 'Set up one page with your prices and how to order.'] },
  { id: 's7', area: 'time', q: 'Do you know how many hours a week you can give it?', opts: A3('Yes', 'Roughly', 'Not yet'),
    good: ['You know your hours', 'You know how much time you can give, so you will not promise too much.'],
    fix: ['Plan your hours', 'Knowing your hours keeps you from promising too much. Start small and grow.', 'Block out your hours for next week on a calendar.'] },
  { id: 's8', area: 'time', q: 'Do you have a date to start selling?', opts: A3('Yes', 'Soon', 'Not yet'),
    good: ['You have a start date', 'A date turns a plan into a start.'],
    fix: ['Pick a start date', 'A date turns a plan into a start. It does not have to be perfect.', 'Choose a date within the next month and tell someone.'] },
];
const questionsFor = biz => (biz.stage === 'running' ? Q_RUNNING : Q_READY);
const KEY = biz => `health-${biz.id}`;
function loadResult(biz, store) {
  const v = store.get(KEY(biz), null), qs = questionsFor(biz);
  if (!v || typeof v !== 'object' || !Array.isArray(v.answers) || v.answers.length !== qs.length) return null;
  if (!v.answers.every((a, i) => Number.isInteger(a) && a >= 0 && a < qs[i].opts.length)) return null;
  return { answers: v.answers, ran: String(v.ran || ''), ai: Array.isArray(v.ai) ? v.ai : null };
}

/** Scores and findings from the answers (no AI). → { score, sections:[{id,name,score}], findings:[{tone,title,detail,step}], answers:[{q,a,points,area}] } */
export function scoreAnswers(biz, answers) {
  const qs = questionsFor(biz);
  const rows = qs.map((q, i) => ({ ...q, a: q.opts[answers[i]][0], points: q.opts[answers[i]][1] }));
  const sections = AREAS.map(id => { const r = rows.filter(x => x.area === id); return { id, name: AREA[id].name, score: Math.round(r.reduce((s, x) => s + x.points, 0) / r.length) }; });
  const score = Math.round(sections.reduce((s, x) => s + x.score, 0) / sections.length);
  const byPoints = [...rows].sort((a, b) => a.points - b.points || AREAS.indexOf(a.area) - AREAS.indexOf(b.area));
  const fixes = byPoints.filter(r => r.points < 100).slice(0, 2).map(r => ({ tone: 'fix', area: r.area, title: r.fix[0], detail: r.fix[1], step: r.fix[2] }));
  const areaScore = id => sections.find(x => x.id === id).score;
  const goods = rows.filter(r => r.points === 100).sort((a, b) => areaScore(b.area) - areaScore(a.area)).map(r => ({ tone: 'good', area: r.area, title: r.good[0], detail: r.good[1] }));
  const findings = [goods[0] || { tone: 'good', area: 'time', title: 'You checked in on your business', detail: 'Most owners never stop to look. You just did, and now you know where to start.' }, ...fixes];
  goods.slice(1).forEach(g => { if (findings.length < 3) findings.push(g); });
  return { score, sections, findings: findings.slice(0, 3), answers: rows.map(r => ({ q: r.q, a: r.a, points: r.points, area: r.area })) };
}
/** AI findings are only used when they are exactly the right shape. */
function cleanAI(v) {
  const list = Array.isArray(v) ? v : v && Array.isArray(v.findings) ? v.findings : null;
  if (!list || list.length < 3) return null;
  const s = (x, n) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const out = list.slice(0, 3).map(f => ({ tone: f && f.tone === 'good' ? 'good' : 'fix', title: s(f && f.title, 70), detail: s(f && f.detail, 260), step: s(f && f.step, 140) }));
  if (out.some(f => !f.title || !f.detail) || /\bfree\b/i.test(JSON.stringify(out))) return null;
  return out;
}

/* ------------------------------------------------------------------ the report PDF (house document style) */
/**
 * The health check as a PDF Blob. report = { score, sections, findings, answers?, ran, sample }.
 * Shared by the screen's Download PDF (and usable by Library: healthPDF() → the active business's last report).
 */
export async function healthPDF(report, biz = business.active()) {
  if (!report) report = lastReport(biz);
  if (!report) return null;
  const { fmtDate, jaToday } = await import('../data.js');
  const sample = !!report.sample;
  const low = report.sections.reduce((a, b) => (b.score < a.score ? b : a)), top = report.sections.reduce((a, b) => (b.score > a.score ? b : a));
  const good = report.findings.filter(f => f.tone === 'good').length, fix = report.findings.length - good;
  const word = n => ['No', 'One', 'Two', 'Three'][n] || String(n);
  const head = headline(report.score);
  return makePDF({
    business: biz, sample, kind: 'Business health check', date: fmtDate(report.ran || jaToday(), { day: 'numeric', month: 'short', year: 'numeric' }),
    title: head.sentence,
    subtitle: `${biz.name} · ${t('checked {date}', { date: fmtDate(report.ran || jaToday(), { weekday: 'long', day: 'numeric', month: 'long' }) })}`,
    meta: sample ? ['Sample data', 'Made by Conroy'] : ['From your answers', 'Made by Conroy'],
    blocks: [
      { score: { value: report.score, of: 100, label: 'Your score', verdict: sample ? 'Good, with room to grow' : head.verdict,
        note: `${word(good)} thing${good === 1 ? ' is' : 's are'} working well. ${word(fix)} thing${fix === 1 ? '' : 's'} to fix first.`,
        facts: [['Strongest', `${top.name} ${top.score}`], ['Start here', `${low.name} ${low.score}`]] } },
      { h: 'By area' },
      { bars: report.sections.map(s => ({ label: s.name, value: s.score / 100, right: String(s.score), word: verdict(s.score), low: s === low })) },
      { h: 'What I found' },
      ...report.findings.map((f, i) => ({ rank: i + 1, title: f.title, body: f.detail, items: f.step ? [`First step: ${f.step}`] : [], tag: f.tone === 'good' ? 'Working' : 'Fix this', tagTone: f.tone === 'good' ? 'success' : 'warn' })),
      ...(report.answers ? [{ h: 'What you told me' }, { table: { head: ['Question', 'Your answer'], rows: report.answers.map(a => [a.q, a.a]), align: ['left', 'left'], widths: [2.6, 1] } }] : []),
      { note: sample ? `Start with ${low.name.toLowerCase()}. Ask me in chat and I'll help you with the first step.`
        : `Start with ${low.name.toLowerCase()}. Your score comes only from your answers. Run the check again any time to see how you are doing.`, title: 'Next step' },
    ],
    // the footer: makePDF's own, with the credit "Created by MeetConroy.si" (js/credit.js; the owner, 27 December 2026)
  });
}
function headline(score) {
  if (score >= 80) return { l1: 'STRONG, AND', l2: 'READY TO GROW.', sentence: 'Strong, and ready to grow', verdict: 'Strong overall' };
  if (score >= 62) return { l1: 'HEALTHY, WITH', l2: 'ROOM TO GROW.', sentence: 'Healthy, with room to grow', verdict: 'Good, with room to grow' };
  if (score >= 42) return { l1: 'A GOOD BASE.', l2: 'LET’S BUILD.', sentence: 'A good base to build on', verdict: 'Getting there' };
  return { l1: 'EARLY DAYS.', l2: 'LET’S START.', sentence: 'Early days, and a clear start', verdict: 'Early days' };
}
/** This business's last report (the sample's sample report), or null. */
export function lastReport(biz = business.active()) {
  if (business.isSample(biz)) return null;
  const r = loadResult(biz, store); if (!r) return null;
  const s = scoreAnswers(biz, r.answers);
  return { ...s, findings: r.ai || s.findings, ran: r.ran };
}

/* ------------------------------------------------------------------ view */
export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const biz = ctx.biz || business.active(), sample = business.isSample(biz), today = data.jaToday();
  const fmtLong = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
  const word = n => ['No', 'One', 'Two', 'Three', 'Four'][n] || String(n);
  const qs = questionsFor(biz), ready = biz.stage !== 'running';

  root.innerHTML = `
  <div class="hc" data-phase="scan">
    <div class="hc__glow" aria-hidden="true"><div class="ambient"></div></div>
    <header class="hc__head">
      <div class="hc__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond"><span><span class="hc__eb-long">Business </span>health check</span></p>${sample ? '<span class="pill pill--caps">Sample</span>' : ''}</div>
      <h1 class="display hc__title" id="hc-title"></h1>
      <p class="hc__lede"></p>
    </header>
    <div class="hc__body"></div>
  </div>`;
  const hc = root.querySelector('.hc'), head = root.querySelector('.hc__head'), body = root.querySelector('.hc__body');
  const title = root.querySelector('.hc__title'), lede = root.querySelector('.hc__lede');

  let timers = [], raf = 0, alive = true, aiCtl = null;
  ctx.onCleanup(() => { alive = false; timers.forEach(clearTimeout); cancelAnimationFrame(raf); aiCtl?.abort(); });
  const later = (fn, ms) => { const tm = setTimeout(() => alive && fn(), ms); timers.push(tm); return tm; };

  function setHead(l1, l2, text) {
    title.innerHTML = `<span class="mask"><span>${esc(l1)}</span></span><span class="mask"><span class="gold">${esc(l2)}</span></span>`;
    lede.textContent = text;
    fitDisplay(title);
    head.classList.remove('is-in');
    if (ctx.reduceMotion) head.classList.add('is-in');
    else { void head.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => head.classList.add('is-in'))); }
  }

  /* ================================================================ the questions (any business but the sample) */
  let answers = [];
  function showAsk(prev = null) {
    cancelAnimationFrame(raf);
    hc.dataset.phase = 'ask';
    answers = [];
    setHead('LET’S CHECK', ready ? 'YOUR START.' : 'YOUR BUSINESS.',
      ready ? 'Eight quick taps about getting started. I’ll score your money, customers, marketing and time, and tell you what to do first.'
        : 'Eight quick taps. I’ll score your money, customers, marketing and time, and tell you what to fix first.');
    body.innerHTML = `
      <div class="hq">
        <section class="card card--raised hq__card" aria-labelledby="hq-q">
          <div class="hq__top"><span class="hq__area" data-area></span><span class="hq__count tnum" data-count></span></div>
          <span class="bar bar--neural hq__bar" style="--v:0" aria-hidden="true"><span></span></span>
          <div class="hq__stage" aria-live="polite">
            <h2 class="hq__q" id="hq-q" tabindex="-1"></h2>
            <div class="hq__opts" role="group" aria-labelledby="hq-q"></div>
          </div>
          <div class="hq__foot">
            <button class="btn btn--quiet btn--sm hq__back" type="button" data-back hidden>${icon('chevron-left', { attrs: 'data-mirror' })}Back</button>
            <p class="hq__note small muted">${icon('shield')}<span>Your score comes only from your answers.</span></p>
          </div>
        </section>
        <aside class="card hq__side" aria-label="Your areas">
          <div class="hq__mark"><conroy-mark size="64" state="listening"></conroy-mark><p class="small muted">${ui.keepAsWritten(ready ? t('Getting {name} ready to sell.', { name: biz.name }) : t('Checking {name}.', { name: biz.name }), [biz.name])}</p></div>
          <ol class="hc-steps hq__areas" role="list">
            ${AREAS.map(id => `
            <li class="hc-step" data-state="wait" data-id="${id}">
              <span class="hc-step__ic">${icon(AREA[id].icon)}${icon('check', { cls: 'hc-step__ok', stroke: 2.6 })}</span>
              <div class="hc-step__body">
                <div class="hc-step__top"><span class="hc-step__name">${AREA[id].name}</span><span class="hc-step__val tnum">Waiting</span></div>
                <span class="bar bar--neural hc-step__bar"><span></span></span>
              </div>
            </li>`).join('')}
          </ol>
        </aside>
      </div>`;
    const qEl = body.querySelector('.hq__q'), optsEl = body.querySelector('.hq__opts'), back = body.querySelector('[data-back]');
    const stageEl = body.querySelector('.hq__stage');
    const render = (dir = 1) => {
      const i = answers.length, q = qs[i];
      body.querySelector('[data-area]').innerHTML = `${icon(AREA[q.area].icon)}<span>${AREA[q.area].name}</span>`;
      body.querySelector('[data-count]').textContent = t('Question {n} of {total}', { n: i + 1, total: qs.length });
      body.querySelector('.hq__bar').style.setProperty('--v', (i / qs.length).toFixed(3));
      qEl.textContent = q.q;
      optsEl.innerHTML = q.opts.map(([label], k) => `<button type="button" class="hq__opt" data-a="${k}"${prev && prev[i] === k ? ' data-last' : ''}><span class="hq__dot" aria-hidden="true"></span><span class="hq__lab">${esc(label)}</span>${prev && prev[i] === k ? '<span class="hq__last">Last time</span>' : ''}</button>`).join('');
      back.hidden = i === 0;
      if (!ctx.reduceMotion) { stageEl.classList.remove('is-next', 'is-prev'); void stageEl.offsetWidth; stageEl.classList.add(dir > 0 ? 'is-next' : 'is-prev'); }
      // the side panel: each area fills with the answers given so far
      AREAS.forEach(id => {
        const li = body.querySelector(`.hc-step[data-id="${id}"]`), mine = qs.map((x, k) => [x, k]).filter(([x, k]) => x.area === id && k < answers.length);
        const all = qs.filter(x => x.area === id).length, pts = mine.reduce((s, [x, k]) => s + x.opts[answers[k]][1], 0);
        li.dataset.state = mine.length === all ? 'done' : (q.area === id ? 'run' : 'wait');
        li.querySelector('.hc-step__bar').style.setProperty('--v', mine.length ? (pts / (100 * all)).toFixed(3) : 0);
        li.querySelector('.hc-step__val').textContent = mine.length === all ? String(Math.round(pts / all)) : q.area === id ? 'Now' : 'Waiting';
      });
    };
    optsEl.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      answers.push(Number(b.dataset.a)); ui.haptic(8);
      if (answers.length === qs.length) return finishAsk();
      render(1); qEl.focus({ preventScroll: true });
    }, { signal: ctx.signal });
    back.addEventListener('click', () => { answers.pop(); render(-1); qEl.focus({ preventScroll: true }); }, { signal: ctx.signal });
    render(1);
  }

  async function finishAsk() {
    const ans = answers.slice();
    const local = scoreAnswers(biz, ans);
    ui.store.set(KEY(biz), { answers: ans, ran: today, ai: null, v: 1 });
    ui.session.set(`health-ran-${biz.id}`, today);
    // Conroy writes the findings when AI is here (real work: the scanner shows while it runs). No AI → the report at once.
    let ok = false;
    try { ok = await available(); } catch (e) {}
    if (!alive) return;
    if (!ok) return showReport(true, { ...local, ran: today });
    showScan({ real: true });
    aiCtl = new AbortController();
    const shown = { done: false };
    body.querySelector('.hc-scan__skip')?.addEventListener('click', () => { shown.done = true; cancelAnimationFrame(raf); aiCtl.abort(); showReport(true, { ...local, ran: today }); }, { signal: ctx.signal });
    const res = await ask({
      system: [
        'You are Conroy, a warm, sharp business best friend inside Meet Conroy. Write the three findings of a business health check.',
        'Use ONLY the owner’s answers below and their business profile. Never invent numbers, prices, customers, reviews or facts. Plain words a 12-year-old can follow. No emoji. Never use the word "free".',
        'Return JSON: {"findings":[{"tone":"good","title":"…","detail":"…","step":"…"},{"tone":"fix",…},{"tone":"fix",…}]}. Exactly three: the first is what is working best (tone good), then the two most important things to fix (tone fix), weakest first. title: 3 to 7 words. detail: one or two short sentences, specific to this business. step: one small first step they can do this week (for good, how to keep it up).',
        // how Conroy advises everywhere (CHANGES-2026-12-12 §R3.3): digital first, a real salesperson, honest, the country
        rulesFor(biz, { only: ['capital', 'sales', 'honesty', 'register', 'country'] }),
      ].join('\n'),
      input: [`Stage: ${business.stageLabel(biz.stage)}.`, `Scores (from the answers only): ${local.sections.map(s => `${s.name} ${s.score}`).join(', ')}; overall ${local.score}.`,
        'Answers:', ...local.answers.map(a => `- ${a.q} → ${a.a}`)].join('\n'),
      json: true, signal: aiCtl.signal, timeout: 20000, business: biz,
    });
    if (!alive || shown.done) return;
    const ai = cleanAI(res);
    if (ai) ui.store.set(KEY(biz), { answers: ans, ran: today, ai, v: 1 });
    finishScan(() => showReport(true, { ...local, findings: ai || local.findings, ran: today, byAI: !!ai }));
  }

  /* ================================================================ the scan */
  let finishScan = fn => fn();
  function showScan({ real = false } = {}) {
    hc.dataset.phase = 'scan';
    setHead('CHECKING YOUR', 'BUSINESS.', real ? 'Your scores are in. I’m writing down what I found for you.' : 'I’m looking at your money, customers, marketing and time.');
    const areas = real ? scoreAnswers(biz, loadResult(biz, ui.store).answers).sections : DEMO.health.sections;
    body.innerHTML = `
      <div class="hc-scan">
        <div class="hc-scan__stage" aria-hidden="true">
          ${scanRing()}
          <div class="hc-scan__sweep"></div>
          <conroy-mark class="hc-scan__mark" state="thinking"></conroy-mark>
        </div>
        <div class="hc-scan__side">
          <p class="hc-scan__pct"><span class="num tnum" data-pct>0</span><span class="hc-scan__pc">%</span></p>
          <p class="hc-scan__now" role="status" aria-live="polite">${real ? 'Scoring your answers…' : 'Starting the check…'}</p>
          <ol class="hc-steps" role="list">
            ${areas.map(a => `
            <li class="hc-step" data-state="wait" data-id="${esc(a.id)}">
              <span class="hc-step__ic">${icon(AREA[a.id]?.icon || 'pulse')}${icon('check', { cls: 'hc-step__ok', stroke: 2.6 })}</span>
              <div class="hc-step__body">
                <div class="hc-step__top"><span class="hc-step__name">${esc(a.name)}</span><span class="hc-step__val tnum">Waiting</span></div>
                <span class="bar bar--neural hc-step__bar"><span></span></span>
              </div>
            </li>`).join('')}
          </ol>
          <button class="btn btn--quiet btn--sm hc-scan__skip" type="button">${real ? 'Show my report now' : 'Skip to the report'}${icon('arrow-right', { cls: 'arrow', attrs: 'data-mirror' })}</button>
        </div>
      </div>`;
    const pctEl = body.querySelector('[data-pct]'), now = body.querySelector('.hc-scan__now'), prog = body.querySelector('.hc-scan__prog');
    const steps = [...body.querySelectorAll('.hc-step')], mark = body.querySelector('.hc-scan__mark');
    if (!real) body.querySelector('.hc-scan__skip').addEventListener('click', () => finish(true), { signal: ctx.signal });
    requestAnimationFrame(() => body.querySelector('.hc-scan')?.classList.add('is-on'));

    // real: the scores are already computed, so the areas land fast and the ring then waits on the AI (real work)
    const START = real ? 60 : STEP_START, GAP = real ? 110 : STEP_GAP, LEN = real ? 220 : STEP_LEN;
    const total = START + GAP * (areas.length - 1) + LEN;
    let t0 = null, announced = -1, done = false, pending = null;
    const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 2.2);
    function tick(ts) {
      if (!alive || done) return;
      if (t0 == null) t0 = ts;
      const tt = ts - t0;
      const p = areas.reduce((sum, _, i) => sum + Math.max(0, Math.min(1, (tt - START - i * GAP) / LEN)), 0) / areas.length;
      const shownP = real ? p * .86 + Math.min(.12, Math.max(0, tt - total) / 9000) : p;   // real: the last bit is the writing
      pctEl.textContent = Math.round(shownP * 100);
      prog.style.strokeDashoffset = (100 - shownP * 100).toFixed(2);
      steps.forEach((li, i) => {
        const a = areas[i], b = START + i * GAP, k = (tt - b) / LEN;
        const bar = li.querySelector('.hc-step__bar'), val = li.querySelector('.hc-step__val');
        if (k < 0) return;
        if (k < 1) {
          if (li.dataset.state !== 'run') { li.dataset.state = 'run'; val.textContent = 'Checking…'; }
          bar.style.setProperty('--v', (ease(k) * a.score / 100).toFixed(3));
          if (announced < i && !real) { announced = i; now.textContent = DOING[a.id] ? DOING[a.id]() : `${AREA[a.id]?.doing || 'Checking ' + a.name.toLowerCase()}…`; }
        } else if (li.dataset.state !== 'done') {
          li.dataset.state = 'done'; bar.style.setProperty('--v', a.score / 100); val.textContent = `${a.score}`;
        }
      });
      if (tt >= total) {
        if (!real) return finish(false);
        if (now.dataset.w !== '1') { now.dataset.w = '1'; now.textContent = 'Writing what I found…'; }
        if (pending) return land(pending);
      }
      raf = requestAnimationFrame(tick);
    }
    function settle() {
      done = true; cancelAnimationFrame(raf);
      pctEl.textContent = '100'; prog.style.strokeDashoffset = '0';
      steps.forEach((li, i) => { li.dataset.state = 'done'; li.querySelector('.hc-step__bar').style.setProperty('--v', areas[i].score / 100); li.querySelector('.hc-step__val').textContent = `${areas[i].score}`; });
      now.textContent = 'Done. Your report is ready.';
      body.querySelector('.hc-scan').classList.add('is-done');
    }
    function land(fn) {
      if (done) return; settle();
      if (ctx.reduceMotion) return fn();
      mark.success?.(); if (navigator.userActivation?.hasBeenActive) ui.haptic([10, 40, 16]);   // never buzz a phone nobody touched
      later(() => { body.querySelector(".hc-scan")?.classList.add("is-out"); later(fn, 160); }, 180);
    }
    function finish(skipped) {
      if (done) return;
      ui.session.set('health-ran', today);
      if (skipped || ctx.reduceMotion) { settle(); return showReport(true); }
      land(() => showReport(true));
    }
    finishScan = fn => { if (done) return; if (ctx.reduceMotion) { settle(); return fn(); } pending = fn; };
    // A24: the scan's own mark is the Thinking Brain (on the 1.6 s beat); still writing after 15 s: say so, once (the
    // "Show my report now" button stays)
    if (real) later(() => { if (!done && !pending) now.textContent = t('This is taking longer than usual.'); }, 15000);
    const go = () => { if (alive) raf = requestAnimationFrame(tick); };
    if (document.documentElement.classList.contains('launch-on')) ctx.launch.then(() => later(go, 120)); else go();
  }

  /* ================================================================ the report */
  function showReport(animated, own = null) {
    cancelAnimationFrame(raf);
    hc.dataset.phase = 'report';
    const R = own || { ...DEMO.health, sample: true };
    const areas = R.sections, score = R.score;
    const lowest = areas.reduce((a, b) => (b.score < a.score ? b : a));
    const strongest = areas.reduce((a, b) => (b.score > a.score ? b : a));
    const good = R.findings.filter(f => f.tone === 'good').length, fix = R.findings.length - good;
    const hd = sample ? { l1: 'HEALTHY, WITH', l2: 'ROOM TO GROW.', verdict: 'Good, with room to grow' } : headline(score);
    setHead(hd.l1, hd.l2, `${word(good)} thing${good === 1 ? ' is' : 's are'} working well. ${word(fix)} thing${fix === 1 ? '' : 's'} to fix first. ${sample ? 'It’s all sample data.' : 'Your score comes only from your answers.'}`);
    const ran = R.ran || today;
    body.innerHTML = `
      <div class="hc-report">
        <section class="card card--gold circuit hc-score hc-in" style="--i:0" aria-labelledby="hc-score-h">
          <div class="hc-score__top">
            <div class="hc-score__ring">
              ${ui.ring({ value: 0, size: 210, stroke: 7, neural: true, title: sample ? `Health score ${score} out of 100, sample` : `Health score ${score} out of 100`,
                label: `<span class="hc-score__n tnum" data-score>0</span><span class="hc-score__of">out of 100</span>` })}
            </div>
            <div class="hc-score__text">
              <h2 class="eyebrow eyebrow--gold" id="hc-score-h">Your score</h2>
              <p class="hc-score__verdict">${esc(hd.verdict)}</p>
              <p class="small muted">${esc(sample ? t('Checked {date}. A sample score from demo data.', { date: fmtLong(ran) }) : t('Checked {date}. From your answers.', { date: fmtLong(ran) }))}</p>
              <ul class="hc-score__facts" role="list">
                <li><span class="pill pill--success">${icon('check', { stroke: 2.6 })}Strongest</span><span>${esc(strongest.name)} <b class="tnum">${strongest.score}</b></span></li>
                <li><span class="pill pill--warn">${icon('target')}Start here</span><span>${esc(lowest.name)} <b class="tnum">${lowest.score}</b></span></li>
              </ul>
            </div>
          </div>
          <div class="hc-score__actions">
            <span data-slot="pdf"></span>
            <button class="btn btn--ghost hc-again" type="button">${icon('refresh')}<span>${sample ? 'Run it again' : 'Check again'}</span></button>
          </div>
          <p class="trust">${icon('shield')}<span>A PDF you keep · Doesn’t use your plan</span></p>
        </section>

        <section class="card hc-areas hc-in" style="--i:1" aria-labelledby="hc-areas-h">
          <h2 class="eyebrow" id="hc-areas-h">By area</h2>
          <ul class="hc-area-list" role="list">
            ${areas.map(a => `
            <li class="hc-area${a === lowest ? ' is-low' : ''}">
              <span class="icon-tile${a === lowest ? ' icon-tile--gold' : ''}">${icon(AREA[a.id]?.icon || 'pulse')}</span>
              <div class="hc-area__body">
                <div class="hc-area__top"><span class="hc-area__name">${esc(a.name)}</span><span class="hc-area__v"><span class="hc-area__word">${esc(verdict(a.score))}</span><b class="tnum">${a.score}</b></span></div>
                <span class="bar" style="--v:0" data-v="${a.score / 100}"><span></span></span>
              </div>
            </li>`).join('')}
          </ul>
        </section>

        <section class="hc-finds hc-in" style="--i:2" aria-labelledby="hc-finds-h">
          <div class="section-head"><div class="section-head__text">
            <p class="eyebrow eyebrow--gold">Three findings${R.byAI ? ' · written by Conroy' : ''}</p>
            <h2 class="display display--h3 hc-finds__h" id="hc-finds-h">What I <span class="gold">found.</span></h2>
          </div></div>
          <ol class="hc-find-list" role="list">
            ${R.findings.map(f => `
            <li class="card hc-find hc-find--${f.tone === 'good' ? 'good' : 'fix'}">
              <span class="hc-find__ic">${icon(f.tone === 'good' ? 'check-circle' : 'wand')}</span>
              <div class="hc-find__body">
                <span class="pill ${f.tone === 'good' ? 'pill--success' : 'pill--gold'}">${f.tone === 'good' ? 'Working' : 'Fix this'}</span>
                <h3>${esc(f.title)}</h3>
                <p>${esc(f.detail)}</p>
                ${f.step ? `<p class="hc-find__step">${icon('arrow-right', { cls: 'arrow', attrs: 'data-mirror' })}<span><b>First step:</b> ${esc(f.step)}</span></p>` : ''}
                ${f.tone === 'good' ? '' : `<a class="btn btn--quiet btn--sm hc-find__ask" href="#conroy">${icon('chat')}Ask Conroy to help</a>`}
              </div>
            </li>`).join('')}
          </ol>
        </section>
        ${R.answers ? `
        <details class="card hc-told hc-in" style="--i:3">
          <summary class="hc-told__sum"><span class="icon-tile">${icon('chat')}</span><span class="hc-told__t"><strong>What you told me</strong><span class="small muted"><span>${R.answers.length} answers</span> · <span>${esc(fmtLong(ran))}</span></span></span>${icon('chevron-down', { cls: 'hc-told__chev' })}</summary>
          <ul class="hc-told__list" role="list">${R.answers.map(a => `<li><span class="hc-told__q">${esc(a.q)}</span><span class="hc-told__a${a.points < 50 ? ' is-low' : a.points === 100 ? ' is-top' : ''}">${esc(a.a)}</span></li>`).join('')}</ul>
        </details>` : ''}
      </div>`;

    // Download PDF (the one gold button on this screen): a real file in the house document style
    const slot = body.querySelector('[data-slot="pdf"]');
    slot.outerHTML = ui.dlButton({ label: 'Download PDF', variant: 'gold', size: 'lg', block: true });
    const dlBtn = body.querySelector('.hc-score__actions .dl');
    const report = { score, sections: areas, findings: R.findings, answers: R.answers || null, ran, sample };
    const fname = `${sample ? 'business' : ctx.downloads.slug(biz.name)}-health-check-${ran}.pdf`;
    ctx.onCleanup(ui.bindDownload(dlBtn, async () => ({ filename: fname, mime: 'application/pdf', data: await healthPDF(report, biz) }), {
      name: 'Business health check report',
      onSaved: r => { if (!sample && r?.blob) addMade({ businessId: biz.id, kind: 'doc', title: `Business health check · ${score}/100`, ext: 'pdf', mime: 'application/pdf' }, r.blob).catch(() => {}); },
    }));

    body.querySelector('.hc-again').addEventListener('click', () => {
      timers.forEach(clearTimeout); timers = [];
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (sample) {
        ui.session.remove('health-ran');
        if (ctx.reduceMotion) { showReport(false); ui.toast('Checked again. Same sample data, same score.', { tone: 'neural', icon: 'sparkle' }); return; }
        showScan();
      } else showAsk(loadResult(biz, ui.store)?.answers || null);
      title.focus({ preventScroll: true });
    }, { signal: ctx.signal });

    // entrance: cards stagger in, the ring fills, the score counts up, the bars grow
    const rep = body.querySelector('.hc-report'), ringEl = body.querySelector('.hc-score .ring');
    const fill = () => {
      ringEl.style.setProperty('--v', score / 100);
      body.querySelectorAll('.hc-area .bar').forEach(b => b.style.setProperty('--v', b.dataset.v));
    };
    if (ctx.reduceMotion || !animated) { rep.classList.add('is-in'); fill(); body.querySelector('[data-score]').textContent = score; }
    else {
      requestAnimationFrame(() => requestAnimationFrame(() => rep.classList.add('is-in')));
      later(fill, 160);
      ui.countUp(body.querySelector('[data-score]'), score, { duration: 1100, whenVisible: false });
    }
    if (animated) {
      ui.announce(sample ? `Report ready. Your score is ${score} out of 100. Sample data.` : `Report ready. Your score is ${score} out of 100.`);
      title.focus({ preventScroll: true });
    }
  }

  /* ================================================================ start */
  const p = ctx.params;
  if (sample) {
    const ranToday = ui.session.get('health-ran') === today;
    if (ctx.reduceMotion || p.get('report') === '1' || (ranToday && p.get('run') !== '1')) showReport(false);
    else showScan();
    return;
  }
  const saved = loadResult(biz, ui.store);
  if (saved && p.get('run') !== '1') {
    const s = scoreAnswers(biz, saved.answers);
    showReport(false, { ...s, findings: saved.ai || s.findings, ran: saved.ran || today, byAI: !!saved.ai });
  } else showAsk(saved ? saved.answers : null);
}

/** The scanner ring: hairline, tick marks, and the neural progress arc. */
function scanRing() {
  const c = 200, f = n => Math.round(n * 10) / 10, rad = d => (d - 90) * Math.PI / 180;
  let minor = '', major = '';
  for (let i = 0; i < 90; i++) {
    const a = rad(i * 4), big = i % 9 === 0, r1 = 196, r2 = big ? 184 : 190;
    const seg = `M${f(c + r1 * Math.cos(a))} ${f(c + r1 * Math.sin(a))}L${f(c + r2 * Math.cos(a))} ${f(c + r2 * Math.sin(a))}`;
    if (big) major += seg; else minor += seg;
  }
  return `<svg class="hc-scan__ring" viewBox="0 0 400 400" fill="none">
    <circle class="hc-ring__hair" cx="200" cy="200" r="196"/>
    <g class="hc-ring__ticks"><path class="hc-ring__minor" d="${minor}"/><path class="hc-ring__major" d="${major}"/></g>
    <circle class="hc-ring__track" cx="200" cy="200" r="172"/>
    <circle class="hc-scan__prog" cx="200" cy="200" r="172" pathLength="100" transform="rotate(-90 200 200)"/>
  </svg>`;
}
