// #home · the hero of the app. Owned by the Home builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/home.css (.v-home).
// Two homes, one hero (CHANGES 0.6, 0.10, 8):
//   THE SAMPLE SALON (ctx.biz.sample): everything stays as the owner loves it.
//     1. Hero: a living neural field (canvas) + the C-dial + the real Conroy mark, the date eyebrow, the caps greeting by
//        time of day (America/Jamaica), the Ask-Conroy bar and five quick actions (Storefront added).  ← the one moment
//     2. Daily Target (count-up number + gold ring, Download PDF) · 3. The Monday Bottleneck report (gold Download PDF)
//     4. Run a Business health check · 5. Made this week (real sample files) · 6. The capability marquee
//   ANY OTHER BUSINESS (the starter Home): the same living hero with their name and "I'M HERE FOR YOU.", then
//     - Conroy's plan (CHANGES 2026-12-12 §R3.2): profile.plan's five actions, each To do → Doing → Done (tap to move it
//       along), the extras under them, "Anything else you'd like me to do?", and "Ask Conroy" on every action.
//       Older businesses without profile.plan keep the onboarding read-back (ai.focus / ai.firstSteps): steps you tick off
//     - Exploring: Conroy's three matches, each with "Start this one" (→ stage 'starting', Undo)
//     - Set your daily target → log sales → the gold ring fills (per business, per day, on this device), Download PDF
//     - Made by you (made.js), Health check, "Conroy remembers {n} things ›", a quiet "See a busy week in the sample salon"
//   BOTH: the one-time "You're making money. Let's make it official." card (§R3.3, js/advice.js) when there are signs
//     of income, naming the country's registry: "Show me how" asks Conroy at once, "Already registered", "Later" (14 days).
// Sample data is labelled Sample; a starter Home never shows the salon's numbers, clients or files.
import { makePDF, csv, slug } from '../downloads.js';
import { fitDisplay, store, keepAsWritten } from '../ui.js';
import { listMade, getMadeBlob } from '../made.js';
import * as brain from '../brain.js';
import { DEMO, fmtDate, jaToday, jmd, money as moneyIn } from '../data.js';
import { registerNudge, setRegisterNudge, registerQuestion, registryName, planOf, planPatch, planAddExtra, NEXT_STATUS } from '../advice.js';
import { countryName } from '../country.js';
import * as crm from '../crm.js';
import { hasStorefront } from '../plans.js';

export const meta = { title: 'Home' };

/**
 * The sample salon's Monday Bottleneck report as a PDF. The one builder for Home and Library, so the same document
 * looks the same wherever it is downloaded. → Promise<Blob>. mondayReportFilename() → "monday-report-2026-11-30.pdf".
 */
