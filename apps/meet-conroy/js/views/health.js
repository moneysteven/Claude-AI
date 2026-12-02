// #health · Business health check. Owned by the Health builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/health.css (.v-health).
// The one orchestrated moment: a cinematic scan (the brain thinking inside a scanner ring, four areas ticking one by
// one, the percentage counting up) → the gold glint → the report (score ring, areas, three findings, Download PDF).
//   #health?run=1     always runs the scan (Home's "Run a Business health check")
//   #health           shows this session's report if the check already ran, otherwise runs it
//   #health?report=1  goes straight to the report
// Reduced motion: no scan, the report at once. Everything here is SAMPLE data for the demo salon.
import { makePDF } from '../downloads.js';
import { fitDisplay } from '../ui.js';

export const meta = { title: 'Business health check' };

const AREA = {
  money: { icon: 'money', doing: 'Reading your invoices and sales' },
  customers: { icon: 'users', doing: 'Looking at your regulars and bookings' },
  marketing: { icon: 'sparkle', doing: 'Checking your posts and messages' },
  time: { icon: 'clock', doing: 'Counting your open hours' },
};
const verdict = s => (s >= 80 ? 'Strong' : s >= 70 ? 'Good' : s >= 60 ? 'Okay' : 'Needs work');
const STEP_START = 350, STEP_GAP = 1000, STEP_LEN = 1150;

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const H = DEMO.health, today = data.jaToday();
  const areas = H.sections;
  const lowest = areas.reduce((a, b) => (b.score < a.score ? b : a));
  const strongest = areas.reduce((a, b) => (b.score > a.score ? b : a));
  const good = H.findings.filter(f => f.tone === 'good').length, fix = H.findings.length - good;
  const fmtLong = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
  const word = n => ['No', 'One', 'Two', 'Three', 'Four'][n] || String(n);

  root.innerHTML = `
  <div class="hc" data-phase="scan">
    <div class="hc__glow" aria-hidden="true"><div class="ambient"></div></div>
    <header class="hc__head">
      <div class="hc__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond"><span><span class="hc__eb-long">Business </span>health check</span></p><span class="pill pill--caps">Sample</span></div>
      <h1 class="display hc__title" id="hc-title"></h1>
      <p class="hc__lede"></p>
    </header>
    <div class="hc__body"></div>
  </div>`;
  const hc = root.querySelector('.hc'), head = root.querySelector('.hc__head'), body = root.querySelector('.hc__body');
  const title = root.querySelector('.hc__title'), lede = root.querySelector('.hc__lede');

  let timers = [], raf = 0, alive = true;
  ctx.onCleanup(() => { alive = false; timers.forEach(clearTimeout); cancelAnimationFrame(raf); });
  const later = (fn, ms) => { const t = setTimeout(() => alive && fn(), ms); timers.push(t); return t; };

  function setHead(l1, l2, text) {
    title.innerHTML = `<span class="mask"><span>${esc(l1)}</span></span><span class="mask"><span class="gold">${esc(l2)}</span></span>`;
    lede.textContent = text;
    fitDisplay(title);
    head.classList.remove('is-in');
    if (ctx.reduceMotion) head.classList.add('is-in');
    else { void head.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => head.classList.add('is-in'))); }
  }

  /* ================================================================ the scan */
  function showScan() {
    hc.dataset.phase = 'scan';
    setHead('CHECKING YOUR', 'BUSINESS.', 'Give me a moment. I’m looking at your money, customers, marketing and time.');
    body.innerHTML = `
      <div class="hc-scan">
        <div class="hc-scan__stage" aria-hidden="true">
          ${scanRing()}
          <div class="hc-scan__sweep"></div>
          <conroy-mark class="hc-scan__mark" state="thinking"></conroy-mark>
        </div>
        <div class="hc-scan__side">
          <p class="hc-scan__pct"><span class="num tnum" data-pct>0</span><span class="hc-scan__pc">%</span></p>
          <p class="hc-scan__now" role="status" aria-live="polite">Starting the check…</p>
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
          <button class="btn btn--quiet btn--sm hc-scan__skip" type="button">Skip to the report${icon('arrow-right', { cls: 'arrow' })}</button>
        </div>
      </div>`;
    const pctEl = body.querySelector('[data-pct]'), now = body.querySelector('.hc-scan__now'), prog = body.querySelector('.hc-scan__prog');
    const steps = [...body.querySelectorAll('.hc-step')], mark = body.querySelector('.hc-scan__mark');
    body.querySelector('.hc-scan__skip').addEventListener('click', () => finish(true), { signal: ctx.signal });
    requestAnimationFrame(() => body.querySelector('.hc-scan').classList.add('is-on'));

    const total = STEP_START + STEP_GAP * (areas.length - 1) + STEP_LEN;
    let t0 = null, announced = -1, done = false;
    const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 2.2);
    function tick(ts) {
      if (!alive || done) return;
      if (t0 == null) t0 = ts;
      const t = ts - t0;
      // overall progress follows the four areas (each one is a quarter of the ring)
      const p = areas.reduce((sum, _, i) => sum + Math.max(0, Math.min(1, (t - STEP_START - i * STEP_GAP) / STEP_LEN)), 0) / areas.length;
      pctEl.textContent = Math.round(p * 100);
      prog.style.strokeDashoffset = (100 - p * 100).toFixed(2);
      steps.forEach((li, i) => {
        const a = areas[i], b = STEP_START + i * STEP_GAP, k = (t - b) / STEP_LEN;
        const bar = li.querySelector('.hc-step__bar'), val = li.querySelector('.hc-step__val');
        if (k < 0) return;
        if (k < 1) {
          if (li.dataset.state !== 'run') { li.dataset.state = 'run'; val.textContent = 'Checking…'; }
          bar.style.setProperty('--v', (ease(k) * a.score / 100).toFixed(3));
          if (announced < i) { announced = i; now.textContent = `${AREA[a.id]?.doing || 'Checking ' + a.name.toLowerCase()}…`; }
        } else if (li.dataset.state !== 'done') {
          li.dataset.state = 'done'; bar.style.setProperty('--v', a.score / 100); val.textContent = `${a.score}`;
        }
      });
      if (t >= total) return finish(false);
      raf = requestAnimationFrame(tick);
    }
    function finish(skipped) {
      if (done) return; done = true; cancelAnimationFrame(raf);
      ui.session.set('health-ran', today);
      pctEl.textContent = '100'; prog.style.strokeDashoffset = '0';
      steps.forEach((li, i) => { li.dataset.state = 'done'; li.querySelector('.hc-step__bar').style.setProperty('--v', areas[i].score / 100); li.querySelector('.hc-step__val').textContent = `${areas[i].score}`; });
      now.textContent = 'Done. Your report is ready.';
      body.querySelector('.hc-scan').classList.add('is-done');
      if (skipped || ctx.reduceMotion) return showReport(true);
      mark.success(); ui.haptic([10, 40, 16]);
      later(() => { body.querySelector('.hc-scan').classList.add('is-out'); later(() => showReport(true), 380); }, 900);
    }
    const go = () => { if (alive) raf = requestAnimationFrame(tick); };
    // if the cinematic launch is playing (opened straight onto #health), start when it is gone
    if (document.documentElement.classList.contains('launch-on')) ctx.launch.then(() => later(go, 150)); else later(go, 250);
  }

  /* ================================================================ the report */
  function showReport(animated) {
    hc.dataset.phase = 'report';
    setHead('HEALTHY, WITH', 'ROOM TO GROW.', `${word(good)} thing${good === 1 ? ' is' : 's are'} working well. ${word(fix)} thing${fix === 1 ? '' : 's'} to fix first. It’s all sample data.`);
    body.innerHTML = `
      <div class="hc-report">
        <section class="card card--gold circuit hc-score hc-in" style="--i:0" aria-labelledby="hc-score-h">
          <div class="hc-score__top">
            <div class="hc-score__ring">
              ${ui.ring({ value: 0, size: 210, stroke: 7, neural: true, title: `Health score ${H.score} out of 100, sample`,
                label: `<span class="hc-score__n tnum" data-score>0</span><span class="hc-score__of">out of 100</span>` })}
            </div>
            <div class="hc-score__text">
              <h2 class="eyebrow eyebrow--gold" id="hc-score-h">Your score</h2>
              <p class="hc-score__verdict">${esc(verdict(H.score))}, with room to grow</p>
              <p class="small muted">Checked ${esc(fmtLong(H.ran || today))}. A sample score from demo data.</p>
              <ul class="hc-score__facts" role="list">
                <li><span class="pill pill--success">${icon('check', { stroke: 2.6 })}Strongest</span><span>${esc(strongest.name)} <b class="tnum">${strongest.score}</b></span></li>
                <li><span class="pill pill--warn">${icon('target')}Start here</span><span>${esc(lowest.name)} <b class="tnum">${lowest.score}</b></span></li>
              </ul>
            </div>
          </div>
          <div class="hc-score__actions">
            <span data-slot="pdf"></span>
            <button class="btn btn--ghost hc-again" type="button">${icon('refresh')}<span>Run it again</span></button>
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
            <p class="eyebrow eyebrow--gold">Three findings</p>
            <h2 class="display display--h3 hc-finds__h" id="hc-finds-h">What I <span class="gold">found.</span></h2>
          </div></div>
          <ol class="hc-find-list" role="list">
            ${H.findings.map(f => `
            <li class="card hc-find hc-find--${f.tone === 'good' ? 'good' : 'fix'}">
              <span class="hc-find__ic">${icon(f.tone === 'good' ? 'check-circle' : 'wand')}</span>
              <div class="hc-find__body">
                <span class="pill ${f.tone === 'good' ? 'pill--success' : 'pill--gold'}">${f.tone === 'good' ? 'Working' : 'Fix this'}</span>
                <h3>${esc(f.title)}</h3>
                <p>${esc(f.detail)}</p>
                ${f.tone === 'good' ? '' : `<a class="btn btn--quiet btn--sm hc-find__ask" href="#conroy">${icon('chat')}Ask Conroy to help</a>`}
              </div>
            </li>`).join('')}
          </ol>
        </section>
      </div>`;

    // Download PDF (the one gold button on this screen): a real, branded file
    const slot = body.querySelector('[data-slot="pdf"]');
    slot.outerHTML = ui.dlButton({ label: 'Download PDF', variant: 'gold', size: 'lg', block: true });
    const dlBtn = body.querySelector('.hc-score__actions .dl');
    ctx.onCleanup(ui.bindDownload(dlBtn, async () => ({ filename: `business-health-check-${today}.pdf`, mime: 'application/pdf', data: await reportPDF() }), { name: 'Business health check report' }));

    body.querySelector('.hc-again').addEventListener('click', () => {
      ui.session.remove('health-ran');
      if (ctx.reduceMotion) { ui.toast('Checked again. Same sample data, same score.', { tone: 'neural', icon: 'sparkle' }); return; }
      timers.forEach(clearTimeout); timers = [];
      window.scrollTo({ top: 0, behavior: 'auto' });
      showScan();
      title.focus({ preventScroll: true });
    }, { signal: ctx.signal });

    // entrance: cards stagger in, the ring fills, the score counts up, the bars grow
    const rep = body.querySelector('.hc-report'), ringEl = body.querySelector('.hc-score .ring');
    const fill = () => {
      ringEl.style.setProperty('--v', H.score / 100);
      body.querySelectorAll('.hc-area .bar').forEach(b => b.style.setProperty('--v', b.dataset.v));
    };
    if (ctx.reduceMotion || !animated) { rep.classList.add('is-in'); fill(); body.querySelector('[data-score]').textContent = H.score; }
    else {
      requestAnimationFrame(() => requestAnimationFrame(() => rep.classList.add('is-in')));
      later(fill, 260);
      ui.countUp(body.querySelector('[data-score]'), H.score, { duration: 1400, whenVisible: false });
    }
    if (animated) {
      ui.announce(`Report ready. Your score is ${H.score} out of 100. Sample data.`);
      title.focus({ preventScroll: true });
    }
  }

  const reportPDF = () => makePDF({
    eyebrow: 'Business health check', title: 'Healthy, with room to grow',
    subtitle: `${DEMO.business.name} · checked ${fmtLong(H.ran || today)}`,
    meta: [`Score ${H.score} out of 100`, 'Sample data', 'Made by Conroy'],
    blocks: [
      { kv: [['Overall score', `${H.score} / 100`], ['Strongest area', `${strongest.name} (${strongest.score})`], ['Start here', `${lowest.name} (${lowest.score})`]] },
      { h: 'By area' },
      { table: { head: ['Area', 'Score', 'How it looks'], rows: areas.map(a => [a.name, `${a.score} / 100`, verdict(a.score)]), align: ['left', 'right', 'left'], widths: [2, 1, 1.6] } },
      { h: 'What I found' },
      ...H.findings.map((f, i) => ({ rank: i + 1, title: `${f.tone === 'good' ? 'Working' : 'Fix this'}: ${f.title}`, body: f.detail })),
      { note: `Start with ${lowest.name.toLowerCase()}. Ask me in chat and I'll help you with the first step.` },
    ],
  });

  /* ================================================================ start */
  const p = ctx.params;
  const ranToday = ui.session.get('health-ran') === today;
  if (ctx.reduceMotion || p.get('report') === '1' || (ranToday && p.get('run') !== '1')) showReport(false);
  else showScan();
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
