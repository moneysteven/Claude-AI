// #autopost · Auto Post. Owned by the Home builder (round 2). Contract: docs/VIEW-CONTRACT.md. CSS: css/views/autopost.css (.v-autopost).
//   Hero ("YOUR WEEK, SORTED.") with three live counts → the week strip (next 7 days, dots per post, closed days, the
//   quiet day Conroy noticed; tap a day to filter) → Conroy's gentle suggestion for a quiet day ("Draft it for me") →
//   the scheduled timeline (a gold circuit line with a node per day) → Drafts, each with Download caption + media (the
//   shared Download sheet: ZIP of caption TXT + the media file, or each one alone) → "New post" (a sheet: media,
//   caption with "Write it for me", platform, day, time).
//   THE SAMPLE SALON: its sample week (DEMO.posts, DEMO.hours) plus this device's changes. Labelled sample.
//   ANY OTHER BUSINESS (CHANGES §8): an empty week with Conroy's suggestion ("Your week is wide open"), every day open
//   (their hours are not known), media = "Words only", what they made (made.js) or a picture from their phone.
//   Captions: the AI (js/ai.js, the Studio copy prompt from js/house-style.js) when a person asks, streamed into the
//   box; otherwise Conroy's local caption at once. No artificial waits (CHANGES 0.2).
//   The one orchestrated moment: on entry the days stagger in, their dots pop and the circuit line draws down.
//   "Send to Auto Post" in Create lands here as #autopost?from=create and becomes a new draft; captions sent from the
//   Conroy chat (ui.store "conroy-autopost-outbox") become drafts marked "By Conroy".
// Platform names are text only (no other brands' logos). Nothing is really posted (demo).
import { makeZip, slug, canvasToBlob } from '../downloads.js';
import * as create from './create.js';
import { ask } from '../ai.js';
import * as AQ from '../ask.js';
import { get as getBusiness } from '../business.js';
import { copyPrompt } from '../house-style.js';
import { rulesFor } from '../advice.js';
import { addMade, listMade, thumbFrom } from '../made.js';
import { createThinking, retryable, slowWatch } from '../thinking.js';
// its own literal, so the string list has it and the page translator can put it in each language (it was English in Arabic)
const SAVE_DRAFT = 'Save as draft';

export const meta = { title: 'Auto Post' };