export function mondayReportPDF(biz) {
  const B = DEMO.bottlenecks;
  const week = fmtDate(B.week, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return makePDF({
    business: biz, eyebrow: 'Monday Bottleneck report', title: 'Three things slowing you down',
    subtitle: `${biz?.name || DEMO.business.name} · week of ${week}`,
    meta: ['Sample data', 'Made by Conroy'],
    blocks: [
      { p: 'Here are the three biggest things holding the business back this week, with what I saw and one easy fix for each.' },
      ...B.items.map(b => ({ rank: b.rank, title: b.title, body: `${b.impact}. My fix: ${b.fix}`, items: b.evidence })),
      { note: 'Want help with any of these? Ask me in chat. I can draft the reminder, the auto-reply or the price post for you.' },
    ],
  });
}
export const mondayReportFilename = () => `monday-report-${DEMO.bottlenecks.week}.pdf`;

/**
 * Today's target for a business, as Home and Tools both see it. The sample salon: its sample target. Any other business:
 * what is saved on this device (target-<id> { goal, sofar, date } is shared with Tools; home-target-<id> keeps today's
 * sale list). → { goal, sofar, sales: [{ amt, note, at }], bookings: number|null, extra }
 */
export function readTarget(biz) {
  if (!biz || biz.sample) return { goal: DEMO.target.goal, sofar: DEMO.target.sofar, bookings: DEMO.target.bookings ?? null, sales: [], extra: 0 };
  const today = jaToday(), id = biz.id;
  const v = store.get(`home-target-${id}`, null) || {}, sh = store.get(`target-${id}`, null) || {};
  const goal = Number(sh.goal) > 0 ? Number(sh.goal) : Number(v.goal) > 0 ? Number(v.goal) : null;
  const sales = v.day === today && Array.isArray(v.sales) ? v.sales.filter(x => x && Number(x.amt) > 0) : [];
  const listed = sales.reduce((a, x) => a + Number(x.amt), 0);
  const shared = sh.date === today ? Math.max(0, Number(sh.sofar) || 0) : 0;   // counts as 0 on another day
  const extra = Math.max(0, shared - listed);                                  // what was added in Tools
  return { goal, sofar: listed + extra, sales, bookings: null, extra };
}
/** "daily-target-tashas-beauty-salon-2026-12-03.pdf" (one name for the same file from Home and Tools) */
export const dailyTargetFilename = biz => `daily-target-${slug(biz?.sample ? DEMO.business.name : biz?.name || 'business')}-${jaToday()}.pdf`;
/**
 * The Daily Target PDF. The one builder for Home (sample and starter) and Tools, so the same target makes the same
 * document wherever it is downloaded. → Promise<Blob>.
 *   dailyTargetPDF(biz)                     reads the target with readTarget(biz)
 *   dailyTargetPDF(biz, { goal, sofar })    Tools' sheet passes what it shows (a sale list that no longer adds up is left out)
 */
export function dailyTargetPDF(biz, over = {}) {
  const sample = !!biz?.sample, today = jaToday();
  const st = { ...readTarget(biz), ...Object.fromEntries(Object.entries(over).filter(([, v]) => v != null)) };
  const cur = sample ? 'JMD' : (biz?.currency || 'JMD');                  // round 3: any currency (the business's country)
  const fmt = n => (sample ? jmd(n) : moneyIn(Math.round(n * 100) / 100, cur));
  const goal = Number(st.goal) || 0, sofar = Math.max(0, Number(st.sofar) || 0), left = Math.max(0, goal - sofar);
  const pct = goal ? Math.round(Math.min(1, sofar / goal) * 100) : 0;
  const listed = (st.sales || []).reduce((a, x) => a + Number(x.amt), 0);
  const sales = listed <= sofar + 0.001 ? (st.sales || []) : [];
  const time = at => { try { return new Intl.DateTimeFormat('en-JM', { timeZone: 'America/Jamaica', hour: 'numeric', minute: '2-digit' }).format(new Date(at)); } catch (e) { return ''; } };
  const name = sample ? (biz?.name || DEMO.business.name) : (biz?.name || '');
  return makePDF({
    business: biz, eyebrow: 'Daily Target', title: "Today's target",
    subtitle: `${name} · ${fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`,
    meta: sample ? ['Sample data', 'Amounts in JMD'] : [`Amounts in ${cur}`, 'Made on this device'],
    blocks: [
      { kv: [['Target for today', fmt(goal)], ['Made so far', fmt(sofar)],
        ...(st.bookings != null ? [['Bookings so far', String(st.bookings)]] : []),
        ...(sample ? [] : [['Sales logged', String(sales.length)]]),
        ['Still to go', fmt(left)]], strong: true },
      { h: 'Where you are' },
      { p: left ? `You have made ${pct}% of today's target. ${fmt(left)} to go.` : 'You reached today’s target.' },
      ...(sales.length ? [{ h: 'Sales today' }, { table: { head: ['Time', 'What', 'Amount'], align: ['left', 'left', 'right'], widths: [1.1, 3, 1.4],
        rows: sales.map(x => [time(x.at), x.note || 'Sale', fmt(Number(x.amt))]) } }]
        : sample || sofar > 0 ? [] : [{ p: 'No sales logged yet today. Every sale you log in Meet Conroy shows up here.' }]),
      { note: sample ? 'Tip from Conroy: send a reminder for the invoices still waiting on payment. That money counts toward your week.'
        : !left && goal ? 'Target hit. Proud of you. Same time tomorrow?' : 'Tip from Conroy: one message to a past customer is often the quickest sale of the day.' },
    ],
  });
}

const curly = s => String(s).replace(/'/g, '’');
const clamp01 = v => Math.max(0, Math.min(1, v));

/* ------------------------------------------------------------------ the Made-this-week rail (built from DEMO.library) */
const RAIL_IDS = ['promo-silk-press', 'promo-clip', 'inv-0041', 'promo-silk-press-square', 'note-sunday', 'clients-csv'];

/** The quick actions under the Ask bar (both homes). */
const QUICK = [
  ['#invoice', 'receipt', 'New invoice'],
  ['#money', 'money', 'Get paid'],                    // payment links, receipts, balance and card, by Whop (CHANGES-2026-12-16 D6.4)
  ['#create', 'sparkle', 'Make a promo'],
  ['#notes', 'note', 'Smart note'],
  ['#autopost', 'autopost', 'Schedule a post'],
  ['#store', 'store', 'Storefront'],
];

export async function mount(root, ctx) {
  wireRun(root, ctx);
  if (ctx.business && !ctx.business.isSample(ctx.biz)) return mountStarter(root, ctx);
  return mountSample(root, ctx);
}

/* ==================================================================== the shared hero */
function heroHTML(ctx, { eyebrow, lines, lede }) {
  const { icon, esc } = ctx;
  return `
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
      <p class="eyebrow eyebrow--gold eyebrow--diamond hh__eyebrow" style="--i:0">${esc(eyebrow)}</p>
      <h1 class="display hh__title" id="hh-title" style="--i:1">${lines}</h1>
      <p class="hh__lede" style="--i:2" data-lede>${lede}</p>
      <a class="ask-bar hh__ask" href="#conroy" style="--i:3">
        <conroy-mark size="46" static></conroy-mark>
        <span class="ask-bar__text">Ask Conroy anything<span class="hh__ask-more"> about your business</span></span>
        <span class="ask-bar__go" aria-hidden="true">${icon('mic')}</span>
      </a>
      <div class="chips hh__chips" role="group" aria-label="Quick actions" style="--i:4">
        ${QUICK.filter(([href]) => href !== '#store' || hasStorefront(ctx.biz)).map(([href, ic, label]) => `<a class="chip" href="${href}">${icon(ic)}${label}</a>`).join('')}
      </div>
    </div>
  </header>`;
}

/** Start the living hero (neural field + the entrance) and call `onIn` once the greeting has risen. */
function playHero(root, ctx, onIn = () => {}) {
  const hero = root.querySelector('.hh');
  fitDisplay(root.querySelector('.hh__title'));
  // The floating mic steps aside while a quick-action chip would sit under it (a phone; fix batch 1, U3). The hero's own
  // "Ask Conroy anything" bar has the same mic right above the chips, so talking to Conroy is always one tap away.
  {
    const chips = [...root.querySelectorAll('.hh__chips .chip')];
    let raf = 0, off = false;
    const check = () => {
      raf = 0;
      const fab = document.querySelector('.fab-mic');
      if (!fab || !root.isConnected) return;
      const f = fab.getBoundingClientRect();
      const under = f.width > 0 && chips.some(c => { const r = c.getBoundingClientRect(); return r.width > 0 && !(r.right <= f.left - 4 || r.left >= f.right + 4 || r.bottom <= f.top - 4 || r.top >= f.bottom + 4); });
      if (under !== off) { off = under; ctx.ui.setFab(!under); }
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener('scroll', soon, { passive: true, signal: ctx.signal });
    window.addEventListener('resize', soon, { passive: true, signal: ctx.signal });
    soon(); setTimeout(soon, 900);
    ctx.onCleanup(() => { cancelAnimationFrame(raf); if (off) ctx.ui.setFab(true); });
  }
  const field = neuralField(root.querySelector('.hh__bleed'), root.querySelector('.hh__field'), root.querySelector('.hh__mark'), ctx);
  ctx.onCleanup(field.stop);
  let done = false;
  const enter = () => {
    if (!root.isConnected || done) return;
    done = true;
    hero.classList.add('is-in');
    field.relayout();
    const t = setTimeout(onIn, ctx.reduceMotion ? 0 : 500);
    ctx.onCleanup(() => clearTimeout(t));
  };
  const html = document.documentElement;
  if (ctx.reduceMotion) enter();
  else if (html.classList.contains('launch-on')) {
    // the cinematic launch is playing: start as it wipes away
    const mo = new MutationObserver(() => { if (!html.classList.contains('launch-on')) { mo.disconnect(); setTimeout(enter, 220); } });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    ctx.onCleanup(() => mo.disconnect());
    ctx.launch.then(() => { mo.disconnect(); enter(); field.relayout(); });
  } else requestAnimationFrame(() => requestAnimationFrame(enter));
  return field;
}

/** The caps greeting lines: "MORNIN’, DEVON." / "I’M HERE FOR YOU." (a long name gets its own line). */
function greetingLines(ctx, who, second) {
  const { esc } = ctx;
  const word = curly(ctx.data.greeting().word.toUpperCase());
  const WHO = curly(String(who || '').trim().toUpperCase());
  const line = inner => `<span class="mask"><span>${inner}</span></span>`;
  const first = !WHO ? [line(`${esc(word)}.`)]
    : WHO.length > 13 ? [line(`${esc(word)},`), line(`<span translate="no">${esc(WHO)}</span>.`)]
    : [line(`${esc(word)}, <span translate="no">${esc(WHO)}</span>.`)];
  return first.join('') + `<span class="mask"><span class="gold">${second}</span></span>`;
}

/* ==================================================================== THE SAMPLE SALON */
function mountSample(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const biz = ctx.biz;
  const today = data.jaToday();
  const T = DEMO.target, toGo = Math.max(0, T.goal - T.sofar), pct = clamp01(T.sofar / T.goal);
  const B = DEMO.bottlenecks, H = DEMO.health;
  const rail = RAIL_IDS.map(id => data.findLibrary(id)).filter(Boolean)
    .filter(it => data.daysBetween(it.made, today) <= 7);
  const owner = (biz.owner || DEMO.business.owner || '').split(/\s+/)[0];

  /* ---------------------------------------------------------------- markup */
  root.innerHTML = heroHTML(ctx, {
    eyebrow: data.eyebrowDate(today),
    lines: greetingLines(ctx, owner, curly("LET'S GET PAID.")),
    lede: `${curly(`You're`)} <strong class="tnum">${data.jmd(toGo)}</strong> from today${curly("'s")} target. I found three things to fix this week.`,
  }) + `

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
            ${protectedHTML(ctx, today)}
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
      <p class="hm-report__sub">${esc(ctx.t('Week of {date}. One easy fix for each.', { date: data.fmtDate(B.week, { day: 'numeric', month: 'long' }) }))}</p>
      <ol class="bn-list" role="list">
        ${B.items.map((b, i) => `
        <li class="bn${i === 0 ? ' is-open' : ''}">
          <div class="bn__row">
            ${rankBadge(b.rank)}
            <div class="bn__text">
              <h3 class="bn__title"><span class="sr-only">${esc(ctx.t('Number {n}:', { n: b.rank }))} </span>${esc(b.title)}</h3>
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
        ${pulseMonitor()}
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

  ${runHTML(ctx, biz)}
  <div class="hm-reg-slot" data-reg-slot>${regFor(ctx, biz)}</div>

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

  ${brainLinkHTML(ctx, biz)}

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
        <div class="art__top"><span translate="no">${esc(biz.name)}</span></div>
        <p class="art__kicker">Invoice</p><p class="art__id" translate="no">${esc(inv.id)}</p>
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

  const targetPDF = () => dailyTargetPDF(biz);            // the same document Tools makes

  const reportPDF = () => mondayReportPDF(biz);

  // the invoice comes from the Quotes & Invoices screen's own generator, so every copy matches the screen
  const invoicePDF = async inv => { const m = await import('./invoice.js'); return m.invoicePDF(m.invoiceState(inv.id, biz), { business: biz }); };

  const noteText = (n, md) => md
    ? `# ${n.title}\n\n_Sample note · ${fmtLong(n.made)} · ${n.backup}_\n\n## Summary\n\n${n.summary.map(s => `- ${s}`).join('\n')}\n\n## Transcript\n\n${n.transcript}\n`
    : `${n.title}\nSample note · ${fmtLong(n.made)}\n\nSummary\n${n.summary.map(s => `- ${s}`).join('\n')}\n\nTranscript\n${n.transcript}\n`;

  const clientsCSV = () => csv(DEMO.clients.map(c => ({ Name: c.name, Phone: c.phone, 'Last visit': c.last, 'Last service': c.service, Visits: c.visits, Note: c.note })));

  function openItem(it) {
    const r = data.relDay(it.made, today), tr = ctx.t(r);
    const subtitle = ctx.t('Sample · made {when}', { when: /^(Today|Yesterday|Tomorrow|\d+ days ago)$/.test(r) ? tr.charAt(0).toLocaleLowerCase() + tr.slice(1) : tr });
    if (it.type === 'image') return ui.openDownloadSheet({
      title: it.title, subtitle, thumb: { src: it.thumb.w480, alt: '' },
      formats: [
        { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', url: it.src, sizeHint: it.bytes, filename: `${slug(it.title)}.png` },
        { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', url: it.thumb.jpg, filename: `${slug(it.title)}.jpg` },
      ], defaultFormat: 'png',
    });
    if (it.type === 'video') return ui.openDownloadSheet({
      title: it.title, subtitle, thumb: { src: it.poster, alt: '' },
      formats: [{ id: 'mp4', label: 'MP4', ext: 'mp4', mime: 'video/mp4', url: it.src, sizeHint: it.bytes }],
    });
    if (it.make && it.make.startsWith('invoice:')) {
      const inv = data.findInvoice(it.make.split(':')[1]);
      return ui.openDownloadSheet({ title: it.title, subtitle, thumb: { icon: 'pdf' },
        formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', sizeHint: 'about 20 KB', make: () => invoicePDF(inv), filename: `${slug(biz.name)}-${inv.id.toLowerCase()}.pdf` }] });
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
  ctx.onCleanup(ui.bindDownload(tBtn, async () => ({ filename: dailyTargetFilename(biz), mime: 'application/pdf', data: await targetPDF() }), { name: "Today's target" }));

  const rslot = root.querySelector('[data-slot="report-dl"]');
  rslot.outerHTML = ui.dlButton({ label: 'Download PDF', variant: 'gold', size: 'lg' });
  const rBtn = root.querySelector('.hm-report__foot .dl');
  ctx.onCleanup(ui.bindDownload(rBtn, async () => ({ filename: mondayReportFilename(), mime: 'application/pdf', data: await reportPDF() }), { name: 'Monday Bottleneck report' }));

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

  wireRail(root, ctx);
  wireBrainLink(root, ctx, biz);
  wireReg(root, ctx, () => biz);

  /* ---------------------------------------------------------------- the living hero */
  // The one orchestrated moment: the dial draws, the greeting rises line by line, then the target counts up.
  const ringEl = root.querySelector('.hm-target .ring');
  playHero(root, ctx, () => {
    ui.countUp(root.querySelector('[data-so]'), T.sofar, { format: n => data.jmd(Math.round(n / 50) * 50), duration: 1500 });
    ui.countUp(root.querySelector('[data-pct]'), Math.round(pct * 100), { format: n => Math.round(n) + '%', duration: 1500 });
    fillRingWhenSeen(ringEl, pct, ctx);
  });
}

/* ==================================================================== THE STARTER HOME (any business but the sample) */
const KIND_ICON = { image: 'image', video: 'video', '3d': 'cube', clip: 'clip', doc: 'pdf', note: 'note', caption: 'chat', card: 'card', qr: 'qr' };
const KIND_WORD = { image: 'Image', video: 'Video', '3d': '3D', clip: 'Clip', doc: 'Document', note: 'Note', caption: 'Caption', card: 'Card', qr: 'QR code' };
/** Where a plan step leads (first match wins). 'target' = the Daily target card on this screen. Otherwise: ask Conroy. */
const STEP_WAYS = [
  [/store ?front|sell online|online (shop|store)|\bwhop\b/i, '#store', 'Open Storefront', 'store'],
  [/invoice|quote|get paid|paid faster|payment|owed/i, '#invoice', 'Make an invoice', 'receipt'],
  [/schedul|auto ?post|plan (a|your|the) posts?/i, '#autopost', 'Plan a post', 'autopost'],
  [/photo|picture|\bposts?\b|promo|caption|instagram|facebook|tiktok|social|flyer/i, '#create', 'Make a promo', 'sparkle'],
  [/business card/i, '#card', 'Make a card', 'card'],
  [/\bqr\b/i, '#qr', 'Make a QR code', 'qr'],
  [/daily target|\btarget\b/i, 'target', 'Set it below', 'target'],
  [/write (it |them |this )?down|\bnotes?\b/i, '#notes', 'Write it down', 'note'],
];
/** Conroy's own plan when the onboarding read-back left none (advice, never facts). */
const STARTER_PLAN = {
  running: ['Set your daily target', 'Make a promo for this week', 'Send your first invoice'],
  starting: ['Write down what it costs you to make or do', 'Pick your first prices with me', 'Make your first promo'],
};
/** After "Start this one": the match's own first step, then two of Conroy's. */
const AFTER_MATCH = ['Write down what it will cost to start', 'Tell five people what you are starting'];

function mountStarter(root, ctx) {
  const { data, ui, icon, esc, business } = ctx;
  const t = (s, named) => {
    try { if (ctx.t) return ctx.t(s, named); } catch (e) {}
    return named ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in named ? named[k] : m)) : s;
  };
  const today = data.jaToday();
  const id = ctx.biz.id;
  let biz = ctx.biz;
  const cur = () => biz.currency || 'JMD';                                  // round 3: any currency (data.money / currencySign)
  const money = n => data.money(Math.round(n * 100) / 100, cur());
  const sym = () => data.currencySign(cur());
  const fmtLong = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  // target-<id> { goal, sofar, date } is shared with #tools (Daily Target tile); home-target-<id> keeps today's sale list
  const K = { plan: `home-plan-${id}`, target: `home-target-${id}`, shared: `target-${id}` };
  const firstName = s => String(s || '').trim().split(/\s+/)[0];
  // the greeting says the owner's first name, or the business name only when the person gave it (never "My new business")
  const own = () => (business.hasOwnName ? business.hasOwnName(biz) : true);
  const from = () => (business.nameSource ? business.nameSource(biz) : 'owner');
  const who = () => (biz.blank ? '' : (firstName(biz.owner) || (own() ? biz.name : '')));
  /** a translated sentence with the business name in bold (the name itself is never translated) */
  const withName = (s, name = biz.name) => esc(t(s, { name: '\u0007' })).replace('\u0007', `<strong translate="no">${esc(name)}</strong>`);
  /** a working name inside a sentence: "Candle business" → "candle business" (keeps "DJ…", "iPhone…") */
  const lower = s => (/^\p{Lu}\p{Ll}/u.test(s) ? s[0].toLocaleLowerCase() + s.slice(1) : s);
  const isAI = s => !Object.values(STARTER_PLAN).flat().concat(AFTER_MATCH).includes(s);   // AI-written steps keep their language

  function ledeHTML() {
    if (biz.blank) return 'Tell me about your business, or the one you want to start, and we’ll make a plan together.';
    if (biz.stage === 'exploring') return 'Let’s find the business that fits you. I picked three to start with.';
    const src = from();
    if (biz.stage === 'starting') {
      if (src === 'owner') return withName(t('Let’s get {name} off the ground. Here are your first steps.'));
      if (src === 'idea') return withName(t('Let’s get your {name} off the ground. Here are your first steps.'), lower(biz.name));
      return 'Let’s get your new business off the ground. Here are your first steps.';
    }
    if (src === 'owner') return withName(t('Let’s grow {name}. Here’s where I’ll help first.'));
    if (src === 'idea') return withName(t('Let’s grow your {name}. Here’s where I’ll help first.'), lower(biz.name));
    return 'Let’s grow your business. Here’s where I’ll help first.';
  }

  /* ---------------------------------------------------------------- state on this device (per business) */
  const loadTarget = () => { const r = readTarget(biz); return { goal: r.goal, day: today, sales: r.sales, extra: r.extra }; };
  let TG = loadTarget();
  const sofar = () => TG.sales.reduce((a, s) => a + Number(s.amt), 0) + (TG.extra || 0);
  const saveTarget = () => {
    ui.store.set(K.target, { goal: TG.goal, day: TG.day, sales: TG.sales });
    ui.store.set(K.shared, { goal: TG.goal, sofar: sofar(), date: today });
  };
  let done = new Set((ui.store.get(K.plan, []) || []).filter(x => typeof x === 'string'));
  const savePlan = () => ui.store.set(K.plan, [...done]);

  function planSteps() {
    const ai = biz.ai || {};
    const own = (biz.stage === 'starting' ? [...(ai.firstSteps || []), ...(ai.focus || [])] : [...(ai.focus || []), ...(ai.firstSteps || [])])
      .map(s => String(s || '').trim()).filter(Boolean);
    const uniq = [...new Set(own)].slice(0, 4);
    return uniq.length ? uniq : (STARTER_PLAN[biz.stage] || STARTER_PLAN.running);
  }
  const wayFor = step => {
    // a CRM-only business has no Storefront (the owner, 23 December 2026): its steps never lead there
    const w = STEP_WAYS.find(([re, href]) => re.test(step) && (href !== '#store' || hasStorefront(biz)));
    if (w) return { href: w[1], label: w[2], icon: w[3] };
    return { href: `#conroy?ask=${encodeURIComponent(t('Help me with this: {step}', { step }))}`, label: 'Do it with Conroy', icon: 'chat' };
  };

  /* ---------------------------------------------------------------- markup */
  root.innerHTML = heroHTML(ctx, {
    eyebrow: data.eyebrowDate(today),
    lines: greetingLines(ctx, who(), 'I’M HERE FOR YOU.'),
    lede: ledeHTML(),
  }) + `<div class="hm-body" data-body></div>`;
  root.classList.add('v-home--starter');
  const body = root.querySelector('[data-body]');

  let painted = false;
  function render({ fresh = false } = {}) {
    const steps = planSteps(), five = planOf(biz);
    const exploring = biz.stage === 'exploring' && !biz.blank;
    const matches = (biz.ai?.matches || []).filter(m => m && m.name).slice(0, 3);
    const mine = listMade(id).slice(0, 10);
    const hasSample = business.list().some(p => p.sample);

    body.innerHTML = `
      ${biz.blank ? setupHTML() : ''}
      ${exploring ? matchesHTML(matches) : ''}
      ${biz.kind === 'crm' && !biz.blank ? crmCardHTML() : ''}
      ${biz.blank ? '' : `
      <div class="hm-grid hm-grid--starter${exploring && !five ? ' hm-grid--duo' : ''}">
        ${targetHTML()}
        ${five ? fiveHTML(five, fresh) : exploring ? '' : planHTML(steps, fresh)}
        ${healthHTML()}
      </div>
      ${runHTML(ctx, biz)}
  <div class="hm-reg-slot" data-reg-slot>${regFor(ctx, biz)}</div>
      ${mineHTML(mine)}`}
      ${brainLinkHTML(ctx, biz)}
      <div class="hm-samplelink" data-reveal>
        <button class="btn btn--quiet btn--sm" type="button" data-see-sample>${icon('store', { size: 18 })}<span>${hasSample ? 'See a busy week in the sample salon' : 'Bring back the sample salon'}</span>${icon('arrow-right', { size: 18, cls: 'arrow' })}</button>
      </div>
      <section class="hm-mq" aria-labelledby="mq-h" data-reveal>
        <p class="eyebrow eyebrow--diamond hm-mq__eyebrow" id="mq-h">What Conroy can do</p>
        ${ui.marquee(data.MEDIA.capabilities, { band: true, speed: 42 })}
      </section>`;
    wireTarget();
    wireMine(mine);
    wireBrainLink(body, ctx, biz);
    if (painted) ui.reveal(body);
    painted = true;
  }

  /* ---- a CRM-only business ("I only want the CRM", §R3.4): the app opens on #crm; Home keeps a door back to it
     (integrator, round 3) */
  function crmCardHTML() {
    let org = null; try { org = crm.get(id); } catch (e) {}
    const n = org ? crm.peopleCount(org) : 0;
    return `<a class="card card--gold card--interactive circuit hm-crm" href="#crm" data-reveal>
      <span class="hm-crm__ic" aria-hidden="true">${icon('org', { size: 28 })}</span>
      <span class="hm-crm__text"><span class="eyebrow eyebrow--gold">CRM &amp; Accounting</span>
        <span class="hm-crm__t" translate="no"><bdi>${esc((org && org.company) || biz.name)}</bdi></span>
        <span class="hm-crm__d">${org ? `<span>${esc(n === 1 ? t('1 person') : t('{n} people', { n }))}</span> · ` : ''}<span>Your team, customers, deals and books.</span></span></span>
      <span class="hm-crm__go" aria-hidden="true">${icon('arrow-right', { cls: 'arrow' })}</span>
    </a>`;
  }

  /* ---- no business at all */
  function setupHTML() {
    return `<section class="card card--neural hm-setup" aria-labelledby="su-h" data-reveal>
      <conroy-mark size="72"></conroy-mark>
      <div class="hm-setup__text">
        <p class="eyebrow eyebrow--neural">Let’s begin</p>
        <h2 class="display display--h3" id="su-h">Tell me about <span class="gold">you.</span></h2>
        <p class="muted">Have a business, want to start one, or don’t know yet? Three questions, and I’ll make a plan with you.</p>
        <a class="btn btn--gold btn--lg" href="#welcome?add=1">${icon('sparkle')}<span>Set up my business</span></a>
      </div>
    </section>`;
  }

  /* ---- Conroy's plan */
  function planHTML(steps, fresh) {
    const n = steps.filter(s => done.has(s)).length, all = n === steps.length;
    const title = biz.stage === 'starting' ? 'Your first steps.' : 'Where we start.';
    return `<section class="card card--neural hm-plan${fresh ? ' is-fresh' : ''}${all ? ' is-done' : ''}" aria-labelledby="pl-h" data-reveal>
      <div class="hm-plan__glow" aria-hidden="true"></div>
      <div class="hm-plan__head">
        <conroy-mark size="54" class="hm-plan__mark"></conroy-mark>
        <div class="hm-plan__titles">
          <p class="eyebrow eyebrow--neural">Conroy’s plan</p>
          <h2 class="display display--h3 hm-plan__title" id="pl-h" tabindex="-1">${all ? 'All done. Proud of <span class="gold">you.</span>' : title.replace(/(\S+)\.$/, '<span class="gold">$1.</span>')}</h2>
        </div>
      </div>
      ${biz.ai?.summary ? `<p class="hm-plan__sum"><span class="hm-plan__q" aria-hidden="true">“</span><span translate="no">${esc(biz.ai.summary)}</span></p>` : ''}
      <ol class="hm-steps" role="list">
        ${steps.map((s, i) => { const w = wayFor(s), on = done.has(s); return `
        <li class="hm-step${on ? ' is-on' : ''}" style="--i:${i}">
          <button class="hm-step__check" type="button" role="checkbox" aria-checked="${on}" data-step="${esc(s)}" aria-label="${esc(t('Done: {step}', { step: s }))}">
            <span class="hm-step__ring" aria-hidden="true"><svg viewBox="0 0 32 32"><circle class="hm-step__track" cx="16" cy="16" r="13"/><path class="hm-step__tick" d="m10.5 16.4 3.8 3.8 7.4-8" pathLength="1"/></svg><span class="hm-step__n">${i + 1}</span></span>
          </button>
          <div class="hm-step__body">
            <p class="hm-step__t"${isAI(s) ? ' translate="no"' : ''}>${esc(s)}</p>
            ${w.href === 'target' ? `<button class="hm-step__go" type="button" data-go-target>${icon(w.icon, { size: 16 })}<span>${w.label}</span>${icon('arrow-right', { size: 16, cls: 'arrow' })}</button>`
              : `<a class="hm-step__go" href="${esc(w.href)}">${icon(w.icon, { size: 16 })}<span>${w.label}</span>${icon('arrow-right', { size: 16, cls: 'arrow' })}</a>`}
          </div>
        </li>`; }).join('')}
      </ol>
      <div class="hm-plan__foot">
        <div class="bar bar--neural hm-plan__bar" style="--v:${steps.length ? n / steps.length : 0}" aria-hidden="true"><span></span></div>
        <p class="hm-plan__count" aria-live="polite"><span class="tnum">${n}</span> of <span class="tnum">${steps.length}</span> done</p>
        <a class="btn btn--quiet btn--sm" href="#conroy?ask=${encodeURIComponent(t('What should I do next for {name}?', { name: biz.name }))}">Ask me what’s next${icon('arrow-right', { cls: 'arrow' })}</a>
      </div>
    </section>`;
  }

  /* ---- Conroy's plan, five actions (Welcome §R3.2): each To do → Doing → Done, the extras under them */
  const word = s => (s === 'doing' ? t('Doing') : s === 'done' ? t('Done') : t('To do'));
  const askHref = text => `#conroy?ask=${encodeURIComponent(t('Help me with this: {step}', { step: text }))}&send=1`;
  const statusLabel = (text, s) => t('{item}: {status}. Tap to mark it {next}.', { item: text, status: word(s), next: word(NEXT_STATUS[s]) });
  function statusBtn(list, i, s, text) {
    return `<button class="hm-status is-${s}" type="button" data-press data-status="${list}:${i}" aria-label="${esc(statusLabel(text, s))}">
      <span class="hm-status__dot" aria-hidden="true"><svg viewBox="0 0 20 20"><circle class="hm-status__ring" cx="10" cy="10" r="8"/><path class="hm-status__half" d="M10 2a8 8 0 0 1 0 16z"/><path class="hm-status__tick" d="m6 10.4 2.7 2.7L14.2 7.5" pathLength="1"/></svg></span>
      <span class="hm-status__w">${esc(word(s))}</span>
    </button>`;
  }
  function actHTML(a, k) {
    const w = wayFor(a.do), tool = w.href !== 'target' && !w.href.startsWith('#conroy');
    return `<li class="hm-act is-${a.status}" style="--i:${k}" data-item>
      <span class="hm-act__n" aria-hidden="true"><span class="tnum">${k + 1}</span>${icon('check', { size: 18 })}</span>
      <div class="hm-act__body">
        <p class="hm-act__t">${esc(a.do)}</p>
        ${a.result ? `<p class="hm-act__r"><span class="sr-only">Result: </span>${icon('arrow-right', { size: 16, cls: 'arrow' })}<span>${esc(a.result)}</span></p>` : ''}
        <div class="hm-act__row">
          ${statusBtn('actions', a.i, a.status, a.do)}
          <a class="hm-step__go" href="${esc(askHref(a.do))}" aria-label="${esc(t('Ask Conroy about: {item}', { item: a.do }))}">${icon('chat', { size: 16 })}<span>Ask Conroy</span></a>
          ${w.href === 'target' ? `<button class="hm-step__go" type="button" data-go-target>${icon(w.icon, { size: 16 })}<span>${w.label}</span></button>`
            : tool ? `<a class="hm-step__go" href="${esc(w.href)}">${icon(w.icon, { size: 16 })}<span>${w.label}</span></a>` : ''}
        </div>
      </div>
    </li>`;
  }
  function extrasHTML(extras) {
    if (!extras.length) return '';
    return `<p class="hm-extras__h" id="pl-x">Also on your plan</p>
      <ul class="hm-extras__list" role="list" aria-labelledby="pl-x">
        ${extras.map(x => `<li class="hm-extra is-${x.status}" data-item>
          ${statusBtn('extras', x.i, x.status, x.text)}
          <p class="hm-extra__t" translate="no">${esc(x.text)}</p>
          <a class="btn btn--icon btn--sm hm-extra__ask" href="${esc(askHref(x.text))}" aria-label="${esc(t('Ask Conroy about: {item}', { item: x.text }))}">${icon('chat', { size: 18 })}</a>
        </li>`).join('')}
      </ul>`;
  }
  const fiveCount = plan => plan.actions.filter(a => a.status === 'done').length;
  // each half is a whole text node in markup the extractor collects (so the heading reads in every language)
  const fiveTitle = all => (all ? `<span>All done. Proud of</span> <span class="gold">you.</span>` : `<span>Here’s what I’ll</span> <span class="gold">do.</span>`);
  function fiveHTML(plan, fresh) {
    const n = fiveCount(plan), total = plan.actions.length, all = n === total;
    return `<section class="card card--neural hm-plan hm-plan--five${fresh ? ' is-fresh' : ''}${all ? ' is-done' : ''}" aria-labelledby="pl-h" data-reveal data-five>
      <div class="hm-plan__glow" aria-hidden="true"></div>
      <div class="hm-plan__head">
        <conroy-mark size="54" class="hm-plan__mark"></conroy-mark>
        <div class="hm-plan__titles">
          <p class="eyebrow eyebrow--neural">Conroy’s plan</p>
          <h2 class="display display--h3 hm-plan__title" id="pl-h" tabindex="-1">${fiveTitle(all)}</h2>
        </div>
      </div>
      <p class="hm-plan__lede">Five things I’ll do with you, for results. Tap a status to move it along.</p>
      <ol class="hm-acts" role="list">${plan.actions.map(actHTML).join('')}</ol>
      <div class="hm-extras" data-extras>${extrasHTML(plan.extras)}</div>
      <form class="hm-extra-add" data-extra-add novalidate>
        <label class="hm-extra-add__l" for="pl-extra">Anything else you’d like me to do?</label>
        <p class="hm-extra-add__h" id="pl-extra-h">Say as much as you like. Enter adds it, Shift + Enter starts a new line.</p>
        <div class="hm-extra-add__row">
          <textarea class="textarea hm-extra-add__in" id="pl-extra" name="extra" rows="1" autocomplete="off" enterkeyhint="done" translate="no" aria-describedby="pl-extra-h"></textarea>
          <button class="btn btn--ghost" type="submit">${icon('plus')}<span>Add to my plan</span></button>
        </div>
      </form>
      <div class="hm-plan__foot">
        <div class="bar bar--neural hm-plan__bar" style="--v:${total ? n / total : 0}" aria-hidden="true"><span></span></div>
        <p class="hm-plan__count" aria-live="polite"><span class="tnum">${n}</span> of <span class="tnum">${total}</span> done</p>
        <a class="btn btn--quiet btn--sm" href="#conroy?ask=${encodeURIComponent(t('What should I do next for {name}?', { name: biz.name }))}">Ask me what’s next${icon('arrow-right', { cls: 'arrow' })}</a>
      </div>
    </section>`;
  }
  /** Tap a status: To do → Doing → Done → To do. Saved on the business; the card changes in place (focus stays put). */
  function cycleStatus(btn) {
    const [list, iStr] = btn.dataset.status.split(':'), i = Number(iStr);
    const plan = planOf(biz); if (!plan || !plan[list]) return;
    const item = plan[list].find(x => x.i === i); if (!item) return;
    const next = NEXT_STATUS[item.status], text = item.do || item.text;
    const patch = planPatch(biz, list, i, next); if (!patch) return;
    quiet = true;
    try { biz = business.update(id, patch) || biz; } finally { quiet = false; }
    const li = btn.closest('[data-item]');
    li.classList.remove('is-todo', 'is-doing', 'is-done'); li.classList.add(`is-${next}`);
    btn.classList.remove('is-todo', 'is-doing', 'is-done'); btn.classList.add(`is-${next}`);
    btn.querySelector('.hm-status__w').textContent = word(next);
    btn.setAttribute('aria-label', statusLabel(text, next));
    ui.announce(t('{item}: {status}', { item: text, status: word(next) }));
    if (next === 'done') { li.classList.remove('is-pop'); void li.offsetWidth; li.classList.add('is-pop'); }
    if (list !== 'actions') return;
    const card = btn.closest('.hm-plan'), now = planOf(biz), n = fiveCount(now), total = now.actions.length, all = n === total;
    card.querySelector('.hm-plan__bar').style.setProperty('--v', n / total);
    card.querySelector('.hm-plan__count').innerHTML = `<span class="tnum">${n}</span> of <span class="tnum">${total}</span> done`;
    const wasAll = card.classList.contains('is-done');
    card.classList.toggle('is-done', all);
    if (all !== wasAll) card.querySelector('.hm-plan__title').innerHTML = fiveTitle(all);
    if (all && !wasAll) {
      try { card.querySelector('.hm-plan__mark')?.success?.(); } catch (err) {}
      ui.toast(t('Plan done. Ask me what’s next any time.'), { tone: 'neural', icon: 'sparkle' });
    }
  }
  /** The extra box grows with what they write (to 40% of the screen, then it scrolls inside). */
  function growExtra(el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight + 2, Math.round(innerHeight * 0.4))}px`; }
  /** "Anything else you'd like me to do?" → one more extra on the plan, no limit on what they write. */
  function addExtra(form) {
    const input = form.querySelector('[name="extra"]'), text = input.value.trim();
    if (!text) { input.focus(); ui.announce(t('Type what you’d like me to do first.')); return; }
    const patch = planAddExtra(biz, text); if (!patch) return;
    quiet = true;
    try { biz = business.update(id, patch) || biz; } finally { quiet = false; }
    const box = body.querySelector('[data-extras]');
    if (box) { box.innerHTML = extrasHTML(planOf(biz).extras); box.querySelector('.hm-extra:last-child')?.classList.add('is-pop'); }
    input.value = ''; growExtra(input);
    input.focus();
    ui.toast(t('Added to your plan. I’m on it with you.'), { tone: 'success', icon: 'check' });
  }

  /* ---- Exploring: the three matches */
  function matchesHTML(matches) {
    if (!matches.length) return `<section class="card card--neural hm-plan" aria-labelledby="mt-h" data-reveal>
      <div class="hm-plan__head"><conroy-mark size="54"></conroy-mark><div class="hm-plan__titles"><p class="eyebrow eyebrow--neural">Conroy’s matches</p>
        <h2 class="display display--h3 hm-plan__title" id="mt-h">Tell me a little <span class="gold">more.</span></h2></div></div>
      <p class="muted">Write what you love to do, what you’re good at and how much time you have. I’ll find three businesses that fit you.</p>
      <div><a class="btn btn--solid" href="#conroy?ask=${encodeURIComponent(t('Help me find a business that fits me.'))}">${icon('chat')}<span>Tell Conroy</span></a></div>
    </section>`;
    return `<section class="hm-matches" aria-labelledby="mt-h" data-reveal>
      <div class="section-head">
        <div class="section-head__text">
          <p class="eyebrow eyebrow--neural">Conroy’s matches</p>
          <h2 class="display display--h3" id="mt-h">Three that fit <span class="gold">you.</span></h2>
        </div>
      </div>
      ${biz.ai?.summary ? `<p class="hm-matches__sum"><span translate="no">${esc(biz.ai.summary)}</span></p>` : ''}
      <ol class="hm-match-list" role="list" data-stagger>
        ${matches.map((m, i) => `
        <li class="card hm-match">
          <div class="hm-match__top">${rankBadge(i + 1)}<h3 class="hm-match__name" translate="no">${esc(m.name)}</h3></div>
          ${m.why ? `<p class="hm-match__why"><span class="hm-match__k">Why it fits you</span><span translate="no">${esc(m.why)}</span></p>` : ''}
          ${m.firstStep ? `<p class="hm-match__step">${icon('target', { size: 18 })}<span><span class="hm-match__k">First small step</span><span translate="no">${esc(m.firstStep)}</span></span></p>` : ''}
          <button class="btn btn--solid btn--block hm-match__go" type="button" data-start="${i}" aria-label="${esc(t('Start this one: {name}', { name: m.name }))}">${icon('check')}<span>Start this one</span></button>
        </li>`).join('')}
      </ol>
      <p class="hm-matches__more">None of these feel right? <a class="link" href="#conroy?ask=${encodeURIComponent(t('None of my three matches feel right. Can we look again?'))}">Tell me more and we’ll look again</a>.</p>
    </section>`;
  }

  /* ---- Daily target */
  function targetHTML() {
    if (!TG.goal || TG.editing) {
      return `<section class="card card--raised hm-target hm-target--set" aria-labelledby="tg-h" data-reveal>
        <div class="hm-head"><h2 class="eyebrow eyebrow--gold" id="tg-h">Daily target</h2>
          ${TG.editing ? `<button class="btn btn--quiet btn--sm" type="button" data-tg-cancel>Cancel</button>` : ''}</div>
        <p class="display display--h3 hm-target__ask">${TG.editing ? 'A new daily <span class="gold">target.</span>' : 'Set your daily <span class="gold">target.</span>'}</p>
        <p class="hm-target__why">${biz.stage === 'exploring' ? 'When you start selling, set what you want to make each day. Log your sales and I’ll count every one with you.' : 'How much do you want to make each day? Log your sales and I’ll count every one with you.'}</p>
        <form class="hm-target__form" novalidate data-tg-form>
          <div class="field">
            <label class="label" for="tg-in">Daily target in <span translate="no">${sym()}</span></label>
            <div class="hm-money"><span class="hm-money__cur" aria-hidden="true" translate="no">${sym()}</span>
              <input class="input input--num hm-money__in" id="tg-in" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-describedby="tg-hint" value="${TG.goal ? esc(String(TG.goal)) : ''}"></div>
            <span class="hint" id="tg-hint">Change it any time. It stays on this device.</span>
          </div>
          <button class="btn btn--gold btn--lg btn--block" type="submit">${icon('target')}<span>${TG.editing ? 'Save my target' : 'Set my target'}</span></button>
        </form>
      </section>`;
    }
    const so = sofar(), pct = clamp01(so / TG.goal), left = Math.max(0, TG.goal - so), n = TG.sales.length;
    return `<section class="card card--raised hm-target${pct >= 1 ? ' is-hit' : ''}" aria-labelledby="tg-h" data-reveal>
      <div class="hm-head"><h2 class="eyebrow eyebrow--gold" id="tg-h">Daily target</h2>
        <button class="btn btn--quiet btn--sm" type="button" data-tg-change>Change</button></div>
      <div class="hm-target__body">
        <div class="hm-target__ring">
          ${ui.ring({ value: 0, size: 148, stroke: 9, label: `<span class="num num--sm" data-pct>${Math.round(pct * 100)}%</span><span class="small muted">of target</span>`, title: t('{n}% of today’s target', { n: Math.round(pct * 100) }) })}
        </div>
        <div class="hm-target__nums">
          <p class="num hm-target__so"><span data-so>${money(so)}</span><span class="sr-only"> made so far today</span></p>
          <p class="hm-target__of">of <span class="tnum">${money(TG.goal)}</span> today</p>
          <ul class="hm-target__facts" role="list">
            <li>${icon(pct >= 1 ? 'check-circle' : 'target', { size: 18 })}<span>${pct >= 1 ? '<strong>Target hit.</strong> Proud of you.' : `<strong class="tnum">${money(left)}</strong> to go`}</span></li>
            <li>${icon('receipt', { size: 18 })}<span><strong class="tnum">${n}</strong> ${n === 1 ? 'sale' : 'sales'} logged today</span></li>
          </ul>
        </div>
      </div>
      <div class="hm-target__foot hm-target__foot--starter">
        <button class="btn btn--gold hm-target__log" type="button" data-tg-log>${icon('plus')}<span>Log a sale</span></button>
        <span data-slot="target-dl"></span>
      </div>
      <p class="sr-only" aria-live="polite" data-tg-live></p>
    </section>`;
  }

  /* ---- Health check (works for any business) */
  function healthHTML() {
    return `<section class="hm-health" aria-labelledby="hc-h" data-reveal>
      <a class="card card--interactive hm-health__card hm-health__card--starter" href="#health?run=1" aria-labelledby="hc-h" aria-describedby="hc-d">
        ${pulseMonitor()}
        <div class="hm-health__row">
          <span class="icon-tile icon-tile--neural icon-tile--lg hm-health__tile" aria-hidden="true">${icon('pulse')}</span>
          <div class="hm-health__text">
            <p class="eyebrow eyebrow--neural">Health check</p>
            <h2 class="hm-health__h" id="hc-h">Run a Business health check</h2>
            <p class="small muted" id="hc-d">${biz.stage === 'running' ? 'I check your money, customers, marketing and time, then give you a report to keep.' : 'I check your plan, your money and your first customers, then give you a report to keep.'}</p>
            <span class="hm-health__cta" aria-hidden="true">Start the check${icon('arrow-right', { size: 18 })}</span>
          </div>
        </div>
      </a>
    </section>`;
  }

  /* ---- Made by you (made.js, this device) */
  function mineHTML(mine) {
    if (!mine.length) return `<section class="hm-mine hm-mine--empty card" aria-labelledby="mm-h" data-reveal>
      <span class="hm-mine__art" aria-hidden="true">${icon('image')}${icon('sparkle')}</span>
      <div class="hm-mine__text">
        <p class="eyebrow eyebrow--gold">Made by you</p>
        <h2 class="hm-mine__h" id="mm-h">Your first promo is one tap away.</h2>
        <p class="small muted">${ui.keepAsWritten(t('Everything you make for {name} lands here, ready to download and share.', { name: biz.name }), [biz.name])}</p>
      </div>
      <a class="btn btn--ghost" href="#create">${icon('sparkle')}<span>Make a promo</span></a>
    </section>`;
    return `<section class="hm-made hm-mine" aria-labelledby="mm-h" data-reveal>
      <div class="section-head">
        <div class="section-head__text"><p class="eyebrow eyebrow--gold">Made by you</p><h2 class="display display--h3" id="mm-h">Ready to <span class="gold">share.</span></h2></div>
        <div class="hm-made__nav">
          <button class="btn btn--icon hm-made__arrow" type="button" data-dir="-1" aria-label="Scroll back">${icon('chevron-left')}</button>
          <button class="btn btn--icon hm-made__arrow" type="button" data-dir="1" aria-label="Scroll forward">${icon('chevron-right')}</button>
          <a class="btn btn--quiet btn--sm" href="#library">See all${icon('arrow-right', { cls: 'arrow' })}</a>
        </div>
      </div>
      <div class="rail hm-rail" role="list" aria-label="Made by you">
        ${mine.map(r => `
        <article class="media-card hm-card" role="listitem">
          <a class="media-card__media hm-card__media" href="#library" style="--ar:4/5" aria-label="${esc(t('Open {title} in your Library', { title: r.title }))}">
            <span class="type-badge">${icon(KIND_ICON[r.kind] || 'file')}${esc(String(r.ext || '').toUpperCase())}</span>
            ${r.thumb ? `<img src="${esc(r.thumb)}" alt="" width="240" height="300" loading="lazy" decoding="async">` : `<span class="hm-card__ph" aria-hidden="true">${icon(KIND_ICON[r.kind] || 'file')}</span>`}
          </a>
          <div class="hm-card__body">
            <p class="media-card__title" translate="no">${esc(r.title)}</p>
            <p class="media-card__meta"><span>${esc(KIND_WORD[r.kind] || 'File')}</span> · <span>${esc(data.relDay(String(r.createdAt || '').slice(0, 10) || today, today))}</span>${r.bytes ? ` · <span class="tnum">${ui.fmtBytes(r.bytes)}</span>` : ''}</p>
          </div>
          <button class="btn btn--quiet btn--sm hm-card__dl" type="button" data-mine="${esc(r.id)}">${icon('download')}<span>Download ${esc(String(r.ext || '').toUpperCase())}</span></button>
        </article>`).join('')}
      </div>
    </section>`;
  }

  /* ---------------------------------------------------------------- behaviour */
  const hero = root.querySelector('.hh');

  function wireMine(mine) {
    if (!mine.length) return;
    wireRail(body, ctx);
    body.querySelectorAll('[data-mine]').forEach(b => b.addEventListener('click', () => {
      const r = mine.find(x => x.id === b.dataset.mine); if (!r) return;
      ui.openDownloadSheet({
        title: r.title, subtitle: t('Made on this device · {when}', { when: data.relDay(String(r.createdAt || '').slice(0, 10) || today, today) }),
        thumb: r.thumb ? { src: r.thumb, alt: '' } : { icon: KIND_ICON[r.kind] || 'file' },
        formats: [{ id: r.ext || 'file', label: String(r.ext || 'File').toUpperCase(), ext: r.ext || 'bin', mime: r.mime, sizeHint: r.bytes || undefined, filename: `${slug(r.title)}.${r.ext || 'bin'}`,
          make: async () => { const blob = await getMadeBlob(r.id); if (!blob) throw new Error('That file is no longer on this device.'); return blob; } }],
      });
    }, { signal: ctx.signal }));
  }

  let tgUnbind = null;
  function wireTarget() {
    tgUnbind?.(); tgUnbind = null;
    const card = body.querySelector('.hm-target'); if (!card) return;
    const form = card.querySelector('[data-tg-form]');
    if (form) {
      const input = form.querySelector('input'), hint = form.querySelector('.hint');
      form.addEventListener('submit', e => {
        e.preventDefault();
        const v = Number(String(input.value).replace(/[^\d.]/g, ''));
        if (!(v > 0)) { input.setAttribute('aria-invalid', 'true'); hint.textContent = 'Type an amount, like the money you want to make in a day.'; input.focus(); return; }
        const first = !TG.goal;
        TG.goal = Math.round(v * 100) / 100; delete TG.editing; saveTarget();
        rerenderTarget({ from: 0 });
        ui.toast(first ? t('Target set: {amount} a day. I’ll count it with you.', { amount: money(TG.goal) }) : t('Target changed to {amount}', { amount: money(TG.goal) }), { tone: 'success', icon: 'target' });
        body.querySelector('[data-tg-log]')?.focus();
      }, { signal: ctx.signal });
      input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); }, { signal: ctx.signal });
      card.querySelector('[data-tg-cancel]')?.addEventListener('click', () => { delete TG.editing; rerenderTarget(); body.querySelector('[data-tg-change]')?.focus(); }, { signal: ctx.signal });
      return;
    }
    card.querySelector('[data-tg-change]').addEventListener('click', () => { TG.editing = true; rerenderTarget(); body.querySelector('#tg-in')?.focus(); }, { signal: ctx.signal });
    card.querySelector('[data-tg-log]').addEventListener('click', openLogSale, { signal: ctx.signal });
    const slot = card.querySelector('[data-slot="target-dl"]');
    slot.outerHTML = ui.dlButton({ label: 'Download PDF', variant: 'ghost', size: 'sm' });
    tgUnbind = ui.bindDownload(card.querySelector('.hm-target__foot .dl'), async () => ({ filename: dailyTargetFilename(biz), mime: 'application/pdf', data: await targetPDF() }), { name: "Today's target" });
  }
  ctx.onCleanup(() => tgUnbind?.());

  /** Re-draw only the target card; the ring and number glide from `from` (a share 0..1) to now. */
  function rerenderTarget({ from = null } = {}) {
    const old = body.querySelector('.hm-target'); if (!old) return;
    const tmp = document.createElement('div'); tmp.innerHTML = targetHTML();
    const card = tmp.firstElementChild; card.classList.add('is-in');
    old.replaceWith(card);
    wireTarget();
    if (!TG.goal || TG.editing) return;
    const pct = clamp01(sofar() / TG.goal);
    const ringEl = card.querySelector('.ring');
    if (from == null) { ringEl.style.setProperty('--v', pct); return; }
    ringEl.style.setProperty('--v', from);
    requestAnimationFrame(() => requestAnimationFrame(() => ringEl.style.setProperty('--v', pct)));
    ui.countUp(card.querySelector('[data-pct]'), Math.round(pct * 100), { from: Math.round(from * 100), format: n => Math.round(n) + '%', duration: 900, whenVisible: false });
    ui.countUp(card.querySelector('[data-so]'), sofar(), { from: from * TG.goal, format: n => money(Math.round(n)), duration: 900, whenVisible: false });
  }

  function openLogSale() {
    const f = document.createElement('form');
    f.className = 'stack hm-sale'; f.noValidate = true;
    f.innerHTML = `
      <div class="field"><label class="label" for="sl-amt">Amount in <span translate="no">${sym()}</span></label>
        <div class="hm-money"><span class="hm-money__cur" aria-hidden="true" translate="no">${sym()}</span><input class="input input--num hm-money__in" id="sl-amt" inputmode="decimal" autocomplete="off" enterkeyhint="next" aria-describedby="sl-hint"></div>
        <span class="hint" id="sl-hint">What the customer paid.</span></div>
      <div class="field"><label class="label" for="sl-what">What was it? <span class="muted">(optional)</span></label>
        <input class="input" id="sl-what" maxlength="80" autocomplete="off" enterkeyhint="done"></div>
`;
    const s = ui.openSheet({ title: 'Log a sale', eyebrow: 'Daily target', body: f, size: 'sm', className: 'v-home hm-sale-sheet', initialFocus: '#sl-amt',
      foot: `<button class="btn btn--gold btn--lg btn--block" type="button" data-add>${icon('plus')}<span>Add sale</span></button>` });
    const amt = f.querySelector('#sl-amt'), what = f.querySelector('#sl-what'), hint = f.querySelector('#sl-hint');
    const add = () => {
      const v = Number(String(amt.value).replace(/[^\d.]/g, ''));
      if (!(v > 0)) { amt.setAttribute('aria-invalid', 'true'); hint.textContent = 'Type the amount first.'; amt.focus(); return; }
      const before = clamp01(sofar() / TG.goal);
      const sale = { amt: Math.round(v * 100) / 100, note: what.value.trim().slice(0, 80), at: Date.now() };
      TG.sales.push(sale); saveTarget();
      s.close();
      rerenderTarget({ from: before });
      refreshReg();
      const after = clamp01(sofar() / TG.goal), left = Math.max(0, TG.goal - sofar());
      const live = body.querySelector('[data-tg-live]');
      const msg = after >= 1 && before < 1 ? t('You hit today’s target. I’m proud of you.') : after >= 1 ? t('Added {amount}. Target hit.', { amount: money(sale.amt) }) : t('Added {amount}. {left} to go.', { amount: money(sale.amt), left: money(left) });
      if (live) live.textContent = msg;
      if (after >= 1 && before < 1) celebrate();
      ui.toast(msg, { tone: 'success', icon: after >= 1 ? 'check-circle' : 'check', action: { label: 'Undo', onClick: () => {
        TG.sales = TG.sales.filter(x => x !== sale); saveTarget(); rerenderTarget(); ui.announce(t('Removed {amount}', { amount: money(sale.amt) }));
      } } });
    };
    s.foot.querySelector('[data-add]').addEventListener('click', add);
    f.addEventListener('submit', e => { e.preventDefault(); add(); });
    amt.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); what.focus(); } });
    what.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    amt.addEventListener('input', () => amt.removeAttribute('aria-invalid'));
  }
  function celebrate() {
    const card = body.querySelector('.hm-target');
    card?.classList.add('is-celebrating');
    try { root.querySelector('.hh__mark')?.success?.(); } catch (e) {}
    try { navigator.vibrate?.([12, 40, 18]); } catch (e) {}
  }

  const targetPDF = () => dailyTargetPDF(biz);            // reads what saveTarget() stored: the same document Tools makes

  /* ---- plan steps: tick them off (older plans) · move a five-action status along */
  body.addEventListener('submit', e => {
    const f = e.target.closest('[data-extra-add]'); if (!f) return;
    e.preventDefault(); addExtra(f);
  }, { signal: ctx.signal });
  // the extra box: Enter adds it to the plan, Shift + Enter is a new line; it grows as they type
  body.addEventListener('keydown', e => {
    const el = e.target.closest?.('.hm-extra-add__in'); if (!el) return;
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); addExtra(el.form); }
  }, { signal: ctx.signal });
  body.addEventListener('input', e => { const el = e.target.closest?.('.hm-extra-add__in'); if (el) growExtra(el); }, { signal: ctx.signal });
  body.addEventListener('click', e => {
    const sb = e.target.closest('[data-status]');
    if (sb) { cycleStatus(sb); return; }
    const chk = e.target.closest('[data-step]');
    if (chk) {
      const s = chk.dataset.step, on = !done.has(s);
      if (on) done.add(s); else done.delete(s);
      savePlan();
      const li = chk.closest('.hm-step');
      chk.setAttribute('aria-checked', on); li.classList.toggle('is-on', on);
      const steps = planSteps(), n = steps.filter(x => done.has(x)).length, all = n === steps.length;
      const card = chk.closest('.hm-plan');
      card.querySelector('.hm-plan__bar').style.setProperty('--v', n / steps.length);
      card.querySelector('.hm-plan__count').innerHTML = `<span class="tnum">${n}</span> of <span class="tnum">${steps.length}</span> done`;
      const wasAll = card.classList.contains('is-done');
      card.classList.toggle('is-done', all);
      const title = card.querySelector('.hm-plan__title');
      if (all && !wasAll) {
        title.innerHTML = 'All done. Proud of <span class="gold">you.</span>';
        try { card.querySelector('.hm-plan__mark')?.success?.(); } catch (err) {}
        ui.toast(t('Plan done. Ask me what’s next any time.'), { tone: 'neural', icon: 'sparkle' });
      } else if (!all && wasAll) title.innerHTML = (biz.stage === 'starting' ? 'Your first steps.' : 'Where we start.').replace(/(\S+)\.$/, '<span class="gold">$1.</span>');
      if (on) { li.classList.remove('is-pop'); void li.offsetWidth; li.classList.add('is-pop'); }
      return;
    }
    if (e.target.closest('[data-go-target]')) {
      const card = body.querySelector('.hm-target');
      card?.scrollIntoView({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
      (card?.querySelector('#tg-in') || card?.querySelector('[data-tg-log]'))?.focus({ preventScroll: true });
      return;
    }
    const st = e.target.closest('[data-start]');
    if (st) { startMatch(Number(st.dataset.start)); return; }
    if (e.target.closest('[data-see-sample]')) { seeSample(); }
  }, { signal: ctx.signal });

  /* ---- Exploring → Starting */
  function startMatch(i) {
    const m = (biz.ai?.matches || [])[i]; if (!m) return;
    const prev = { stage: biz.stage, does: biz.does, name: biz.name, nameFrom: from(), ai: { firstSteps: [...(biz.ai?.firstSteps || [])] } };
    // a business with no name of its own takes the match's name ("Home hair studio"); a name they typed stays
    const rename = own() ? {} : { name: m.name, nameFrom: 'idea' };
    let mem = null;
    try { if (brain.isOn()) mem = brain.remember({ businessId: id, topic: 'decisions', title: t('Starting {name}', { name: m.name }), text: [t('Picked {name} from Conroy’s three matches.', { name: m.name }), m.firstStep && t('First step: {step}', { step: m.firstStep })].filter(Boolean).join(' '), source: { kind: 'manual', label: 'Home' } }); } catch (e) {}
    pendingFresh = true;
    business.update(id, { stage: 'starting', does: biz.does || m.name, ...rename, ai: { firstSteps: [m.firstStep, ...AFTER_MATCH].filter(Boolean).slice(0, 3) } });
    ui.toast(t('Let’s start {name}. I’m here for you.', { name: m.name }), { tone: 'neural', icon: 'sparkle', duration: 6000, action: { label: 'Undo', onClick: () => {
      pendingFresh = false;
      try { if (mem?.id) brain.forget(mem.id); } catch (e) {}
      business.update(id, prev);
    } } });
  }
  let pendingFresh = false;

  function seeSample() {
    const back = id;
    const had = business.list().some(p => p.sample);
    if (had) business.setActive('sample'); else business.restoreSample({ activate: true });
    ui.toast('This is the sample salon. Everything here is sample data.', { tone: 'neural', icon: 'store', duration: 6000,
      action: business.get(back) ? { label: t('Back to {name}', { name: biz.name }), onClick: () => business.setActive(back) } : undefined });
  }

  /* ---- live: the business changed (stage, name, plan), something was made, Conroy learned something */
  let quiet = false;   // a change made right here (a plan status, an extra): the card already shows it, so no re-render
  document.addEventListener('mc:business', e => {
    const d = e.detail || {};
    if (d.activeChanged || d.active !== id || (d.id && d.id !== id)) return;   // the router re-mounts on a switch
    const now = business.get(id); if (!now) return;
    biz = now;
    if (quiet) return;
    const h1 = root.querySelector('.hh__title');
    h1.innerHTML = greetingLines(ctx, who(), 'I’M HERE FOR YOU.');
    fitDisplay(h1);
    root.querySelector('[data-lede]').innerHTML = ledeHTML();
    TG = loadTarget();
    const fresh = pendingFresh; pendingFresh = false;
    render({ fresh });
    if (fresh) {
      const plan = body.querySelector('.hm-plan');
      if (plan) { plan.classList.add('is-in'); plan.scrollIntoView({ block: 'start', behavior: ctx.reduceMotion ? 'auto' : 'smooth' }); plan.querySelector('#pl-h')?.focus({ preventScroll: true }); }
    }
  }, { signal: ctx.signal });
  document.addEventListener('mc:made', e => {
    if (e.detail?.businessId && e.detail.businessId !== id) return;
    const old = body.querySelector('.hm-mine'); if (!old) return;
    const tmp = document.createElement('div'); const mine = listMade(id).slice(0, 10);
    tmp.innerHTML = mineHTML(mine); const fresh = tmp.firstElementChild; fresh.classList.add('is-in');
    old.replaceWith(fresh); wireMine(mine);
  }, { signal: ctx.signal });
  document.addEventListener('mc:brain', () => {
    const old = body.querySelector('.hm-brainlink'), html = brainLinkHTML(ctx, biz);
    if (!old && !html) return;
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const next = tmp.firstElementChild;
    if (old && next) { next.classList.add('is-in'); old.replaceWith(next); } else if (old) old.remove();
  }, { signal: ctx.signal });

  wireReg(body, ctx, () => biz);
  /** A sale was just logged: if that's the first sign of income, the "make it official" card appears now. */
  function refreshReg() {
    const slot = body.querySelector('[data-reg-slot]'); if (!slot || slot.firstElementChild) return;
    const html = regFor(ctx, biz); if (!html) return;
    slot.innerHTML = html; slot.firstElementChild.classList.add('is-in');
  }

  /* ---------------------------------------------------------------- first paint + the moment */
  render();
  playHero(root, ctx, () => {
    const ringEl = body.querySelector('.hm-target .ring');
    if (ringEl && TG.goal) {
      const pct = clamp01(sofar() / TG.goal);
      ui.countUp(body.querySelector('[data-so]'), sofar(), { format: n => money(Math.round(n)), duration: 1200 });
      ui.countUp(body.querySelector('[data-pct]'), Math.round(pct * 100), { format: n => Math.round(n) + '%', duration: 1200 });
      fillRingWhenSeen(ringEl, pct, ctx);
    }
  });
}

/* ==================================================================== the one-time "make it official" card (§R3.3) */
// Signs of income (js/advice.js incomeSignals: paid invoices, logged sales, regular customers, the owner saying so) → one
// card, kindly, naming this country's registry. "Show me how" opens Conroy with the question asked at once; "Already
// registered" never shows it again; "Later" brings it back in 14 days. The sample salon decides from its sample data.
function regFor(ctx, biz) {
  if (!biz || biz.blank) return '';
  const n = registerNudge(biz); if (!n.show) return '';
  setRegisterNudge(biz, 'shown');
  return regHTML(ctx, biz, n);
}
function regHTML(ctx, biz, n) {
  const { icon, esc } = ctx;
  const t = (s, named) => (ctx.t ? ctx.t(s, named) : s);
  const office = registryName(biz), country = countryName(n.country);
  return `<section class="card card--neural hm-reg" aria-labelledby="rg-h" data-reg data-reveal>
    <div class="hm-reg__glow" aria-hidden="true"></div>
    <div class="hm-reg__head">
      <span class="hm-reg__seal" aria-hidden="true">${icon('shield', { size: 26 })}</span>
      <div class="hm-reg__titles">
        <div class="hm-reg__eyes"><p class="eyebrow eyebrow--neural">Conroy’s suggestion</p>${n.sample ? '<span class="pill pill--caps">Sample</span>' : ''}</div>
        <h2 class="display display--h3 hm-reg__title" id="rg-h">You’re making money. Let’s make it <span class="gold">official.</span></h2>
      </div>
    </div>
    <p class="hm-reg__p">${keepAsWritten(t('Registering with {office} protects you and opens the door to a business bank account and bigger customers. I’ll show you the steps for {country}.', { office, country }), [office])}</p>
    ${n.why.length ? `<p class="hm-reg__why"><span class="hm-reg__k">Why I think so:</span> ${n.why.map(w => `<span class="hm-reg__w">${esc(w)}</span>`).join('<span aria-hidden="true" class="hm-reg__dot"> · </span>')}</p>` : ''}
    <div class="hm-reg__acts">
      <a class="btn btn--gold" href="#conroy?ask=${encodeURIComponent(registerQuestion(biz))}&amp;send=1" data-reg-act="how">${icon('sparkle')}<span>Show me how</span>${icon('arrow-right', { cls: 'arrow' })}</a>
      <button type="button" class="btn btn--ghost" data-reg-act="done">${icon('check')}<span>Already registered</span></button>
      <button type="button" class="btn btn--quiet" data-reg-act="later">Later</button>
    </div>
    <p class="hm-reg__note">General guidance for your country, not legal advice.</p>
  </section>`;
}
function wireReg(host, ctx, getBiz) {
  const t = (s, named) => (ctx.t ? ctx.t(s, named) : s);
  host.addEventListener('click', e => {
    const b = e.target.closest('[data-reg-act]'); if (!b) return;
    const act = b.dataset.regAct, biz = getBiz(), card = b.closest('[data-reg]');
    if (act === 'how') { setRegisterNudge(biz, 'asked'); return; }          // the link opens Conroy and asks at once
    setRegisterNudge(biz, act === 'done' ? 'done' : 'later');
    // focus goes to what comes next, so a keyboard or screen reader user isn't dropped at the top of the page
    const next = card?.parentElement?.nextElementSibling?.querySelector('h2, a, button');
    card?.remove();
    if (next) { if (next.tagName === 'H2' && !next.hasAttribute('tabindex')) next.setAttribute('tabindex', '-1'); next.focus({ preventScroll: true }); }
    if (act === 'done') ctx.ui.toast(t('Good. I won’t bring it up again.'), { tone: 'success', icon: 'check' });
    else ctx.ui.toast(t('No problem. I’ll ask again in two weeks.'), { icon: 'clock' });
  }, { signal: ctx.signal });
}

/* ==================================================================== small shared pieces */
function pulseMonitor() {
  return `<div class="hm-health__monitor" aria-hidden="true">
    <span class="hm-health__mlabel">Business pulse</span>
    <svg class="hm-health__pulse" viewBox="0 0 600 60" preserveAspectRatio="none">
      <path class="hm-health__trace" d="M0 34h170l14-20 22 40 18-46 20 52 16-26h340" pathLength="100"/>
      <path class="hm-health__beam" d="M0 34h170l14-20 22 40 18-46 20 52 16-26h340" pathLength="100"/>
    </svg>
  </div>`;
}

/** "Conroy remembers 11 things ›" (→ #brain), or nothing when the Brain is empty or switched off. */
/* ==================================================================== Run my business (round 5 part D) */
// The "Run my business" card, and one rhythm card at a time (business-os.md 3): Friday "This week's results" (its first
// line is the Friday question, plan 8.31.6, so there is only one Friday card), the first week of a quarter "Your
// quarter", the last working day of a month "Month check", Monday "Check my week". Any other day: no rhythm card.
const PROTECTED = { stock: 'Monday stock count', sellblock: 'Selling time for your main goal', consult: 'New-client consultations',
  silk: 'Silk presses and braids', sunday: 'Your Sunday planning hour' };
const DAYK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** today's protected time from the plan (Plan my next week): one line in Daily Target, never a new list */
function protectedHTML(ctx, today) {
  const blocks = (DEMO.plan?.[DAYK[ctx.data.weekday(today)]] || []).filter(b => b[1] && PROTECTED[b[0]]);
  const b = blocks.find(x => x[0] === 'sellblock' || x[0] === 'sunday' || x[0] === 'stock') || blocks[0];
  if (!b) return '';
  return `<li>${ctx.icon('lock', { size: 18 })}<span>${ctx.esc(ctx.t('Protected: {what}, {from}–{to}', { what: ctx.t(PROTECTED[b[0]]), from: ctx.data.timeIn(b[1]), to: ctx.data.timeIn(b[2]) }))}</span></li>`;
}
function rhythmOf(data, today) {
  const wd = data.weekday(today), [y, m, d] = today.split('-').map(Number);
  if (wd === 5) return 'friday';
  if (m % 3 === 1 && d <= 7) return 'quarter';
  let last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);     // the month's last day …
  while (data.weekday(last) === 0) last = data.addDays(last, -1);        // … or the working day before a Sunday
  if (today === last) return 'month';
  if (wd === 1) return 'monday';
  return '';
}
const FRI = { well: 'Yes, it went well', quiet: 'Yes, not much happened', not: 'Not yet' };
const FRI_R = { well: 'Good. I’ll keep doing what worked.', quiet: 'Thanks. Next week I’ll try a different time to post.', not: 'No problem. It’s on Monday’s list.' };
function runHTML(ctx, biz) {
  const { data, icon, esc, t } = ctx;
  const sample = !!biz.sample, today = data.jaToday();
  const rhythm = rhythmOf(data, today);
  const SP = sample ? `<span class="pill pill--caps">${esc(t('Sample'))}</span>` : '';
  const running = sample ? (() => { const b = store.get(`run-board-${biz.id}`, null); return (Array.isArray(b) ? b : DEMO.handoffs).filter(h => ['running', 'well', 'ourway'].includes(h.stage)).length; })() : 0;
  const run = `<a class="card card--interactive hm-run__card" href="#run" aria-labelledby="run-h" aria-describedby="run-d">
      <div class="hm-head"><p class="eyebrow eyebrow--gold">${esc(t('Your desk'))}</p>${SP}</div>
      <div class="hm-run__row"><span class="icon-tile icon-tile--lg" aria-hidden="true">${icon('briefcase')}</span>
        <span class="hm-run__txt"><span class="hm-run__h" id="run-h">${esc(t('Run my business'))}</span>
        <span class="hm-run__d" id="run-d">${sample ? `<span>${esc(t('Three drafts wait for your OK'))}</span> · <span>${esc(t('Hand-offs running: {n}', { n: String(running) }))}</span>` : esc(t('Start with one check of your week. I’ll show you where the hours go and what to hand off first.'))}</span></span>
        ${icon('chevron-right', { cls: 'hm-run__chev' })}</div></a>`;
  let card = '';
  // every business gets its rhythm card (D-16); one that has no results yet sees the question with no figures
  if (rhythm === 'friday') {
    const k = `run-friday-${data.mondayOf(today)}-${biz.id}`, ans = store.get(k, '');
    card = `<section class="card hm-run__rhythm hm-fri" aria-labelledby="fri-q" data-fri-key="${esc(k)}">
      <div class="hm-head"><h2 class="eyebrow eyebrow--gold">${esc(t('This week’s results'))}</h2>${SP}</div>
      <p class="hm-fri__q" id="fri-q">${esc(t('Did you post it? How did it go?'))}</p>
      <div class="chips" role="group" aria-labelledby="fri-q">${Object.entries(FRI).map(([key, v]) => `<button type="button" class="chip" data-run-fri="${key}" aria-pressed="${ans === key}">${esc(t(v))}</button>`).join('')}</div>
      <p class="hm-fri__r" role="status" aria-live="polite" data-fri-r>${ans && FRI_R[ans] ? esc(t(FRI_R[ans])) : ''}</p>
      ${sample ? `<p class="small muted">${esc(t('Hours given back (estimate)'))}: <strong class="tnum">${esc(t('{n} h', { n: String(DEMO.results.hoursBack) }))}</strong></p>`
        : `<p class="small muted">${esc(t('Your results show here once Conroy has handled something for you.'))}</p>`}
      <a class="btn btn--ghost btn--sm" href="#run?view=friday">${icon('chart')}<span>${esc(t('This week’s results'))}</span></a>
    </section>`;
  } else if (rhythm === 'quarter' || rhythm === 'month') {
    const q = rhythm === 'quarter';
    card = `<a class="card card--interactive hm-run__rhythm" href="#run?focus=month" aria-labelledby="rh-h">
      <div class="hm-head"><p class="eyebrow eyebrow--gold">${esc(q ? t('Your quarter') : t('Month check'))}</p>${SP}</div>
      <span class="hm-run__h" id="rh-h">${esc(q ? t('Your quarter') : t('Month check'))}</span>
      <span class="small muted">${esc(q ? t('What changed since your starting points, and the next three hand-offs.') : t('The month-end checklist, the team’s wins and the ideas box, on one page.'))}</span></a>`;
  } else if (rhythm === 'monday') {
    card = `<a class="card card--interactive hm-run__rhythm" href="#run?view=week${sample ? '&run=1' : ''}" aria-labelledby="rh-h">
      <div class="hm-head"><p class="eyebrow eyebrow--gold">${esc(t('This week'))}</p>${SP}</div>
      <span class="hm-run__h" id="rh-h">${esc(t('Check my week'))}</span>
      <span class="small muted">${esc(sample ? t('Your sample week is ready to check.') : t('It takes a few minutes. Type or paste what you did last week.'))}</span></a>`;
  }
  return `<section class="hm-run${card ? ' hm-run--two' : ''}" aria-label="${esc(t('Run my business'))}" data-reveal>${run}${card}</section>`;
}
/** the Friday question's taps on Home (the same answer as on #run?view=friday) */
function wireRun(root, ctx) {
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-run-fri]'); if (!b) return;
    const box = b.closest('[data-fri-key]'); if (!box) return;
    store.set(box.dataset.friKey, b.dataset.runFri);
    box.querySelectorAll('[data-run-fri]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const r = box.querySelector('[data-fri-r]'); if (r) r.textContent = ctx.t(FRI_R[b.dataset.runFri]);
  }, { signal: ctx.signal });
}

function brainLinkHTML(ctx, biz) {
  let n = 0;
  try { n = brain.isOn() ? brain.count(biz.id) : 0; } catch (e) { n = 0; }
  if (!n) return '';
  return `<p class="hm-brainlink" data-reveal><a class="hm-brainlink__a" href="#brain">
    <span class="hm-brainlink__dot" aria-hidden="true"></span>
    <span>Conroy remembers <strong class="tnum">${n}</strong> ${n === 1 ? 'thing' : 'things'}${biz.sample ? ' (sample)' : ''}</span>${ctx.icon('chevron-right', { size: 18 })}</a></p>`;
}
function wireBrainLink() { /* a plain link; kept for symmetry (live count is refreshed on mc:brain) */ }

/** Rail arrows (computers) for a `.hm-made` section inside `host`. */
function wireRail(host, ctx) {
  const railEl = host.querySelector('.hm-rail');
  if (!railEl) return;
  const arrows = [...railEl.closest('.hm-made').querySelectorAll('.hm-made__arrow')];
  const syncArrows = () => {
    const max = railEl.scrollWidth - railEl.clientWidth - 2;
    if (arrows[0]) arrows[0].disabled = railEl.scrollLeft <= 2;
    if (arrows[1]) arrows[1].disabled = railEl.scrollLeft >= max;
  };
  arrows.forEach(a => a.addEventListener('click', () => {
    railEl.scrollBy({ left: Number(a.dataset.dir) * Math.max(260, railEl.clientWidth * .8), behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  }, { signal: ctx.signal }));
  railEl.addEventListener('scroll', syncArrows, { passive: true, signal: ctx.signal });
  syncArrows();
}

/** Fill a progress ring when it scrolls into view (at once under reduced motion). */
function fillRingWhenSeen(ringEl, pct, ctx) {
  if (!ringEl) return;
  if (ctx.reduceMotion || !('IntersectionObserver' in window)) { ringEl.style.setProperty('--v', pct); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); ringEl.style.setProperty('--v', pct); } }, { threshold: .4 });
  io.observe(ringEl); ctx.onCleanup(() => io.disconnect());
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
