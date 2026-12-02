// #autopost · Auto Post. Owned by the Auto Post builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/autopost.css (.v-autopost).
//   Hero ("YOUR WEEK, SORTED.") with three live counts → the week strip (next 7 days, dots per post, closed days, the
//   quiet day Conroy noticed; tap a day to filter) → Conroy's gentle suggestion for a quiet day ("Draft it for me": the
//   brain thinks, a draft appears) → the scheduled timeline (a gold circuit line with a node per day) → Drafts, each with
//   Download caption + media (the shared Download sheet: ZIP of caption TXT + the media file, or each one alone) →
//   "New post" (a sheet: media, caption with "Write it for me", platform, day, time).
//   The one orchestrated moment: on entry the days stagger in, their dots pop and the circuit line draws down.
//   "Send to Auto Post" in Create lands here as #autopost?from=create and becomes a new draft; captions sent from the
//   Conroy chat (ui.store "conroy-autopost-outbox") become drafts marked "By Conroy".
// Platform names are text only (no other brands' logos). Everything is SAMPLE data; nothing is really posted (demo).
import { makeZip, slug } from '../downloads.js';
import { mediaInfo, renderBoxPreview } from './create.js';

export const meta = { title: 'Auto Post' };

const PLATFORMS = ['Instagram', 'Facebook', 'WhatsApp Status'];
const MEDIA_KEYS = ['promo-silk-press', 'promo-silk-press-square', 'promo-clip'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const wait = ms => new Promise(r => setTimeout(r, ms));
const boxCache = new Map();
function boxThumb(finish) {
  if (!boxCache.has(finish)) boxCache.set(finish, renderBoxPreview({ finish, width: 360 }).then(c => c.toDataURL('image/jpeg', .86)).catch(() => ''));
  return boxCache.get(finish);
}

export function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const reduce = ctx.reduceMotion;
  const today = data.jaToday();
  const days = Array.from({ length: 7 }, (_, i) => data.addDays(today, i));
  const dayKey = iso => DAY_KEYS[data.weekday(iso)];
  const openOn = iso => (DEMO.hours[dayKey(iso)] || []).length > 0;
  const hoursOn = iso => (DEMO.hours[dayKey(iso)] || [])[0];
  const dayName = iso => data.DAY_NAMES[dayKey(iso)];
  const shortDay = (iso, i) => (i === 0 ? 'Today' : data.fmtDate(iso, { weekday: 'short' }));
  const fullDate = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
  const relWord = iso => { const n = data.daysBetween(today, iso); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : ''; };
  const sun = hoursOn(days.find(d => dayKey(d) === 'sun') || today) || (DEMO.hours.sun || [])[0];
  const sunHours = sun ? `${data.fmtTime(sun[0])} to ${data.fmtTime(sun[1])}` : '';

  /* ---------------------------------------------------------------- state (demo posts + this device's changes) */
  const valid = p => p && typeof p.id === 'string' && typeof p.caption === 'string' && PLATFORMS.includes(p.platform) && typeof p.media === 'string';
  let mine = (ui.store.get('autopost-mine', []) || []).filter(valid).filter(p => p.status === 'draft' || (p.date && p.date >= today));
  let hidden = new Set((ui.store.get('autopost-hidden', []) || []).filter(x => typeof x === 'string'));
  const S = { day: null, highlight: null, ideaDone: new Set(ui.session.get('autopost-ideas', []) || []), ideaBusy: false };
  const save = () => { ui.store.set('autopost-mine', mine.slice(-40)); ui.store.set('autopost-hidden', [...hidden]); };
  const all = () => [...DEMO.posts.filter(p => !hidden.has(p.id)), ...mine];
  const scheduled = () => all().filter(p => p.status === 'scheduled' && p.date && p.date >= today && p.date <= days[6])
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const drafts = () => all().filter(p => p.status === 'draft').sort((a, b) => (b.made || 0) - (a.made || 0));
  const onDay = iso => scheduled().filter(p => p.date === iso);
  const quietDays = () => days.filter(d => openOn(d) && !onDay(d).length);
  const ideaDay = () => {
    if (S.day && openOn(S.day) && !onDay(S.day).length && !S.ideaDone.has(S.day)) return S.day;
    return quietDays().find(d => d > today && !S.ideaDone.has(d) && !drafts().some(p => p.suggest === d)) || null;
  };

  /* ---------------------------------------------------------------- copy Conroy writes (from the demo facts) */
  function captionFor(media, day) {
    if (day) {
      const h = hoursOn(day);
      return `${dayName(day)} chairs are open ${h ? `${data.fmtTime(h[0])} to ${data.fmtTime(h[1])}` : 'all day'}. Wash & Set, braids or a fresh silk press. Book your chair on WhatsApp.`;
    }
    if (media === 'promo-silk-press-square') return 'Sunday chairs are filling up. Message us on WhatsApp to book your silk press.';
    if (media === 'promo-clip') return `Silk Press Sunday${sunHours ? `, ${sunHours}` : ''}. Sleek, shiny, swing-ready hair. Book your chair on WhatsApp.`;
    if (String(media).startsWith('box3d')) return 'Silk Press Sunday is here. Book your Sunday chair on WhatsApp.';
    return `Silk Press Sunday is here. Sleek, shiny, swing-ready hair${sunHours ? `, every Sunday ${sunHours}` : ''}. Book your chair on WhatsApp.`;
  }
  const capHTML = s => esc(s).replace(/\[[^\]]+\]/g, m => `<mark class="ap-ph">${m}</mark>`);

  /* ---------------------------------------------------------------- the hand-off from Create */
  if (ctx.params.get('from') === 'create') {
    const ho = ui.session.get('autopost-handoff', null);
    if (ho && typeof ho.media === 'string') {
      const post = { id: `m${Date.now().toString(36)}`, date: null, time: null, platform: 'Instagram', media: ho.media, status: 'draft',
        caption: captionFor(ho.media), from: 'create', trim: Array.isArray(ho.trim) ? ho.trim.slice(0, 2).map(Number) : null, made: Date.now() };
      mine.push(post); save(); ui.session.remove('autopost-handoff');
      S.highlight = post.id;
      setTimeout(() => ui.toast('Draft added from Create. Add a time when you are ready.', { tone: 'success', icon: 'check' }), 450);
    }
  }

  /* ---------------------------------------------------------------- captions sent from the Conroy chat ("Send to Auto Post") */
  {
    const box = ui.store.get('conroy-autopost-outbox', []);
    const sent = (Array.isArray(box) ? box : []).filter(d => d && typeof d.caption === 'string' && d.caption.trim());
    if (sent.length) {
      let newest = null;
      sent.forEach(d => {
        const id = `c-${String(d.id || d.at || Date.now()).replace(/[^\w-]/g, '')}`;
        if (mine.some(p => p.id === id)) return;
        const post = { id, date: null, time: null, platform: 'Instagram', media: typeof d.media === 'string' && d.media ? d.media : 'promo-silk-press',
          status: 'draft', caption: d.caption, from: 'conroy', trim: null, made: Number(d.at) || Date.now() };
        mine.push(post); newest = post;
      });
      ui.store.set('conroy-autopost-outbox', []);
      if (newest) { save(); S.highlight = S.highlight || newest.id; }
    }
  }

  /* ---------------------------------------------------------------- markup helpers */
  const fmtTrim = t => `0:${Number(t).toFixed(1).padStart(4, '0')}`;
  function thumb(post, cls = '') {
    const m = mediaInfo(post.media);
    const img = m.thumb ? `<img src="${esc(m.thumb)}" alt="" width="${m.w >= m.h ? 480 : 480}" height="${Math.round(480 * m.h / m.w)}" loading="lazy">`
      : `<img data-box="${esc(m.finish)}" alt="" width="360" height="450" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`;
    const badge = m.kind === 'video' ? `<span class="ap-media__badge">${icon('play', { size: 14 })}0:09</span>` : String(post.media).startsWith('box3d') ? `<span class="ap-media__badge">${icon('cube', { size: 14 })}3D</span>` : '';
    return `<span class="ap-media ${cls}" style="--ar:${m.w}/${m.h}">${img}${badge}</span>`;
  }
  const postLabel = p => p.status === 'draft' ? `draft for ${p.platform}` : `${p.platform} post, ${fullDate(p.date)} at ${data.fmtTime(p.time)}`;
  function postCard(p) {
    return `<li><article class="ap-post${S.highlight === p.id ? ' is-new' : ''}" data-id="${esc(p.id)}">
      ${thumb(p)}
      <div class="ap-post__body">
        <p class="ap-post__meta"><span class="ap-post__time tnum">${esc(data.fmtTime(p.time))}</span><span class="ap-plat">${esc(p.platform)}</span></p>
        <p class="ap-post__cap">${capHTML(p.caption)}</p>
        <div class="ap-post__acts">
          <button class="btn btn--icon btn--quiet" type="button" data-act="edit" aria-label="Edit the ${esc(postLabel(p))}">${icon('edit')}</button>
          <button class="btn btn--icon btn--quiet" type="button" data-act="copy" aria-label="Copy the caption of the ${esc(postLabel(p))}">${icon('copy')}</button>
          <button class="btn btn--icon ap-dl" type="button" data-act="dl" aria-label="Download the ${esc(postLabel(p))}: caption and media">${icon('download')}</button>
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
          <div class="ap-draft__tags"><span class="pill pill--warn">Draft</span><span class="ap-plat">${esc(p.platform)}</span>${from}
            <button class="btn btn--icon btn--quiet ap-draft__copy" type="button" data-act="copy" aria-label="Copy the draft caption">${icon('copy')}</button></div>
          <p class="ap-draft__cap">${capHTML(p.caption)}</p>
          ${p.suggest ? `<p class="ap-draft__when">${icon('calendar', { size: 16 })}Conroy suggests ${esc(dayName(p.suggest))}</p>` : ''}
          ${p.trim ? `<p class="ap-draft__when">${icon('scissors', { size: 16 })}Trim ${fmtTrim(p.trim[0])} to ${fmtTrim(p.trim[1])}</p>` : ''}
        </div>
      </div>
      <div class="ap-draft__acts">
        <button class="btn btn--ghost btn--sm" type="button" data-act="dl">${icon('download')}<span>Download caption + media</span></button>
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
      <p class="ap-lede">Pick a time once and Conroy posts it for you. Everything here is sample, and nothing is really posted.</p>
    </div>
    <div class="ap-head__side">
      <ul class="ap-stats" role="list" data-stats></ul>
      <button class="btn btn--gold btn--lg ap-new ap-new--top" type="button" data-new>${icon('plus')}<span>New post</span></button>
    </div>
  </header>

  <section class="ap-weekwrap" aria-labelledby="ap-week-h">
    <div class="ap-weekhead">
      <h2 class="eyebrow" id="ap-week-h">Your week</h2>
      <p class="ap-legend" aria-hidden="true"><span><i class="ap-dot"></i>Scheduled</span><span><i class="ap-dot ap-dot--idea"></i>Quiet day</span></p>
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
      <li class="ap-stat ap-stat--idea"><span class="num num--sm tnum" data-n="${n.q}">${n.q}</span><span class="ap-stat__l">${n.q === 1 ? 'Quiet day' : 'Quiet days'}</span></li>`;
    if (animate) el.querySelectorAll('[data-n]').forEach(x => ui.countUp(x, Number(x.dataset.n), { duration: 900, format: v => String(Math.round(v)) }));
  }
  function renderWeek() {
    const idea = ideaDay();
    $('[data-week]').innerHTML = days.map((d, i) => {
      const ps = onDay(d), open = openOn(d), isIdea = d === idea;
      const label = `${i === 0 ? 'Today, ' : ''}${fullDate(d)}: ${ps.length ? `${ps.length} post${ps.length > 1 ? 's' : ''} scheduled` : open ? 'nothing scheduled, a quiet day' : 'closed'}`;
      return `<button class="ap-day${i === 0 ? ' is-today' : ''}${open ? '' : ' is-closed'}" type="button" data-day="${d}" aria-pressed="${S.day === d}" aria-label="${esc(label)}" style="--i:${Math.min(i, 5)}">
        <span class="ap-day__name">${esc(shortDay(d, i))}</span>
        <span class="ap-day__num tnum">${esc(data.fmtDate(d, { day: 'numeric' }))}</span>
        <span class="ap-day__dots" aria-hidden="true">${ps.map((_, k) => `<i class="ap-dot" style="--k:${k}"></i>`).join('')}${!ps.length && isIdea ? '<i class="ap-dot ap-dot--idea"></i>' : ''}${!open ? '<i class="ap-dash"></i>' : ''}</span>
        <span class="ap-day__list" aria-hidden="true">${ps.slice(0, 2).map(p => `<span><b class="tnum">${esc(data.fmtTime(p.time))}</b>${esc(p.platform)}</span>`).join('')}${!ps.length ? `<span class="ap-day__none">${open ? (isIdea ? 'Quiet · idea' : 'Quiet') : 'Closed'}</span>` : ''}</span>
      </button>`;
    }).join('');
  }
  function renderTimeline() {
    const list = scheduled().filter(p => !S.day || p.date === S.day);
    const groups = [];
    list.forEach(p => { let g = groups.find(x => x.date === p.date); if (!g) groups.push(g = { date: p.date, posts: [] }); g.posts.push(p); });
    $('[data-sched-h]').textContent = S.day ? `${dayName(S.day)}, ${data.fmtDate(S.day, { day: 'numeric', month: 'short' })}` : 'Going out this week';
    $('[data-all]').hidden = !S.day;
    const host = $('[data-tl]');
    if (!groups.length) {
      const open = S.day ? openOn(S.day) : true;
      host.innerHTML = `<div class="ap-empty card card--flat">
        <span class="icon-tile icon-tile--lg">${icon('calendar')}</span>
        <h3 class="display display--h3">${S.day ? (open ? 'A quiet day.' : 'You’re closed.') : 'Nothing yet.'}</h3>
        <p>${S.day ? (open ? `Nothing is scheduled for ${esc(dayName(S.day))}. Plan one now, or let Conroy draft it.` : `${esc(dayName(S.day))} is a closed day in your sample hours. A post can still go out.`) : 'Plan your first post and Conroy will send it at the time you pick.'}</p>
        <button class="btn btn--solid" type="button" data-plan="${esc(S.day || '')}">${icon('plus')}<span>Plan a post${S.day ? ` for ${esc(dayName(S.day))}` : ''}</span></button>
      </div>`;
    } else {
      host.innerHTML = `<ol class="ap-tl" role="list">${groups.map(g => `
        <li class="ap-tl__group">
          <h3 class="ap-tl__date"><span class="ap-tl__node" aria-hidden="true"></span><span class="ap-tl__day">${esc(dayName(g.date))}</span><span class="ap-tl__sub">${esc(data.fmtDate(g.date, { day: 'numeric', month: 'short' }))}${relWord(g.date) ? ` · ${relWord(g.date)}` : ''}</span></h3>
          <ul class="ap-tl__posts" role="list">${g.posts.map(postCard).join('')}</ul>
        </li>`).join('')}</ol>`;
    }
    fillBoxThumbs(host);
  }
  function renderIdea() {
    const host = $('[data-idea]'), d = ideaDay();
    if (S.ideaBusy) return;
    if (!d) { host.innerHTML = ''; return; }
    const h = hoursOn(d);
    host.innerHTML = `<section class="card card--neural ap-idea" aria-labelledby="ap-idea-h" data-idea-card>
      <div class="ap-idea__head">
        <conroy-mark size="58"></conroy-mark>
        <div><p class="eyebrow eyebrow--neural">Conroy · Idea</p><h2 class="ap-idea__title" id="ap-idea-h">${esc(dayName(d))} looks quiet.</h2></div>
      </div>
      <p class="ap-idea__text">Want me to draft a post for it? You’re open ${h ? `${esc(data.fmtTime(h[0]))} to ${esc(data.fmtTime(h[1]))}` : ''} that day (sample hours).</p>
      <div class="ap-idea__acts">
        <button class="btn btn--neural" type="button" data-idea-go="${d}">${icon('sparkle')}<span class="neural-text">Draft it for me</span></button>
        <button class="btn btn--quiet" type="button" data-idea-no="${d}">Not now</button>
      </div>
    </section>`;
  }
  function renderDrafts() {
    const ds = drafts(), host = $('[data-drafts]');
    host.innerHTML = ds.length ? ds.map(draftCard).join('') : `<div class="ap-empty ap-empty--sm card card--flat"><p>No drafts right now. Send something from Create, or tap New post.</p></div>`;
    fillBoxThumbs(host);
  }
  function fillBoxThumbs(host) {
    host.querySelectorAll('img[data-box]').forEach(async img => { const u = await boxThumb(img.dataset.box || 'gold'); if (u && img.isConnected) img.src = u; });
  }
  function renderAll({ animate = false } = {}) { renderStats(animate); renderWeek(); renderTimeline(); renderIdea(); renderDrafts(); }

  /* ---------------------------------------------------------------- find a post */
  const findPost = id => all().find(p => p.id === id);
  function removePost(p) {
    if (DEMO.posts.some(x => x.id === p.id)) hidden.add(p.id); else mine = mine.filter(x => x.id !== p.id);
  }
  function flash(id) {
    S.highlight = id;
    requestAnimationFrame(() => {
      const el = root.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (el) { el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); }
      setTimeout(() => { root.querySelectorAll('.is-new').forEach(x => x.classList.remove('is-new')); S.highlight = null; }, 2600);
    });
  }

  /* ---------------------------------------------------------------- Download: caption + media (the shared sheet) */
  function captionFile(p) {
    const m = mediaInfo(p.media);
    return [
      p.caption, '',
      `Platform: ${p.platform}`,
      p.status === 'draft' ? 'When: not scheduled yet (draft)' : `When: ${fullDate(p.date)}, ${data.fmtTime(p.time)} (Jamaica time)`,
      `Media: ${mediaName(p, m)}`,
      p.trim ? `Trim chosen in Create: ${fmtTrim(p.trim[0])} to ${fmtTrim(p.trim[1])}` : null,
      '', `Sample post for ${DEMO.business.name} (demo), made with Meet Conroy.`,
    ].filter(x => x != null).join('\r\n') + '\r\n';
  }
  function mediaName(p, m = mediaInfo(p.media)) { return m.kind === 'video' ? 'silk-press-sunday-clip.mp4' : `${slug(m.title)}.${m.file.ext}`; }
  async function mediaBlobEntry(p) {
    const m = mediaInfo(p.media), name = mediaName(p, m);
    return m.file.url ? { name, url: m.file.url } : { name, data: await m.render() };
  }
  async function openPostDownload(p) {
    const m = mediaInfo(p.media);
    const base = slug(p.status === 'draft' ? `draft-${p.platform}` : `post-${p.platform}-${p.date}`);
    let thumbOpt = m.thumb ? { src: m.thumb, alt: '' } : { icon: 'image' };
    if (!m.thumb && m.finish) { const u = await boxThumb(m.finish); if (u) thumbOpt = { src: u, alt: '' }; }
    const mediaFmt = m.file.url ? { id: 'media', label: m.kind === 'video' ? 'Video · MP4' : 'Image · PNG', ext: m.file.ext, mime: m.file.mime, url: m.file.url, filename: mediaName(p, m) }
      : { id: 'media', label: 'Image · PNG', ext: 'png', mime: 'image/png', sizeHint: 'made on this device', make: () => m.render(), filename: mediaName(p, m) };
    return ui.openDownloadSheet({
      title: p.status === 'draft' ? `Draft for ${p.platform}` : `${p.platform} post · ${data.fmtDate(p.date)}, ${data.fmtTime(p.time)}`,
      subtitle: `Sample · caption + ${m.kind === 'video' ? 'video' : 'image'}`, thumb: thumbOpt,
      formats: [
        { id: 'zip', label: 'Caption + media · ZIP', ext: 'zip', mime: 'application/zip', sizeHint: `caption.txt + ${m.kind === 'video' ? 'MP4' : 'PNG'}`,
          make: async () => makeZip([{ name: 'caption.txt', data: captionFile(p) }, await mediaBlobEntry(p)]), filename: `${base}.zip` },
        { id: 'txt', label: 'Caption · TXT', ext: 'txt', mime: 'text/plain;charset=utf-8', make: () => captionFile(p), filename: `${base}-caption.txt` },
        mediaFmt,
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
    const mediaKeys = [...new Set([...MEDIA_KEYS, ...all().map(p => p.media).filter(k => /^box3d:(gold|midnight)$/.test(k))])];
    let media = post ? post.media : MEDIA_KEYS[0];
    let platform = post ? post.platform : PLATFORMS[0];
    const defDay = (post && (post.date || post.suggest)) || day || ideaDay() || days[1];
    const body = document.createElement('div'); body.className = 'stack'; body.style.gap = '22px';
    body.innerHTML = `
      <div class="field">
        <p class="label" id="apc-m-l">What to post</p>
        <div class="apc-media" role="radiogroup" aria-labelledby="apc-m-l">${mediaKeys.map(k => { const m = mediaInfo(k); return `
          <button type="button" class="apc-opt" role="radio" data-media="${esc(k)}" aria-checked="${k === media}" tabindex="${k === media ? 0 : -1}">
            ${m.thumb ? `<img src="${esc(m.thumb)}" alt="" width="96" height="${Math.round(96 * m.h / m.w)}">` : `<img data-box="${esc(m.finish)}" alt="" width="96" height="120" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`}
            <span>${esc(m.short)}</span></button>`; }).join('')}</div>
      </div>
      <div class="field">
        <div class="apc-caphead"><label class="label" for="apc-cap">Caption</label>
          <button type="button" class="btn btn--neural btn--sm" data-write>${icon('sparkle')}<span class="neural-text">Write it for me</span></button></div>
        <textarea class="textarea" id="apc-cap" rows="4" maxlength="2200" aria-describedby="apc-cap-h">${esc(post ? post.caption : '')}</textarea>
        <span class="hint" id="apc-cap-h">Plain words or Patois. Put your price in, or leave [YOUR PRICE] for later.</span>
      </div>
      <div class="field">
        <p class="label" id="apc-p-l">Where</p>
        <div class="chips" role="radiogroup" aria-labelledby="apc-p-l">${PLATFORMS.map(p => `<button type="button" class="chip" role="radio" data-plat="${esc(p)}" aria-checked="${p === platform}" tabindex="${p === platform ? 0 : -1}">${esc(p)}</button>`).join('')}</div>
      </div>
      <div class="apc-when">
        <div class="field"><label class="label" for="apc-day">Day</label>
          <select class="select" id="apc-day">${days.map((d, i) => `<option value="${d}"${d === defDay ? ' selected' : ''}>${esc(i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : data.fmtDate(d))}${openOn(d) ? '' : ' · closed'}</option>`).join('')}</select></div>
        <div class="field"><label class="label" for="apc-time">Time</label><input class="input" id="apc-time" type="time" value="${esc((post && post.time) || '10:00')}" step="300"></div>
      </div>
      <p class="small muted">${icon('info', { size: 16 })} Demo: nothing is really posted. Times are Jamaica time.</p>`;
    const s = ui.openSheet({
      title: isEdit ? 'Edit post' : post ? 'Schedule this draft' : 'New post', eyebrow: 'Auto Post', body, size: 'md', className: 'v-autopost apc-sheet',
      foot: `<button class="btn btn--gold btn--lg btn--block" type="button" data-submit>${icon('calendar')}<span>${isEdit ? 'Save changes' : 'Schedule post'}</span></button>
             ${isEdit ? '' : '<button class="btn btn--ghost btn--block" type="button" data-draft>Save as draft</button>'}`,
    });
    body.querySelectorAll('img[data-box]').forEach(async img => { const u = await boxThumb(img.dataset.box || 'gold'); if (u && img.isConnected) img.src = u; });
    const radios = (sel, attr, set) => {
      const rs = [...body.querySelectorAll(sel)];
      const pick = r => { rs.forEach(x => { const on = x === r; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; }); set(r.dataset[attr]); };
      rs.forEach((r, i) => {
        r.addEventListener('click', () => pick(r));
        r.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = rs[(i + d + rs.length) % rs.length]; n.focus(); pick(n); });
      });
    };
    radios('[data-media]', 'media', v => { media = v; });
    radios('[data-plat]', 'plat', v => { platform = v; });
    const ta = body.querySelector('#apc-cap'), hint = body.querySelector('#apc-cap-h');
    body.querySelector('[data-write]').addEventListener('click', async e => {
      const b = e.currentTarget; if (b.getAttribute('aria-disabled') === 'true') return;
      const day = body.querySelector('#apc-day').value;
      const text = media === 'promo-silk-press-square' || media === 'promo-clip' || dayKey(day) === 'sun' || String(media).startsWith('box3d') ? captionFor(media) : captionFor(media, openOn(day) ? day : null);
      b.setAttribute('aria-disabled', 'true'); ta.removeAttribute('aria-invalid');
      if (reduce) ta.value = text;
      else { ta.value = ''; for (let i = 0; i <= text.length; i += 3) { ta.value = text.slice(0, i); await wait(12); if (!ta.isConnected) return; } ta.value = text; }
      b.removeAttribute('aria-disabled'); hint.textContent = 'Conroy wrote this. Change anything you like.'; ui.announce('Caption written');
    });
    const finish = status => {
      const caption = ta.value.trim();
      if (!caption) { ta.setAttribute('aria-invalid', 'true'); hint.textContent = 'Add a caption first, or tap Write it for me.'; ta.focus(); return; }
      const date = body.querySelector('#apc-day').value, time = body.querySelector('#apc-time').value || '10:00';
      const np = { id: `m${Date.now().toString(36)}`, date: status === 'scheduled' ? date : null, time: status === 'scheduled' ? time : null, platform, media, status, caption: caption.slice(0, 2200),
        from: post?.from, trim: post?.trim || null, suggest: status === 'draft' ? (post?.suggest || null) : null, made: Date.now() };
      if (post) removePost(post);
      mine.push(np); save();
      s.close();
      S.day = null; renderAll();
      flash(np.id);
      ui.toast(status === 'scheduled' ? `Scheduled for ${data.fmtDate(date)}, ${data.fmtTime(time)}` : 'Saved as a draft', { tone: 'success', icon: 'check' });
      ui.announce(status === 'scheduled' ? `Scheduled for ${fullDate(date)} at ${data.fmtTime(time)}` : 'Saved as a draft');
    };
    s.foot.querySelector('[data-submit]').addEventListener('click', () => finish('scheduled'));
    s.foot.querySelector('[data-draft]')?.addEventListener('click', () => finish('draft'));
  }

  /* ---------------------------------------------------------------- Conroy's idea: "Draft it for me" */
  async function draftIdea(d) {
    if (S.ideaBusy) return;
    S.ideaBusy = true;
    const card = $('[data-idea-card]'), mark = card?.querySelector('conroy-mark');
    card?.querySelectorAll('button').forEach(b => b.setAttribute('aria-disabled', 'true'));
    if (mark) mark.state = 'thinking';
    const txt = card?.querySelector('.ap-idea__text'); if (txt) txt.textContent = 'On it. Writing something for your regulars…';
    ui.announce('Conroy is drafting a post');
    await wait(reduce ? 200 : 1500);
    if (ctx.signal.aborted) return;
    const np = { id: `c${Date.now().toString(36)}`, date: null, time: null, platform: 'Instagram', media: 'promo-silk-press-square', status: 'draft',
      caption: captionFor('promo-silk-press-square', d), from: 'conroy', suggest: d, made: Date.now() };
    mine.push(np); save();
    S.ideaDone.add(d); ui.session.set('autopost-ideas', [...S.ideaDone]);
    try { mark?.success(); } catch (e) {}
    if (card) {
      card.classList.add('is-done');
      card.querySelector('.ap-idea__title').textContent = 'Done. It’s in your drafts.';
      txt.textContent = `A ${dayName(d)} post with your hours. Check it, then schedule it.`;
      card.querySelector('.ap-idea__acts').innerHTML = `<button class="btn btn--solid" type="button" data-see="${np.id}">${icon('arrow-right')}<span>See the draft</span></button>`;
    }
    S.ideaBusy = false;
    renderStats(); renderWeek(); renderDrafts();
    const el = root.querySelector(`[data-id="${CSS.escape(np.id)}"]`); el?.classList.add('is-new');
    ui.toast(`Conroy drafted a ${dayName(d)} post`, { tone: 'neural', icon: 'sparkle' });
  }

  /* ---------------------------------------------------------------- events */
  root.addEventListener('click', e => {
    const t = e.target;
    const nb = t.closest('[data-new]'); if (nb) return openComposer();
    const plan = t.closest('[data-plan]'); if (plan) return openComposer({ day: plan.dataset.plan || null });
    const dayB = t.closest('[data-day]');
    if (dayB) {
      S.day = S.day === dayB.dataset.day ? null : dayB.dataset.day;
      renderWeek(); renderTimeline(); renderIdea();
      $('[data-live]').textContent = S.day ? `Showing ${fullDate(S.day)}: ${onDay(S.day).length || 'no'} posts` : 'Showing the whole week';
      root.querySelector(`[data-day="${S.day || dayB.dataset.day}"]`)?.focus();
      return;
    }
    if (t.closest('[data-all]')) { S.day = null; renderWeek(); renderTimeline(); renderIdea(); $('[data-live]').textContent = 'Showing the whole week'; root.querySelector('.ap-day')?.focus(); return; }
    const go = t.closest('[data-idea-go]'); if (go) { if (go.getAttribute('aria-disabled') !== 'true') draftIdea(go.dataset.ideaGo); return; }
    const no = t.closest('[data-idea-no]');
    if (no) { S.ideaDone.add(no.dataset.ideaNo); ui.session.set('autopost-ideas', [...S.ideaDone]); renderIdea(); renderWeek(); renderStats(); ui.toast('No problem. I’ll keep an eye out.', { tone: 'neural', icon: 'sparkle' }); $('[data-new]')?.focus(); return; }
    const see = t.closest('[data-see]'); if (see) { flash(see.dataset.see); return; }
    const act = t.closest('[data-act]'); if (!act) return;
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
    const t = setTimeout(() => root.classList.add('is-settled'), reduce ? 0 : 1700);
    ctx.onCleanup(() => clearTimeout(t));
  }));
}

