// #account · profile, Night/Day theme, Download all my data, Privacy, Delete my account, About. Owned by the Account builder.
// Contract: docs/VIEW-CONTRACT.md. CSS: css/views/account.css (.v-account; sheets use .acc-sheet).
//
// The one orchestrated moment: About. When it scrolls in, the full logo wakes (the brain glows), the giant MEETCONROY
// wordmark rises out of the band's edge with a metallic glint, and the Steven Scale Solutions credit settles in.
// Theme: Night/Day tiles (a radio group); switching wipes the new theme in as a circle from the tile you tapped
// (View Transitions, plain swap under reduced motion). It persists through ui.setTheme (body.day + mc-theme).
// Delete my account: a calm, in-page confirmation (never alert/confirm). It's a demo, so nothing is deleted.
import { fitTitle } from './purchases.js';

export const meta = { title: 'Account' };

const CREDIT_URL = 'https://stevenscalesolutions.com';

export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const A = DEMO.account, B = DEMO.business;
  const readyN = DEMO.purchases.filter(p => p.status === 'confirmed').length, waitN = DEMO.purchases.length - readyN;
  const since = data.fmtDate(A.since, { day: 'numeric', month: 'short', year: 'numeric' });
  // the business type picked in Welcome step 2 (ui.store 'welcome-business'), shown only once someone picked one
  const BIZ_LABEL = { beauty: 'Beauty & hair', food: 'Food & drink', shop: 'Shop & retail', trades: 'Trades & repairs', creator: 'Creator & media', services: 'Services & advice', other: 'Something else' };
  const bizType = BIZ_LABEL[ui.store.get('welcome-business', '')] || '';

  root.innerHTML = `
  <div class="acc">
    <div class="acc__glow" aria-hidden="true"><div class="ambient"></div></div>

    <header class="acc-hero">
      <div class="acc-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond"><span>Account</span></p></div>
      <h1 class="display acc-hero__title"><span class="mask"><span>Your account.</span></span><span class="mask"><span class="gold">Your way.</span></span></h1>
      <p class="lede">Pick your look, take a copy of everything, and see who built Conroy.</p>
    </header>

    <section class="card card--raised acc-profile" aria-labelledby="acc-name">
      <div class="acc-profile__top">
        <span class="avatar acc-avatar" aria-hidden="true">${esc((A.name || 'T')[0])}</span>
        <div class="acc-profile__who">
          <h2 class="acc-profile__name" id="acc-name">${esc(A.name)}</h2>
          <p class="acc-profile__biz">${esc(B.name)} <span class="acc-profile__demo">· Demo</span></p>
        </div>
      </div>
      <dl class="acc-profile__kv">
        <div><dt>Email</dt><dd>${esc(A.email)}</dd></div>
        ${bizType ? `<div><dt>Business type</dt><dd>${esc(bizType)}</dd></div>` : ''}
        <div><dt>Plan</dt><dd class="acc-owner">${esc(A.plan)}</dd></div>
        <div><dt>Left this month</dt><dd class="acc-owner">${esc(A.usage)}</dd></div>
        <div><dt>With Conroy since</dt><dd>${esc(since)} <span class="muted">(sample)</span></dd></div>
      </dl>
    </section>

    <section class="card acc-theme" aria-labelledby="acc-theme-h">
      <div class="acc-sec-head">
        <p class="eyebrow">Appearance</p>
        <h2 id="acc-theme-h">Night or Day</h2>
        <p class="acc-sub">Night is dark, like the logo. Day is bright for working outside.</p>
      </div>
      <div class="acc-theme__opts" role="radiogroup" aria-labelledby="acc-theme-h">
        ${themeTile('night', 'Night', 'moon', 'Easy on the eyes')}
        ${themeTile('day', 'Day', 'sun', 'Clear in the sun')}
      </div>
      <p class="acc-sub acc-theme__note">${icon('check-circle')}<span>Saved on this device. Change it any time.</span></p>
    </section>

    <section class="card acc-data" aria-labelledby="acc-data-h">
      <div class="acc-sec-head">
        <p class="eyebrow">Your data</p>
        <h2 id="acc-data-h">Data and privacy</h2>
      </div>
      <ul class="list list--plain acc-list" role="list">
        <li><a class="list-row" href="#my-data"><span class="icon-tile icon-tile--gold">${icon('zip')}</span>
          <span class="list-row__body"><span class="list-row__title">Download all my data</span><span class="list-row__sub">One ZIP: notes, chats, invoices, images and more</span></span>
          <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></a></li>
        <li><a class="list-row" href="#purchases"><span class="icon-tile">${icon('bag')}</span>
          <span class="list-row__body"><span class="list-row__title">Purchases</span><span class="list-row__sub tnum">${readyN} ready${waitN ? ` · ${waitN} waiting for payment` : ''}</span></span>
          <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></a></li>
        <li><button class="list-row" type="button" data-privacy><span class="icon-tile">${icon('shield')}</span>
          <span class="list-row__body"><span class="list-row__title">Privacy</span><span class="list-row__sub">What we keep, and who can see it</span></span>
          <span class="list-row__trail">${icon('chevron-right', { cls: 'list-row__chev' })}</span></button></li>
      </ul>
    </section>

    <section class="acc-delete" aria-labelledby="acc-del-h">
      <div class="acc-delete__bar">
        <div class="acc-delete__text">
          <h2 id="acc-del-h">Delete my account</h2>
          <p class="acc-sub">Removes your account and everything in it. Take a copy first if you want one.</p>
        </div>
        <button class="btn btn--danger acc-delete__open" type="button" aria-expanded="false" aria-controls="acc-del-panel">${icon('trash')}<span>Delete my account</span></button>
      </div>
      <div class="acc-del" id="acc-del-panel" hidden>
        <div class="acc-del__ask">
          <p class="acc-del__lead" tabindex="-1">This deletes your account and everything in it. Want a copy of your data first?</p>
          <a class="btn btn--solid acc-del__copy" href="#my-data">${icon('download')}<span>Download my data first</span></a>
          <label class="acc-del__check"><input type="checkbox" data-understand><span class="acc-del__box" aria-hidden="true">${icon('check', { stroke: 3 })}</span><span>I understand this can't be undone.</span></label>
          <div class="acc-del__row">
            <button class="btn btn--ghost" type="button" data-keep>Keep my account</button>
            <button class="btn acc-del__final" type="button" data-final disabled>${icon('trash')}<span>Delete my account</span></button>
          </div>
        </div>
        <div class="acc-del__done" hidden>
          <p class="acc-del__lead" tabindex="-1">${icon('info')}<span>This is a demo, so nothing was deleted.</span></p>
          <p class="acc-sub">In the real app, this is where your account would close. <span class="acc-owner">[Owner to fill in: what happens next, for example a waiting period and a confirmation email]</span></p>
          <button class="btn btn--ghost" type="button" data-done>Done</button>
        </div>
      </div>
    </section>

    <section class="acc-about" aria-labelledby="acc-about-h">
      <div class="acc-about__light" aria-hidden="true"></div>
      <h2 class="eyebrow eyebrow--gold eyebrow--diamond acc-about__h" id="acc-about-h"><span>About</span></h2>
      <div class="acc-about__logo">
        <img src="${esc(data.MEDIA.logo.w960)}" width="960" height="960" loading="lazy" decoding="async"
          alt="The Meet Conroy logo: a gold C around a glowing blue and violet brain, with the words MEETCONROY and Super Intelligence">
        <span class="acc-about__brain" aria-hidden="true"></span>
      </div>
      <p class="acc-about__line">Your business best friend. Built in Jamaica for small businesses and founders.</p>
      <p class="acc-about__ver">Version: app prototype · December 2026 · sample data</p>
      <a class="acc-about__credit" href="${CREDIT_URL}" target="_blank" rel="noopener">
        <span class="acc-about__by">Built by</span><span class="acc-about__name"><span class="acc-about__sss">Steven Scale Solutions</span>${icon('arrow-up-right')}</span><span class="sr-only">(opens a new tab)</span>
      </a>
      <p class="acc-about__site">meetconroy.si</p>
      <div class="acc-about__word" aria-hidden="true"><span>MEETCONROY</span></div>
    </section>
  </div>`;

  function themeTile(id, label, ic, sub) {
    return `<button class="acc-opt acc-opt--${id}" type="button" role="radio" aria-checked="false" data-theme="${id}">
      <span class="acc-opt__prev" aria-hidden="true">
        <span class="acc-opt__bar"><span class="acc-opt__c"></span><span class="acc-opt__l acc-opt__l--s"></span></span>
        <span class="acc-opt__l"></span><span class="acc-opt__l acc-opt__l--m"></span>
        <span class="acc-opt__btn"></span>
      </span>
      <span class="acc-opt__lab"><span class="acc-opt__ic">${icon(ic)}</span><span class="acc-opt__txt"><strong>${label}</strong><span>${sub}</span></span><span class="acc-opt__tick">${icon('check', { stroke: 3 })}</span></span>
    </button>`;
  }

  fitTitle(root.querySelector('.acc-hero__title'));
  const acc = root.querySelector('.acc');

  /* ---------------------------------------------------------------- theme: Night / Day */
  const tiles = [...root.querySelectorAll('[role="radio"][data-theme]')];
  const sync = () => {
    const t = ctx.getTheme();
    tiles.forEach(b => { const on = b.dataset.theme === t; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  };
  sync();
  document.addEventListener('mc:theme', sync, { signal: ctx.signal });
  const applyTheme = (t, from) => {
    if (t === ctx.getTheme()) return;
    const swap = () => { ctx.setTheme(t); sync(); };
    const R = document.documentElement, view = document.getElementById('view');
    if (ctx.reduceMotion || !document.startViewTransition) { swap(); ui.announce(`${t === 'day' ? 'Day' : 'Night'} theme on`); return; }
    const r = from.getBoundingClientRect();
    R.style.setProperty('--acc-wx', `${Math.round(r.left + r.width / 2)}px`);
    R.style.setProperty('--acc-wy', `${Math.round(r.top + r.height / 2)}px`);
    R.classList.add('acc-wipe');
    if (view) view.style.viewTransitionName = 'none';           // one snapshot (the whole page) so the circle wipes everything
    let vt;
    try { vt = document.startViewTransition(swap); } catch (e) { swap(); }
    const done = () => { R.classList.remove('acc-wipe'); if (view) view.style.viewTransitionName = ''; };
    if (vt) vt.finished.then(done, done); else done();
    ui.announce(`${t === 'day' ? 'Day' : 'Night'} theme on`);
  };
  tiles.forEach((b, i) => {
    b.addEventListener('click', () => applyTheme(b.dataset.theme, b), { signal: ctx.signal });
    b.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const n = tiles[(i + d + tiles.length) % tiles.length]; n.focus(); applyTheme(n.dataset.theme, n);
    }, { signal: ctx.signal });
  });

  /* ---------------------------------------------------------------- Privacy (sheet) */
  root.querySelector('[data-privacy]').addEventListener('click', () => {
    ui.openSheet({
      title: 'Your data, in plain words', eyebrow: 'Privacy', size: 'md', className: 'acc-sheet',
      body: `<ul class="acc-pv" role="list">
        <li>${icon('download')}<span><strong>Everything you make is yours.</strong> Every item has a Download button. Downloading is free and doesn't use your plan.</span></li>
        <li>${icon('lock')}<span><strong>Only you can open your files.</strong> Private files use secure links that expire after a short time.</span></li>
        <li>${icon('cloud')}<span><strong>Your notes are backed up safely.</strong> Notes and recordings sync to your account as an encrypted backup.</span></li>
        <li>${icon('zip')}<span><strong>Take a copy any time.</strong> Download all my data gives you one ZIP. That's your right to access and move your data under Jamaica's Data Protection Act 2020.</span></li>
        <li>${icon('check-circle')}<span><strong>A copy is not a delete.</strong> Downloading keeps a copy for you. It doesn't delete your account.</span></li>
      </ul>
      <p class="acc-owner acc-pv__open">[Owner to fill in: link to the full Privacy Notice]</p>`,
      foot: `<a class="btn btn--ghost btn--block" href="#my-data" data-sheet-close>${icon('zip')}<span>Download all my data</span></a>`,
    });
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- Delete my account: calm, in-page, demo-safe */
  const opener = root.querySelector('.acc-delete__open'), panel = root.querySelector('#acc-del-panel');
  const ask = panel.querySelector('.acc-del__ask'), done = panel.querySelector('.acc-del__done');
  const check = panel.querySelector('[data-understand]'), final = panel.querySelector('[data-final]');
  const setOpen = (open, focusEl) => {
    opener.setAttribute('aria-expanded', open);
    panel.hidden = !open; root.querySelector('.acc-delete').classList.toggle('is-open', open);
    if (open) { ask.hidden = false; done.hidden = true; check.checked = false; final.disabled = true; }
    (focusEl || (open ? ask.querySelector('.acc-del__lead') : opener)).focus();
  };
  opener.addEventListener('click', () => setOpen(opener.getAttribute('aria-expanded') !== 'true'), { signal: ctx.signal });
  check.addEventListener('change', () => { final.disabled = !check.checked; }, { signal: ctx.signal });
  panel.querySelector('[data-keep]').addEventListener('click', () => { setOpen(false); ui.toast('Good. Your account stays just as it is.', { icon: 'check' }); }, { signal: ctx.signal });
  final.addEventListener('click', () => {
    if (!check.checked) return;
    ask.hidden = true; done.hidden = false;
    done.querySelector('.acc-del__lead').focus();
    ui.announce('This is a demo, so nothing was deleted.');
  }, { signal: ctx.signal });
  panel.querySelector('[data-done]').addEventListener('click', () => setOpen(false), { signal: ctx.signal });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- the moment: About wakes up as it scrolls in */
  const about = root.querySelector('.acc-about');
  fitWord(about.querySelector('.acc-about__word span'));
  await ctx.launch;
  if (!root.isConnected) return;
  requestAnimationFrame(() => acc.classList.add('is-in'));
  if (ctx.reduceMotion || !('IntersectionObserver' in window)) { about.classList.add('is-on'); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); about.classList.add('is-on'); } }, { threshold: .28 });
  io.observe(about);
  ctx.onCleanup(() => io.disconnect());
}

/** The giant wordmark spans the band: measure "MEETCONROY" in Cinzel once fonts are in, store the width in em. */
function fitWord(el) {
  if (!el) return;
  const run = () => {
    const cs = getComputedStyle(el), cv = document.createElement('canvas').getContext('2d');
    cv.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
    const track = (parseFloat(cs.letterSpacing) || 0) / (parseFloat(cs.fontSize) || 1);
    const t = el.textContent.trim();
    const em = cv.measureText(t).width / 100 + track * t.length;
    if (em > 1) el.style.setProperty('--em', em.toFixed(3));
  };
  run();
  document.fonts?.load('800 40px Cinzel').then(run).catch(() => {});
}
