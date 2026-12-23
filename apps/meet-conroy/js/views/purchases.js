// #purchases · things the person bought from other sellers (buyer side, item 140 + item 125). Owned by the store builder.
// Contract: docs/VIEW-CONTRACT.md. CSS: css/views/purchases.css (.v-purchases).
//
// The one orchestrated moment: the confirmed e-book arrives on its stage (rises, turns towards you, a gold glint sweeps
// across the cover) and its details stagger in. Then two behaviours:
//   - Download PDF: "Getting a secure link…" while the file is really made (the real app asks the server for a
//     short-lived signed link) → the shared Download sheet with the real file size → a real PDF of the sample e-book.
//     No artificial wait in front of it (CHANGES 0.2): the button shows progress only while real work runs.
//   - Check again (the purchase waiting for payment): answers at once ("Still waiting · checked 2:14pm") while a scan
//     sweeps the locked cover once as feedback. It NEVER unlocks here: files unlock only when the payment is confirmed
//     on the server (verified webhook, item 125), so the prototype has no Download button for it at all.
// Sample data (DEMO.purchases) belongs to the sample salon only. Any other business sees a warm starter state.
// Both pages end with "Selling? Open your Storefront" (→ #store, CHANGES 7).
// Also exported for the Storefront (#store): BOOKS (the sample e-books' words) and bookPDF() (a real 6 × 9 in PDF).
import { loadJsPDF, fetchBlob, blobToDataURL } from '../downloads.js';
import { dlButton, setDlState } from '../ui.js';
import { hasStorefront } from '../plans.js';
import { parseHex, hexToOklch, oklchToHex } from '../color.js';

export const meta = { title: 'Purchases' };

