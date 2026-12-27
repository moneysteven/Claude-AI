// #brain · Conroy's Brain: what Conroy remembers about this business, in titled sections (CHANGES §10, §10b, §10c).
// CSS: css/views/brain.css (.v-brain). Data: js/brain.js (frozen shared module). Tab: Conroy; Back → Conroy.
//   1. Hero: the living Conroy mark (it carries view-transition-name "conroy-brain" while mounted, so the tap on the
//      chat logo morphs into it), "WHAT I / REMEMBER.", the counter line and "Past conversations ›" (#conroy?past=1).
//   2. "Right now" / "Last thing I processed": the real steps of a run (processingHTML from conroy.js, live from
//      mc:brain-activity), "Earlier ›" for the last 10 runs.
//   3. The switch "Let Conroy remember things", search, a chip row to jump between sections, "Add something for me to
//      remember", and the titled sections (collapsible) with memory cards: Pin, Edit (inline), Forget (Undo).
//   4. Downloads: the whole Brain as PDF, TXT or Markdown through the Download sheet.
// On computers: a sticky side panel (mark, counters, switch, downloads) beside the sections in two columns.
// Memories and run labels are the owner's words: marked translate="no".
import * as brain from '../brain.js';
import * as AQ from '../ask.js';
import { DEMO } from '../data.js';
import { makePDF, slug } from '../downloads.js';
import { creditText } from '../credit.js';
import { fitDisplay } from '../ui.js';
import { processingHTML } from './conroy.js';

export const meta = { title: "Conroy's Brain" };

const VT_NAME = 'conroy-brain';