const PLATFORMS = ['Instagram', 'Facebook', 'WhatsApp Status'];
const MEDIA_KEYS = ['promo-silk-press', 'promo-silk-press-square', 'promo-clip'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const POSTABLE = new Set(['image', 'video', 'clip', '3d', 'card', 'qr']);
const boxCache = new Map();
function boxThumb(finish) {
  if (typeof create.renderBoxPreview !== 'function') return Promise.resolve('');
  if (!boxCache.has(finish)) boxCache.set(finish, create.renderBoxPreview({ finish, width: 360 }).then(c => c.toDataURL('image/jpeg', .86)).catch(() => ''));
  return boxCache.get(finish);
}
/** Clean an AI caption: no quotes around it, no emoji, no hashtag walls, at most 2,200 characters. */
function tidyCaption(s) {
  return String(s || '').replace(/^\s*["“”']+|["“”']+\s*$/g, '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]/gu, '')
    .replace(/^(?:caption|post)\s*:\s*/i, '').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([.,!?;:])/g, '$1').trim().slice(0, 2200);
}
const lowerFirst = s => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc, business } = ctx;
  const t = (s, named) => {
    try { if (ctx.t) return ctx.t(s, named); } catch (e) {}
    return named ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in named ? named[k] : m)) : s;
  };
  const biz = ctx.biz;
  const sample = business ? business.isSample(biz) : true;
  const reduce = ctx.reduceMotion;
  const today = data.jaToday();
  const days = Array.from({ length: 7 }, (_, i) => data.addDays(today, i));
  const dayKey = iso => DAY_KEYS[data.weekday(iso)];
  // the sample salon's hours are known (sample); a new business's are not, so every day counts as open
  // B40: a real business is open on the days it told Conroy ("Which days are you open?"); until then every day counts
  const cur = () => getBusiness(biz.id) || biz;                          // facts saved a moment ago count at once
  const F = k => AQ.fact(cur(), k), FID = k => String(AQ.factRec(cur(), k)?.id || '');
  const openDays = () => { const r = AQ.factRec(cur(), 'biz.open_days'); if (!r || r.stale) return null; const ids = String(r.id || '').split(','); return ids.includes('online') ? null : ids.filter(Boolean); };
  const openOn = iso => (sample ? (DEMO.hours[dayKey(iso)] || []).length > 0 : !openDays()?.length || openDays().includes(dayKey(iso)));
  // B41: where they post and when their customers look (asked once), else Instagram at 10:00
  const postWhere = () => (sample ? 'Instagram' : (F('biz.post_where').split(/,\s*/).find(x => /instagram|facebook|tiktok|^x$|threads|youtube/i.test(x)) || 'Instagram'));
  const postTime = () => AQ.POST_TIMES[FID('biz.post_time')] || '10:00';     // the same hours the card's "Then I'll" line says
  const hoursOn = iso => (sample ? (DEMO.hours[dayKey(iso)] || [])[0] : null);
  const enDay = iso => data.DAY_NAMES[dayKey(iso)];                       // English on purpose: sample captions, the AI brief
  const dayName = (iso, cap) => data.dayName(dayKey(iso), { cap });       // on screen: in the app's language
  const shortDay = (iso, i) => (i === 0 ? 'Today' : data.fmtDate(iso, { weekday: 'short' }));
  const fullDate = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
  const relWord = iso => { const n = data.daysBetween(today, iso); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : ''; };
  const sun = sample ? (hoursOn(days.find(d => dayKey(d) === 'sun') || today) || (DEMO.hours.sun || [])[0]) : null;
  const sunHours = sun ? `${data.fmtTime(sun[0])} to ${data.fmtTime(sun[1])}` : '';
  const K = sample ? { mine: 'autopost-mine', hidden: 'autopost-hidden', ideas: 'autopost-ideas' }
    : { mine: `autopost-mine-${biz.id}`, hidden: `autopost-hidden-${biz.id}`, ideas: `autopost-ideas-${biz.id}` };

  /* ---------------------------------------------------------------- media: the salon's samples, Words only, or what they made */
  function media(key) {
    const k = String(key || '');
    if (!k || k === 'text') return { key: 'text', kind: 'text', title: 'Words only', short: 'Words only', w: 4, h: 5, thumb: null, file: null };
    if (!sample && !k.startsWith('made:')) return media('text');
    const m = create.mediaInfo(k);
    if (k.startsWith('made:') && m.key !== k) return media('text');          // the file is gone from this device
    return m;
  }
  const myMedia = () => sample ? [] : listMade(biz.id).filter(r => POSTABLE.has(r.kind) || /^(image|video)\//.test(r.mime || '')).slice(0, 8).map(r => `made:${r.id}`);

  /* ---------------------------------------------------------------- state (demo posts + this device's changes) */
  const valid = p => p && typeof p.id === 'string' && typeof p.caption === 'string' && PLATFORMS.includes(p.platform) && typeof p.media === 'string';
  let mine = (ui.store.get(K.mine, []) || []).filter(valid).filter(p => p.status === 'draft' || (p.date && p.date >= today));
  let hidden = new Set((ui.store.get(K.hidden, []) || []).filter(x => typeof x === 'string'));
  const S = { day: null, highlight: null, ideaDone: new Set(ui.session.get(K.ideas, []) || []), ideaBusy: false };
  const save = () => { ui.store.set(K.mine, mine.slice(-40)); ui.store.set(K.hidden, [...hidden]); };
  const demoPosts = () => (sample ? DEMO.posts.filter(p => !hidden.has(p.id)) : []);
  const all = () => [...demoPosts(), ...mine];
  const scheduled = () => all().filter(p => p.status === 'scheduled' && p.date && p.date >= today && p.date <= days[6])
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const drafts = () => all().filter(p => p.status === 'draft').sort((a, b) => (b.made || 0) - (a.made || 0));
  const onDay = iso => scheduled().filter(p => p.date === iso);
  const quietDays = () => days.filter(d => openOn(d) && !onDay(d).length);
  const ideaDay = () => {
    if (S.day && openOn(S.day) && !onDay(S.day).length && !S.ideaDone.has(S.day)) return S.day;
    return quietDays().find(d => d > today && !S.ideaDone.has(d) && !drafts().some(p => p.suggest === d)) || null;
  };
  const isEmptyWeek = () => !sample && !scheduled().length && !drafts().length;

  /* ---------------------------------------------------------------- copy Conroy writes */
  // The sample salon: from the demo facts. A new business: from its own profile, with [YOUR PRICE] left for them.
  function captionFor(mediaKey, day) {
    if (!sample) return starterCaption(day);
    if (day) {
      const h = hoursOn(day);
      return `${enDay(day)} chairs are open ${h ? `${data.fmtTime(h[0])} to ${data.fmtTime(h[1])}` : 'all day'}. Wash & Set, braids or a fresh silk press. Book your chair on WhatsApp.`;
    }
    if (mediaKey === 'promo-silk-press-square') return 'Sunday chairs are filling up. Message us on WhatsApp to book your silk press.';
    if (mediaKey === 'promo-clip') return `Silk Press Sunday${sunHours ? `, ${sunHours}` : ''}. Sleek, shiny, swing-ready hair. Book your chair on WhatsApp.`;
    if (String(mediaKey).startsWith('box3d')) return 'Silk Press Sunday is here. Book your Sunday chair on WhatsApp.';
    return `Silk Press Sunday is here. Sleek, shiny, swing-ready hair${sunHours ? `, every Sunday ${sunHours}` : ''}. Book your chair on WhatsApp.`;
  }
  function starterCaption(day) {
    const does = String(biz.does || biz.industry || '').trim().replace(/[.!?]+$/, '');
    const when = day ? enDay(day) : '';
    if (biz.blank || biz.stage === 'exploring') return `Something new is on the way${does ? `: ${lowerFirst(does)}` : ''}. I would love your ideas before I start. Message me and tell me what you would want.`;
    if (biz.stage === 'starting') return `Say hello to ${biz.name}${does ? `: ${lowerFirst(does)}` : ''}. We are getting ready for our first customers${when ? `, and ${when} is a good day to say hi` : ''}. Message us to be first in line. Prices from [YOUR PRICE].`;
    return `${biz.name}${does ? `: ${lowerFirst(does)}` : ''}.${when ? ` Treat yourself this ${when}.` : ''} Message us to order or book. Prices from ${F('offer.price') || '[YOUR PRICE]'}.`;
  }
  const capHTML = s => esc(s).replace(/\[[^\]]+\]/g, m => `<mark class="ap-ph">${m}</mark>`);
  /** What the AI is asked to write (the Studio copy prompt adds the house style; ai.js adds the business + language). */
  function brief({ day, mediaKey, platform, draft = '' }) {
    const m = media(mediaKey), h = day ? hoursOn(day) : null;
    return [
      draft.trim() ? `Improve this caption, keeping its meaning and any prices or placeholders exactly: "${draft.trim().slice(0, 600)}"` : `A ${platform || 'social'} post for ${biz.blank ? 'a new business' : biz.name}.`,
      day ? `It goes out on ${enDay(day)}${h ? `, when they are open ${data.fmtTime(h[0])} to ${data.fmtTime(h[1])}` : ''}${day && quietDays().includes(day) ? ', a quiet day they want to fill' : ''}.` : '',
      m.kind !== 'text' ? `It goes with this ${m.kind === 'video' ? 'video' : 'picture'}: ${m.title}.` : 'It is words only, no picture.',
      // §R3.3: a real salesperson, digital first: benefit first, one clear offer, one call to action that asks for the sale
      'SELL: Write it like a good salesperson: open with what the customer gets, make one clear offer, and end with one call to action that asks for the sale (book, order or pre-order on WhatsApp or the Storefront). Urgency only if it is real and given here (a day, the hours, a limit).',
      sample ? 'Use only facts given here; book on WhatsApp.' : `The price is given below when known. If it says SKIPPED, write [YOUR PRICE]. Never invent prices, phone numbers, addresses or offers. Price: ${F('offer.price') || 'SKIPPED'}.`,
      'Under 60 words. No hashtags. No emoji.',
    ].filter(Boolean).join(' ');
  }
  async function aiCaption(opts, { onText, signal } = {}) {
    const p = copyPrompt(brief(opts), biz, { kind: 'caption', platform: opts.platform || '' });
    // how Conroy advises (js/advice.js): digital first, a real salesperson, honest (no made-up reviews, discounts or scarcity)
    const system = `${p.system}\n\n${rulesFor(biz, { only: ['capital', 'sales', 'honesty'], country: false, income: false })}`;
    // ask()'s own 25 s limit: the slow message and Try again (A45, A46) come at 20 s, 5 s before it (thinking-brain.md 3.4)
    const r = await ask({ system, input: p.input, onText: onText ? s => onText(tidyCaption(s)) : undefined, signal, timeout: 25000 });
    return r ? tidyCaption(r) : null;
  }

  /* ---------------------------------------------------------------- the hand-off from Create */
  if (ctx.params.get('from') === 'create') {
    const ho = ui.session.get('autopost-handoff', null);
    if (ho && typeof ho.media === 'string' && (!ho.businessId || ho.businessId === biz.id)) {
      const mk = media(ho.media).key;
      const post = { id: `m${Date.now().toString(36)}`, date: null, time: null, platform: 'Instagram', media: mk, status: 'draft',
        caption: typeof ho.caption === 'string' && ho.caption.trim() ? tidyCaption(ho.caption) : captionFor(mk),
        from: 'create', trim: Array.isArray(ho.trim) ? ho.trim.slice(0, 2).map(Number) : null, made: Date.now() };
      mine.push(post); save(); ui.session.remove('autopost-handoff');
      S.highlight = post.id;
      const tt = setTimeout(() => ui.toast('Draft added from Create. Add a time when you are ready.', { tone: 'success', icon: 'check' }), 300);
      ctx.onCleanup(() => clearTimeout(tt));
    }
  }

  /* ---------------------------------------------------------------- captions sent from the Conroy chat ("Send to Auto Post") */
  {
    const box = ui.store.get('conroy-autopost-outbox', []);
    const list = (Array.isArray(box) ? box : []).filter(d => d && typeof d.caption === 'string' && d.caption.trim());
    const forUs = list.filter(d => !d.businessId || d.businessId === biz.id), others = list.filter(d => d.businessId && d.businessId !== biz.id);
    if (forUs.length) {
      let newest = null;
      forUs.forEach(d => {
        const id = `c-${String(d.id || d.at || Date.now()).replace(/[^\w-]/g, '')}`;
        if (mine.some(p => p.id === id)) return;
        const post = { id, date: null, time: null, platform: 'Instagram', media: media(typeof d.media === 'string' && d.media ? d.media : (sample ? 'promo-silk-press' : 'text')).key,
          status: 'draft', caption: d.caption, from: 'conroy', trim: null, made: Number(d.at) || Date.now() };
        mine.push(post); newest = post;
      });
      ui.store.set('conroy-autopost-outbox', others);
      if (newest) { save(); S.highlight = S.highlight || newest.id; }
    }
  }

  /* ---------------------------------------------------------------- markup helpers */
  const fmtTrim = x => `0:${Number(x).toFixed(1).padStart(4, '0')}`;
  function thumb(post, cls = '') {
    const m = media(post.media);
    if (m.kind === 'text') {
      const words = String(post.caption || '').split(/\s+/).slice(0, 6).join(' ');
      return `<span class="ap-media ap-media--text ${cls}" style="--ar:4/5;--brand:${esc(biz.colors?.brand || '#E2B85E')}" aria-hidden="true"><span class="ap-txt__q">“</span><span class="ap-txt" translate="no">${esc(words)}</span></span>`;
    }
    const img = m.thumb ? `<img src="${esc(m.thumb)}" alt="" width="480" height="${Math.round(480 * m.h / m.w)}" loading="lazy">`
      : m.finish ? `<img data-box="${esc(m.finish)}" alt="" width="360" height="450" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`
      : `<span class="ap-media__ph">${icon(m.kind === 'video' ? 'video' : 'image')}</span>`;
    const secs = m.kind === 'video' ? (Array.isArray(post.trim) && post.trim.length === 2 ? Math.max(0, post.trim[1] - post.trim[0]) : Number(m.secs) || 0) : 0;
    const badge = m.kind === 'video' ? `<span class="ap-media__badge">${icon('play', { size: 14 })}${secs ? `<span class="tnum">${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}</span>` : 'Video'}</span>` : String(post.media).startsWith('box3d') ? `<span class="ap-media__badge">${icon('cube', { size: 14 })}3D</span>` : '';
    return `<span class="ap-media ${cls}" style="--ar:${m.w}/${m.h}">${img}${badge}</span>`;
  }
  const postLabel = p => p.status === 'draft' ? t('draft for {platform}', { platform: p.platform }) : t('{platform} post, {date} at {time}', { platform: p.platform, date: fullDate(p.date), time: data.timeIn(p.time) });
  function postCard(p) {
    return `<li><article class="ap-post${S.highlight === p.id ? ' is-new' : ''}" data-id="${esc(p.id)}">
      ${thumb(p)}
      <div class="ap-post__body">
        <p class="ap-post__meta"><span class="ap-post__time tnum">${esc(data.timeIn(p.time))}</span><span class="ap-plat" translate="no">${esc(p.platform)}</span></p>
        <p class="ap-post__cap" translate="no">${capHTML(p.caption)}</p>
        <div class="ap-post__acts">
          <button class="btn btn--icon btn--quiet" type="button" data-act="edit" aria-label="${esc(t('Edit the {what}', { what: postLabel(p) }))}">${icon('edit')}</button>
          <button class="btn btn--icon btn--quiet" type="button" data-act="copy" aria-label="${esc(t('Copy the caption of the {what}', { what: postLabel(p) }))}">${icon('copy')}</button>
          <button class="btn btn--icon ap-dl" type="button" data-act="dl" aria-label="${esc(t('Download the {what}: caption and media', { what: postLabel(p) }))}">${icon('download')}</button>
        </div>
      </div>
    </article></li>`;
  }
  function draftCard(p) {
    const from = p.from === 'create' ? '<span class="pill pill--quiet">From Create</span>' : p.from === 'conroy' ? `<span class="pill pill--neural">${icon('sparkle')}By Conroy</span>` : '';
    return `<article class="card card--raised ap-draft${S.highlight === p.id ? ' is-new' : ''}" data-id="${esc(p.id)}">
      <div class="ap-draft__row">
        ${thumb(p, 'ap-media--lg')}
        <div class="ap-draft__body">
          <div class="ap-draft__tags"><span class="pill pill--warn">Draft</span><span class="ap-plat" translate="no">${esc(p.platform)}</span>${from}
            <button class="btn btn--icon btn--quiet ap-draft__copy" type="button" data-act="copy" aria-label="Copy the draft caption">${icon('copy')}</button></div>
          <p class="ap-draft__cap" translate="no">${capHTML(p.caption)}</p>
          ${p.suggest ? `<p class="ap-draft__when">${icon('calendar', { size: 16 })}<span>${esc(p.time ? t('Conroy suggests {day} at {time}', { day: dayName(p.suggest), time: data.timeIn(p.time) }) : t('Conroy suggests {day}', { day: dayName(p.suggest) }))}</span></p>` : ''}
          ${p.trim ? `<p class="ap-draft__when">${icon('scissors', { size: 16 })}<span>${esc(t('Trim {from} to {to}', { from: fmtTrim(p.trim[0]), to: fmtTrim(p.trim[1]) }))}</span></p>` : ''}
        </div>
      </div>
      <div class="ap-draft__acts">
        <button class="btn btn--ghost btn--sm" type="button" data-act="dl">${icon('download')}<span>${media(p.media).kind === 'text' ? 'Download caption' : 'Download caption + media'}</span></button>
        <button class="btn btn--solid btn--sm" type="button" data-act="schedule">${icon('calendar')}<span>Schedule</span></button>
      </div>
    </article>`;
  }

  /* ---------------------------------------------------------------- page */
  root.innerHTML = `
  <header class="ap-head" aria-labelledby="ap-title">
    <div class="ambient ambient--gold" aria-hidden="true"></div>
    <div class="ap-head__copy">
      <p class="eyebrow eyebrow--gold eyebrow--diamond">Auto Post · Next 7 days</p>
      <h1 class="display ap-title" id="ap-title"><span class="mask"><span>Your week,</span></span><span class="mask"><span class="gold">sorted.</span></span></h1>
      <p class="ap-lede">${sample ? 'Pick a time once and Conroy posts it for you. Everything here is sample, and nothing is really posted.'
        : 'Plan a week of posts in a few minutes. Pick a time once and Conroy posts it for you. This is a demo, so nothing is really posted yet.'}</p>
    </div>
    <div class="ap-head__side">
      <ul class="ap-stats" role="list" data-stats></ul>
      <button class="btn btn--gold btn--lg ap-new ap-new--top" type="button" data-new>${icon('plus')}<span>New post</span></button>
    </div>
  </header>

  <section class="ap-weekwrap" aria-labelledby="ap-week-h">
    <div class="ap-weekhead">
      <h2 class="eyebrow" id="ap-week-h">Your week</h2>
      <p class="ap-legend" aria-hidden="true"><span><i class="ap-dot"></i>Scheduled</span><span><i class="ap-dot ap-dot--idea"></i>${sample ? 'Quiet day' : 'Conroy’s pick'}</span></p>
    </div>
    <div class="ap-week" role="group" aria-label="Pick a day to see its posts" data-week></div>
  </section>

  <div class="ap-grid">
    <div class="ap-main">
      <section class="ap-sched" aria-labelledby="ap-sched-h">
        <div class="section-head">
          <div class="section-head__text"><p class="eyebrow eyebrow--gold">Scheduled</p><h2 id="ap-sched-h" data-sched-h>Going out this week</h2></div>
          <button class="btn btn--quiet btn--sm" type="button" data-all hidden>Show all days</button>
        </div>
        <p class="sr-only" aria-live="polite" data-live></p>
        <div data-tl></div>
      </section>
    </div>
    <aside class="ap-aside" aria-label="Ideas and drafts">
      <div data-idea></div>
      <section class="ap-drafts" aria-labelledby="ap-drafts-h">
        <div class="section-head"><div class="section-head__text"><p class="eyebrow">Drafts</p><h2 id="ap-drafts-h">Ready when you are</h2></div></div>
        <div class="ap-drafts__list" data-drafts></div>
      </section>
    </aside>
  </div>

  ${sample ? '' : `<p class="ap-samplelink"><button class="btn btn--quiet btn--sm" type="button" data-see-sample>${icon('store', { size: 18 })}<span>See a busy week in the sample salon</span>${icon('arrow-right', { size: 18, cls: 'arrow' })}</button></p>`}

  <div class="ap-dock"><button class="btn btn--gold btn--lg btn--block" type="button" data-new>${icon('plus')}<span>New post</span></button></div>`;

  const $ = s => root.querySelector(s);
  const sig = { signal: ctx.signal };

  /* ---------------------------------------------------------------- renderers */
  function renderStats(animate) {
    const n = { s: scheduled().length, d: drafts().length, q: quietDays().length };
    const el = $('[data-stats]');
    el.innerHTML = `
      <li class="ap-stat"><span class="num num--sm tnum" data-n="${n.s}">${n.s}</span><span class="ap-stat__l">Scheduled</span></li>
      <li class="ap-stat"><span class="num num--sm tnum" data-n="${n.d}">${n.d}</span><span class="ap-stat__l">${n.d === 1 ? 'Draft' : 'Drafts'}</span></li>
      <li class="ap-stat ap-stat--idea"><span class="num num--sm tnum" data-n="${n.q}">${n.q}</span><span class="ap-stat__l">${sample ? (n.q === 1 ? 'Quiet day' : 'Quiet days') : (n.q === 1 ? 'Open day' : 'Open days')}</span></li>`;
    if (animate) el.querySelectorAll('[data-n]').forEach(x => ui.countUp(x, Number(x.dataset.n), { duration: 900, format: v => String(Math.round(v)) }));
  }
  function renderWeek() {
    const idea = ideaDay();
    $('[data-week]').innerHTML = days.map((d, i) => {
      const ps = onDay(d), open = openOn(d), isIdea = d === idea;
      const state = ps.length ? (ps.length > 1 ? t('{n} posts scheduled', { n: ps.length }) : t('{n} post scheduled', { n: ps.length })) : open ? (isIdea ? t('nothing scheduled, Conroy’s pick') : t('nothing scheduled, a quiet day')) : t('closed');
      const label = `${i === 0 ? t('Today') + ', ' : ''}${fullDate(d)}: ${state}`;
      return `<button class="ap-day${i === 0 ? ' is-today' : ''}${open ? '' : ' is-closed'}${isIdea && !ps.length ? ' is-idea' : ''}" type="button" data-day="${d}" aria-pressed="${S.day === d}" aria-label="${esc(label)}" style="--i:${Math.min(i, 5)}">
        <span class="ap-day__name">${esc(shortDay(d, i))}</span>
        <span class="ap-day__num tnum">${esc(data.fmtDate(d, { day: 'numeric' }))}</span>
        <span class="ap-day__dots" aria-hidden="true">${ps.map((_, k) => `<i class="ap-dot" style="--k:${k}"></i>`).join('')}${!ps.length && isIdea ? '<i class="ap-dot ap-dot--idea"></i>' : ''}${!open ? '<i class="ap-dash"></i>' : ''}</span>
        <span class="ap-day__list" aria-hidden="true">${ps.slice(0, 2).map(p => `<span><b class="tnum">${esc(data.timeIn(p.time))}</b><span translate="no">${esc(p.platform)}</span></span>`).join('')}${!ps.length ? `<span class="ap-day__none">${open ? (isIdea ? (sample ? 'Quiet · idea' : 'Conroy’s pick') : (sample ? 'Quiet' : 'Open')) : 'Closed'}</span>` : ''}</span>
      </button>`;
    }).join('');
  }
  function renderTimeline() {
    const list = scheduled().filter(p => !S.day || p.date === S.day);
    const groups = [];
    list.forEach(p => { let g = groups.find(x => x.date === p.date); if (!g) groups.push(g = { date: p.date, posts: [] }); g.posts.push(p); });
    $('[data-sched-h]').textContent = S.day ? `${dayName(S.day, true)}, ${data.fmtDate(S.day, { day: 'numeric', month: 'short' })}` : 'Going out this week';
    $('[data-all]').hidden = !S.day;
    const host = $('[data-tl]');
    if (!groups.length) {
      const open = S.day ? openOn(S.day) : true;
      const empty = !S.day && !sample;
      host.innerHTML = `<div class="ap-empty card card--flat${empty ? ' ap-empty--week' : ''}">
        ${empty ? `<span class="ap-empty__week" aria-hidden="true">${days.map((d, i) => `<i style="--i:${i}"${d === ideaDay() ? ' class="is-pick"' : ''}></i>`).join('')}</span>` : `<span class="icon-tile icon-tile--lg">${icon('calendar')}</span>`}
        <h3 class="display display--h3">${S.day ? (open ? 'A quiet day.' : 'You’re closed.') : sample ? 'Nothing yet.' : drafts().length ? 'Nothing going out <span class="gold">yet.</span>' : 'A clean <span class="gold">slate.</span>'}</h3>
        <p>${S.day ? (open ? esc(t('Nothing is scheduled for {day}. Plan one now, or let Conroy draft it.', { day: dayName(S.day) })) : esc(t('{day} is a closed day in your sample hours. A post can still go out.', { day: dayName(S.day, true) })))
          : sample ? 'Plan your first post and Conroy will send it at the time you pick.' : drafts().length ? 'Your drafts are ready. Tap Schedule on one to pick its day and time.' : 'Seven open days. One good post this week is a great start, and Conroy can write it with you.'}</p>
        <button class="btn btn--solid" type="button" data-plan="${esc(S.day || '')}">${icon('plus')}<span>${S.day ? esc(t('Plan a post for {day}', { day: dayName(S.day) })) : 'Plan a post'}</span></button>
      </div>`;
    } else {
      host.innerHTML = `<ol class="ap-tl" role="list">${groups.map(g => `
        <li class="ap-tl__group">
          <h3 class="ap-tl__date"><span class="ap-tl__node" aria-hidden="true"></span><span class="ap-tl__day">${esc(dayName(g.date, true))}</span><span class="ap-tl__sub"><span>${esc(data.fmtDate(g.date, { day: 'numeric', month: 'short' }))}</span>${relWord(g.date) ? ` · <span>${relWord(g.date)}</span>` : ''}</span></h3>
          <ul class="ap-tl__posts" role="list">${g.posts.map(postCard).join('')}</ul>
        </li>`).join('')}</ol>`;
    }
    fillBoxThumbs(host);
  }
  function renderIdea() {
    const host = $('[data-idea]'), d = ideaDay();
    if (S.ideaBusy) return;
    if (!d) { host.innerHTML = ''; return; }
    const h = hoursOn(d), first = isEmptyWeek();
    const title = sample ? t('{day} looks quiet.', { day: dayName(d, true) }) : first ? 'Your week is wide open.' : t('{day} is still open.', { day: dayName(d, true) });
    const text = sample ? `${esc(t('Tap Draft it for me and I’ll write a post for it.'))} ${h ? esc(t('You’re open {from} to {to} that day (sample hours).', { from: data.timeIn(h[0]), to: data.timeIn(h[1]) })) : ''}`
      : first ? withName('Tap Draft it for me and I’ll write the first post for {name}, for {day}. You check it, then pick a time.', { day: dayName(d) })
      : esc(t('Tap Draft it for me and I’ll write a post for {day}. You check it, then pick a time.', { day: dayName(d) }));
    host.innerHTML = `<section class="card card--neural ap-idea${first ? ' ap-idea--first' : ''}" aria-labelledby="ap-idea-h" data-idea-card>
      <div class="ap-idea__head">
        <conroy-mark size="58"></conroy-mark>
        <div><p class="eyebrow eyebrow--neural">Conroy · Idea</p><h2 class="ap-idea__title" id="ap-idea-h">${esc(title)}</h2></div>
      </div>
      <p class="ap-idea__text" aria-live="polite">${text}</p>
      <div class="ap-idea__acts">
        <button class="btn btn--neural" type="button" data-idea-go="${d}">${icon('sparkle')}<span class="neural-text">Draft it for me</span></button>
        <button class="btn btn--quiet" type="button" data-idea-no="${d}">Not now</button>
      </div>
    </section>`;
  }
  function withName(s, named = {}) {
    return esc(t(s, { ...named, name: '\u0007' })).replace('\u0007', biz.blank ? esc(t('your business')) : `<strong translate="no">${esc(biz.name)}</strong>`);
  }
  function renderDrafts() {
    const ds = drafts(), host = $('[data-drafts]');
    host.innerHTML = ds.length ? ds.map(draftCard).join('') : `<div class="ap-empty ap-empty--sm card card--flat"><p>${sample ? 'No drafts right now. Send something from Create, or tap New post.' : 'No drafts yet. Tap Draft it for me, send something from Create, or tap New post.'}</p></div>`;
    fillBoxThumbs(host);
  }
  function fillBoxThumbs(host) {
    host.querySelectorAll('img[data-box]').forEach(async img => { const u = await boxThumb(img.dataset.box || 'gold'); if (u && img.isConnected) img.src = u; });
  }
  function renderAll({ animate = false } = {}) { renderStats(animate); renderWeek(); renderTimeline(); renderIdea(); renderDrafts(); }

  /* ---------------------------------------------------------------- find a post */
  const findPost = id => all().find(p => p.id === id);
  function removePost(p) {
    if (sample && DEMO.posts.some(x => x.id === p.id)) hidden.add(p.id); else mine = mine.filter(x => x.id !== p.id);
  }
  function flash(id) {
    S.highlight = id;
    requestAnimationFrame(() => {
      const el = root.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (el) { el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); }
      const tt = setTimeout(() => { root.querySelectorAll('.is-new').forEach(x => x.classList.remove('is-new')); S.highlight = null; }, 2600);
      ctx.onCleanup(() => clearTimeout(tt));
    });
  }

  /* ---------------------------------------------------------------- Download: caption + media (the shared sheet) */
  function captionFile(p) {
    const m = media(p.media);
    return [
      p.caption, '',
      `Platform: ${p.platform}`,
      p.status === 'draft' ? 'When: not scheduled yet (draft)' : `When: ${fullDate(p.date)}, ${data.fmtTime(p.time)} (Jamaica time)`,
      m.kind === 'text' ? 'Media: words only' : `Media: ${mediaName(p, m)}`,
      p.trim ? `Trim chosen in Create: ${fmtTrim(p.trim[0])} to ${fmtTrim(p.trim[1])}` : null,
      // a post the business publishes under its own name: no app credit (the owner, 27 December 2026; plan v2 item 140)
      ...(sample ? ['', `Sample post for ${biz.name} (demo).`] : biz.blank ? [] : ['', `Post for ${biz.name}.`]),
    ].filter(x => x != null).join('\r\n') + '\r\n';
  }
  function mediaName(p, m = media(p.media)) {
    if (p.media === 'promo-clip') return 'silk-press-sunday-clip.mp4';
    return `${slug(m.title) || 'media'}.${m.file?.ext || 'png'}`;
  }
  async function mediaBlobEntry(p) {
    const m = media(p.media), name = mediaName(p, m);
    return m.file?.url ? { name, url: m.file.url } : { name, data: await m.render() };
  }
  /** A Studio caption card (PNG) for a words-only post, drawn by Create's renderer when it is there. */
  const canCard = () => typeof create.renderDesign === 'function' && typeof create.localSpec === 'function';
  async function captionCard(p) {
    if (!canCard()) throw new Error('The caption card is not available here.');
    await Promise.all(['700 40px Cinzel', '600 30px Manrope', '800 30px Manrope'].map(f => (document.fonts?.load(f) || Promise.resolve()).catch(() => null)));
    const spec = create.localSpec(p.caption, biz, { aspect: '4:5' });
    const seed = [...p.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;
    const c = create.renderDesign(spec, { w: 1080, h: 1350, brand: biz.colors?.brand || '#E2B85E', template: spec.layout || 'editorial', seed,
      name: biz.blank ? '' : biz.name, mono: business?.monogram ? business.monogram(biz.name) : 'M', sample });
    return canvasToBlob(c, 'image/png');
  }
  async function openPostDownload(p) {
    const m = media(p.media);
    const base = slug(p.status === 'draft' ? `draft-${p.platform}` : `post-${p.platform}-${p.date}`);
    const title = p.status === 'draft' ? t('Draft for {platform}', { platform: p.platform }) : t('{platform} post · {date}, {time}', { platform: p.platform, date: data.fmtDate(p.date), time: data.timeIn(p.time) });
    const txt = { id: 'txt', label: 'Caption · TXT', ext: 'txt', mime: 'text/plain;charset=utf-8', make: () => captionFile(p), filename: `${base}-caption.txt` };
    if (m.kind === 'text') {
      const formats = canCard() ? [
        { id: 'zip', label: 'Caption + card · ZIP', ext: 'zip', mime: 'application/zip', sizeHint: 'caption.txt + PNG',
          make: async () => makeZip([{ name: 'caption.txt', data: captionFile(p) }, { name: `${base}-card.png`, data: await captionCard(p) }]), filename: `${base}.zip` },
        txt,
        { id: 'card', label: 'Caption card · PNG', ext: 'png', mime: 'image/png', sizeHint: 'made on this device', make: () => captionCard(p), filename: `${base}-card.png` },
      ] : [txt];
      return ui.openDownloadSheet({ title, subtitle: canCard() ? 'Your caption, plus a Studio card to post with it' : 'Your caption', thumb: { icon: 'chat' }, formats, defaultFormat: formats[0].id });
    }
    let thumbOpt = m.thumb ? { src: m.thumb, alt: '' } : { icon: m.kind === 'video' ? 'video' : 'image' };
    if (!m.thumb && m.finish) { const u = await boxThumb(m.finish); if (u) thumbOpt = { src: u, alt: '' }; }
    const kindWord = m.kind === 'video' ? 'Video' : 'Image';
    const mediaFmt = m.file?.url ? { id: 'media', label: `${kindWord} · ${String(m.file.ext).toUpperCase()}`, ext: m.file.ext, mime: m.file.mime, url: m.file.url, filename: mediaName(p, m) }
      : { id: 'media', label: `${kindWord} · ${String(m.file?.ext || 'png').toUpperCase()}`, ext: m.file?.ext || 'png', mime: m.file?.mime || 'image/png', sizeHint: 'made on this device', make: () => m.render(), filename: mediaName(p, m) };
    return ui.openDownloadSheet({
      title, subtitle: `${sample ? 'Sample · ' : ''}caption + ${m.kind === 'video' ? 'video' : 'image'}`, thumb: thumbOpt,
      formats: [
        { id: 'zip', label: 'Caption + media · ZIP', ext: 'zip', mime: 'application/zip', sizeHint: `caption.txt + ${String(m.file?.ext || 'png').toUpperCase()}`,
          make: async () => makeZip([{ name: 'caption.txt', data: captionFile(p) }, await mediaBlobEntry(p)]), filename: `${base}.zip` },
        txt, mediaFmt,
      ], defaultFormat: 'zip',
    });
  }
  async function copyCaption(p) {
    try { await navigator.clipboard.writeText(p.caption); ui.toast('Caption copied', { tone: 'success', icon: 'copy' }); }
    catch (e) { ui.toast("Couldn't copy here. Use Download to keep the caption.", { tone: 'warn', icon: 'alert' }); }
  }

  /* ---------------------------------------------------------------- New post / edit / schedule (sheet) */
  function openComposer({ post = null, day = null } = {}) {
    const isEdit = !!post && post.status === 'scheduled';
    let mediaKeys = sample
      ? [...new Set([...MEDIA_KEYS, ...all().map(p => p.media).filter(k => /^box3d:(gold|midnight)$/.test(k) || /^made:/.test(k))])].filter(k => media(k).kind !== 'text' || k === 'text')
      : ['text', ...new Set([...myMedia(), ...all().map(p => p.media).filter(k => /^made:/.test(k) && media(k).kind !== 'text')])];
    let mediaKey = post ? media(post.media).key : sample ? MEDIA_KEYS[0] : (myMedia()[0] || 'text');
    if (!mediaKeys.includes(mediaKey)) mediaKeys = [mediaKey, ...mediaKeys];
    let platform = post ? post.platform : PLATFORMS[0];
    const defDay = (post && (post.date || post.suggest)) || day || ideaDay() || days[1];
    const optHTML = k => { const m = media(k); return `
      <button type="button" class="apc-opt" role="radio" data-media="${esc(k)}" aria-checked="${k === mediaKey}" tabindex="${k === mediaKey ? 0 : -1}">
        ${m.kind === 'text' ? `<span class="apc-opt__txt" style="--brand:${esc(biz.colors?.brand || '#E2B85E')}" aria-hidden="true">${icon('chat')}</span>`
          : m.thumb ? `<img src="${esc(m.thumb)}" alt="" width="96" height="${Math.round(96 * m.h / m.w)}">`
          : m.finish ? `<img data-box="${esc(m.finish)}" alt="" width="96" height="120" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`
          : `<span class="apc-opt__txt" aria-hidden="true">${icon(m.kind === 'video' ? 'video' : 'image')}</span>`}
        <span${m.made ? ' translate="no"' : ''}>${esc(m.short)}</span></button>`; };
    const body = document.createElement('div'); body.className = 'stack'; body.style.gap = '22px';
    body.innerHTML = `
      <div class="field">
        <p class="label" id="apc-m-l">What to post</p>
        <div class="apc-media" role="radiogroup" aria-labelledby="apc-m-l" data-medias>${mediaKeys.map(optHTML).join('')}
          ${sample ? '' : `<label class="apc-opt apc-opt--add">
            <input type="file" accept="image/*,video/*" class="sr-only" data-pick>
            <span class="apc-opt__txt" aria-hidden="true">${icon('plus')}</span><span>From your phone</span></label>`}</div>
      </div>
      <div class="field">
        <div class="apc-caphead"><label class="label" for="apc-cap">Caption</label>
          <button type="button" class="btn btn--neural btn--sm" data-write>${icon('sparkle')}<span class="neural-text" data-write-l>Write it for me</span></button></div>
        <textarea class="textarea" id="apc-cap" rows="4" maxlength="2200" aria-describedby="apc-cap-h" translate="no">${esc(post ? post.caption : '')}</textarea>
        <span class="hint" id="apc-cap-h" aria-live="polite">Plain words or Patois. Put your price in, or leave [YOUR PRICE] for later.</span>
      </div>
      <div class="field">
        <p class="label" id="apc-p-l">Where</p>
        <div class="chips" role="radiogroup" aria-labelledby="apc-p-l">${PLATFORMS.map(p => `<button type="button" class="chip" role="radio" data-plat="${esc(p)}" aria-checked="${p === platform}" tabindex="${p === platform ? 0 : -1}" translate="no">${esc(p)}</button>`).join('')}</div>
      </div>
      <div class="apc-when">
        <div class="field"><label class="label" for="apc-day">Day</label>
          <select class="select" id="apc-day">${days.map((d, i) => `<option value="${d}"${d === defDay ? ' selected' : ''}>${esc(i === 0 ? t('Today') : i === 1 ? t('Tomorrow') : data.fmtDate(d))}${openOn(d) ? '' : ` · ${esc(t('closed'))}`}</option>`).join('')}</select></div>
        <div class="field"><label class="label" for="apc-time">Time</label><input class="input" id="apc-time" type="time" value="${esc((post && post.time) || postTime())}" step="300"></div>
      </div>
      <p class="small muted">${icon('info', { size: 16 })} Demo: nothing is really posted. Times are Jamaica time.</p>`;
    const s = ui.openSheet({
      title: isEdit ? 'Edit post' : post ? 'Schedule this draft' : 'New post', eyebrow: 'Auto Post', body, size: 'md', className: 'v-autopost apc-sheet',
      foot: `<button class="btn btn--gold btn--lg btn--block" type="button" data-submit>${icon('calendar')}<span>${isEdit ? 'Save changes' : 'Schedule post'}</span></button>
             ${isEdit ? '' : `<button class="btn btn--ghost btn--block" type="button" data-draft>${SAVE_DRAFT}</button>`}`,
    });
    const writing = new AbortController();
    s.closed.then(() => writing.abort());
    fillBoxThumbs(body);
    const wireRadios = () => {
      const rs = [...body.querySelectorAll('[data-media]')];
      const pick = r => { rs.forEach(x => { const on = x === r; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; }); mediaKey = r.dataset.media; };
      rs.forEach((r, i) => {
        r.onclick = () => pick(r);
        r.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = rs[(i + d + rs.length) % rs.length]; n.focus(); pick(n); };
      });
    };
    wireRadios();
    const plats = [...body.querySelectorAll('[data-plat]')];
    plats.forEach((r, i) => {
      const pick = x => { plats.forEach(y => { const on = y === x; y.setAttribute('aria-checked', on); y.tabIndex = on ? 0 : -1; }); platform = x.dataset.plat; };
      r.addEventListener('click', () => pick(r));
      r.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = plats[(i + d + plats.length) % plats.length]; n.focus(); pick(n); });
    });
    // a picture or video from the phone: kept on this device (made.js), then picked
    body.querySelector('[data-pick]')?.addEventListener('change', async e => {
      const f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f) return;
      const kind = /^video\//.test(f.type) ? 'video' : 'image';
      const ext = (f.name.split('.').pop() || (kind === 'video' ? 'mp4' : 'png')).toLowerCase().slice(0, 5);
      try {
        const rec = await addMade({ businessId: biz.id, kind, title: f.name.replace(/\.[^.]+$/, '').slice(0, 80) || (kind === 'video' ? 'My video' : 'My picture'), ext, mime: f.type || (kind === 'video' ? 'video/mp4' : 'image/png'),
          thumb: kind === 'image' ? await thumbFrom(f) : null }, f);
        const k = `made:${rec.id}`;
        mediaKeys = [k, ...mediaKeys.filter(x => x !== k)]; mediaKey = k;
        const host = body.querySelector('[data-medias]'), add = host.querySelector('.apc-opt--add');
        host.querySelectorAll('[data-media]').forEach(x => x.remove());
        add.insertAdjacentHTML('beforebegin', mediaKeys.map(optHTML).join(''));
        fillBoxThumbs(host); wireRadios();
        host.querySelector(`[data-media="${CSS.escape(k)}"]`)?.focus();
        ui.announce(t('{name} added', { name: rec.title }));
      } catch (err) { ui.toast("Couldn't use that file here. Try a photo.", { tone: 'warn', icon: 'alert' }); }
    });
    const ta = body.querySelector('#apc-cap'), hint = body.querySelector('#apc-cap-h'), wbtn = body.querySelector('[data-write]'), wlab = body.querySelector('[data-write-l]');
    wbtn.addEventListener('click', async () => {
      if (wbtn.getAttribute('aria-disabled') === 'true') return;
      const dayV = body.querySelector('#apc-day').value;
      const local = sample
        ? (mediaKey === 'promo-silk-press-square' || mediaKey === 'promo-clip' || dayKey(dayV) === 'sun' || String(mediaKey).startsWith('box3d') ? captionFor(mediaKey) : captionFor(mediaKey, openOn(dayV) ? dayV : null))
        : starterCaption(dayV);
      const draft = ta.value;
      wbtn.setAttribute('aria-disabled', 'true'); wbtn.setAttribute('aria-busy', 'true'); wlab.textContent = 'Writing…';
      // A45: a small brain beside "Conroy is writing…" (the hint is the status), after 300 ms; slow after 20 s, with Try
      // again (one new attempt from their own draft)
      ta.removeAttribute('aria-invalid'); ta.classList.add('is-writing');
      const tries = retryable(writing.signal);
      hint.replaceChildren(createThinking({ size: 'small', label: t('Conroy is writing…'), announce: 'off', slowAfter: 20, onRetry: tries.retry }));
      const text = await tries.run(signal => { ta.value = draft; return aiCaption({ day: dayV, mediaKey, platform, draft }, { onText: s2 => { if (s2 && !signal.aborted) ta.value = s2; }, signal }); });
      await hint.querySelector('conroy-thinking')?.done();
      if (!ta.isConnected) return;
      ta.value = text || local;
      ta.classList.remove('is-writing');
      wbtn.removeAttribute('aria-disabled'); wbtn.removeAttribute('aria-busy'); wlab.textContent = 'Write it again';
      hint.textContent = 'Conroy wrote this. Change anything you like.'; ui.announce('Caption written');
    });
    const finish = status => {
      const caption = ta.value.trim();
      if (!caption) { ta.setAttribute('aria-invalid', 'true'); hint.textContent = 'Add a caption first, or tap Write it for me.'; ta.focus(); return; }
      const date = body.querySelector('#apc-day').value, time = body.querySelector('#apc-time').value || postTime();
      const np = { id: `m${Date.now().toString(36)}`, date: status === 'scheduled' ? date : null, time: status === 'scheduled' ? time : null, platform, media: mediaKey, status, caption: caption.slice(0, 2200),
        from: post?.from, trim: post?.trim || null, suggest: status === 'draft' ? (post?.suggest || null) : null, made: Date.now() };
      if (post) removePost(post);
      mine.push(np); save();
      s.close();
      S.day = null; renderAll();
      flash(np.id);
      ui.toast(status === 'scheduled' ? t('Scheduled for {date}, {time}', { date: data.fmtDate(date), time: data.timeIn(time) }) : 'Saved as a draft', { tone: 'success', icon: 'check' });
      ui.announce(status === 'scheduled' ? t('Scheduled for {date} at {time}', { date: fullDate(date), time: data.timeIn(time) }) : 'Saved as a draft');
    };
    s.foot.querySelector('[data-submit]').addEventListener('click', () => finish('scheduled'));
    s.foot.querySelector('[data-draft]')?.addEventListener('click', () => finish('draft'));
  }

  /* ---------------------------------------------------------------- Conroy's idea: "Draft it for me" (real work only) */
  async function draftIdea(d) {
    if (S.ideaBusy) return;
    if (!sample && !biz.blank && !S.asked) {
      const plan = AQ.needed('mkt.post', { profile: biz, text: '', ctx: { keys: ['biz.open_days', 'biz.post_where', 'biz.post_time'], vars: { day: dayName(d, true), time: postTime() } } });
      const host = $('[data-idea-card]')?.querySelector('.ap-idea__acts');
      if (plan && host) {
        S.ideaBusy = true;
        const box = document.createElement('div'); box.className = 'ap-idea__ask'; host.hidden = true; host.after(box);
        const { answers, form } = await AQ.card(box, plan, { signal: ctx.signal });
        S.ideaBusy = false; S.asked = true;
        if (ctx.signal.aborted) return;
        const res = AQ.save(biz, answers, plan); AQ.savedToast(biz, res);
        AQ.markDone(form); host.hidden = false;
      } else S.asked = true;
    }
    const card = $('[data-idea-card]'), mark = card?.querySelector('conroy-mark'), txt = card?.querySelector('.ap-idea__text');
    const mk = sample ? 'promo-silk-press-square' : (myMedia()[0] || 'text');
    const local = sample ? captionFor(mk, d) : starterCaption(d);
    // the AI writes it when it is here; otherwise Conroy's own caption is ready at once (no pretend thinking)
    S.ideaBusy = true;
    card?.querySelectorAll('button').forEach(b => b.setAttribute('aria-disabled', 'true'));
    if (mark) mark.state = 'thinking';
    card?.classList.add('is-busy');
    if (txt) txt.textContent = sample ? 'On it. Writing something for your regulars…' : 'On it. Writing your post…';
    // A46: the card's own mark is the brain (the CSS light); still writing after 20 s: say so, once, with Try again (one
    // new attempt; offline, the words say so and it tries again once back online); the gold glint at the end stays
    const tries = retryable(ctx.signal);
    const endSlow = slowWatch({ say: w => { if (S.ideaBusy && txt?.isConnected) txt.textContent = w; }, box: card?.querySelector('.ap-idea__acts'), label: txt?.textContent || '',
      slowAfter: 20, onRetry: tries.retry });
    const caption = (await tries.run(signal => aiCaption({ day: d, mediaKey: mk, platform: postWhere() }, { signal }))) || local;
    endSlow();
    if (ctx.signal.aborted) return;
    // a draft for that day at their time (B-10): it waits for them to check it and tap Schedule, as the card said
    const np = { id: `c${Date.now().toString(36)}`, date: null, time: postTime(), platform: postWhere(), media: mk, status: 'draft',
      caption, from: 'conroy', suggest: d, made: Date.now() };
    mine.push(np); save();
    S.ideaDone.add(d); ui.session.set(K.ideas, [...S.ideaDone]);
    try { mark?.success(); } catch (e) {}
    if (card) {
      card.classList.remove('is-busy'); card.classList.add('is-done');
      card.querySelector('.ap-idea__title').textContent = 'Done. It’s in your drafts.';
      txt.textContent = sample ? t('A {day} post with your hours. Check it, then schedule it.', { day: dayName(d) }) : t('A {day} post for you to check. Change any word, then schedule it.', { day: dayName(d) });
      card.querySelector('.ap-idea__acts').innerHTML = `<button class="btn btn--solid" type="button" data-see="${np.id}">${icon('arrow-right')}<span>See the draft</span></button>`;
    }
    S.ideaBusy = false;
    renderStats(); renderWeek(); renderTimeline(); renderDrafts();
    const el = root.querySelector(`[data-id="${CSS.escape(np.id)}"]`); el?.classList.add('is-new');
    ui.toast(t('Conroy drafted a {day} post', { day: dayName(d) }), { tone: 'neural', icon: 'sparkle' });
  }

  /* ---------------------------------------------------------------- events */
  root.addEventListener('click', e => {
    const tg = e.target;
    const nb = tg.closest('[data-new]'); if (nb) return openComposer();
    const plan = tg.closest('[data-plan]'); if (plan) return openComposer({ day: plan.dataset.plan || null });
    if (tg.closest('[data-see-sample]')) {
      const back = biz.id;
      if (business.list().some(p => p.sample)) business.setActive('sample'); else business.restoreSample({ activate: true });
      ui.toast('This is the sample salon. Everything here is sample data.', { tone: 'neural', icon: 'store', duration: 6000,
        action: business.get(back) ? { label: t('Back to {name}', { name: biz.name }), onClick: () => business.setActive(back) } : undefined });
      return;
    }
    const dayB = tg.closest('[data-day]');
    if (dayB) {
      S.day = S.day === dayB.dataset.day ? null : dayB.dataset.day;
      renderWeek(); renderTimeline(); renderIdea();
      $('[data-live]').textContent = S.day ? t('Showing {date}: {n} posts', { date: fullDate(S.day), n: onDay(S.day).length || t('no') }) : t('Showing the whole week');
      root.querySelector(`[data-day="${S.day || dayB.dataset.day}"]`)?.focus();
      return;
    }
    if (tg.closest('[data-all]')) { S.day = null; renderWeek(); renderTimeline(); renderIdea(); $('[data-live]').textContent = t('Showing the whole week'); root.querySelector('.ap-day')?.focus(); return; }
    const go = tg.closest('[data-idea-go]'); if (go) { if (go.getAttribute('aria-disabled') !== 'true') draftIdea(go.dataset.ideaGo); return; }
    const no = tg.closest('[data-idea-no]');
    if (no) { S.ideaDone.add(no.dataset.ideaNo); ui.session.set(K.ideas, [...S.ideaDone]); renderIdea(); renderWeek(); renderStats(); ui.toast('No problem. I’ll keep an eye out.', { tone: 'neural', icon: 'sparkle' }); $('[data-new]')?.focus(); return; }
    const see = tg.closest('[data-see]'); if (see) { flash(see.dataset.see); return; }
    const act = tg.closest('[data-act]'); if (!act) return;
    const p = findPost(act.closest('[data-id]')?.dataset.id); if (!p) return;
    const a = act.dataset.act;
    if (a === 'dl') openPostDownload(p).catch(err => { console.error(err); ui.toast("Couldn't open that. Try again.", { tone: 'warn', icon: 'alert' }); });
    else if (a === 'copy') copyCaption(p);
    else if (a === 'edit' || a === 'schedule') openComposer({ post: p });
  }, sig);

  /* ---------------------------------------------------------------- first paint + the orchestrated entrance */
  renderAll({ animate: true });
  if (S.highlight) flash(S.highlight);
  ctx.launch.then(() => requestAnimationFrame(() => {
    if (ctx.signal.aborted) return;
    root.querySelector('.ap-title')?.classList.add('is-in');
    root.classList.add('is-live');
    const tt = setTimeout(() => root.classList.add('is-settled'), reduce ? 0 : 1700);
    ctx.onCleanup(() => clearTimeout(tt));
  }));
}
