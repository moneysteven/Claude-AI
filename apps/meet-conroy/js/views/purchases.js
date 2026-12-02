// #purchases · things Tasha bought from other sellers (buyer side, item 140 + item 125). Owned by the Purchases builder.
// Contract: docs/VIEW-CONTRACT.md. CSS: css/views/purchases.css (.v-purchases).
//
// The one orchestrated moment: the confirmed e-book arrives on its stage (rises, turns towards you, a gold glint sweeps
// across the cover) and its details stagger in. Then two behaviours:
//   - Download PDF: "Getting a secure link…" (the real app asks the server for a short-lived signed link) → the shared
//     Download sheet with the real file size → a real PDF of the sample e-book (cover page + chapters, made with jsPDF).
//   - Check again (the purchase waiting for payment): a scan sweeps the locked cover, then "Still waiting". It NEVER
//     unlocks here: files unlock only when the payment is confirmed on the server (verified webhook, item 125), so the
//     prototype has no Download button for it at all.
// Everything is SAMPLE data: a sample seller's e-books bought by the demo salon.
import { loadJsPDF, fetchBlob, blobToDataURL, slug } from '../downloads.js';
import { dlButton, setDlState } from '../ui.js';

export const meta = { title: 'Purchases' };

const COVER_JPG = 'assets/img/ebook-salon-pricing.jpg';

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const ready = DEMO.purchases.filter(p => p.status === 'confirmed');
  const waiting = DEMO.purchases.filter(p => p.status !== 'confirmed');
  const longDate = iso => data.fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const when = iso => { const r = data.relDay(iso); return /^(Today|Yesterday|\d)/.test(r) ? r.toLowerCase() : `on ${longDate(iso)}`; };
  const limits = String(DEMO.downloadLimits || '[Owner to fill in: download limits per purchase]');

  root.innerHTML = `
  <div class="pu">
    <div class="pu__glow" aria-hidden="true"><div class="ambient ambient--gold"></div></div>

    <header class="pu-hero">
      <div class="pu-hero__eyes">
        <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>Purchases</span></p>
        <span class="pill pill--caps">Sample</span>
      </div>
      <h1 class="display pu-hero__title"><span class="mask"><span>You bought it.</span></span><span class="mask"><span class="gold">It's yours.</span></span></h1>
      <p class="lede pu-hero__lede">Things you buy from other sellers live here. Download them again whenever you need them.</p>
      <ul class="pu-hero__stats" role="list">
        <li><span class="pill pill--success">${icon('check', { stroke: 2.6 })}<span class="tnum">${ready.length}</span> ready</span></li>
        ${waiting.length ? `<li><span class="pill pill--warn"><span class="pill__dot"></span><span class="tnum">${waiting.length}</span> waiting for payment</span></li>` : ''}
      </ul>
    </header>

    ${ready.length ? `
    <section class="pu-sec" aria-labelledby="pu-ready-h">
      <h2 class="eyebrow pu-sec__h" id="pu-ready-h">Ready to download</h2>
      ${ready.map(bookCard).join('')}
    </section>` : ''}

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
                ${c.w480 ? `<img src="${esc(c.w480)}" srcset="${esc(c.w480)} 480w, ${esc(c.w960)} 960w" sizes="(min-width: 1024px) 300px, 56vw" width="480" height="720" alt="Cover of ${esc(p.title)}, a sample e-book" decoding="async">` : ''}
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
            <h3 class="pu-book__title" id="pu-${esc(p.id)}-t">${esc(p.title)}</h3>
            <p class="pu-book__by">by ${esc(p.seller)}</p>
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
          <span class="pu-lock__art"><span class="pu-lock__kick">A sample e-book</span>${words.map((w, i) => `<span class="${i === words.length - 1 ? 'pu-lock__last' : ''}">${esc(w)}${i === words.length - 1 ? '.' : ''}</span>`).join('')}</span>
          <span class="pu-lock__frost"></span>
          <span class="pu-lock__scan"></span>
          <span class="pu-lock__badge">${icon('lock', { stroke: 2.2 })}</span>
        </div>
        <div class="pu-lock__head">
          <div class="pu-book__tags">
            <span class="pill pill--warn"><span class="pill__dot"></span>Waiting for payment</span>
            <span class="pill">${esc(p.kind)} · ${esc(p.format)}</span>
          </div>
          <h3 class="pu-book__title" id="pu-${esc(p.id)}-t">${esc(p.title)}</h3>
          <p class="pu-book__by">by ${esc(p.seller)} · bought ${esc(when(p.bought))} · <span class="tnum">${esc(data.usd(p.priceUSD))}</span></p>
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

  /* ---------------------------------------------------------------- the one orchestrated moment: the book arrives */
  const pu = root.querySelector('.pu');
  fitTitle(root.querySelector('.pu-hero__title'));
  await ctx.launch;
  if (!root.isConnected) return;
  if (ctx.reduceMotion) pu.classList.add('is-in', 'is-settled');
  else {
    requestAnimationFrame(() => requestAnimationFrame(() => pu.classList.add('is-in')));
    const t = setTimeout(() => pu.classList.add('is-settled'), 2300);
    ctx.onCleanup(() => clearTimeout(t));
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
  const getPDF = p => { if (!made.has(p.id)) made.set(p.id, ebookPDF(p, DEMO, data).catch(e => { made.delete(p.id); throw e; })); return made.get(p.id); };
  root.querySelectorAll('[data-get]').forEach(btn => {
    const p = ready.find(x => x.id === btn.dataset.get); if (!p) return;
    const warm = () => { getPDF(p).catch(() => {}); };
    btn.addEventListener('pointerenter', warm, { once: true, signal: ctx.signal });
    btn.addEventListener('focus', warm, { once: true, signal: ctx.signal });
    btn.addEventListener('click', async () => {
      if (btn.dataset.state === 'preparing') return;
      setDlState(btn, 'preparing', { label: 'Getting a secure link…', progress: .3 });
      ui.announce('Getting a secure link');
      let blob;
      try { [blob] = await Promise.all([getPDF(p), ui.wait(ctx.reduceMotion ? 0 : 650)]); }
      catch (e) {
        console.error(e); setDlState(btn, 'idle', { label: `Download ${p.format}` });
        ui.toast("Couldn't get your file. Check your connection and try again.", { tone: 'warn', icon: 'alert' });
        return;
      }
      if (!root.isConnected) return;
      setDlState(btn, 'idle', { label: `Download ${p.format}` });
      const { saved } = await ui.openDownloadSheet({
        title: p.title,
        subtitle: `${p.kind} by ${p.seller} · Sample`,
        thumb: p.cover ? { src: p.cover.w480, alt: `Cover of ${p.title}` } : { icon: 'pdf' },
        formats: [{ id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', sizeHint: blob.size, make: () => blob, filename: `${slug(p.title)}.pdf` }],
        note: 'Secure link ready. It expires a few minutes after you tap.',
      });
      if (saved && btn.isConnected) setDlState(btn, 'settled', { label: 'Saved · Download again' });
    }, { signal: ctx.signal });
  });

  /* ---------------------------------------------------------------- Check again (never unlocks on the device) */
  root.querySelectorAll('[data-check]').forEach(btn => {
    const card = btn.closest('.pu-lock'), status = card.querySelector('[data-status]'), label = btn.querySelector('span');
    let busy = false, timer = 0, n = 0;
    ctx.onCleanup(() => clearTimeout(timer));
    btn.addEventListener('click', () => {
      if (busy) return; busy = true; n += 1;
      card.dataset.state = 'checking';
      btn.setAttribute('aria-busy', 'true');
      label.textContent = 'Checking…';
      status.textContent = 'Asking the payment service…';
      // restart the CSS sweep even on repeat taps
      card.classList.remove('is-checked'); void card.offsetWidth;
      timer = setTimeout(() => {
        busy = false;
        const t = data.fmtTime(data.jaParts().time);
        card.dataset.state = 'idle'; card.classList.add('is-checked');
        btn.removeAttribute('aria-busy');
        label.textContent = 'Check again';
        status.textContent = n > 2 ? `Still waiting · checked ${t}. Some payments take a little while.` : `Still waiting · checked ${t}. I'll unlock it as soon as it's confirmed.`;
      }, ctx.reduceMotion ? 500 : 1700);
    }, { signal: ctx.signal });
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
    const em = Math.max(...lines.map(t => cv.measureText(t.toUpperCase()).width / 100 + track * t.length));
    if (em > 1) h.style.setProperty('--em', (em * 1.03).toFixed(3));
  };
  run();
  document.fonts?.load('800 40px Cinzel').then(run).catch(() => {});
}

/* ================================================================== the sample e-book as a real PDF
   6 × 9 in (432 × 648 pt), like a printed paperback: the full-bleed cover, a title page, three short chapters and a
   price worksheet. It's a SAMPLE seller's book for the demo: plain, general advice; no statistics, no invented facts. */
async function ebookPDF(p, DEMO, data) {
  const [jsPDF, coverURL] = await Promise.all([
    loadJsPDF(),
    p.cover ? fetchBlob(p.cover.jpg || COVER_JPG).then(blobToDataURL).catch(() => '') : Promise.resolve(''),
  ]);
  const doc = new jsPDF({ unit: 'pt', format: [432, 648], compress: true });
  const W = 432, H = 648, M = 54, CW = W - M * 2;
  const TEAL = [13, 36, 38], GOLD = [168, 122, 58], INK = [24, 26, 30], MUTED = [92, 96, 104], LINE = [222, 214, 198];
  doc.setProperties({ title: p.title, subject: 'Sample e-book (Meet Conroy demo)', author: p.seller, creator: 'Meet Conroy' });

  // 1 · cover
  if (coverURL) doc.addImage(coverURL, 'JPEG', 0, 0, W, H);
  else { doc.setFillColor(...TEAL); doc.rect(0, 0, W, H, 'F'); doc.setTextColor(243, 213, 140); doc.setFont('times', 'bold'); doc.setFontSize(30); doc.text(p.title.toUpperCase(), W / 2, H / 2, { align: 'center', maxWidth: CW }); }

  let y = 0, page = 1;
  const foot = () => {
    doc.setDrawColor(...LINE); doc.setLineWidth(.5); doc.line(M, H - 40, W - M, H - 40);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text(`${p.title} · Sample e-book · Bought by ${DEMO.business.name} (sample)`, M, H - 26);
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
  const chapter = (n, title, intro) => {
    newPage();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GOLD); doc.text(`CHAPTER ${n}`, M, y + 8, { charSpace: 2.4 }); y += 22;
    text(title.toUpperCase(), { font: 'times', style: 'bold', size: 21, lh: 1.15, gap: 6, color: TEAL });
    doc.setDrawColor(...GOLD); doc.setLineWidth(1.2); doc.line(M, y, M + 44, y); y += 18;
    if (intro) text(intro, { size: 11.5, color: MUTED, gap: 12 });
  };

  // 2 · title page
  newPage();
  y = 150;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...GOLD); doc.text('A PRACTICAL GUIDE', W / 2, y, { align: 'center', charSpace: 3 }); y += 30;
  doc.setFont('times', 'bold'); doc.setFontSize(30); doc.setTextColor(...TEAL);
  doc.splitTextToSize(p.title.toUpperCase() + '.', CW).forEach(l => { doc.text(l, W / 2, y, { align: 'center' }); y += 34; });
  doc.setDrawColor(...GOLD); doc.setLineWidth(1.2); doc.line(W / 2 - 24, y, W / 2 + 24, y); y += 30;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11.5); doc.setTextColor(...MUTED);
  doc.splitTextToSize('Set prices that pay you properly, and say them with confidence.', CW - 30).forEach(l => { doc.text(l, W / 2, y, { align: 'center' }); y += 17; });
  y += 26; doc.setFontSize(10); doc.setTextColor(...INK); doc.text(`by ${p.seller}`, W / 2, y, { align: 'center' });
  y = H - 150;
  doc.setFillColor(246, 241, 230); doc.setDrawColor(...LINE); doc.roundedRect(M, y, CW, 62, 6, 6, 'FD');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUTED);
  doc.splitTextToSize(`Sample e-book for the Meet Conroy demo. The seller and the book are made up. Bought on ${data.fmtDate(p.bought, { day: 'numeric', month: 'long', year: 'numeric' })} for ${data.usd(p.priceUSD)} (sample).`, CW - 28)
    .forEach((l, i) => doc.text(l, M + 14, y + 20 + i * 12));

  // 3 · chapters (general, sample advice)
  chapter(1, 'Know your floor', 'Before you pick a price, know the lowest price that still pays you. That is your floor.');
  text('Add up what one appointment really costs you:', { style: 'bold' });
  bullets(['The products you use on the client.', 'A share of your rent, light and water for the time the chair is busy.', 'Your own time. Pay yourself for every hour, not just the hours you like.', 'Anything you buy for the service, like gloves or towels.']);
  text('The total is your floor. Never price below it, even for friends. A discount below your floor is money out of your pocket.');
  chapter(2, 'Price the result', 'People pay for how they look and feel when they leave, not for the minutes you spent.');
  bullets(['Name your services by the result: "Silk Press" says more than "Blow-dry, 90 minutes".', 'Group small extras into one clear price, so nobody has to do sums.', 'Check what similar salons near you charge, then decide where you want to sit.', 'If you are often fully booked, that is a sign your price can go up.']);
  chapter(3, 'Say it with confidence', 'A price you are shy about feels like a price you are not sure of.');
  bullets(['Put the price in your posts. People who ask "how much?" and wait for an answer often go quiet.', 'Pin a simple price list where clients look first.', 'Say the price, then stop talking. You do not have to explain it.', 'When you raise prices, tell your regulars two weeks ahead and thank them for coming.']);

  // 4 · worksheet
  chapter(4, 'Your price worksheet', 'Fill this in for each service. Do it once, then check it every few months.');
  const cols = ['Service', 'Time', 'Cost to you', 'Your price'], cw = [CW * .4, CW * .16, CW * .22, CW * .22];
  const xs = cw.map((_, i) => M + cw.slice(0, i).reduce((a, b) => a + b, 0));
  room(30);
  doc.setFillColor(...TEAL); doc.rect(M, y, CW, 22, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(243, 213, 140);
  cols.forEach((c, i) => doc.text(c.toUpperCase(), xs[i] + 8, y + 14, { charSpace: 1 }));
  y += 22;
  doc.setDrawColor(...LINE); doc.setLineWidth(.6);
  for (let r = 0; r < 9; r++) { room(26); doc.rect(M, y, CW, 26, 'S'); xs.slice(1).forEach(x => doc.line(x, y, x, y + 26)); y += 26; }
  y += 18;
  text('Tip: keep this page with your price list. When your costs go up, your floor goes up too.', { size: 9.5, color: MUTED });

  return doc.output('blob');
}