const COVER_JPG = 'assets/img/ebook-salon-pricing.jpg';

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc, t } = ctx;
  const sample = ctx.business.isSample(ctx.biz);
  const list = sample ? DEMO.purchases : [];
  const ready = list.filter(p => p.status === 'confirmed');
  const waiting = list.filter(p => p.status !== 'confirmed');
  const longDate = iso => data.fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const bought = iso => {   // "bought today", "bought 3 days ago", "bought on Wed 2 Dec 2026", in the app's language
    const r = data.relDay(iso);
    if (!/^(Today|Yesterday|\d+ days ago)$/.test(r)) return t('bought on {date}', { date: longDate(iso) });
    const tr = t(r);
    return t('bought {when}', { when: tr.charAt(0).toLocaleLowerCase() + tr.slice(1) });
  };
  const by = s => (s === 'Sample seller' ? t('by Sample seller') : t('by {seller}', { seller: s }));
  const limits = String(DEMO.downloadLimits || '[Owner to fill in: download limits per purchase]');

  root.innerHTML = `
  <div class="pu${sample ? '' : ' pu--starter'}">
    <div class="pu__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>

    <header class="pu-hero">
      <div class="pu-hero__eyes">
        <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>Purchases</span></p>
        ${sample ? '<span class="pill pill--caps">Sample</span>' : ''}
      </div>
      <h1 class="display pu-hero__title"><span class="mask"><span>You bought it.</span></span><span class="mask"><span class="gold">It's yours.</span></span></h1>
      <p class="lede pu-hero__lede">${sample ? 'Things you buy from other sellers live here. Download them again whenever you need them.'
        : 'When you buy a guide, a template or a course from another seller, it lands here, ready to download again whenever you need it.'}</p>
      ${sample ? `<ul class="pu-hero__stats" role="list">
        <li><span class="pill pill--success">${icon('check', { stroke: 2.6 })}<span class="tnum">${ready.length}</span> ready</span></li>
        ${waiting.length ? `<li><span class="pill pill--warn"><span class="pill__dot"></span><span class="tnum">${waiting.length}</span> waiting for payment</span></li>` : ''}
      </ul>` : ''}
    </header>

    ${ready.length ? `
    <section class="pu-sec" aria-labelledby="pu-ready-h">
      <h2 class="eyebrow pu-sec__h" id="pu-ready-h">Ready to download</h2>
      ${ready.map(bookCard).join('')}
    </section>` : ''}

    ${sample ? '' : starterCard()}

    <div class="pu-row">
    ${waiting.length ? `
    <section class="pu-sec" aria-labelledby="pu-wait-h">
      <h2 class="eyebrow pu-sec__h" id="pu-wait-h">Waiting for payment</h2>
      ${waiting.map(lockCard).join('')}
    </section>` : ''}

    <section class="pu-sec pu-how" aria-labelledby="pu-how-h">
      <h2 class="eyebrow pu-sec__h" id="pu-how-h">How downloads work</h2>
      <ul class="pu-how__list" role="list">
        <li><span class="icon-tile">${icon('lock')}</span><span><strong>Secure links</strong><span>Each download gets its own link. It expires a few minutes after you tap.</span></span></li>
        <li><span class="icon-tile">${icon('shield')}</span><span><strong>Paid means paid</strong><span>A file opens only when your payment is confirmed on our side.</span></span></li>
        <li><span class="icon-tile">${icon('refresh')}</span><span><strong>Download again</strong><span>Everything you bought stays here, so you can get it again later.</span></span></li>
        <li><span class="icon-tile">${icon('info')}</span><span><strong>Download limits</strong><span class="pu-owner">${esc(limits)}</span></span></li>
      </ul>
    </section>
    </div>

    ${hasStorefront(ctx.biz) ? `<a class="card card--interactive pu-sell" href="#store">
      <span class="icon-tile icon-tile--lg pu-sell__icon">${icon('store')}</span>
      <span class="pu-sell__text">
        <span class="pu-sell__h">Selling? Open your Storefront</span>
        <span class="pu-sell__sub"><span>Sell your own guides and files with a checkout page and payment links on Whop. The Meet Conroy fee is 3% of each sale.</span> <span>${esc(t("Whop's processing fee: {fee}.", { fee: data.WHOP_FEE_TEXT }))}</span> <span>${esc(t('Whop sets this fee and can change it.'))}</span></span>
      </span>
      ${icon('chevron-right', { cls: 'pu-sell__chev' })}
    </a>` : ''}
  </div>`;

  /* ---------------------------------------------------------------- card markup */
  function bookCard(p) {
    const c = p.cover || {};
    return `
      <article class="card card--raised pu-book" data-id="${esc(p.id)}" aria-labelledby="pu-${esc(p.id)}-t">
        <div class="pu-book__stage">
          <div class="pu-book__floor" aria-hidden="true"></div>
          <div class="pu-book__obj">
            <div class="pu-book__tilt">
              <span class="pu-book__pages" aria-hidden="true"></span>
              <div class="pu-book__cover">
                ${c.w480 ? `<img src="${esc(c.w480)}" srcset="${esc(c.w480)} 480w, ${esc(c.w960)} 960w" sizes="(min-width: 1024px) 300px, 56vw" width="480" height="720" alt="Cover of the sample e-book" decoding="async">` : ''}
                <span class="pu-book__spine" aria-hidden="true"></span>
                <span class="pu-book__glint" aria-hidden="true"></span>
              </div>
            </div>
          </div>
          <span class="sample-tag"><span class="pill pill--caps">Sample</span></span>
        </div>
        <div class="pu-book__body">
          <div class="pu-book__tags">
            <span class="pill pill--success">${icon('check-circle')}Payment confirmed</span>
            <span class="pill">${esc(p.kind)} · ${esc(p.format)}</span>
          </div>
          <div class="pu-book__head">
            <h3 class="pu-book__title" id="pu-${esc(p.id)}-t" translate="no">${esc(p.title)}</h3>
            <p class="pu-book__by">${esc(by(p.seller))}</p>
          </div>
          <dl class="pu-book__facts">
            <div><dt>Bought</dt><dd><time datetime="${esc(p.bought)}">${esc(data.fmtDate(p.bought, { day: 'numeric', month: 'short' }))}</time></dd></div>
            <div><dt>Paid</dt><dd class="tnum">${esc(data.usd(p.priceUSD))}</dd></div>
            <div><dt>File</dt><dd>${esc(p.format)}</dd></div>
          </dl>
          <div class="pu-book__act">
            ${dlButton({ label: `Download ${p.format}`, variant: 'gold', size: 'lg', block: true, attrs: `data-get="${esc(p.id)}"` })}
            <p class="pu-book__secure">${icon('lock')}<span>Secure link · expires a few minutes after you tap</span></p>
          </div>
        </div>
      </article>`;
  }

  function lockCard(p) {
    const words = p.title.toUpperCase().split(' ');
    return `
      <article class="card pu-lock" data-id="${esc(p.id)}" data-state="idle" aria-labelledby="pu-${esc(p.id)}-t">
        <div class="pu-lock__cover" aria-hidden="true">
          <span class="pu-lock__art" translate="no"><span class="pu-lock__kick">A sample e-book</span>${words.map((w, i) => `<span class="${i === words.length - 1 ? 'pu-lock__last' : ''}">${esc(w)}${i === words.length - 1 ? '.' : ''}</span>`).join('')}</span>
          <span class="pu-lock__frost"></span>
          <span class="pu-lock__scan"></span>
          <span class="pu-lock__badge">${icon('lock', { stroke: 2.2 })}</span>
        </div>
        <div class="pu-lock__head">
          <div class="pu-book__tags">
            <span class="pill pill--warn"><span class="pill__dot"></span>Waiting for payment</span>
            <span class="pill">${esc(p.kind)} · ${esc(p.format)}</span>
          </div>
          <h3 class="pu-book__title" id="pu-${esc(p.id)}-t" translate="no">${esc(p.title)}</h3>
          <p class="pu-book__by"><span>${esc(by(p.seller))}</span> · <span>${esc(bought(p.bought))}</span> · <span class="tnum">${esc(data.usd(p.priceUSD))}</span></p>
        </div>
        <p class="pu-lock__msg">Your file unlocks the moment your payment is confirmed. You don't need to do anything else.</p>
        <div class="pu-lock__row">
          <button class="btn btn--ghost pu-lock__check" type="button" data-check="${esc(p.id)}">${icon('refresh', { cls: 'pu-lock__spin' })}<span>Check again</span></button>
          <p class="pu-lock__status" role="status" aria-live="polite" data-status>Payment not confirmed yet.</p>
        </div>
        <div class="pu-lock__whywrap">
          <button class="pu-lock__why" type="button" aria-expanded="false" aria-controls="pu-why-${esc(p.id)}">${icon('info')}<span>Why is it locked?</span>${icon('chevron-down', { cls: 'pu-lock__chev' })}</button>
          <p class="pu-lock__whytext" id="pu-why-${esc(p.id)}" hidden>A file opens only after the payment service tells our server the money went through. A "payment worked" screen can't unlock it on its own. That keeps your money and the seller's file safe.</p>
        </div>
      </article>`;
  }

  /* starter: an empty shelf that still feels like a place (a soft book outline waiting on its stage) */
  function starterCard() {
    return `
    <section class="card card--raised pu-empty" aria-labelledby="pu-empty-h">
      <div class="pu-empty__stage" aria-hidden="true">
        <span class="pu-empty__book"><span class="pu-empty__line"></span><span class="pu-empty__line pu-empty__line--s"></span>${icon('bag', { stroke: 1.6 })}</span>
        <span class="pu-empty__floor"></span>
      </div>
      <div class="pu-empty__text">
        <p class="eyebrow eyebrow--gold">Your shelf</p>
        <h2 class="display display--h3" id="pu-empty-h">Nothing bought <span class="gold">yet.</span></h2>
        <p class="muted">${t('Anything you buy for {name} shows up here with its own Download button, the moment the payment is confirmed.', { name: `<span translate="no">${esc(ctx.biz.name)}</span>` })}</p>
      </div>
    </section>`;
  }

  /* ---------------------------------------------------------------- the one orchestrated moment: the book arrives */
  const pu = root.querySelector('.pu');
  fitTitle(root.querySelector('.pu-hero__title'));
  await ctx.launch;
  if (!root.isConnected) return;
  if (ctx.reduceMotion) pu.classList.add('is-in', 'is-settled');
  else {
    requestAnimationFrame(() => requestAnimationFrame(() => pu.classList.add('is-in')));
    const tm = setTimeout(() => pu.classList.add('is-settled'), 2300);
    ctx.onCleanup(() => clearTimeout(tm));
  }

  /* ---------------------------------------------------------------- tilt (pointer on computers; idle drift is CSS) */
  const fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  root.querySelectorAll('.pu-book__stage').forEach(stage => {
    if (ctx.reduceMotion || !fine) return;
    const obj = stage.querySelector('.pu-book__tilt');
    let raf = 0, tx = 0, ty = 0;
    const apply = () => { raf = 0; obj.style.setProperty('--rx', `${(-ty * 9).toFixed(2)}deg`); obj.style.setProperty('--ry', `${(tx * 14).toFixed(2)}deg`); };
    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - .5; ty = (e.clientY - r.top) / r.height - .5;
      stage.classList.add('is-tilting');
      if (!raf) raf = requestAnimationFrame(apply);
    }, { signal: ctx.signal });
    stage.addEventListener('pointerleave', () => { tx = ty = 0; stage.classList.remove('is-tilting'); if (!raf) raf = requestAnimationFrame(apply); }, { signal: ctx.signal });
    ctx.onCleanup(() => cancelAnimationFrame(raf));
  });

  /* ---------------------------------------------------------------- Download (confirmed purchases only) */
  const made = new Map();                                   // id → Promise<Blob>: one real PDF per visit
  const getPDF = p => {
    if (!made.has(p.id)) {
      made.set(p.id, bookPDF(BOOKS.playbook, {
        title: p.title, by: p.seller, coverJPG: p.cover ? (p.cover.jpg || COVER_JPG) : '',
        footer: `${p.title} · Sample e-book · Bought by ${DEMO.business.name} (sample)`,
        note: `Sample e-book for the Meet Conroy demo. The seller and the book are made up. Bought on ${data.fmtDate(p.bought, { day: 'numeric', month: 'long', year: 'numeric' })} for ${data.usd(p.priceUSD)} (sample).`,
      }).catch(e => { made.delete(p.id); throw e; }));
    }
    return made.get(p.id);
  };
  root.querySelectorAll('[data-get]').forEach(btn => {
    const p = ready.find(x => x.id === btn.dataset.get); if (!p) return;
    const warm = () => { getPDF(p).catch(() => {}); };
    btn.addEventListener('pointerenter', warm, { once: true, signal: ctx.signal });
    btn.addEventListener('focus', warm, { once: true, signal: ctx.signal });
    btn.addEventListener('click', async () => {
      if (btn.dataset.state === 'preparing') return;
      // real work only: the PDF is made (or already made) while the button says so; no timer in front of it
      setDlState(btn, 'preparing', { label: 'Getting a secure link…', progress: .3 });
      ui.announce(t('Getting a secure link'));
      let blob;
      try { blob = await getPDF(p); }
      catch (e) {
        console.error(e); setDlState(btn, 'idle', { label: `Download ${p.format}` });
        ui.toast(t("Couldn't get your file. Check your connection and try again."), { tone: 'warn', icon: 'alert' });
        return;
      }
      if (!root.isConnected) return;
      setDlState(btn, 'idle', { label: `Download ${p.format}` });
      const { saved } = await ui.openDownloadSheet({
        title: p.title,
        subtitle: `${p.kind} by ${p.seller} · Sample`,
        thumb: p.cover ? { src: p.cover.w480, alt: 'Cover of the sample e-book' } : { icon: 'pdf' },
        formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', sizeHint: blob.size, make: () => blob, filename: 'salon-pricing-playbook-sample.pdf' }],
        note: 'Secure link ready. It expires a few minutes after you tap.',
      });
      if (saved && btn.isConnected) setDlState(btn, 'settled', { label: 'Saved · Download again' });
    }, { signal: ctx.signal });
  });

  /* ---------------------------------------------------------------- Check again (never unlocks on the device) */
  // The prototype has no payment server to ask, so the answer is immediate (no pretend wait, CHANGES 0.2). The scan
  // sweeps the locked cover once as feedback; the result is already on screen while it runs.
  root.querySelectorAll('[data-check]').forEach(btn => {
    const card = btn.closest('.pu-lock'), status = card.querySelector('[data-status]');
    let n = 0;
    btn.addEventListener('click', () => {
      n += 1;
      const time = data.timeIn(data.jaParts().time);
      card.classList.remove('is-checked', 'is-scanning'); void card.offsetWidth;
      card.classList.add('is-checked', 'is-scanning');
      status.textContent = n > 2 ? t('Still waiting · checked {time}. Some payments take a little while.', { time })
        : t("Still waiting · checked {time}. I'll unlock it as soon as it's confirmed.", { time });
    }, { signal: ctx.signal });
    card.querySelector('.pu-lock__scan')?.addEventListener('animationend', () => card.classList.remove('is-scanning'), { signal: ctx.signal });
  });

  root.querySelectorAll('.pu-lock__why').forEach(b => {
    const panel = root.querySelector('#' + b.getAttribute('aria-controls'));
    b.addEventListener('click', () => { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', open); panel.hidden = !open; }, { signal: ctx.signal });
  });
}

/** Size a caps display title so its longest line fills (never overflows) its container: sets --em (line width in em). */
export function fitTitle(h) {
  if (!h) return;
  const lines = [...h.querySelectorAll('.mask > span')].map(s => s.textContent.trim());
  const run = () => {
    const cs = getComputedStyle(h), cv = document.createElement('canvas').getContext('2d');
    cv.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const track = (parseFloat(cs.letterSpacing) || 0) / (parseFloat(cs.fontSize) || 1);
    const em = Math.max(...lines.map(s => cv.measureText(s.toUpperCase()).width / 100 + track * s.length));
    if (em > 1) h.style.setProperty('--em', (em * 1.03).toFixed(3));
  };
  run();
  document.fonts?.load('800 40px Cinzel').then(run).catch(() => {});
}

/* ================================================================== the sample e-books (words)
   SAMPLE books for the demo: plain, general advice; no statistics, no invented facts. Used by Purchases (the bought
   copy) and by the Storefront (the seller's own file, "Sellers can always download their own files"). */
export const BOOKS = {
  playbook: {
    kicker: 'A practical guide', promise: 'Set prices that pay you properly, and say them with confidence.',
    chapters: [
      { title: 'Know your floor', intro: 'Before you pick a price, know the lowest price that still pays you. That is your floor.', parts: [
        { p: 'Add up what one appointment really costs you:', bold: true },
        { list: ['The products you use on the client.', 'A share of your rent, light and water for the time the chair is busy.', 'Your own time. Pay yourself for every hour, not just the hours you like.', 'Anything you buy for the service, like gloves or towels.'] },
        { p: 'The total is your floor. Never price below it, even for friends. A discount below your floor is money out of your pocket.' }] },
      { title: 'Price the result', intro: 'People pay for how they look and feel when they leave, not for the minutes you spent.', parts: [
        { list: ['Name your services by the result: "Silk Press" says more than "Blow-dry, 90 minutes".', 'Group small extras into one clear price, so nobody has to do sums.', 'Check what similar salons near you charge, then decide where you want to sit.', 'If you are often fully booked, that is a sign your price can go up.'] }] },
      { title: 'Say it with confidence', intro: 'A price you are shy about feels like a price you are not sure of.', parts: [
        { list: ['Put the price in your posts. People who ask "how much?" and wait for an answer often go quiet.', 'Pin a simple price list where clients look first.', 'Say the price, then stop talking. You do not have to explain it.', 'When you raise prices, tell your regulars two weeks ahead and thank them for coming.'] }] },
    ],
    worksheet: { title: 'Your price worksheet', intro: 'Fill this in for each service. Do it once, then check it every few months.',
      cols: ['Service', 'Time', 'Cost to you', 'Your price'], widths: [.4, .16, .22, .22], rows: 9,
      tip: 'Tip: keep this page with your price list. When your costs go up, your floor goes up too.' },
  },
  aftercare: {
    kicker: 'A practical guide', promise: 'Keep a silk press sleek for longer, with simple routines for home.',
    chapters: [
      { title: 'The first night', intro: 'Your press is freshest now. A few small habits keep it that way.', parts: [
        { list: ['Wrap your hair, or pin it up in loose curls, before bed.', 'Sleep on a satin or silk pillowcase, or wear a satin bonnet.', 'Go easy on oils. A little goes a long way.', 'Keep your hands out of it. Less touching means less frizz.'] }] },
      { title: 'Rain, sweat and heat', intro: 'Moisture is what turns a press back. Plan for it.', parts: [
        { list: ['Keep an umbrella or a scarf with you when the clouds come.', 'Before a workout, tie your hair up and wear a headband.', 'If it gets damp, wrap it while it dries instead of brushing it out.', 'Ask your stylist which anti-humidity product suits your hair.'] }] },
      { title: 'Wash day and touch-ups', intro: 'When it is time, be gentle. Your hair will thank you.', parts: [
        { list: ['Ask your stylist how long to go between washes for your hair.', 'Use a gentle shampoo and a moisturising conditioner.', 'Always use a heat protectant before flat ironing at home.', 'Keep the iron at a moderate heat. More heat is not better.', 'Book your next press before this one is gone.'] }] },
    ],
    worksheet: { title: 'Your hair diary', intro: 'Note what you did and how your hair looked. Bring it to your next appointment.',
      cols: ['Date', 'What I did', 'How it looked', 'Notes'], widths: [.18, .32, .26, .24], rows: 9,
      tip: 'Tip: a photo each week helps you and your stylist see what works.' },
  },
  pricelist: {
    kicker: 'Templates', promise: 'A clean price list and booking cards you can fill in, print or share.',
    chapters: [
      { title: 'How to use these pages', intro: 'Two pages: your price list and a booking card. Fill them in once, update them when prices change.', parts: [
        { list: ['Print them, or fill them in on your phone and share a picture.', 'Name each service by its result: "Silk Press", not "Blow-dry and flat iron".', 'Put every price in, so nobody has to ask.', 'Add how long each service takes, so clients can plan their day.'] }] },
      { title: 'Booking card', intro: 'Hand one to each client, or send a picture of it after they book.', table: { cols: ['Name', 'Service', 'Date', 'Time'], widths: [.3, .3, .2, .2], rows: 8 } },
    ],
    worksheet: { title: 'Your price list', intro: 'One service per line. Keep it short and clear.',
      cols: ['Service', 'Time', 'Price', 'Notes'], widths: [.38, .16, .18, .28], rows: 12,
      tip: 'Tip: pin this where clients look first, like your WhatsApp status or your front door.' },
  },
};

const rgb = hex => parseHex(hex) || [13, 36, 38];
/** The deep and light tones of an accent colour (for headings, bands and the drawn cover). */
function tones(accent) {
  const o = hexToOklch(accent || '#2F7D6D');
  return { deep: oklchToHex({ l: 0.24, c: Math.min(0.07, Math.max(o.c, 0.02) * 0.6), h: o.h }), mid: oklchToHex({ l: 0.42, c: Math.min(0.12, o.c), h: o.h }) };
}

/**
 * A real 6 × 9 in (432 × 648 pt) PDF of a book, like a printed paperback: the full-bleed cover (a picture, or a drawn
 * Studio-style cover in the accent colour), a title page, short chapters and a fill-in worksheet.
 * bookPDF(BOOKS.playbook, { title, by, coverJPG, accent, kind, footer, note }) → Promise<Blob>
 */
export async function bookPDF(book, { title = 'Sample e-book', by = '', coverJPG = '', accent = '', kind = '', footer = '', note = '' } = {}) {
  const [jsPDF, coverURL] = await Promise.all([
    loadJsPDF(),
    coverJPG ? fetchBlob(coverJPG).then(blobToDataURL).catch(() => '') : Promise.resolve(''),
  ]);
  const doc = new jsPDF({ unit: 'pt', format: [432, 648], compress: true });
  const W = 432, H = 648, M = 54, CW = W - M * 2;
  const tone = tones(accent || '#0D2426');
  const DEEP = accent ? rgb(tone.deep) : [13, 36, 38], GOLD = [168, 122, 58], LIGHT_GOLD = [243, 213, 140], INK = [24, 26, 30], MUTED = [92, 96, 104], LINE = [222, 214, 198];
  doc.setProperties({ title, subject: 'Sample e-book (Meet Conroy demo)', author: by, creator: 'Meet Conroy' });

  // 1 · cover
  if (coverURL) doc.addImage(coverURL, 'JPEG', 0, 0, W, H);
  else {
    doc.setFillColor(...DEEP); doc.rect(0, 0, W, H, 'F');
    const mid = rgb(tone.mid);
    for (let i = 0; i < 14; i++) {                       // a soft light from the top (concentric, fading)
      const a = (14 - i) / 14;
      doc.setFillColor(Math.round(DEEP[0] + (mid[0] - DEEP[0]) * a * .55), Math.round(DEEP[1] + (mid[1] - DEEP[1]) * a * .55), Math.round(DEEP[2] + (mid[2] - DEEP[2]) * a * .55));
      doc.circle(W / 2, H * .2, 40 + i * 22, 'F');
    }
    doc.setDrawColor(...LIGHT_GOLD); doc.setLineWidth(.6); doc.rect(22, 22, W - 44, H - 44, 'S');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...LIGHT_GOLD);
    doc.text((kind || book.kicker).toUpperCase(), W / 2, 92, { align: 'center', charSpace: 3 });
    doc.setFont('times', 'bold'); doc.setFontSize(34); doc.setTextColor(245, 243, 238);
    const lines = doc.splitTextToSize(title.toUpperCase() + '.', CW - 20);
    let cy = H * .5 - (lines.length * 38) / 2;
    lines.forEach(l => { doc.text(l, W / 2, cy, { align: 'center' }); cy += 38; });
    doc.setDrawColor(...LIGHT_GOLD); doc.setLineWidth(1.4); doc.line(W / 2 - 26, cy + 4, W / 2 + 26, cy + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(225, 222, 214);
    doc.splitTextToSize(book.promise, CW - 40).forEach((l, i) => doc.text(l, W / 2, cy + 30 + i * 15, { align: 'center' }));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...LIGHT_GOLD);
    doc.text((by || 'Sample seller').toUpperCase(), W / 2, H - 70, { align: 'center', charSpace: 2.2 });
  }

  let y = 0, page = 1;
  const foot = () => {
    doc.setDrawColor(...LINE); doc.setLineWidth(.5); doc.line(M, H - 40, W - M, H - 40);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text(doc.splitTextToSize(footer || `${title} · Sample e-book`, CW - 30)[0], M, H - 26);
    doc.text(String(page), W - M, H - 26, { align: 'right' });
  };
  const newPage = () => { doc.addPage([W, H]); page += 1; y = M + 6; foot(); };
  const room = h => { if (y + h > H - 58) newPage(); };
  const text = (s, { size = 10.5, font = 'helvetica', style = 'normal', color = INK, lh = 1.5, gap = 8, indent = 0 } = {}) => {
    doc.setFont(font, style); doc.setFontSize(size); doc.setTextColor(...color);
    doc.splitTextToSize(String(s), CW - indent).forEach(l => { room(size * lh); doc.text(l, M + indent, y + size); y += size * lh; });
    y += gap;
  };
  const bullets = items => items.forEach(s => {
    room(16); doc.setFillColor(...GOLD); doc.circle(M + 4, y + 6.6, 1.8, 'F');
    text(s, { indent: 14, gap: 4 });
  });
  const chapter = (n, ttl, intro) => {
    newPage();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GOLD); doc.text(`CHAPTER ${n}`, M, y + 8, { charSpace: 2.4 }); y += 22;
    text(ttl.toUpperCase(), { font: 'times', style: 'bold', size: 21, lh: 1.15, gap: 6, color: DEEP });
    doc.setDrawColor(...GOLD); doc.setLineWidth(1.2); doc.line(M, y, M + 44, y); y += 18;
    if (intro) text(intro, { size: 11.5, color: MUTED, gap: 12 });
  };
  const grid = ({ cols, widths, rows }) => {
    const cw = widths.map(f => CW * f);
    const xs = cw.map((_, i) => M + cw.slice(0, i).reduce((a, b) => a + b, 0));
    room(30);
    doc.setFillColor(...DEEP); doc.rect(M, y, CW, 22, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...LIGHT_GOLD);
    cols.forEach((c, i) => doc.text(c.toUpperCase(), xs[i] + 8, y + 14, { charSpace: 1 }));
    y += 22;
    doc.setDrawColor(...LINE); doc.setLineWidth(.6);
    for (let r = 0; r < rows; r++) { room(26); doc.rect(M, y, CW, 26, 'S'); xs.slice(1).forEach(x => doc.line(x, y, x, y + 26)); y += 26; }
    y += 18;
  };

  // 2 · title page
  newPage();
  y = 150;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GOLD); doc.text(book.kicker.toUpperCase(), W / 2, y, { align: 'center', charSpace: 3 }); y += 30;
  doc.setFont('times', 'bold'); doc.setFontSize(30); doc.setTextColor(...DEEP);
  doc.splitTextToSize(title.toUpperCase() + '.', CW).forEach(l => { doc.text(l, W / 2, y, { align: 'center' }); y += 34; });
  doc.setDrawColor(...GOLD); doc.setLineWidth(1.2); doc.line(W / 2 - 24, y, W / 2 + 24, y); y += 30;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11.5); doc.setTextColor(...MUTED);
  doc.splitTextToSize(book.promise, CW - 30).forEach(l => { doc.text(l, W / 2, y, { align: 'center' }); y += 17; });
  y += 26; doc.setFontSize(10); doc.setTextColor(...INK); doc.text(`by ${by || 'Sample seller'}`, W / 2, y, { align: 'center' });
  y = H - 150;
  doc.setFillColor(246, 241, 230); doc.setDrawColor(...LINE); doc.roundedRect(M, y, CW, 62, 6, 6, 'FD');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUTED);
  doc.splitTextToSize(note || 'Sample e-book for the Meet Conroy demo.', CW - 28).slice(0, 4).forEach((l, i) => doc.text(l, M + 14, y + 20 + i * 12));

  // 3 · chapters
  book.chapters.forEach((c, i) => {
    chapter(i + 1, c.title, c.intro);
    (c.parts || []).forEach(part => (part.list ? bullets(part.list) : text(part.p, { style: part.bold ? 'bold' : 'normal' })));
    if (c.table) grid(c.table);
  });

  // 4 · worksheet
  const w = book.worksheet;
  if (w) {
    chapter(book.chapters.length + 1, w.title, w.intro);
    grid(w);
    if (w.tip) text(w.tip, { size: 9.5, color: MUTED });
  }
  return doc.output('blob');
}
