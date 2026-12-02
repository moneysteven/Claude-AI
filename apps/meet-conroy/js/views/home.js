// #home · the hero of the app. Owned by the Home builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/home.css (.v-home).
//   1. Hero: a living neural field (canvas) + the C-dial + the real Conroy mark, the date eyebrow, the caps greeting
//      by time of day (America/Jamaica), the Ask-Conroy bar and four quick actions.  ← the one orchestrated moment
//   2. Daily Target (count-up number + gold ring, Download PDF)
//   3. The Monday Bottleneck report (ranked 1–3, "See the evidence", the screen's one gold button: Download PDF)
//   4. Run a Business health check (→ #health?run=1)
//   5. Made this week: a snap rail of real sample files, each with a gold Download link (the Download sheet)
//   6. The capability marquee
// Everything here is SAMPLE data for the demo salon (the shell shows the DEMO badge).
import { makePDF, csv } from '../downloads.js';
import { fitDisplay } from '../ui.js';

export const meta = { title: 'Home' };

const curly = s => String(s).replace(/'/g, '’');
const clamp01 = v => Math.max(0, Math.min(1, v));

/* ------------------------------------------------------------------ the Made-this-week rail (built from DEMO.library) */
const RAIL_IDS = ['promo-silk-press', 'promo-clip', 'inv-0041', 'promo-silk-press-square', 'note-sunday', 'clients-csv'];

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const today = data.jaToday();
  const g = data.greeting();
  const T = DEMO.target, toGo = Math.max(0, T.goal - T.sofar), pct = clamp01(T.sofar / T.goal);
  const B = DEMO.bottlenecks, H = DEMO.health;
  const rail = RAIL_IDS.map(id => data.findLibrary(id)).filter(Boolean)
    .filter(it => data.daysBetween(it.made, today) <= 7);

  /* ---------------------------------------------------------------- markup */
  root.innerHTML = `
  <header class="hh" aria-labelledby="hh-title">
    <div class="hh__bleed" aria-hidden="true">
      <div class="ambient"></div>
      <div class="hh__glow"></div>
      <canvas class="hh__field"></canvas>
    </div>

    <div class="hh__stage" data-launch="hero" aria-hidden="true">
      ${dialSVG()}
      <conroy-mark class="hh__mark"></conroy-mark>
    </div>

    <div class="hh__copy" data-launch="stagger">
      <p class="eyebrow eyebrow--gold eyebrow--diamond hh__eyebrow" style="--i:0">${esc(data.eyebrowDate(today))}</p>
      <h1 class="display hh__title" id="hh-title" style="--i:1">
        <span class="mask"><span>${esc(curly(g.word.toUpperCase()))}, ${esc(DEMO.business.owner.toUpperCase())}.</span></span>
        <span class="mask"><span class="gold">${curly("LET'S GET PAID.")}</span></span>
      </h1>
      <p class="hh__lede" style="--i:2">${curly(`You're`)} <strong class="tnum">${data.jmd(toGo)}</strong> from today${curly("'s")} target. I found three things to fix this week.</p>
      <a class="ask-bar hh__ask" href="#conroy" style="--i:3">
        <conroy-mark size="46" static></conroy-mark>
        <span class="ask-bar__text">Ask Conroy anything<span class="hh__ask-more">, in plain words or Patois</span></span>
        <span class="ask-bar__go" aria-hidden="true">${icon('mic')}</span>
      </a>
      <div class="chips hh__chips" role="group" aria-label="Quick actions" style="--i:4">
        <a class="chip" href="#invoice">${icon('receipt')}New invoice</a>
        <a class="chip" href="#create">${icon('sparkle')}Make a promo</a>
        <a class="chip" href="#notes">${icon('note')}Smart note</a>
        <a class="chip" href="#autopost">${icon('autopost')}Schedule a post</a>
      </div>
    </div>
  </header>

  <div class="hm-grid">
    <!-- Daily Target -->
    <section class="card card--raised hm-target" aria-labelledby="tg-h" data-reveal>
      <div class="hm-head">
        <h2 class="eyebrow eyebrow--gold" id="tg-h">Daily target</h2>
        <span class="pill pill--caps">Sample</span>
      </div>
      <div class="hm-target__body">
        <div class="hm-target__ring">
          ${ui.ring({ value: 0, size: 148, stroke: 9, label: `<span class="num num--sm" data-pct>0%</span><span class="small muted">of target</span>`, title: `${Math.round(pct * 100)}% of today's target` })}
        </div>
        <div class="hm-target__nums">
          <p class="num hm-target__so"><span data-so>${data.jmd(0)}</span><span class="sr-only"> made so far today</span></p>
          <p class="hm-target__of">of <span class="tnum">${data.jmd(T.goal)}</span> today</p>
          <ul class="hm-target__facts" role="list">
            <li>${icon('target', { size: 18 })}<span><strong class="tnum">${data.jmd(toGo)}</strong> to go</span></li>
            <li>${icon('calendar', { size: 18 })}<span><strong class="tnum">${T.bookings}</strong> bookings so far</span></li>
          </ul>
        </div>
      </div>
      <div class="hm-target__foot">
        <p class="small muted">Updates as you log sales.</p>
        <span data-slot="target-dl"></span>
      </div>
    </section>

    <!-- The Monday Bottleneck report: the premium card on Home -->
    <section class="card card--gold circuit hm-report" aria-labelledby="bn-h" data-reveal>
      <div class="hm-head">
        <p class="eyebrow eyebrow--gold eyebrow--diamond">Monday report</p>
        <span class="pill pill--caps">Sample</span>
      </div>
      <h2 class="display display--h3 hm-report__title" id="bn-h">Three things slowing you <span class="gold">down.</span></h2>
      <p class="hm-report__sub">Week of ${esc(data.fmtDate(B.week, { day: 'numeric', month: 'long' }))}. One easy fix for each.</p>
      <ol class="bn-list" role="list">
        ${B.items.map((b, i) => `
        <li class="bn${i === 0 ? ' is-open' : ''}">
          <div class="bn__row">
            ${rankBadge(b.rank)}
            <div class="bn__text">
              <h3 class="bn__title"><span class="sr-only">Number ${b.rank}: </span>${esc(b.title)}</h3>
              <p class="bn__impact">${icon('alert', { size: 16 })}<span class="tnum">${esc(b.impact)}</span></p>
            </div>
          </div>
          <button class="bn__toggle" type="button" aria-expanded="${i === 0}" aria-controls="bn-more-${b.rank}">
            <span>${i === 0 ? 'Hide the evidence' : 'See the evidence'}</span>${icon('chevron-down', { size: 18, cls: 'bn__chev' })}
          </button>
          <div class="bn__more" id="bn-more-${b.rank}">
            <div class="bn__inner">
              <p class="bn__label">What I saw</p>
              <ul class="bn__ev" role="list">${b.evidence.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
              <div class="bn__fix">
                <conroy-mark size="34" static></conroy-mark>
                <p><span class="bn__fix-k">My fix</span>${esc(b.fix)}</p>
              </div>
            </div>
          </div>
        </li>`).join('')}
      </ol>
      <div class="hm-report__foot">
        <span data-slot="report-dl"></span>
        <p class="trust">${icon('shield')}<span>A PDF you keep · Doesn${curly("'t")} use your plan</span></p>
      </div>
    </section>

    <!-- Run a Business health check -->
    <section class="hm-health" aria-labelledby="hc-h" data-reveal>
      <a class="card card--interactive hm-health__card" href="#health?run=1" aria-labelledby="hc-h" aria-describedby="hc-d">
        <div class="hm-health__monitor" aria-hidden="true">
          <span class="hm-health__mlabel">Business pulse</span>
          <svg class="hm-health__pulse" viewBox="0 0 600 60" preserveAspectRatio="none">
            <path class="hm-health__trace" d="M0 34h170l14-20 22 40 18-46 20 52 16-26h340" pathLength="100"/>
            <path class="hm-health__beam" d="M0 34h170l14-20 22 40 18-46 20 52 16-26h340" pathLength="100"/>
          </svg>
        </div>
        <div class="hm-health__row">
          <div class="hm-health__score">
            ${ui.ring({ value: H.score / 100, size: 84, stroke: 9, neural: true, label: `<span class="hm-health__n tnum">${H.score}</span>` })}
          </div>
          <div class="hm-health__text">
            <p class="eyebrow eyebrow--neural">Health check</p>
            <h2 class="hm-health__h" id="hc-h">Run a Business health check</h2>
            <p class="small muted" id="hc-d">I check your money, customers, marketing and time, then give you a report to keep. Last score <span class="tnum">${H.score}</span> (sample).</p>
            <span class="hm-health__cta" aria-hidden="true">Start the check${icon('arrow-right', { size: 18 })}</span>
          </div>
        </div>
        <ul class="hm-health__areas" role="list" aria-label="Last scores by area (sample)">
          ${H.sections.map(sc => `<li><span class="hm-health__an">${esc(sc.name)}</span><span class="bar bar--neural" style="--v:${sc.score / 100}"><span></span></span><span class="hm-health__as tnum">${sc.score}</span></li>`).join('')}
        </ul>
      </a>
    </section>
  </div>

  <!-- Made this week -->
  <section class="hm-made" aria-labelledby="mw-h" data-reveal>
    <div class="section-head">
      <div class="section-head__text">
        <p class="eyebrow eyebrow--gold">Made this week</p>
        <h2 class="display display--h3" id="mw-h">Ready to <span class="gold">share.</span></h2>
      </div>
      <div class="hm-made__nav">
        <button class="btn btn--icon hm-made__arrow" type="button" data-dir="-1" aria-label="Scroll back">${icon('chevron-left')}</button>
        <button class="btn btn--icon hm-made__arrow" type="button" data-dir="1" aria-label="Scroll forward">${icon('chevron-right')}</button>
        <a class="btn btn--quiet btn--sm" href="#library">See all${icon('arrow-right', { cls: 'arrow' })}</a>
      </div>
    </div>
    <div class="rail hm-rail" role="list" aria-label="Made this week">
      ${rail.map(it => railCard(it)).join('')}
    </div>
  </section>

  <!-- capability marquee -->
  <section class="hm-mq" aria-labelledby="mq-h" data-reveal>
    <p class="eyebrow eyebrow--diamond hm-mq__eyebrow" id="mq-h">What Conroy can do</p>
    ${ui.marquee(data.MEDIA.capabilities, { band: true, speed: 42 })}
  </section>`;

  /* ---------------------------------------------------------------- the rail card */
  function railCard(it) {
    const rel = data.relDay(it.made, today);
    const fmt = it.format;
    let media;
    if (it.type === 'image') {
      media = `<img src="${esc(it.thumb.w480)}" srcset="${esc(it.thumb.w480)} 480w, ${esc(it.thumb.w960)} 960w" sizes="260px" alt="${esc(it.title)}, sample promo image" width="480" height="${Math.round(480 * it.h / it.w)}" loading="lazy" decoding="async">`;
    } else if (it.type === 'video') {
      media = `<img src="${esc(it.poster)}" alt="${esc(it.title)}, sample video" width="1080" height="1350" loading="lazy" decoding="async"><span class="hm-play" aria-hidden="true">${icon('play')}</span><span class="hm-dur tnum" aria-hidden="true">0:0${it.secs}</span>`;
    } else media = artHTML(it);
    const href = `#library?item=${encodeURIComponent(it.id)}`;
    const typeIcon = { image: 'image', video: 'video', document: fmt === 'CSV' ? 'users' : 'pdf', note: 'note', chat: 'chat' }[it.type] || 'file';
    return `
      <article class="media-card hm-card" role="listitem" data-type="${esc(it.type)}">
        <a class="media-card__media hm-card__media" href="${href}" style="--ar:4/5" aria-label="Open ${esc(it.title)} in your Library">
          <span class="sample-tag"><span class="pill pill--caps">Sample</span></span>
          <span class="type-badge">${icon(typeIcon)}${esc(fmt)}</span>
          ${media}
        </a>
        <div class="hm-card__body">
          <p class="media-card__title">${esc(it.title)}</p>
          <p class="media-card__meta">${esc(rel)}${it.bytes ? ` · <span class="tnum">${ui.fmtBytes(it.bytes)}</span>` : ''}</p>
        </div>
        <button class="btn btn--quiet btn--sm hm-card__dl" type="button" data-dl="${esc(it.id)}">${icon('download')}<span>Download ${esc(fmt)}</span></button>
      </article>`;
  }

  /* ---------------------------------------------------------------- typographic art for files without a picture */
  function artHTML(it) {
    if (it.make && it.make.startsWith('invoice:')) {
      const inv = data.findInvoice(it.make.split(':')[1]);
      return `<div class="art art--invoice" aria-hidden="true"><div class="art__paper">
        <div class="art__top"><span>${esc(DEMO.business.name)}</span></div>
        <p class="art__kicker">Invoice</p><p class="art__id">${esc(inv.id)}</p>
        <p class="art__to">For ${esc(inv.client)}</p>
        ${inv.items.map(x => `<div class="art__line"><span>${esc(x.desc.replace(/ \(.*\)/, ''))}</span><span class="tnum">${data.jmd(data.lineTotal(x))}</span></div>`).join('')}
        <div class="art__total"><span>Total</span><span class="tnum">${data.jmd(data.invoiceTotal(inv))}</span></div>
        ${inv.status === 'paid' ? '<span class="art__stamp">Paid</span>' : ''}
      </div></div>`;
    }
    if (it.type === 'note') {
      const n = DEMO.notes.find(x => it.make === 'note:' + x.id) || DEMO.notes[0];
      return `<div class="art art--note" aria-hidden="true"><div class="art__sheet">
        <p class="art__note-t">${esc(n.title)}</p>
        <ul>${n.summary.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      </div></div>`;
    }
    if (it.make === 'clients:csv') {
      return `<div class="art art--csv" aria-hidden="true"><div class="art__grid">
        <div class="art__row art__row--h"><span>Name</span><span>Visits</span></div>
        ${DEMO.clients.slice(0, 7).map(c => `<div class="art__row"><span>${esc(c.name)}</span><span class="tnum">${c.visits}</span></div>`).join('')}
      </div></div>`;
    }
    return `<div class="art" aria-hidden="true">${icon('file')}</div>`;
  }

  /* ---------------------------------------------------------------- downloads (item 140): real files */
  const fmtLong = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const targetPDF = () => makePDF({
    eyebrow: 'Daily Target', title: "Today's target", subtitle: `${DEMO.business.name} · ${fmtLong(today)}`,
    meta: ['Sample data', 'Amounts in JMD'],
    blocks: [
      { kv: [['Target for today', data.jmd(T.goal)], ['Made so far', data.jmd(T.sofar)], ['Bookings so far', String(T.bookings)], ['Still to go', data.jmd(toGo)]], strong: true },
      { h: 'Where you are' },
      { p: `You have made ${Math.round(pct * 100)}% of today's target. ${data.jmd(toGo)} to go.` },
      { note: 'Tip from Conroy: send a reminder for the invoices still waiting on payment. That money counts toward your week.' },
    ],
  });

  const reportPDF = () => makePDF({
    eyebrow: 'Monday Bottleneck report', title: 'Three things slowing you down',
    subtitle: `${DEMO.business.name} · week of ${fmtLong(B.week)}`,
    meta: ['Sample data', 'Made by Conroy'],
    blocks: [
      { p: 'Here are the three biggest things holding the business back this week, with what I saw and one easy fix for each.' },
      ...B.items.map(b => ({ rank: b.rank, title: b.title, body: `${b.impact}. My fix: ${b.fix}`, items: b.evidence })),
      { note: 'Want help with any of these? Ask me in chat. I can draft the reminder, the auto-reply or the price post for you.' },
    ],
  });

  const invoicePDF = inv => makePDF({
    eyebrow: inv.status === 'quote' ? 'Quote' : 'Invoice', title: `${inv.status === 'quote' ? 'Quote' : 'Invoice'} ${inv.id}`,
    subtitle: `${DEMO.business.name} · for ${inv.client}`,
    meta: [`Issued ${data.fmtDate(inv.issued, { day: 'numeric', month: 'short', year: 'numeric' })}`, `Due ${data.fmtDate(inv.due, { day: 'numeric', month: 'short', year: 'numeric' })}`, inv.status === 'paid' ? 'Paid' : 'Not paid yet'],
    blocks: [
      { table: { head: ['Item', 'Qty', 'Price', 'Amount'], rows: inv.items.map(x => [x.desc, String(x.qty), data.jmd(x.price), data.jmd(data.lineTotal(x))]), align: ['left', 'right', 'right', 'right'], widths: [3.2, .8, 1.4, 1.4] } },
      { kv: [['Subtotal', data.jmd(data.invoiceTotal(inv))], ['Total', data.jmd(data.invoiceTotal(inv))]], strong: true },
      { p: `${DEMO.business.name} · ${DEMO.business.area} · ${DEMO.business.phone}` },
      ...(inv.status === 'paid' ? [{ note: 'Paid. Thank you!' }] : []),
    ],
    footer: 'Made on your phone with Meet Conroy · meetconroy.si',
  });

  const noteText = (n, md) => md
    ? `# ${n.title}\n\n_Sample note · ${fmtLong(n.made)} · ${n.backup}_\n\n## Summary\n\n${n.summary.map(s => `- ${s}`).join('\n')}\n\n## Transcript\n\n${n.transcript}\n`
    : `${n.title}\nSample note · ${fmtLong(n.made)}\n\nSummary\n${n.summary.map(s => `- ${s}`).join('\n')}\n\nTranscript\n${n.transcript}\n`;

  const clientsCSV = () => csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, 'Last service': c.service, Visits: c.visits, Note: c.note })));

  function openItem(it) {
    const subtitle = `Sample · made ${data.relDay(it.made, today).toLowerCase()}`;
    if (it.type === 'image') return ui.openDownloadSheet({
      title: it.title, subtitle, thumb: { src: it.thumb.w480, alt: '' },
      formats: [
        { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', url: it.src, sizeHint: it.bytes, filename: `${ctx.downloads.slug(it.title)}.png` },
        { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', url: it.thumb.jpg, filename: `${ctx.downloads.slug(it.title)}.jpg` },
      ], defaultFormat: 'png',
    });
    if (it.type === 'video') return ui.openDownloadSheet({
      title: it.title, subtitle, thumb: { src: it.poster, alt: '' },
      formats: [{ id: 'mp4', label: 'MP4', ext: 'mp4', mime: 'video/mp4', url: it.src, sizeHint: it.bytes }],
    });
    if (it.make && it.make.startsWith('invoice:')) {
      const inv = data.findInvoice(it.make.split(':')[1]);
      return ui.openDownloadSheet({ title: it.title, subtitle, thumb: { icon: 'pdf' },
        formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', sizeHint: 'about 20 KB', make: () => invoicePDF(inv), filename: `invoice-${inv.id}.pdf` }] });
    }
    if (it.type === 'note') {
      const n = DEMO.notes.find(x => it.make === 'note:' + x.id) || DEMO.notes[0];
      return ui.openDownloadSheet({ title: it.title, subtitle, thumb: { icon: 'note' },
        formats: [
          { id: 'md', label: 'Markdown', ext: 'md', make: () => noteText(n, true) },
          { id: 'txt', label: 'TXT', ext: 'txt', make: () => noteText(n, false) },
        ] });
    }
    if (it.make === 'clients:csv') return ui.openDownloadSheet({ title: it.title, subtitle, thumb: { icon: 'users' },
      formats: [{ id: 'csv', label: 'CSV', ext: 'csv', make: clientsCSV, filename: 'client-list.csv' }] });
  }

  // in-card Download buttons
  const tslot = root.querySelector('[data-slot="target-dl"]');
  tslot.outerHTML = ui.dlButton({ label: 'Download PDF', variant: 'ghost', size: 'sm' });
  const tBtn = root.querySelector('.hm-target__foot .dl');
  ctx.onCleanup(ui.bindDownload(tBtn, async () => ({ filename: `daily-target-${today}.pdf`, mime: 'application/pdf', data: await targetPDF() }), { name: "Today's target" }));

  const rslot = root.querySelector('[data-slot="report-dl"]');
  rslot.outerHTML = ui.dlButton({ label: 'Download PDF', variant: 'gold', size: 'lg' });
  const rBtn = root.querySelector('.hm-report__foot .dl');
  ctx.onCleanup(ui.bindDownload(rBtn, async () => ({ filename: `monday-report-${B.week}.pdf`, mime: 'application/pdf', data: await reportPDF() }), { name: 'Monday Bottleneck report' }));

  root.querySelectorAll('[data-dl]').forEach(b => b.addEventListener('click', () => {
    const it = data.findLibrary(b.dataset.dl); if (it) openItem(it);
  }, { signal: ctx.signal }));

  /* ---------------------------------------------------------------- See the evidence */
  root.querySelectorAll('.bn__toggle').forEach(btn => btn.addEventListener('click', () => {
    const li = btn.closest('.bn'), open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', open);
    li.classList.toggle('is-open', open);
    btn.querySelector('span').textContent = open ? 'Hide the evidence' : 'See the evidence';
  }, { signal: ctx.signal }));

  /* ---------------------------------------------------------------- rail arrows (computers) */
  const railEl = root.querySelector('.hm-rail');
  const arrows = [...root.querySelectorAll('.hm-made__arrow')];
  const syncArrows = () => {
    const max = railEl.scrollWidth - railEl.clientWidth - 2;
    arrows[0].disabled = railEl.scrollLeft <= 2; arrows[1].disabled = railEl.scrollLeft >= max;
  };
  arrows.forEach(a => a.addEventListener('click', () => {
    railEl.scrollBy({ left: Number(a.dataset.dir) * Math.max(260, railEl.clientWidth * .8), behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  }, { signal: ctx.signal }));
  railEl.addEventListener('scroll', syncArrows, { passive: true, signal: ctx.signal });
  syncArrows();

  /* ---------------------------------------------------------------- the living hero */
  const hero = root.querySelector('.hh');
  fitDisplay(root.querySelector('.hh__title'));
  const field = neuralField(root.querySelector('.hh__bleed'), root.querySelector('.hh__field'), root.querySelector('.hh__mark'), ctx);
  ctx.onCleanup(field.stop);

  // The one orchestrated moment: the dial draws, the greeting rises line by line, then the target counts up.
  const ringEl = root.querySelector('.hm-target .ring');
  const startNumbers = () => {
    ui.countUp(root.querySelector('[data-so]'), T.sofar, { format: n => data.jmd(Math.round(n / 50) * 50), duration: 1500 });
    ui.countUp(root.querySelector('[data-pct]'), Math.round(pct * 100), { format: n => Math.round(n) + '%', duration: 1500 });
    if (ctx.reduceMotion || !('IntersectionObserver' in window)) { ringEl.style.setProperty('--v', pct); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); ringEl.style.setProperty('--v', pct); } }, { threshold: .4 });
    io.observe(ringEl); ctx.onCleanup(() => io.disconnect());
  };
  const enter = () => {
    if (!root.isConnected) return;
    hero.classList.add('is-in');
    field.relayout();
    setTimeout(startNumbers, ctx.reduceMotion ? 0 : 500);
  };
  const html = document.documentElement;
  if (ctx.reduceMotion) enter();
  else if (html.classList.contains('launch-on')) {
    // the cinematic launch is playing: start as it wipes away
    const mo = new MutationObserver(() => { if (!html.classList.contains('launch-on')) { mo.disconnect(); setTimeout(enter, 220); } });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    ctx.onCleanup(() => mo.disconnect());
    ctx.launch.then(() => { mo.disconnect(); if (!hero.classList.contains('is-in')) enter(); field.relayout(); });
  } else requestAnimationFrame(() => requestAnimationFrame(enter));
}

/* ==================================================================== helpers */

/** The C-dial around the mark: tick ring, the gold C arc (gap on the right, like the logo), a neural dashed orbit. */
export function dialSVG() {
  const c = 200, f = n => Math.round(n * 10) / 10, rad = d => d * Math.PI / 180;
  let ticks = '', majors = '';
  for (let i = 0; i < 120; i++) {
    const a = rad(i * 3), major = i % 10 === 0, r1 = 194, r2 = major ? 182 : 188;
    const seg = `M${f(c + r1 * Math.cos(a))} ${f(c + r1 * Math.sin(a))}L${f(c + r2 * Math.cos(a))} ${f(c + r2 * Math.sin(a))}`;
    if (major) majors += seg; else ticks += seg;
  }
  const arc = (r, from, to) => {
    const p = d => `${f(c + r * Math.cos(rad(d)))} ${f(c + r * Math.sin(rad(d)))}`;
    return `M${p(from)}A${r} ${r} 0 ${((to - from + 360) % 360) > 180 ? 1 : 0} 1 ${p(to)}`;
  };
  const node = (r, d) => `<circle cx="${f(c + r * Math.cos(rad(d)))}" cy="${f(c + r * Math.sin(rad(d)))}" r="3.2"/>`;
  // circuit stubs off the C, like the engraving on the logo
  const stub = (d, len) => { const a = rad(d), r = 170; const x = c + r * Math.cos(a), y = c + r * Math.sin(a);
    const x2 = c + (r + len) * Math.cos(a), y2 = c + (r + len) * Math.sin(a);
    return `M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}`; };
  return `<svg class="hh__dial" viewBox="0 0 400 400" fill="none" aria-hidden="true">
    <circle class="dial__hair" cx="200" cy="200" r="194"/>
    <g class="dial__ticks"><path class="dial__minor" d="${ticks}"/><path class="dial__major" d="${majors}"/></g>
    <circle class="dial__orbit" cx="200" cy="200" r="150"/>
    <g class="dial__c-wrap">
      <path class="dial__c" d="${arc(170, 36, 320)}" pathLength="100"/>
      <path class="dial__stubs" d="${stub(150, 10)}${stub(205, 8)}${stub(250, 12)}${stub(110, 7)}"/>
      <g class="dial__nodes">${node(170, 36)}${node(170, 320)}${node(180, 150)}${node(178, 205)}${node(182, 250)}</g>
    </g>
  </svg>`;
}

/**
 * Size a caps headline so its longest line always fits on one line (the greeting changes with the time of day and the
 * owner's name can change). Measures each line in Cinzel once fonts are ready and sets --em (line width in em).
 * The CSS does: font-size: min(<max>, 100cqi / var(--em)).
 */
/** Kept here for old imports; the shared one lives in ui.js. */
export { fitDisplay };

/** A rank badge: a small gold C ring (gap on the right) around a Cinzel numeral. */
function rankBadge(n) {
  return `<span class="rk" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M40.2 35.8A20 20 0 1 1 39.3 11.1"/></svg><span class="rk__n">${n}</span></span>`;
}

/**
 * The living neural field behind the hero: soft nodes and hairlines spreading out from the Conroy mark, with
 * pulses of light travelling outward (blue on the left, violet on the right, a few gold sparks).
 * One rAF loop; paused when the hero is off-screen or the tab is hidden; one still frame under reduced motion.
 */
function neuralField(host, canvas, mark, ctx) {
  const c = canvas.getContext('2d');
  const day = document.body.classList.contains('day');
  const EL = day ? [28, 111, 184] : [79, 180, 255], VI = day ? [106, 27, 154] : [185, 140, 255], GO = day ? [156, 107, 52] : [243, 213, 140];
  const EDGE = day ? 'rgba(60,60,120,.10)' : 'rgba(150,165,255,.085)';
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgba = (k, a) => `rgba(${k[0]},${k[1]},${k[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, mr = 60, nodes = [], edges = [], pulses = [], raf = 0, alive = true, visible = true, nextPulse = 0, t0 = performance.now();

  function relayout() {
    if (!alive) return;
    const r = host.getBoundingClientRect(); if (!r.width || !r.height) return;
    const m = mark.getBoundingClientRect();
    dpr = Math.min(1.75, window.devicePixelRatio || 1);
    W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
    canvas.width = W; canvas.height = H;
    cx = (m.left + m.width / 2 - r.left) * dpr; cy = (m.top + m.height / 2 - r.top) * dpr; mr = (m.width / 2) * dpr;
    host.style.setProperty('--mx', `${(cx / dpr).toFixed(0)}px`); host.style.setProperty('--my', `${(cy / dpr).toFixed(0)}px`);
    build(); if (ctx.reduceMotion) draw(0); else kick();
  }
  function build() {
    let s = 20261202; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    nodes = []; pulses = [];
    const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    const want = Math.round(Math.min(120, Math.max(44, (W * H) / (dpr * dpr) / 5600)));
    const minD = 30 * dpr, inner = mr * 1.32;
    for (let tries = 0; nodes.length < want && tries < 6000; tries++) {
      const a = rnd() * Math.PI * 2, u = Math.pow(rnd(), .85), r = inner + u * (R - inner);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .86;
      if (x < -10 * dpr || x > W + 10 * dpr || y < -10 * dpr || y > H + 10 * dpr) continue;
      if (nodes.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 < minD * minD)) continue;
      const side = Math.max(0, Math.min(1, .5 + (x - cx) / (W * .6)));
      nodes.push({ x, y, r, col: rnd() < .1 ? GO : mix(EL, VI, side), gold: false, ph: rnd() * 6.28, sp: .35 + rnd() * .5, sz: (.9 + rnd() * 1.2) * dpr, nb: [] });
    }
    nodes.forEach(n => { n.gold = n.col === GO; });
    const seen = new Set(); edges = [];
    nodes.forEach((p, i) => {
      nodes.map((q, j) => [j, (q.x - p.x) ** 2 + (q.y - p.y) ** 2]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 3)
        .forEach(([j, d2]) => {
          if (d2 > (160 * dpr) ** 2) return;
          p.nb.push(nodes[j]); nodes[j].nb.push(p);
          const k = i < j ? i + '-' + j : j + '-' + i; if (!seen.has(k)) { seen.add(k); edges.push([p, nodes[j]]); }
        });
    });
  }
  function spawn(t) {
    const near = nodes.slice().sort((a, b) => a.r - b.r).slice(0, 14);
    let at = near[Math.floor(Math.random() * near.length)]; if (!at) return;
    const path = [{ x: cx + (at.x - cx) * .55, y: cy + (at.y - cy) * .55 }, at];
    for (let h = 0; h < 5; h++) {
      const out = at.nb.filter(n => n.r > at.r && !path.includes(n)); if (!out.length) break;
      at = out[Math.floor(Math.random() * out.length)]; path.push(at);
    }
    let len = 0; const segs = [];
    for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); segs.push(l); len += l; }
    pulses.push({ path, segs, len, t0: t, speed: (110 + Math.random() * 60) * dpr, col: path[path.length - 1].col || EL });
  }
  function pos(p, t) { return [p.x + Math.sin(t * p.sp + p.ph) * 3 * dpr, p.y + Math.cos(t * p.sp * .8 + p.ph) * 3 * dpr]; }
  function draw(now) {
    const t = (now - t0) / 1000;
    c.clearRect(0, 0, W, H);
    nodes.forEach(n => { const [x, y] = pos(n, ctx.reduceMotion ? 0 : t); n.dx = x; n.dy = y; });
    // hairlines
    c.lineWidth = Math.max(.6, .75 * dpr); c.strokeStyle = EDGE; c.beginPath();
    edges.forEach(([a, b]) => { c.moveTo(a.dx, a.dy); c.lineTo(b.dx, b.dy); }); c.stroke();
    // nodes
    c.globalCompositeOperation = day ? 'source-over' : 'lighter';
    nodes.forEach(n => {
      const tw = ctx.reduceMotion ? .5 : .5 + .5 * Math.sin(t * (n.gold ? 2.2 : 1.1) + n.ph);
      c.fillStyle = rgba(n.col, (n.gold ? .35 : .22) + tw * (n.gold ? .5 : .3));
      c.beginPath(); c.arc(n.dx, n.dy, n.sz * (n.gold ? 1.15 : 1), 0, Math.PI * 2); c.fill();
      if (n.gold && tw > .7) { c.fillStyle = rgba(n.col, (tw - .7) * .5); c.beginPath(); c.arc(n.dx, n.dy, n.sz * 4, 0, Math.PI * 2); c.fill(); }
    });
    // pulses travelling outward
    if (!ctx.reduceMotion) {
      if (t > nextPulse && pulses.length < 6) { spawn(t); nextPulse = t + .55 + Math.random() * .7; }
      pulses = pulses.filter(p => {
        const d = (t - p.t0) * p.speed; if (d > p.len + 60 * dpr) return false;
        let acc = 0;
        for (let i = 0; i < p.segs.length; i++) {
          const a = p.path[i], b = p.path[i + 1], ax = a.dx ?? a.x, ay = a.dy ?? a.y, bx = b.dx, by = b.dy, l = p.segs[i];
          if (d < acc) break;
          const k = Math.min(1, (d - acc) / l), fade = 1 - Math.min(1, Math.max(0, (d - acc - l) / (90 * dpr)));
          const hx = ax + (bx - ax) * k, hy = ay + (by - ay) * k;
          if (fade > 0) {
            const lg = c.createLinearGradient(ax, ay, hx, hy);
            lg.addColorStop(0, rgba(p.col, 0)); lg.addColorStop(1, rgba(p.col, .55 * fade));
            c.strokeStyle = lg; c.lineWidth = 1.3 * dpr; c.beginPath(); c.moveTo(ax, ay); c.lineTo(hx, hy); c.stroke();
          }
          if (k < 1) {
            const glow = c.createRadialGradient(hx, hy, 0, hx, hy, 9 * dpr);
            glow.addColorStop(0, rgba([255, 246, 224], .95)); glow.addColorStop(.35, rgba(p.col, .55)); glow.addColorStop(1, rgba(p.col, 0));
            c.fillStyle = glow; c.beginPath(); c.arc(hx, hy, 9 * dpr, 0, Math.PI * 2); c.fill();
          }
          acc += l;
        }
        return true;
      });
    }
    c.globalCompositeOperation = 'source-over';
  }
  function loop(now) { raf = 0; if (!alive || !visible || document.hidden) return; draw(now); raf = requestAnimationFrame(loop); }
  function kick() { if (!raf && alive && visible && !document.hidden && !ctx.reduceMotion) raf = requestAnimationFrame(loop); }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); kick(); }, { rootMargin: '40px' }) : null;
  io?.observe(host);
  let rt = 0; const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(relayout, 120); }) : null;
  ro?.observe(host);
  const onVis = () => kick();
  document.addEventListener('visibilitychange', onVis);
  document.fonts?.ready.then(() => relayout());
  relayout();
  return {
    relayout,
    stop() { alive = false; cancelAnimationFrame(raf); io?.disconnect(); ro?.disconnect(); clearTimeout(rt); document.removeEventListener('visibilitychange', onVis); },
  };
}