export function mount(root, ctx) {
  const { biz, esc, icon, ui, t, data } = ctx;
  const reduce = ctx.reduceMotion;
  const sample = !!biz.sample;
  const S = { q: '', closed: new Set(), editing: null, runShown: null, earlier: false, open: new Set(), fresh: new Set() };

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  // records and runs carry full ISO timestamps ("2026-12-03T15:04:05.000Z"): the day is the Jamaica day of that moment
  const day = iso => {
    if (!iso) return '';
    try {
      const s = String(iso);
      const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : data.jaParts(new Date(s)).iso;
      return data.fmtDate(d, { day: 'numeric', month: 'short' });
    } catch (e) { return ''; }
  };
  const ago = iso => {
    const ms = Date.now() - Date.parse(iso);
    if (!isFinite(ms)) return '';
    const m = Math.round(ms / 60e3);
    if (m < 1) return t('just now');
    if (m < 60) return t('{n} min ago', { n: m });
    const h = Math.round(m / 60);
    if (h < 24) return t('{n} h ago', { n: h });
    if (h < 48) return t('yesterday');
    return day(iso);
  };
  const srcHTML = r => {
    const s = r.source || {}, lab = String(s.label || '');
    let from;
    if (s.kind === 'note') from = lab.startsWith('Note: ') ? ui.keepAsWritten(t('From your note {title}', { title: lab.slice(6) }), [lab.slice(6)]) : 'From your notes';
    else if (s.kind === 'onboarding') from = 'From when we first met';
    else if (s.kind === 'manual') from = 'You added this';
    else if (/^home$/i.test(lab)) from = 'From your Home screen';
    else from = 'From our chat';
    return [from, esc(day(r.updatedAt || r.createdAt)), r.sample ? 'Sample' : ''].filter(Boolean).map(x => `<span>${x}</span>`).join(' · ');   // one text per part, so each is translated on its own
  };

  root.innerHTML = `
  <div class="br">
    <div class="br__glow" aria-hidden="true"><div class="ambient"></div></div>
    <aside class="br-side" aria-label="About Conroy's Brain">
      <header class="br-hero">
        <div class="br-hero__mark"><conroy-mark size="${ctx.isDesktop() ? 168 : 132}" state="idle"></conroy-mark></div>
        <p class="eyebrow eyebrow--gold eyebrow--diamond"><span>Conroy's Brain</span></p>
        <h1 class="display br-hero__title"><span class="mask"><span>What I</span></span><span class="mask"><span class="gold">remember.</span></span></h1>
        <p class="lede">I keep the important things you tell me here, so I never forget them. Change or forget anything, any time.</p>
        <p class="br-count tnum" data-count></p>
      </header>
      <section class="card br-ctrl" aria-label="Memory settings and downloads">
        <div class="toggle-row br-ctrl__row">
          <div class="br-ctrl__txt"><p class="br-ctrl__t" id="br-on-l">Let Conroy remember things</p>
            <p class="br-ctrl__s" id="br-on-s" data-on-sub></p></div>
          <button type="button" class="switch" role="switch" aria-checked="${brain.isOn()}" aria-labelledby="br-on-l" aria-describedby="br-on-s" data-on><span class="switch__track"></span></button>
        </div>
        <button type="button" class="btn btn--ghost btn--block br-ctrl__dl" data-dl>${icon('download')}<span>Download my Brain</span> <span class="tag">PDF · TXT · MD</span></button>
      </section>
    </aside>

    <div class="br-main">
      <div class="tabs br-tabs" role="tablist" aria-label="${esc(t("Conroy's Brain"))}">
        <button type="button" class="tab" role="tab" id="br-tab-mem" aria-controls="br-p-mem" aria-selected="true">${esc(t('What I remember'))}</button>
        <button type="button" class="tab" role="tab" id="br-tab-biz" aria-controls="br-p-biz" aria-selected="false" tabindex="-1">${esc(t('Your business'))}</button>
      </div>
      <div class="br-panel" role="tabpanel" id="br-p-biz" aria-labelledby="br-tab-biz" tabindex="0" hidden data-biz></div>
      <div class="br-panel" role="tabpanel" id="br-p-mem" aria-labelledby="br-tab-mem">
      <section class="card card--neural br-now" aria-labelledby="br-now-h" data-now></section>

      <section class="br-mind" aria-labelledby="br-mind-h">
        <div class="br-mind__head">
          <h2 id="br-mind-h" class="br-mind__h">${biz.name ? ui.keepAsWritten(t('What I know about {name}', { name: biz.name }), [biz.name]) : 'What I know about your business'}</h2>
          <button type="button" class="btn btn--gold btn--sm br-add" data-add>${icon('plus')}<span>Add something for me to remember</span></button>
        </div>
        <div class="input-wrap br-search">${icon('search')}
          <input class="input input--pill" type="search" id="br-q" placeholder="Search what I remember" aria-label="Search what I remember" autocomplete="off" enterkeyhint="search" data-q>
        </div>
        <p class="sr-only" role="status" aria-live="polite" data-found></p>
        <nav class="chips chips--scroll br-jump" aria-label="Jump to a section" data-jump></nav>
        <div class="br-secs" data-secs></div>
      </section>
      </div>
    </div>
  </div>`;

  const $ = s => root.querySelector(s);
  const hero = $('.br-hero');
  const mark = $('conroy-mark');
  // the shared name lands the chat logo's morph here; only while this screen is mounted
  if (mark) { mark.style.viewTransitionName = VT_NAME; ctx.onCleanup(() => { mark.style.viewTransitionName = ''; }); }
  fitDisplay($('.br-hero__title'));

  /* ---------------------------------------------------------------- "Your business" (round 5 part D, OS-09): a tab, not a new page */
  // Each line says where it came from and when (OS-09). Any business but the sample can change or remove a line here:
  // [Change] asks that one question again (part B's card) and saves it as an answer would; [Remove] takes it out, with Undo.
  const FACT_KEYS = [['biz.main_goal', () => t('Main goal this quarter')], ['biz.hour_value', () => t('Your hour')], ['biz.best_work', () => t('Work you want to do yourself')], ['biz.work_hours', () => t('Hours a week')]];
  const nowBiz = () => (sample ? biz : ctx.business?.get?.(biz.id) || biz);
  const bizCur = () => (sample ? 'JMD' : String(nowBiz().currency || 'JMD').toUpperCase());
  const hourVars = () => { const c = bizCur(), [a, b] = c === 'JMD' ? [1000, 3000] : [10, 30]; return { hourA: data.money(a, c), hourB: data.money(b, c) }; };
  /** a fact in the words of the language in use: a tapped answer by its tap's label now, a typed one as typed */
  function factLine(key) {
    const r = AQ.factRec(nowBiz(), key); if (!r) return null;
    const tap = r.id && AQ.BANK[key]?.taps ? (AQ.BANK[key].taps(hourVars()) || []).find(x => x.id === r.id) : null;
    return { value: tap && !tap.value ? tap.label : String(r.value), at: r.at, stale: r.stale };
  }
  function paintBiz() {
    const box = $('[data-biz]'); if (!box) return;
    const P = brain.isOn() ? brain.profile(biz.id) : brain.PROFILE_TOPICS.map(id => ({ ...brain.topicInfo(id), topic: id, items: [] }));
    const today = data.jaToday();
    const facts = sample ? [[t('Main goal this quarter'), t('More weekday bookings'), t('You said on {date}', { date: day(today) })],
      [t('Your hour'), t('about {amount} (estimate)', { amount: data.money(DEMO.hourValue.amount, 'JMD') }), t('Worked out from your records')],
      [t('Hours last week'), String(DEMO.week.hours), t('From your calendar')]]
      : FACT_KEYS.map(([key, label]) => { const f = factLine(key); return f ? [label(), f.value, day(f.at) ? t('You said on {date}', { date: day(f.at) }) : t('From your answers'), key] : null; }).filter(Boolean);
    const recSrc = r => [r.source?.label || '', day(r.updatedAt || r.createdAt)].filter(Boolean).join(' · ');
    box.innerHTML = `<section class="br-biz" aria-labelledby="br-biz-h">
      <div class="br-biz__head"><h2 class="br-mind__h" id="br-biz-h" tabindex="-1">${esc(t('Your business'))}</h2>${sample ? `<span class="pill pill--caps">${esc(t('Sample'))}</span>` : ''}</div>
      <p class="br-biz__lede">${esc(t('What I know about your business, in one place. It fills in as you tell me things, and Run my business uses it.'))}</p>
      ${facts.length ? `<dl class="br-biz__kv">${facts.map(([k, v, src, key]) => `<div data-fact="${esc(key || '')}"><dt>${esc(k)}</dt><dd${sample ? '' : ' translate="no"'}>${sample ? esc(v) : `<bdi>${esc(v)}</bdi>`}</dd>
        <dd class="br-biz__src">${esc(src)}</dd>
        ${key ? `<dd class="br-biz__fx"><button type="button" class="btn btn--ghost btn--sm" data-fact-change="${esc(key)}" aria-label="${esc(`${t('Change')}: ${k}`)}">${esc(t('Change'))}</button><button type="button" class="btn btn--quiet btn--sm" data-fact-remove="${esc(key)}" aria-label="${esc(`${t('Remove')}: ${k}`)}">${esc(t('Remove'))}</button></dd>` : ''}</div>`).join('')}</dl>` : ''}
      ${!sample && FACT_KEYS.some(([key]) => !factLine(key)) ? `<p class="br-biz__none">${esc(t('You can also tell me:'))} ${FACT_KEYS.filter(([key]) => !factLine(key)).map(([key, label]) => `<button type="button" class="btn btn--quiet btn--sm" data-fact-change="${esc(key)}">${esc(label())}</button>`).join(' ')}</p>` : ''}
      <div class="br-biz__ask" data-fact-ask hidden></div>
      <div class="br-biz__grid">${P.map(g => `<section class="card br-biz__sec" aria-labelledby="br-bz-${g.topic}">
        <h3 class="br-biz__h" id="br-bz-${g.topic}"><span class="icon-tile icon-tile--neural" aria-hidden="true">${icon(g.icon)}</span><span>${esc(g.title)}</span></h3>
        ${g.items.length ? `<ul class="br-biz__list" role="list">${g.items.slice(0, 3).map(r => `<li><span class="br-biz__t" translate="no"><bdi>${esc(r.title)}</bdi></span><span class="br-biz__x" translate="no"><bdi>${esc(r.text)}</bdi></span>${recSrc(r) ? `<span class="br-biz__src" translate="no">${esc(recSrc(r))}</span>` : ''}</li>`).join('')}</ul>
          ${g.items.length > 3 ? `<p class="br-biz__more">${esc(t('{n} more in What I remember', { n: String(g.items.length - 3) }))}</p>` : ''}`
          : `<p class="br-biz__none">${esc(g.hint)}. ${esc(t('Nothing here yet.'))}</p>`}
      </section>`).join('')}</div>
      <div class="br-biz__acts"><a class="btn btn--ghost btn--sm" href="#run">${icon('store')}<span>${esc(t('Run my business'))}</span></a></div>
    </section>`;
  }
  /** [Change]: that one question again (part B's card), saved like any answer; the line keeps its place */
  function changeFact(key) {
    const box = $('[data-fact-ask]'); if (!box || !AQ.BANK[key]) return;
    box.hidden = false;
    const plan = { job: '', keys: [key], vars: { ...hourVars(), job: '' }, last: {}, button: t('Save'), will: t('Then I’ll use it in Run my business.') };
    AQ.card(box, plan, { signal: ctx.signal }).then(({ answers }) => {
      const a = answers[key];
      if (a && a !== 'SKIPPED') { const res = AQ.save(nowBiz(), answers, plan); AQ.savedToast(nowBiz(), res); }
      paintBiz();
      const back = $(`[data-fact="${CSS.escape(key)}"] [data-fact-change]`) || $('#br-biz-h'); back?.focus();
    });
    box.querySelector('input')?.focus();
  }
  /** [Remove]: the line goes from the business profile, with Undo */
  function removeFact(key) {
    const p = nowBiz(), was = p.facts?.[key]; if (!was) return;
    const facts = { ...(p.facts || {}) }; delete facts[key];
    try { ctx.business.update(biz.id, { facts: null }); ctx.business.update(biz.id, { facts }); } catch (e) { console.error(e); }
    paintBiz(); $('#br-biz-h')?.focus();
    ui.toast(t('Removed from Your business.'), { action: { label: t('Undo'), onClick: () => { try { ctx.business.update(biz.id, { facts: { [key]: was } }); } catch (e) {} paintBiz(); } } });
  }
  root.addEventListener('click', e => {
    const c = e.target.closest('[data-fact-change]'), r = e.target.closest('[data-fact-remove]');
    if (sample || (!c && !r) || !root.contains(e.target)) return;
    if (c) changeFact(c.dataset.factChange); else removeFact(r.dataset.factRemove);
  }, { signal: ctx.signal });
  const selectTab = ui.wireTabs($('.br-tabs'), { onChange: tab => { if (tab.id === 'br-tab-biz') paintBiz(); } });
  if (ctx.params.get('tab') === 'business') selectTab(1);
  requestAnimationFrame(() => hero.classList.add('is-in'));
  ctx.launch.then(() => { if (root.isConnected && !reduce) setTimeout(() => { if (root.isConnected) mark?.success?.(); }, 420); });

  /* ---------------------------------------------------------------- counters + switch */
  function paintCount() {
    const n = brain.count(biz.id), m = brain.conversations(biz.id).length;
    const things = n === 1 ? t('1 thing I remember') : t('{n} things I remember', { n: n.toLocaleString('en') });
    const talks = m === 1 ? t('1 past conversation') : t('{n} past conversations', { n: m.toLocaleString('en') });
    $('[data-count]').innerHTML = `<span>${esc(things)} · ${esc(talks)}</span>
      <a class="br-count__past" href="#conroy?past=1">Past conversations${icon('chevron-right', { size: 16 })}</a>`;
  }
  function paintSwitch() {
    const on = brain.isOn();
    $('[data-on]').setAttribute('aria-checked', String(on));
    $('[data-on-sub]').textContent = on ? 'On. I save the important things from our chats and your notes.' : "Off. I'm not saving anything new, and I don't look back at old chats.";
    root.querySelector('.br').classList.toggle('is-off', !on);
  }

  /* ---------------------------------------------------------------- Right now / Last thing I processed */
  function paintNow() {
    const box = $('[data-now]');
    delete box.dataset.state;
    if (!brain.isOn()) {
      box.innerHTML = `<div class="br-now__head"><span class="icon-tile icon-tile--neural">${icon('brain')}</span><div><p class="eyebrow eyebrow--neural">Right now</p>
        <h2 class="br-now__h" id="br-now-h">I'm not saving anything right now</h2></div></div>
        <p class="br-now__off">Memory is off. Turn on "Let Conroy remember things" and I'll show each step I take here.</p>`;
      mark?.setAttribute('state', 'idle');
      return;
    }
    const all = brain.runs(biz.id, { max: 10 });
    const live = all.find(r => r.status === 'running') || null;
    const shown = (S.runShown && all.find(r => r.id === S.runShown)) || live || all[0] || null;
    mark?.setAttribute('state', live ? 'thinking' : 'idle');
    if (!shown) {
      // with nothing remembered yet, the one "Talk to Conroy" lives in the empty memories block below
      box.dataset.state = 'nothing';
      box.innerHTML = `<div class="br-now__head"><span class="icon-tile icon-tile--neural">${icon('brain')}</span><div><p class="eyebrow eyebrow--neural">Last thing I processed</p>
        <h2 class="br-now__h" id="br-now-h">Nothing yet</h2></div></div>
        <p class="br-now__off">When you ask me something, you'll see each real step I take here: what I read, what I remembered and what I saved.</p>
        ${brain.count(biz.id) ? `<a class="btn btn--neural btn--sm" href="#conroy">${icon('chat')}<span>Talk to Conroy</span></a>` : ''}`;
      return;
    }
    const isLive = shown.status === 'running';
    const isLatest = shown === (live || all[0]);
    const others = all.filter(r => r.id !== shown.id);
    const when = isLive ? 'Working on it now' : ago(shown.endedAt || shown.startedAt);
    box.innerHTML = `<div class="br-now__head"><span class="icon-tile icon-tile--neural">${icon('brain')}</span><div>
        <p class="eyebrow eyebrow--neural">How I work it out</p>
        <h2 class="br-now__h" id="br-now-h">${isLive ? 'Right now' : isLatest ? 'Last thing I processed' : 'Something I processed earlier'}</h2>
        <p class="br-now__when tnum">${esc(when)}${shown.sample && !/\(sample\)/i.test(shown.label || '') ? ' · (sample)' : ''}</p></div></div>
      <div class="cx-proc br-now__run" aria-live="${isLive ? 'polite' : 'off'}">${processingHTML(shown, S.open)}</div>
      ${!isLatest ? `<button type="button" class="btn btn--quiet btn--sm br-now__back" data-run-latest>${icon('chevron-left', { size: 18 })}<span>Back to the latest</span></button>` : ''}
      ${others.length ? `<div class="br-earlier">
        <button type="button" class="br-earlier__btn" aria-expanded="${S.earlier}" aria-controls="br-earlier-l" data-earlier><span>Earlier</span><span class="br-earlier__n tnum">${others.length}</span>${icon('chevron-down', { size: 18 })}</button>
        <ul class="br-earlier__list" id="br-earlier-l" role="list"${S.earlier ? '' : ' hidden'}>${others.map(r => `<li><button type="button" class="br-earlier__row" data-run="${esc(r.id)}">
          <span class="br-earlier__dot is-${esc(r.status)}" aria-hidden="true"></span>
          <span class="br-earlier__t" translate="no">${esc(r.label || 'A run')}</span>
          <span class="br-earlier__w tnum">${esc(r.status === 'running' ? t('now') : ago(r.endedAt || r.startedAt))}</span></button></li>`).join('')}</ul>
      </div>` : ''}`;
  }

  /* ---------------------------------------------------------------- the sections */
  function groups() {
    const items = brain.list(biz.id, { q: S.q });
    return brain.TOPICS.map(tp => ({ ...tp, items: items.filter(r => r.topic === tp.id) })).filter(g => g.items.length);
  }
  function memHTML(r) {
    if (S.editing === r.id) {
      return `<li class="br-mem is-editing" data-id="${esc(r.id)}"><form class="br-edit" data-edit-form novalidate>
        <div class="field"><label class="label" for="br-e-t">Title</label><input class="input" id="br-e-t" name="title" maxlength="80" value="${esc(r.title)}" translate="no"></div>
        <div class="field"><label class="label" for="br-e-x">What I remember</label><textarea class="textarea" id="br-e-x" name="text" rows="3" translate="no">${esc(r.text)}</textarea></div>
        <div class="field"><label class="label" for="br-e-s">Section</label><select class="select" id="br-e-s" name="topic">${brain.TOPICS.map(tp => `<option value="${tp.id}"${tp.id === r.topic ? ' selected' : ''}>${esc(tp.title)}</option>`).join('')}</select></div>
        <div class="br-edit__acts"><button type="submit" class="btn btn--gold btn--sm">${icon('check')}<span>Save</span></button>
          <button type="button" class="btn btn--ghost btn--sm" data-act="cancel">Cancel</button></div>
      </form></li>`;
    }
    return `<li class="br-mem${r.pinned ? ' is-pinned' : ''}${S.fresh.has(r.id) ? ' is-new' : ''}" data-id="${esc(r.id)}">
      <div class="br-mem__top"><h4 class="br-mem__t" translate="no">${esc(r.title)}</h4>${r.pinned ? `<span class="pill pill--gold br-mem__pin">${icon('pin')}Pinned</span>` : ''}</div>
      <p class="br-mem__x" translate="no">${esc(r.text)}</p>
      <p class="br-mem__src">${srcHTML(r)}</p>
      <div class="br-mem__acts">
        <button type="button" class="btn btn--quiet btn--sm" data-act="pin" aria-pressed="${!!r.pinned}" aria-label="${r.pinned ? 'Unpin' : 'Pin'} ${esc(r.title)}">${icon('pin')}<span>${r.pinned ? 'Unpin' : 'Pin'}</span></button>
        <button type="button" class="btn btn--quiet btn--sm" data-act="edit" aria-label="Edit ${esc(r.title)}">${icon('edit')}<span>Edit</span></button>
        <button type="button" class="btn btn--quiet btn--sm br-mem__forget" data-act="forget" aria-label="Forget ${esc(r.title)}">${icon('trash')}<span>Forget</span></button>
      </div>
    </li>`;
  }
  function paintSecs() {
    const gs = groups(), total = brain.count(biz.id);
    const secs = $('[data-secs]'), jump = $('[data-jump]');
    jump.hidden = gs.length < 2;
    jump.innerHTML = gs.map(g => `<button type="button" class="chip" data-jump-to="${g.id}">${icon(g.icon)}<span>${esc(g.title)}</span><span class="count">${g.items.length}</span></button>`).join('');
    const found = $('[data-found]');
    if (!total) {
      found.textContent = '';
      secs.innerHTML = `<div class="br-empty">
        <span class="icon-tile icon-tile--lg icon-tile--neural">${icon('brain')}</span>
        <p class="br-empty__h">Nothing here yet, and that's fine.</p>
        <p class="br-empty__s">${biz.name ? ui.keepAsWritten(t("Tell me about {name} in a chat and I'll keep the important things here: your goals, your prices, your customers. You can also add something yourself.", { name: biz.name }), [biz.name]) : "Tell me about your business in a chat and I'll keep the important things here: your goals, your prices, your customers. You can also add something yourself."}</p>
        <a class="btn btn--neural" href="#conroy">${icon('chat')}<span>Talk to Conroy</span></a>
      </div>`;
      return;
    }
    if (!gs.length) {
      found.textContent = 'Nothing found.';
      secs.innerHTML = `<p class="br-none">${ui.keepAsWritten(t("I don't remember anything about “{q}”. Try another word, or add it.", { q: S.q.trim() }), [S.q.trim()])}</p>`;
      return;
    }
    found.textContent = S.q.trim() ? `${plural(gs.reduce((n, g) => n + g.items.length, 0), 'thing found', 'things found')}` : '';
    secs.innerHTML = gs.map(g => {
      const open = S.q.trim() || !S.closed.has(g.id);
      return `<section class="br-sec${open ? '' : ' is-closed'}" id="br-sec-${g.id}" aria-labelledby="br-sec-${g.id}-h">
        <h3 class="br-sec__h" id="br-sec-${g.id}-h"><button type="button" class="br-sec__btn" aria-expanded="${!!open}" aria-controls="br-sec-${g.id}-l" data-sec="${g.id}">
          <span class="icon-tile">${icon(g.icon)}</span>
          <span class="br-sec__title"><span>${esc(g.title)}</span><span class="br-sec__hint">${esc(g.hint)}</span></span>
          <span class="br-sec__n tnum" aria-label="${plural(g.items.length, 'thing', 'things')}">${g.items.length}</span>
          ${icon('chevron-down', { cls: 'br-sec__chev' })}</button></h3>
        <ul class="br-mems" id="br-sec-${g.id}-l" role="list"${open ? '' : ' hidden'}>${g.items.map(memHTML).join('')}</ul>
      </section>`;
    }).join('');
    S.fresh.clear();
  }
  function paintAll() { paintCount(); paintSwitch(); paintNow(); if (!S.editing) paintSecs(); }
  paintAll();

  /* ---------------------------------------------------------------- add something to remember */
  function openAdd() {
    const body = document.createElement('form');
    body.className = 'br-add-form stack';
    body.noValidate = true;
    body.innerHTML = `
      <div class="field"><label class="label" for="br-a-x">What should I remember?</label>
        <textarea class="textarea" id="br-a-x" name="text" rows="4" translate="no" placeholder="For example: Our busiest day is Saturday." aria-describedby="br-a-err"></textarea>
        <p class="hint br-add-form__err" id="br-a-err" role="alert"></p></div>
      <div class="field"><label class="label" for="br-a-t">A short title <span class="muted">(optional)</span></label>
        <input class="input" id="br-a-t" name="title" maxlength="80" translate="no" autocomplete="off"></div>
      <div class="field"><label class="label" for="br-a-s">Section</label>
        <select class="select" id="br-a-s" name="topic">${brain.TOPICS.map(tp => `<option value="${tp.id}">${esc(tp.title)}</option>`).join('')}</select></div>`;
    const sh = ui.openSheet({ title: 'Add something for me to remember', eyebrow: "Conroy's Brain", body, size: 'md', className: 'br-sheet',
      initialFocus: '#br-a-x',
      foot: `<button type="button" class="btn btn--gold btn--block" data-br-save>${icon('check')}<span>Remember this</span></button>
             <button type="button" class="btn btn--ghost btn--block" data-sheet-close>Cancel</button>` });
    const save = () => {
      const f = new FormData(body), text = String(f.get('text') || '').trim();
      const ta = body.querySelector('#br-a-x');
      if (!text) { ta.setAttribute('aria-invalid', 'true'); body.querySelector('#br-a-err').textContent = 'Write what I should remember first.'; ta.focus(); return; }
      const rec = brain.remember({ businessId: biz.id, topic: String(f.get('topic')), title: String(f.get('title') || ''), text, source: { kind: 'manual', label: 'You added this' } });
      sh.close();
      if (!rec) return;
      S.closed.delete(rec.topic);
      ui.toast(rec.merged ? 'I already knew that. I updated it.' : t('Saved to {section}', { section: t(brain.topicInfo(rec.topic).title) }), { icon: 'brain', tone: 'neural' });
      requestAnimationFrame(() => root.querySelector(`.br-mem[data-id="${CSS.escape(rec.id)}"]`)?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }));
    };
    body.addEventListener('submit', e => { e.preventDefault(); save(); });
    sh.foot?.querySelector('[data-br-save]')?.addEventListener('click', save);
    body.querySelector('#br-a-x').addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); body.querySelector('#br-a-err').textContent = ''; });
  }

  /* ---------------------------------------------------------------- downloads */
  function brainText() {
    const gs = brain.byTopic(biz.id);
    const L = [`CONROY'S BRAIN · ${biz.name || ''}`.trim(), 'What Conroy remembers so it never forgets what matters to you.', sample ? 'Sample data.' : '', ''];
    if (!gs.length) L.push('Nothing saved yet.');
    for (const g of gs) {
      L.push(g.title.toUpperCase());
      for (const r of g.items) L.push(`- ${r.title}${r.pinned ? ' (pinned)' : ''}: ${r.text}`);
      L.push('');
    }
    L.push('', creditText('en'));   // the document credit (js/credit.js; the owner, 27 December 2026)
    return L.filter((x, i) => x || L[i - 1]).join('\n');
  }
  function brainPDF() {
    const gs = brain.byTopic(biz.id), n = brain.count(biz.id);
    const blocks = [{ p: 'What Conroy remembers so it never forgets what matters to you. You can change or forget any of it in Conroy\'s Brain.', muted: true }];
    if (!gs.length) blocks.push({ note: 'Nothing saved yet.' });
    for (const g of gs) blocks.push({ h: g.title }, { list: g.items.map(r => `${r.title}${r.pinned ? ' (pinned)' : ''}: ${r.text}`) });
    return makePDF({ eyebrow: "Conroy's Brain", kind: "Conroy's Brain", title: 'What I remember', subtitle: biz.name || '',
      meta: [...(sample ? ['Sample data'] : []), plural(n, 'thing', 'things')], blocks, business: biz });
  }
  function openDownload() {
    const base = `${slug(biz.name || 'my-business')}-conroys-brain`;
    return ui.openDownloadSheet({
      title: "Conroy's Brain", subtitle: `${plural(brain.count(biz.id), 'thing I remember', 'things I remember')}`, thumb: { icon: 'brain' },
      formats: [
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: () => brainPDF(), filename: `${base}.pdf` },
        { id: 'txt', label: 'Text · TXT', ext: 'txt', mime: 'text/plain;charset=utf-8', make: () => brainText(), filename: `${base}.txt` },
        { id: 'md', label: 'Markdown', ext: 'md', mime: 'text/markdown;charset=utf-8', make: () => `${brain.exportMarkdown(biz.id, biz.name || '')}\n---\n${creditText('en')}\n`, filename: `${base}.md` },
      ], defaultFormat: 'pdf',
    });
  }

  /* ---------------------------------------------------------------- events */
  root.addEventListener('click', e => {
    const tg = e.target;
    if (tg.closest('[data-on]')) {
      const on = !brain.isOn(); brain.setOn(on);
      ui.toast(on ? "I'll remember the important things again." : "I've stopped saving. Nothing you already gave me is lost.", { icon: 'brain', tone: on ? 'neural' : 'default' });
      return;
    }
    if (tg.closest('[data-dl]')) return void openDownload();
    if (tg.closest('[data-add]')) return openAdd();
    const jumpTo = tg.closest('[data-jump-to]');
    if (jumpTo) {
      const id = jumpTo.dataset.jumpTo;
      if (S.closed.delete(id)) paintSecs();
      const sec = root.querySelector(`#br-sec-${id}`);
      sec?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      sec?.querySelector('.br-sec__btn')?.focus({ preventScroll: true });
      return;
    }
    const secBtn = tg.closest('[data-sec]');
    if (secBtn) {
      if (S.q.trim()) return;                   // while searching, every section with a match stays open
      const id = secBtn.dataset.sec, open = secBtn.getAttribute('aria-expanded') === 'true';
      open ? S.closed.add(id) : S.closed.delete(id);
      secBtn.setAttribute('aria-expanded', String(!open));
      secBtn.closest('.br-sec').classList.toggle('is-closed', open);
      root.querySelector(`#br-sec-${id}-l`).hidden = open;
      return;
    }
    const step = tg.closest('[data-step]');
    if (step) {
      const k = step.dataset.step; S.open.has(k) ? S.open.delete(k) : S.open.add(k);
      paintNow(); root.querySelector(`[data-now] [data-step="${k}"]`)?.focus();
      return;
    }
    if (tg.closest('[data-earlier]')) { S.earlier = !S.earlier; paintNow(); root.querySelector('[data-earlier]')?.focus(); return; }
    const run = tg.closest('[data-run]');
    if (run) { S.runShown = run.dataset.run; S.open.clear(); S.earlier = false; paintNow(); root.querySelector('#br-now-h')?.setAttribute('tabindex', '-1'); root.querySelector('#br-now-h')?.focus(); return; }
    if (tg.closest('[data-run-latest]')) { S.runShown = null; S.open.clear(); paintNow(); root.querySelector('[data-now] .br-now__h')?.setAttribute('tabindex', '-1'); root.querySelector('[data-now] .br-now__h')?.focus(); return; }

    const act = tg.closest('[data-act]'); if (!act) return;
    const li = act.closest('.br-mem'), id = li?.dataset.id;
    const r = id && brain.list(biz.id).find(x => x.id === id);
    if (act.dataset.act === 'cancel') { S.editing = null; paintSecs(); root.querySelector(`.br-mem[data-id="${CSS.escape(id)}"] [data-act="edit"]`)?.focus(); return; }
    if (!r) return;
    if (act.dataset.act === 'pin') {
      brain.update(id, { pinned: !r.pinned });
      requestAnimationFrame(() => root.querySelector(`.br-mem[data-id="${CSS.escape(id)}"] [data-act="pin"]`)?.focus());
      return;
    }
    if (act.dataset.act === 'edit') {
      S.editing = id; paintSecs();
      const ta = root.querySelector('#br-e-x'); ta?.focus(); ta?.setSelectionRange(ta.value.length, ta.value.length);
      return;
    }
    if (act.dataset.act === 'forget') {
      const next = li.nextElementSibling || li.previousElementSibling;
      const nextId = next?.dataset.id;
      const undo = brain.forget(id);
      ui.toast(`Forgotten: ${r.title}`, { icon: 'trash', keep: [r.title], duration: 8000,
        action: { label: 'Undo', onClick: () => { undo(); requestAnimationFrame(() => root.querySelector(`.br-mem[data-id="${CSS.escape(id)}"] [data-act="forget"]`)?.focus()); } } });
      requestAnimationFrame(() => (nextId && root.querySelector(`.br-mem[data-id="${CSS.escape(nextId)}"] [data-act="forget"]`) || root.querySelector('[data-add]'))?.focus());
    }
  });
  root.addEventListener('submit', e => {
    const f = e.target.closest('[data-edit-form]'); if (!f) return;
    e.preventDefault();
    const id = S.editing, fd = new FormData(f), text = String(fd.get('text') || '').trim();
    if (!text) { const ta = f.querySelector('#br-e-x'); ta.setAttribute('aria-invalid', 'true'); ta.focus(); return; }
    S.editing = null;
    brain.update(id, { title: String(fd.get('title') || ''), text, topic: String(fd.get('topic')) });
    ui.toast('Updated. I\'ll use the new version from now on.', { icon: 'check-circle', tone: 'neural' });
    requestAnimationFrame(() => root.querySelector(`.br-mem[data-id="${CSS.escape(id)}"] [data-act="edit"]`)?.focus());
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape' && S.editing && e.target.closest('[data-edit-form]')) {
      e.stopPropagation();
      const id = S.editing; S.editing = null; paintSecs();
      root.querySelector(`.br-mem[data-id="${CSS.escape(id)}"] [data-act="edit"]`)?.focus();
    }
  });
  let qT = 0;
  $('[data-q]').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { S.q = e.target.value; paintSecs(); }, 120); });
  ctx.onCleanup(() => clearTimeout(qT));

  /* ---------------------------------------------------------------- live: new memories glint in; runs update the card */
  const onBrain = e => {
    const d = e.detail || {};
    if (d.type === 'toggle') { paintSwitch(); paintNow(); return; }
    if (d.businessId && d.businessId !== biz.id) return;
    if ((d.type === 'add' || d.type === 'merge' || d.type === 'restore') && d.id && !reduce) S.fresh.add(d.id);
    paintCount();
    if (!S.editing) paintSecs();
    if ($('[data-now]').dataset.state === 'nothing') paintNow();
  };
  const onAct = e => { const d = e.detail || {}; if (d.type === 'sync' || d.businessId === biz.id) { paintNow(); paintCount(); } };
  document.addEventListener('mc:brain', onBrain);
  document.addEventListener('mc:brain-activity', onAct);
  // "2 min ago" stays true while the screen is open
  const tick = setInterval(() => { if (!S.open.size && !document.hidden) paintNow(); }, 60e3);
  ctx.onCleanup(() => { document.removeEventListener('mc:brain', onBrain); document.removeEventListener('mc:brain-activity', onAct); clearInterval(tick); });
}
