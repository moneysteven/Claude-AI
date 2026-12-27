// #notes · Smart Notes. Owned by the Smart Notes builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/notes.css (.v-notes)
//   1. Hero (eyebrow + caps headline) and the note picker (ARIA tabs; #notes?id=n2 deep-links a note)
//   2. The recording player: a waveform you can scrub (a real <input type="range"> under it), play / pause, back and
//      forward 10 s, speed. The demo has no audio (owner's recordings only), so playback is simulated and says so.
//   3. The transcript, with the playing line lit word by word; tap a line to play from there
//   4. Conroy's summary · the encrypted-backup status · Keep a copy: real TXT / Markdown / PDF files
// The one orchestrated moment: the waveform rises out of its centre line, left to right, and the backup seal locks.
// Everything here is SAMPLE data for the demo salon.
import * as data from '../data.js';
import { makePDF, slug } from '../downloads.js';
import { creditText } from '../credit.js';
import { ask } from '../ai.js';
import * as brain from '../brain.js';
import { addMade, removeMade } from '../made.js';
import { retryable } from '../thinking.js';

export const meta = { title: 'Smart Notes' };

/* ==================================================================== shared helpers (the Library uses these too) */
const DEMO = data.DEMO;
const fmtLong = iso => data.fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const durOf = n => n.duration || Math.max(20, Math.round(n.transcript.split(/\s+/).length * 2.2));   // sample length
export const clock = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A note as Markdown (with its summary and transcript). */
export function noteMarkdown(n) {
  return `# ${n.title}\n\n_Sample note · ${DEMO.business.name} · ${fmtLong(n.made)} · ${clock(durOf(n))} · ${n.backup}_\n\n`
    + `## Conroy's summary\n\n${n.summary.map(s => `- ${s}`).join('\n')}\n\n## Transcript\n\n${sentences(n.transcript).join('\n\n')}\n\n`
    + `---\n${creditText('en')}. Downloading keeps a copy for you and doesn't use your plan.\n`;
}
/** A note as plain text. */
export function noteText(n) {
  return `${n.title}\nSample note · ${DEMO.business.name} · ${fmtLong(n.made)} · ${clock(durOf(n))}\n${n.backup}\n\n`
    + `CONROY'S SUMMARY\n${n.summary.map(s => `- ${s}`).join('\n')}\n\nTRANSCRIPT\n${sentences(n.transcript).join('\n')}\n\n${creditText('en')}\n`;
}
/** A note as a branded PDF (jsPDF, made on the device). */
export function notePDF(n) {
  return makePDF({
    eyebrow: 'Smart note', title: n.title, subtitle: `${DEMO.business.name} · ${fmtLong(n.made)}`,
    meta: ['Sample data', `Recording ${clock(durOf(n))}`, n.backup],
    blocks: [
      { h: "Conroy's summary" }, { list: n.summary },
      { h: 'Transcript' }, ...sentences(n.transcript).map(s => ({ p: s })),
      { note: 'Your own recordings also download as audio. This sample note has no audio file.' },
    ],
  });
}
function sentences(text) { return (String(text).match(/[^.!?]+[.!?]+(\s|$)/g) || [text]).map(s => s.trim()).filter(Boolean); }

/* ---------------------------------------------------------------- the waveform (deterministic, speech-like) */
function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function rng(seed) { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
/** Loudness 0..1 at x (0..1). `gaps` are pauses between sentences (0..1), where the voice drops. */
export function speech(seed, x, gaps = []) {
  const r = rng(hash(seed)), ph = Array.from({ length: 6 }, () => r() * 6.283), T = Math.PI * 2;
  let v = .52 + .22 * Math.sin(T * x * 2.3 + ph[0]) + .14 * Math.sin(T * x * 6.1 + ph[1]) + .12 * Math.sin(T * x * 13.7 + ph[2]) + .1 * Math.sin(T * x * 29.3 + ph[3]);
  v *= .5 + .5 * Math.abs(Math.sin(Math.PI * x * 47 + ph[4])) * (.75 + .25 * Math.sin(T * x * 3.3 + ph[5]));
  gaps.forEach(g => { const d = Math.abs(x - g); if (d < .022) v *= .1 + .9 * (d / .022); });
  v *= Math.min(1, x / .025, (1 - x) / .025);
  return Math.max(.07, Math.min(1, v * 1.25));
}
/** Small decorative waveform SVG (Library thumbnails, note tabs). */
export function waveBars(seed, count = 30, scale = 1) {
  const W = count * 5;
  let rects = '';
  for (let i = 0; i < count; i++) {
    const h = Math.max(3, speech(seed, (i + .5) / count) * 36 * Math.min(1, scale));
    rects += `<rect x="${i * 5 + 1}" y="${(20 - h / 2).toFixed(1)}" width="3" height="${h.toFixed(1)}" rx="1.5"/>`;
  }
  return `<svg viewBox="0 0 ${W} 40" preserveAspectRatio="none" fill="currentColor" aria-hidden="true" focusable="false">${rects}</svg>`;
}

/* ==================================================================== the view */
export async function mount(root, ctx) {
  // CHANGES §8: a business the person added gets its own notes (a first-note prompt), never the salon's samples
  if (ctx.business && ctx.biz && !ctx.business.isSample(ctx.biz)) return mountStarter(root, ctx);
  return mountSample(root, ctx);
}

/** The Brain line: important things from notes also go to Conroy's Brain (only while the Brain is on). */
function brainLineHTML(icon) {
  let on = false; try { on = brain.isOn(); } catch (e) {}
  return on ? `<a class="nt-brainline" href="#brain"><span class="nt-brainline__ic" aria-hidden="true">${icon('brain', { size: 18 })}</span><span>Important things from your notes also go to Conroy’s Brain</span>${icon('chevron-right', { size: 18, cls: 'nt-brainline__go' })}</a>` : '';
}

async function mountSample(root, ctx) {
  const { ui, icon, esc } = ctx;
  const today = data.jaToday();
  const notes = DEMO.notes.map(prepare);
  let note = notes.find(n => n.id === ctx.params.get('id')) || notes[0];

  /** Split the transcript into timed sentences and words (weighted by length, with a pause after each sentence). */
  function prepare(n) {
    const dur = durOf(n);
    const ss = sentences(n.transcript);
    const weights = ss.map(s => s.length + 22), total = weights.reduce((a, b) => a + b, 0);
    let t = 0;
    const lines = ss.map((s, i) => {
      const len = dur * weights[i] / total, speak = len * (s.length / (s.length + 22));
      const ws = s.split(/\s+/), wl = ws.map(w => w.length + 1), wt = wl.reduce((a, b) => a + b, 0);
      let wtAcc = t;
      const words = ws.map((w, j) => { const at = wtAcc; wtAcc += speak * wl[j] / wt; return { w, t: at }; });
      const line = { text: s, t0: t, t1: t + len, words };
      t += len;
      return line;
    });
    return { ...n, dur, lines, gaps: lines.slice(0, -1).map(l => (l.t1 - (l.t1 - l.t0) * .07) / dur) };
  }

  root.innerHTML = `
  <header class="nt-hero" aria-labelledby="nt-h">
    <div class="nt-hero__glow" aria-hidden="true"><div class="ambient"></div></div>
    <div class="nt-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Smart notes</p><span class="pill pill--caps">Sample</span></div>
    <h1 class="display nt-hero__title" id="nt-h">
      <span class="mask"><span>SAY IT ONCE.</span></span>
      <span class="mask"><span class="gold">KEEP IT.</span></span>
    </h1>
    <p class="nt-hero__lede">Talk, and Conroy writes it down and sums it up. Every note has an encrypted backup, and it is yours to download any time.</p>
  </header>

  <div class="nt-tabs" role="tablist" aria-label="Your notes">
    ${notes.map(n => `
      <button class="nt-tab" type="button" role="tab" id="nt-tab-${esc(n.id)}" data-id="${esc(n.id)}" aria-controls="nt-panel" aria-selected="${n === note}" tabindex="${n === note ? 0 : -1}">
        <span class="nt-tab__icon" aria-hidden="true">${waveBars(n.id, 9, 1)}<span class="nt-tab__eq"><i></i><i></i><i></i></span></span>
        <span class="nt-tab__text"><span class="nt-tab__t">${esc(n.title)}</span><span class="nt-tab__m"><span>${esc(data.relDay(n.made, today))}</span><span class="tnum">${clock(n.dur)}</span></span></span>
      </button>`).join('')}
  </div>

  <div class="nt-panel tab-panel" id="nt-panel" role="tabpanel" tabindex="-1"></div>`;

  const tabs = [...root.querySelectorAll('.nt-tab')];
  const panel = root.querySelector('#nt-panel');
  let panelAbort = null, unbinds = [], player = null, firstPanel = true;

  /* ---------------------------------------------------------------- note picker (ARIA tabs, automatic activation) */
  const selectNote = (n, focus) => {
    if (n === note && !firstPanel) { if (focus) tabs.find(t => t.dataset.id === n.id)?.focus(); return; }
    note = n;
    tabs.forEach(t => { const on = t.dataset.id === n.id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    renderPanel();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectNote(notes.find(n => n.id === t.dataset.id)), { signal: ctx.signal });
    t.addEventListener('keydown', e => {
      const k = e.key, L = tabs.length;
      const to = k === 'ArrowRight' || k === 'ArrowDown' ? (i + 1) % L : k === 'ArrowLeft' || k === 'ArrowUp' ? (i - 1 + L) % L : k === 'Home' ? 0 : k === 'End' ? L - 1 : null;
      if (to == null) return; e.preventDefault(); selectNote(notes.find(n => n.id === tabs[to].dataset.id), true);
    }, { signal: ctx.signal });
  });

  /* ---------------------------------------------------------------- the note panel */
  const SKIP_BACK = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4.6 13.5A7.6 7.6 0 1 0 6.9 6.4"/><path d="M6.6 2.8v3.9h3.9"/><text x="12.3" y="15.6" text-anchor="middle" font-size="7.4" font-weight="800" font-family="Manrope,system-ui,sans-serif" fill="currentColor" stroke="none">10</text></svg>`;
  const SKIP_FWD = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19.4 13.5A7.6 7.6 0 1 1 17.1 6.4"/><path d="M17.4 2.8v3.9h-3.9"/><text x="11.7" y="15.6" text-anchor="middle" font-size="7.4" font-weight="800" font-family="Manrope,system-ui,sans-serif" fill="currentColor" stroke="none">10</text></svg>`;

  function renderPanel() {
    panelAbort?.abort(); unbinds.forEach(f => f()); unbinds = []; player?.stop();
    panelAbort = new AbortController();
    const signal = panelAbort.signal, n = note;
    panel.setAttribute('aria-labelledby', `nt-tab-${n.id}`);
    panel.innerHTML = `
    <div class="nt-layout">
      <div class="nt-main">
        <section class="card card--raised nt-player" aria-labelledby="nt-title">
          <div class="nt-player__glow" aria-hidden="true"></div>
          <div class="nt-player__head">
            <span class="icon-tile nt-player__tile" aria-hidden="true">${icon('mic')}</span>
            <div class="nt-player__titles">
              <p class="eyebrow">Voice note</p>
              <h2 class="nt-player__title" id="nt-title">${esc(n.title)}</h2>
              <p class="nt-player__meta"><span>${esc(data.fmtDate(n.made, { weekday: 'long', day: 'numeric', month: 'long' }))}</span><span class="tnum">${clock(n.dur)}</span></p>
            </div>
          </div>

          <div class="nt-wave" data-wave style="--p:0">
            <div class="nt-wave__bars nt-wave__bars--base" aria-hidden="true"></div>
            <div class="nt-wave__bars nt-wave__bars--played" aria-hidden="true"></div>
            <span class="nt-wave__head" aria-hidden="true"></span>
            <span class="nt-wave__tip tnum" aria-hidden="true" hidden>0:00</span>
            <input class="nt-wave__range" type="range" min="0" max="${n.dur}" step="0.1" value="0" aria-label="Seek in the recording" aria-valuetext="0:00 of ${clock(n.dur)}">
          </div>
          <div class="nt-time"><span class="tnum" data-cur>0:00</span><span class="tnum" data-left>-${clock(n.dur)}</span></div>

          <div class="nt-controls">
            <button class="btn btn--ghost btn--sm nt-speed" type="button" aria-label="Playback speed, 1 times">1×</button>
            <button class="btn btn--icon nt-skip" type="button" data-skip="-10" aria-label="Back 10 seconds">${SKIP_BACK}</button>
            <button class="nt-play" type="button" aria-label="Play the recording" data-state="paused">
              <span class="nt-play__ring" aria-hidden="true"></span>
              <span class="nt-play__ic nt-play__ic--play">${icon('play')}</span>
              <span class="nt-play__ic nt-play__ic--pause">${icon('pause')}</span>
              <span class="nt-play__ic nt-play__ic--again">${icon('refresh')}</span>
            </button>
            <button class="btn btn--icon nt-skip" type="button" data-skip="10" aria-label="Forward 10 seconds">${SKIP_FWD}</button>
            <span class="nt-controls__spacer" aria-hidden="true"></span>
          </div>
          <p class="nt-player__demo">${icon('info', { size: 16 })}<span>Demo playback. This sample note has no audio, so the player shows how it works with your own recordings.</span></p>
        </section>

        <section class="card nt-transcript" aria-labelledby="nt-tr-h">
          <div class="nt-sec-head">
            <h2 class="eyebrow eyebrow--gold" id="nt-tr-h">Transcript</h2>
            <button class="btn btn--quiet btn--sm" type="button" data-copy="transcript">${icon('copy')}<span>Copy</span></button>
          </div>
          <ol class="nt-lines" role="list">
            ${n.lines.map((l, i) => `<li><button class="nt-line" type="button" data-i="${i}" aria-label="Play from ${clock(l.t0)}: ${esc(l.text)}">
              <span class="nt-line__t tnum" aria-hidden="true">${clock(l.t0)}</span>
              <span class="nt-line__text" aria-hidden="true">${l.words.map(w => `<span class="nt-w">${esc(w.w)}</span>`).join(' ')}</span>
            </button></li>`).join('')}
          </ol>
          <p class="nt-hint">${icon('play', { size: 14 })}<span>Tap a line to play from there.</span></p>
        </section>
      </div>

      <aside class="nt-side" aria-label="About this note">
        <section class="card card--neural nt-sum" aria-labelledby="nt-sum-h">
          <div class="nt-sum__head">
            <conroy-mark size="48"></conroy-mark>
            <div><p class="eyebrow eyebrow--neural">Conroy's summary</p><h2 class="nt-sum__title" id="nt-sum-h">What to remember</h2></div>
          </div>
          <ol class="nt-sum__list" role="list">
            ${n.summary.map((s, i) => `<li><span class="nt-sum__n" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M40.2 35.8A20 20 0 1 1 39.3 11.1"/></svg>${i + 1}</span><span>${esc(s)}</span></li>`).join('')}
          </ol>
          <div class="nt-sum__actions">
            <button class="btn btn--quiet btn--sm" type="button" data-copy="summary">${icon('copy')}<span>Copy</span></button>
            <a class="btn btn--neural btn--sm" href="#conroy"><span class="neural-text">Ask Conroy about it</span></a>
            <a class="btn btn--quiet btn--sm" href="#run?view=guide&amp;note=${encodeURIComponent(n.id)}">${icon('note')}<span>Make a guide from this</span></a>
          </div>
        </section>

        <section class="card card--gold circuit nt-keep" aria-labelledby="nt-keep-h">
          <p class="eyebrow eyebrow--gold eyebrow--diamond">Keep a copy</p>
          <h2 class="display display--h3 nt-keep__title" id="nt-keep-h">Yours to <span class="gold">keep.</span></h2>
          <p class="nt-keep__sub">The note, Conroy's summary and the full transcript.</p>
          <div class="nt-keep__main" data-slot="pdf"></div>
          <div class="nt-keep__more"><span data-slot="txt"></span><span data-slot="md"></span></div>
          <p class="nt-keep__audio">${icon('mic', { size: 16 })}<span>Your own recordings also download as audio. This sample has none.</span></p>
          <p class="trust">${icon('shield')}<span>Original quality · Doesn${curly("'t")} use your plan</span></p>
        </section>

        <section class="card nt-backup" aria-labelledby="nt-bk-h">
          <span class="nt-seal" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <path class="nt-seal__shackle" d="M16 21v-5a8 8 0 0 1 16 0v5"/>
              <rect class="nt-seal__body" x="11" y="21" width="26" height="20" rx="6"/>
              <path class="nt-seal__check" d="m18.5 31 4 4 7.5-8" pathLength="1"/>
            </svg>
          </span>
          <div class="nt-backup__text">
            <h2 class="nt-backup__t" id="nt-bk-h">${esc(n.backup)}</h2>
            <p class="nt-backup__s">Encrypted on the way and while stored. Kept until you delete it, and it works offline.</p>
          </div>
          <span class="nt-backup__pill" role="status"></span>
        </section>
        ${brainLineHTML(icon)}
      </aside>
    </div>`;

    if (!firstPanel && !ctx.reduceMotion) { panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering'); }

    player = makePlayer(n, signal);
    setOnline();

    // Keep a copy: real files (shared bindDownload → downloads.save)
    const base = slug(n.title);
    const files = {
      pdf: { label: 'Download PDF', variant: 'gold', size: 'lg', block: true, get: async () => ({ filename: `${base}.pdf`, mime: 'application/pdf', data: await notePDF(n) }) },
      txt: { label: 'TXT', variant: 'ghost', block: true, get: async () => ({ filename: `${base}.txt`, mime: 'text/plain;charset=utf-8', data: noteText(n) }) },
      md: { label: 'Markdown', variant: 'ghost', block: true, get: async () => ({ filename: `${base}.md`, mime: 'text/markdown;charset=utf-8', data: noteMarkdown(n) }) },
    };
    Object.entries(files).forEach(([k, f]) => {
      const slot = panel.querySelector(`[data-slot="${k}"]`);
      slot.innerHTML = ui.dlButton({ label: f.label, variant: f.variant, size: f.size || '', block: f.block });
      const b = slot.querySelector('.dl');
      if (k !== 'pdf') b.setAttribute('aria-label', `Download ${n.title} as ${f.label}`);
      unbinds.push(ui.bindDownload(b, f.get, { name: `${n.title} (${k === 'md' ? 'Markdown' : k.toUpperCase()})` }));
    });

    // Copy
    panel.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const text = b.dataset.copy === 'summary' ? n.summary.map(s => `- ${s}`).join('\n') : n.lines.map(l => l.text).join(' ');
      try { await navigator.clipboard.writeText(text); ui.toast(b.dataset.copy === 'summary' ? 'Summary copied' : 'Transcript copied', { tone: 'success', icon: 'check' }); }
      catch (e) { ui.toast("Couldn't copy here. Download the TXT instead.", { tone: 'warn', icon: 'alert' }); }
    }, { signal }));

    // the moment: waveform rises, then the seal locks
    const wave = panel.querySelector('.nt-wave'), seal = panel.querySelector('.nt-backup');
    const rise = () => {
      if (!panel.isConnected) return;
      wave.classList.add('is-in');
      setTimeout(() => seal.classList.add('is-sealed'), ctx.reduceMotion ? 0 : 900);
    };
    if (ctx.reduceMotion) rise();
    else if (firstPanel && document.documentElement.classList.contains('launch-on')) ctx.launch.then(() => setTimeout(rise, 200));
    else requestAnimationFrame(() => requestAnimationFrame(rise));
    firstPanel = false;
  }

  /* ---------------------------------------------------------------- the simulated player */
  function makePlayer(n, signal) {
    const wave = panel.querySelector('.nt-wave'), range = wave.querySelector('.nt-wave__range'), tip = wave.querySelector('.nt-wave__tip');
    const base = wave.querySelector('.nt-wave__bars--base'), played = wave.querySelector('.nt-wave__bars--played');
    const playBtn = panel.querySelector('.nt-play'), speedBtn = panel.querySelector('.nt-speed');
    const curEl = panel.querySelector('[data-cur]'), leftEl = panel.querySelector('[data-left]');
    const tr = panel.querySelector('.nt-transcript'), lineEls = [...panel.querySelectorAll('.nt-line')];
    const S = { t: 0, playing: false, speed: 1, raf: 0, last: 0, line: -1, word: -1, ended: false, dragging: false };
    const SPEEDS = [1, 1.5, 2];

    // bars: as many as fit (3px bars, 2px gaps on phones; 4/3 on computers), drawn once per width
    let lastW = 0;
    function drawBars() {
      const w = Math.round(wave.clientWidth); if (!w || w === lastW) return; lastW = w;
      const pitch = w >= 520 ? 7 : 5, bw = w >= 520 ? 4 : 3, count = Math.floor(w / pitch);
      let rects = '';
      for (let i = 0; i < count; i++) {
        const x = (i + .5) / count, h = Math.max(4, speech(n.id, x, n.gaps) * 92);
        rects += `<rect x="${i * pitch + (pitch - bw) / 2}" y="${(50 - h / 2).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="${bw / 2}" style="--d:${x.toFixed(3)}"/>`;
      }
      const svg = (fill, defs = '') => `<svg viewBox="0 0 ${count * pitch} 100" preserveAspectRatio="none" focusable="false">${defs}<g fill="${fill}">${rects}</g></svg>`;
      base.innerHTML = svg('currentColor');
      played.innerHTML = svg(`url(#nt-g-${n.id})`, `<defs><linearGradient id="nt-g-${n.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1C9"/><stop offset=".3" stop-color="#F3D58C"/><stop offset=".65" stop-color="#E2B85E"/><stop offset="1" stop-color="#B98443"/></linearGradient></defs>`);
    }
    drawBars();
    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => drawBars()) : null;
    ro?.observe(wave);

    function paint() {
      const p = n.dur ? S.t / n.dur : 0;
      wave.style.setProperty('--p', p.toFixed(4));
      if (!S.dragging) range.value = S.t.toFixed(1);
      range.setAttribute('aria-valuetext', `${clock(S.t)} of ${clock(n.dur)}`);
      curEl.textContent = clock(S.t); leftEl.textContent = `-${clock(n.dur - S.t)}`;
      // the transcript follows: the playing line lights up word by word
      const started = S.t > 0.05 || S.playing;
      tr.classList.toggle('is-live', started);
      let li = n.lines.findIndex(l => S.t >= l.t0 && S.t < l.t1);
      if (S.t >= n.dur) li = n.lines.length - 1;
      if (!started) li = -1;
      if (li !== S.line) {
        lineEls.forEach((el, i) => { el.classList.toggle('is-now', i === li); el.classList.toggle('is-past', li > -1 && i < li); if (i === li) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); });
        S.line = li; S.word = -1;
      }
      if (li > -1) {
        const ws = n.lines[li].words, wi = S.t >= n.dur ? ws.length - 1 : ws.reduce((a, w, i) => (S.t >= w.t ? i : a), -1);
        if (wi !== S.word) { [...lineEls[li].querySelectorAll('.nt-w')].forEach((w, i) => w.classList.toggle('is-on', i <= wi)); S.word = wi; }
      }
    }
    function setPlayUI() {
      const st = S.playing ? 'playing' : S.ended ? 'ended' : 'paused';
      playBtn.dataset.state = st; wave.dataset.state = st;
      playBtn.setAttribute('aria-label', S.playing ? 'Pause' : S.ended ? 'Play the recording again' : S.t > .05 ? 'Resume the recording' : 'Play the recording');
      root.querySelector(`.nt-tab[data-id="${n.id}"]`)?.classList.toggle('is-playing', S.playing);
    }
    function loop(now) {
      S.raf = 0;
      if (!S.playing) return;
      const dt = Math.min(.25, (now - S.last) / 1000); S.last = now;
      S.t = Math.min(n.dur, S.t + dt * S.speed);
      if (S.t >= n.dur) { S.playing = false; S.ended = true; setPlayUI(); ui.announce('End of the recording'); }
      paint();
      if (S.playing) S.raf = requestAnimationFrame(loop);
    }
    function play() {
      if (S.t >= n.dur - .05) S.t = 0;
      S.playing = true; S.ended = false; S.last = performance.now();
      cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(loop);
      setPlayUI(); paint();
    }
    function pause() { S.playing = false; cancelAnimationFrame(S.raf); S.raf = 0; setPlayUI(); }
    function seek(t, keepPlaying = true) {
      S.t = Math.max(0, Math.min(n.dur, t)); S.ended = S.t >= n.dur;
      if (S.ended && S.playing) pause();
      if (!keepPlaying && S.playing) pause();
      S.last = performance.now(); setPlayUI(); paint();
    }

    playBtn.addEventListener('click', () => (S.playing ? pause() : play()), { signal });
    panel.querySelectorAll('[data-skip]').forEach(b => b.addEventListener('click', () => seek(S.t + Number(b.dataset.skip)), { signal }));
    speedBtn.addEventListener('click', () => {
      S.speed = SPEEDS[(SPEEDS.indexOf(S.speed) + 1) % SPEEDS.length];
      speedBtn.textContent = `${S.speed}×`; speedBtn.setAttribute('aria-label', `Playback speed, ${S.speed} times`);
    }, { signal });
    range.addEventListener('input', () => { S.dragging = true; seek(Number(range.value)); }, { signal });
    range.addEventListener('change', () => { S.dragging = false; paint(); }, { signal });
    range.addEventListener('pointerup', () => { S.dragging = false; }, { signal });
    range.addEventListener('keydown', e => {
      const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 10, PageDown: -10 }[e.key];
      if (step != null) { e.preventDefault(); seek(S.t + step); return; }
      if (e.key === 'Home') { e.preventDefault(); seek(0); } else if (e.key === 'End') { e.preventDefault(); seek(n.dur); }
      else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); S.playing ? pause() : play(); }
    }, { signal });
    // hover time (computers)
    range.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = wave.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      tip.hidden = false; tip.textContent = clock(x * n.dur); tip.style.left = `${(x * 100).toFixed(2)}%`;
    }, { signal });
    range.addEventListener('pointerleave', () => { tip.hidden = true; }, { signal });
    lineEls.forEach((el, i) => el.addEventListener('click', () => { seek(n.lines[i].t0 + .01); if (!S.playing) play(); }, { signal }));
    const onVis = () => { if (document.hidden && S.playing) pause(); };
    document.addEventListener('visibilitychange', onVis, { signal });

    setPlayUI(); paint();
    return { stop() { pause(); ro?.disconnect(); } };
  }

  /* ---------------------------------------------------------------- backup status follows the connection */
  function setOnline() {
    const pill = panel.querySelector('.nt-backup__pill'); if (!pill) return;
    const on = navigator.onLine !== false;
    pill.className = `pill nt-backup__pill ${on ? 'pill--success' : 'pill--warn'}`;
    pill.innerHTML = on ? `${icon('check', { stroke: 2.6 })}Backed up` : `${icon('wifi-off')}On this phone`;
    const s = panel.querySelector('.nt-backup__s');
    if (s) s.textContent = on ? 'Encrypted on the way and while stored. Kept until you delete it, and it works offline.'
      : "Saved on this phone. It backs up, encrypted, as soon as you're online.";
  }
  addEventListener('online', setOnline, { signal: ctx.signal });
  addEventListener('offline', setOnline, { signal: ctx.signal });

  renderPanel();
  // the hero headline rises line by line (with the waveform: one moment)
  const hero = root.querySelector('.nt-hero');
  const heroIn = () => hero.classList.add('is-in');
  if (ctx.reduceMotion) heroIn();
  else if (document.documentElement.classList.contains('launch-on')) ctx.launch.then(heroIn);
  else requestAnimationFrame(() => requestAnimationFrame(heroIn));

  ctx.onCleanup(() => { panelAbort?.abort(); unbinds.forEach(f => f()); player?.stop(); });
}

function curly(s) { return String(s).replace(/'/g, '’'); }

/* ==================================================================== a business the person added: their own notes */
// A first-note prompt (Conroy asks what is on their mind, with ideas from their profile), typed or said (the
// browser's own dictation, only where it exists). Saving is instant: Conroy's quick summary appears at once, and the
// AI's summary replaces it when it arrives (real work, not a wait). Notes live on this device (ui.store
// "notes-mine-<businessId>"), each also kept in Made (Library) as Markdown, and the important parts go to Conroy's
// Brain while it is on. Every note downloads as PDF, TXT or Markdown.
const SUM_PROMPT = `You sum up a short note a small business owner wrote for themselves. Reply as JSON: {"title": "3 to 6 words", "summary": ["up to 3 short points"], "todo": ["up to 3 next actions"]}. Keep the owner's own words, names, prices, currencies and numbers exactly. Only list a next action the owner wrote or clearly meant; otherwise leave "todo" empty. Never invent anything. No emoji.`;
const TODO_W = /\b(need to|have to|must|remember to|don['’]t forget|call|buy|order|pay|send|book|ask|check|follow up|pick up|get more|restock)\b/i;
const KEY_W = /\b(price|prices|cost|costs|sell|sold|profit|customer|customers|supplier|order|deadline|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|idea|plan|goal)\b/i;
const NUM_W = /\d|[$€£¥]/;
const noEmoji = s => String(s || '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]/gu, '');
const cap1 = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

/** Conroy's quick summary, made on the device: the sentences that carry numbers, prices, days and plans. */
function localSummary(text) {
  const ss = sentences(String(text).replace(/\s*\n+\s*/g, '. ').replace(/\.\.+/g, '.')).map(x => x.replace(/^[-*•\s]+/, '').trim()).filter(x => x.length > 2);
  // numbers and prices first, then plans and people; a to-do is listed under Next, so it ranks lower here
  const hasTodo = ss.some(x => TODO_W.test(x)) && ss.length > 3;
  const scored = ss.map((x, i) => ({ x, i, s: (NUM_W.test(x) ? 2 : 0) + (KEY_W.test(x) ? 1 : 0) + (i === 0 ? 1 : 0) - (hasTodo && TODO_W.test(x) ? 1.5 : 0) + Math.min(.5, x.length / 160) }));
  const top = scored.slice().sort((a, b) => b.s - a.s).slice(0, 3).sort((a, b) => a.i - b.i).map(o => clip(cap1(o.x), 140));
  const todo = ss.filter(x => TODO_W.test(x)).slice(0, 3).map(x => clip(cap1(x.replace(/^(i|we)\s+(need to|have to|must)\s+/i, '')), 110));
  return { summary: top.length ? top : [clip(cap1(String(text).trim()), 140)], todo };
}
function localTitle(text) {
  const first = (sentences(String(text).split(/\n/)[0] || text)[0] || '').replace(/[.!?:;,]+$/, '').trim();
  const w = first.split(/\s+/).filter(Boolean);
  return cap1(w.slice(0, 6).join(' ')) + (w.length > 6 ? '…' : '') || 'My note';
}
function myNoteMarkdown(n, biz) {
  return `# ${n.title}\n\n_${biz.name} · ${fmtLong(n.made)} · saved on this device_\n\n## Conroy's summary\n\n${n.summary.map(s => `- ${s}`).join('\n')}\n\n`
    + (n.todo?.length ? `## Next\n\n${n.todo.map(s => `- [ ] ${s}`).join('\n')}\n\n` : '')
    + `## My note\n\n${n.text.trim()}\n\n---\n${creditText('en')}\n`;
}
function myNoteText(n, biz) {
  return `${n.title}\r\n${biz.name} · ${fmtLong(n.made)}\r\n\r\nCONROY'S SUMMARY\r\n${n.summary.map(s => `- ${s}`).join('\r\n')}\r\n\r\n`
    + (n.todo?.length ? `NEXT\r\n${n.todo.map(s => `- ${s}`).join('\r\n')}\r\n\r\n` : '')
    + `MY NOTE\r\n${n.text.trim().replace(/\n/g, '\r\n')}\r\n\r\n${creditText('en')}\r\n`;
}
function myNotePDF(n, biz) {
  return makePDF({
    eyebrow: 'Smart note', title: n.title, subtitle: `${biz.name} · ${fmtLong(n.made)}`, business: biz,
    meta: ['Saved on this device', n.by === 'ai' ? 'Smart summary by Conroy' : 'Summary by Conroy'],
    blocks: [
      { h: "Conroy's summary" }, { list: n.summary },
      ...(n.todo?.length ? [{ h: 'Next' }, { list: n.todo }] : []),
      { h: 'My note' }, ...n.text.trim().split(/\n{1,}/).filter(Boolean).map(p => ({ p })),
    ],
  });
}

async function mountStarter(root, ctx) {
  const { ui, icon, esc, business } = ctx;
  const biz = ctx.biz;
  const t = (s, named) => {
    try { if (ctx.t) return ctx.t(s, named); } catch (e) {}
    return named ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in named ? named[k] : m)) : s;
  };
  const KEY = `notes-mine-${biz.id}`;
  const today = data.jaToday();
  const valid = n => n && typeof n.id === 'string' && typeof n.text === 'string' && n.text.trim() && Array.isArray(n.summary);
  let notes = (ui.store.get(KEY, []) || []).filter(valid);
  const save = () => ui.store.set(KEY, notes.slice(0, 100));
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const S = { editing: null, busy: new Set(), fresh: null, retry: new Map() };   // retry: note id → Try again for its summary (A39)

  const IDEAS = biz.stage === 'exploring' || biz.blank
    ? [['Why I want to start', 'Why I want to start a business: '], ['What I am good at', 'Things I am good at and people ask me for: '], ['Questions I still have', 'Questions I still have: ']]
    : biz.stage === 'starting'
      ? [['What it costs me to make', 'What it costs me to make one: '], ['My first customers', 'Who my first customers could be: '], ['Prices I am thinking of', 'Prices I am thinking of: ']]
      : [['What sold today', 'What sold well today: '], ['A customer asked for', 'A customer asked for: '], ['Supplier and prices', 'Supplier and prices: ']];

  root.innerHTML = `
  <header class="nt-hero" aria-labelledby="nt-h">
    <div class="nt-hero__glow" aria-hidden="true"><div class="ambient"></div></div>
    <div class="nt-hero__eyes"><p class="eyebrow eyebrow--gold eyebrow--diamond">Smart notes</p></div>
    <h1 class="display nt-hero__title" id="nt-h">
      <span class="mask"><span>SAY IT ONCE.</span></span>
      <span class="mask"><span class="gold">KEEP IT.</span></span>
    </h1>
    <p class="nt-hero__lede">${SR ? 'Say it or type it.' : 'Type it once.'} Conroy sums it up, remembers what matters, and keeps it on this device for you to download any time.</p>
  </header>

  <div class="nt-layout nt-layout--starter">
    <div class="nt-main">
      <section class="card card--neural nt-first" aria-labelledby="nt-first-h" data-composer></section>
      <section class="nt-mine" aria-labelledby="nt-mine-h" data-mine-wrap hidden>
        <div class="section-head"><div class="section-head__text"><p class="eyebrow eyebrow--gold">Your notes</p><h2 id="nt-mine-h" data-mine-h>Kept for you</h2></div></div>
        <ol class="nt-mine__list" role="list" data-mine></ol>
      </section>
    </div>
    <aside class="nt-side" aria-label="What Conroy does with a note">
      <section class="card nt-how" aria-labelledby="nt-how-h">
        <p class="eyebrow">How it works</p>
        <h2 class="display display--h3 nt-how__title" id="nt-how-h">Write it once. <span class="gold">Conroy does the rest.</span></h2>
        <ol class="nt-how__list" role="list">
          <li><span class="icon-tile" aria-hidden="true">${icon('sparkle')}</span><span><b>Summed up.</b> Three short points and any next steps, straight away.</span></li>
          <li><span class="icon-tile" aria-hidden="true">${icon('brain')}</span><span><b>Remembered.</b> Prices, people and plans go to Conroy’s Brain, so you never say them twice.</span></li>
          <li><span class="icon-tile" aria-hidden="true">${icon('download')}</span><span><b>Yours to keep.</b> Download any note as PDF, TXT or Markdown.</span></li>
        </ol>
        <p class="trust">${icon('shield')}<span>Saved on this device. Nothing is shared.</span></p>
      </section>
      ${brainLineHTML(icon)}
      <p class="nt-samplelink"><button class="btn btn--quiet btn--sm" type="button" data-see-sample>${icon('store', { size: 18 })}<span>See the sample salon’s notes</span>${icon('arrow-right', { size: 18, cls: 'arrow' })}</button></p>
    </aside>
  </div>`;

  const $ = s => root.querySelector(s);
  const sig = { signal: ctx.signal };

  /* ---------------------------------------------------------------- the composer (first note, new note or edit) */
  function renderComposer({ focus = false } = {}) {
    const host = $('[data-composer]'), ed = S.editing ? notes.find(n => n.id === S.editing) : null, first = !notes.length && !ed;
    host.classList.toggle('nt-first--first', first);
    host.innerHTML = `
      <div class="nt-first__head">
        <conroy-mark size="52"></conroy-mark>
        <div>
          <p class="eyebrow eyebrow--neural">${ed ? 'Edit note' : first ? 'Conroy · Your first note' : 'Conroy · New note'}</p>
          <h2 class="nt-first__title" id="nt-first-h">${ed ? 'Change anything you like.' : first ? 'What’s on your mind today?' : 'What else should we keep?'}</h2>
        </div>
      </div>
      ${first ? `<p class="nt-first__text">${esc(t('Start with anything for {name}: an idea, a price, what a customer asked for. I’ll pull out what matters.', { name: '\u0007' })).replace('\u0007', `<strong translate="no">${esc(biz.blank ? t('your business') : biz.name)}</strong>`)}</p>` : ''}
      ${ed ? '' : `<div class="chips nt-first__ideas" role="group" aria-label="Ideas to start with">${IDEAS.map(([l, p]) => `<button class="chip" type="button" data-idea="${esc(p)}">${esc(l)}</button>`).join('')}</div>`}
      <div class="field">
        <label class="label" for="nt-text">Your note</label>
        <div class="nt-first__box">
          <textarea class="textarea nt-first__ta" id="nt-text" rows="${first ? 5 : 4}" translate="no" aria-describedby="nt-text-h" placeholder="${esc(t('Type here…'))}">${esc(ed ? ed.text : '')}</textarea>
          ${SR ? `<button class="btn btn--icon nt-mic" type="button" data-mic aria-pressed="false" aria-label="Say it instead of typing">${icon('mic')}</button>` : ''}
        </div>
        <span class="hint" id="nt-text-h" aria-live="polite" data-hint>${SR ? 'Plain words or Patois. Tap the microphone to say it.' : 'Plain words or Patois are fine.'}</span>
      </div>
      <div class="field">
        <label class="label" for="nt-title">Name it <span class="muted">(optional)</span></label>
        <input class="input" id="nt-title" type="text" maxlength="80" autocomplete="off" translate="no" value="${esc(ed && !ed.titleAuto ? ed.title : '')}" placeholder="${esc(t('Conroy can name it for you'))}">
      </div>
      <div class="nt-first__acts">
        <button class="btn btn--gold btn--lg" type="button" data-save>${icon('check')}<span>${ed ? 'Save changes' : 'Save note'}</span></button>
        ${ed ? '<button class="btn btn--ghost" type="button" data-cancel>Cancel</button>' : ''}
      </div>`;
    if (focus) host.querySelector('#nt-text').focus();
  }

  /* ---------------------------------------------------------------- the list of their notes */
  const noteLabel = n => t('{title}, {date}', { title: n.title, date: data.fmtDate(n.made) });
  function noteCard(n) {
    const busy = S.busy.has(n.id);
    return `<li><article class="card card--raised nt-note${S.fresh === n.id ? ' is-new' : ''}" data-id="${esc(n.id)}" aria-labelledby="nt-n-${esc(n.id)}">
      <header class="nt-note__head">
        <span class="nt-note__ic" aria-hidden="true">${waveBars(n.id, 9, 1)}</span>
        <div class="nt-note__titles">
          <h3 class="nt-note__title" id="nt-n-${esc(n.id)}" translate="no">${esc(n.title)}</h3>
          <p class="nt-note__meta"><span>${esc(data.relDay(n.made, today))}</span>${n.learned ? `<a href="#brain" class="nt-note__learned">${icon('brain', { size: 14 })}<span>${esc((n.learned === 1 ? t('Conroy remembered {n} thing', { n: n.learned }) : t('Conroy remembered {n} things', { n: n.learned })))}</span></a>` : ''}</p>
        </div>
      </header>
      <div class="nt-note__sum${busy ? ' is-busy' : ''}" aria-busy="${busy}">
        ${busy ? `<div class="nt-note__reading"><conroy-thinking size="small" label="${esc(t('Conroy is reading it…'))}" announce="off" slow-after="15"></conroy-thinking></div>`   /* A39: the quick summary shows meanwhile */
          : `<p class="eyebrow eyebrow--neural">${esc(t('Conroy’s summary'))}</p>`}
        <ul class="nt-note__points" role="list" translate="no">${n.summary.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        ${n.todo?.length ? `<p class="nt-note__next-h">Next</p><ul class="nt-note__todo" role="list" translate="no">${n.todo.map(s => `<li>${icon('arrow-right', { size: 16 })}<span>${esc(s)}</span></li>`).join('')}</ul>` : ''}
      </div>
      <details class="nt-note__words"><summary>Your words</summary><p translate="no">${esc(n.text).replace(/\n/g, '<br>')}</p></details>
      <div class="nt-note__acts">
        <button class="btn btn--ghost btn--sm" type="button" data-act="dl">${icon('download')}<span>Download</span></button>
        <a class="btn btn--quiet btn--sm" href="#conroy?ask=${encodeURIComponent(clip(`Help me with my note "${n.title}": ${n.summary.join(' ')}`, 600))}">${icon('chat')}<span>Ask Conroy</span></a>
        <a class="btn btn--quiet btn--sm" href="#run?view=guide&amp;note=${encodeURIComponent(n.id)}">${icon('note')}<span>Make a guide from this</span></a>
        <span class="nt-note__spacer" aria-hidden="true"></span>
        <button class="btn btn--icon btn--quiet" type="button" data-act="edit" aria-label="${esc(t('Edit {what}', { what: noteLabel(n) }))}">${icon('edit')}</button>
        <button class="btn btn--icon btn--quiet" type="button" data-act="del" aria-label="${esc(t('Delete {what}', { what: noteLabel(n) }))}">${icon('trash')}</button>
      </div>
    </article></li>`;
  }
  function renderList() {
    const wrap = $('[data-mine-wrap]');
    wrap.hidden = !notes.length;
    $('[data-mine-h]').textContent = notes.length === 1 ? t('Kept for you') : t('{n} notes, kept for you', { n: notes.length });
    $('[data-mine]').innerHTML = notes.map(noteCard).join('');
    wireRetry();
  }
  function refreshCard(id) {
    const old = root.querySelector(`.nt-note[data-id="${CSS.escape(id)}"]`), n = notes.find(x => x.id === id);
    if (!old || !n) return renderList();
    const open = old.querySelector('details')?.open;
    old.closest('li').outerHTML = noteCard(n);
    if (open) root.querySelector(`.nt-note[data-id="${CSS.escape(id)}"] details`)?.setAttribute('open', '');
    wireRetry();
  }
  /** A39: the summary's small brain gets Try again after 15 s (one new attempt), however often the list is drawn. */
  function wireRetry() {
    S.retry.forEach((fn, id) => { const tb = root.querySelector(`.nt-note[data-id="${CSS.escape(id)}"] conroy-thinking`); if (tb) tb.onRetry = fn; });
  }

  /* ---------------------------------------------------------------- keep it in Made (Library) as Markdown */
  async function keepMade(n) {
    try {
      if (n.madeId) await removeMade(n.madeId).catch(() => {});
      const rec = await addMade({ businessId: biz.id, kind: 'note', title: n.title, ext: 'md', mime: 'text/markdown' }, new Blob([myNoteMarkdown(n, biz)], { type: 'text/markdown' }));
      const cur = notes.find(x => x.id === n.id); if (cur) { cur.madeId = rec?.id || null; save(); }
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- save: instant, then Conroy's AI summary when it arrives */
  async function saveNote() {
    const ta = $('#nt-text'), ti = $('#nt-title'), hint = $('[data-hint]');
    const text = noEmoji(ta.value).trim();
    if (!text) { ta.setAttribute('aria-invalid', 'true'); hint.textContent = 'Write a few words first.'; ta.focus(); return; }
    stopMic();
    const named = noEmoji(ti.value).trim().slice(0, 80);
    const loc = localSummary(text);
    const prev = S.editing ? notes.find(n => n.id === S.editing) : null;
    const n = { id: prev?.id || `n${Date.now().toString(36)}`, made: prev?.made || today, at: prev?.at || Date.now(), edited: prev ? Date.now() : null,
      title: named || localTitle(text), titleAuto: !named, text, summary: loc.summary, todo: loc.todo, by: 'local', madeId: prev?.madeId || null, learned: prev?.learned || 0 };
    notes = prev ? notes.map(x => (x.id === n.id ? n : x)) : [n, ...notes];
    save();
    S.editing = null; S.fresh = n.id; S.busy.add(n.id);
    const tries = retryable(ctx.signal);
    S.retry.set(n.id, tries.retry);
    renderComposer(); renderList();
    const el = root.querySelector(`.nt-note[data-id="${CSS.escape(n.id)}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
    ui.toast(prev ? 'Note updated' : 'Note saved on this device', { tone: 'success', icon: 'check' });
    ui.announce(prev ? 'Note updated. Conroy is reading it.' : 'Note saved. Conroy is reading it.');
    keepMade(n);
    // Conroy's AI summary (when the AI is here); the quick summary stays otherwise
    let ans = null;
    try { ans = await tries.run(signal => ask({ system: SUM_PROMPT, input: `${named ? `Title: ${named}\n` : ''}Note:\n${text.slice(0, 6000)}`, json: true, signal, timeout: 20000 })); } catch (e) {}
    if (S.retry.get(n.id) === tries.retry) S.retry.delete(n.id);
    if (ctx.signal.aborted) return;
    S.busy.delete(n.id);
    const cur = notes.find(x => x.id === n.id);
    if (cur && ans && typeof ans === 'object') {
      const arr = (v, k, m) => (Array.isArray(v) ? v.map(x => clip(noEmoji(String(x || '')).replace(/\s+/g, ' ').trim(), m)).filter(Boolean).slice(0, k) : null);
      const sum = arr(ans.summary, 3, 160), todo = arr(ans.todo, 3, 120);
      if (sum && sum.length) { cur.summary = sum; cur.todo = todo || []; cur.by = 'ai'; }
      if (cur.titleAuto && typeof ans.title === 'string' && noEmoji(ans.title).trim()) cur.title = clip(noEmoji(ans.title).replace(/^["“]|["”]$/g, '').trim(), 60);
      save(); keepMade(cur);
    }
    refreshCard(n.id);
    // the important parts go to Conroy's Brain (background; only while the Brain is on)
    if (cur) {
      brain.learnFrom({ businessId: biz.id, userText: text, conroyText: cur.summary.join(' '), source: { kind: 'note', label: `Note: ${cur.title}`, noteId: cur.id }, signal: ctx.signal })
        .then(found => {
          if (ctx.signal.aborted || !found?.length) return;
          const c = notes.find(x => x.id === n.id); if (!c) return;
          c.learned = (prev ? 0 : c.learned) + found.length; save(); refreshCard(c.id);
        }).catch(() => {});
    }
  }

  /* ---------------------------------------------------------------- dictation (the browser's own, where it exists) */
  let rec = null;
  function stopMic() { try { rec?.stop(); } catch (e) {} }
  function toggleMic(btn) {
    if (rec) return stopMic();
    const ta = $('#nt-text'), hint = $('[data-hint]');
    try {
      rec = new SR();
      rec.lang = document.documentElement.lang || 'en';
      rec.interimResults = true; rec.continuous = true;
      const base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
      rec.onresult = e => { let s = ''; for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; ta.value = base + s.trim(); };
      rec.onerror = e => { hint.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'The microphone is blocked here. You can type instead.' : 'Couldn’t hear that. Try again, or type it.'; };
      rec.onend = () => { rec = null; const b = $('[data-mic]'); if (b) { b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-on'); b.setAttribute('aria-label', 'Say it instead of typing'); } };
      rec.start();
      btn.setAttribute('aria-pressed', 'true'); btn.classList.add('is-on'); btn.setAttribute('aria-label', 'Stop listening');
      hint.textContent = 'Listening… tap the microphone again when you are done.';
    } catch (e) { rec = null; hint.textContent = 'Dictation isn’t available here. You can type instead.'; }
  }
  ctx.onCleanup(stopMic);

  /* ---------------------------------------------------------------- download one note */
  function openNoteDownload(n) {
    const base = slug(n.title) || 'note';
    return ui.openDownloadSheet({
      title: n.title, subtitle: t('Smart note · {name}', { name: biz.name }), thumb: { icon: 'note' },
      formats: [
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', make: () => myNotePDF(n, biz), filename: `${base}.pdf` },
        { id: 'txt', label: 'Text · TXT', ext: 'txt', mime: 'text/plain;charset=utf-8', make: () => myNoteText(n, biz), filename: `${base}.txt` },
        { id: 'md', label: 'Markdown', ext: 'md', mime: 'text/markdown;charset=utf-8', make: () => myNoteMarkdown(n, biz), filename: `${base}.md` },
      ], defaultFormat: 'pdf',
    });
  }

  /* ---------------------------------------------------------------- events */
  root.addEventListener('click', e => {
    const tg = e.target;
    const idea = tg.closest('[data-idea]');
    if (idea) {
      const ta = $('#nt-text'), add = idea.dataset.idea;
      ta.value = ta.value.trim() ? `${ta.value.replace(/\s*$/, '')}\n${add}` : add;
      ta.removeAttribute('aria-invalid'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      return;
    }
    if (tg.closest('[data-mic]')) return toggleMic(tg.closest('[data-mic]'));
    if (tg.closest('[data-save]')) return void saveNote();
    if (tg.closest('[data-cancel]')) { const id = S.editing; S.editing = null; renderComposer(); root.querySelector(`.nt-note[data-id="${CSS.escape(id)}"] [data-act="edit"]`)?.focus(); return; }
    if (tg.closest('[data-see-sample]')) {
      const back = biz.id;
      if (business.list().some(p => p.sample)) business.setActive('sample'); else business.restoreSample({ activate: true });
      ui.toast('This is the sample salon. Everything here is sample data.', { tone: 'neural', icon: 'store', duration: 6000,
        action: business.get(back) ? { label: t('Back to {name}', { name: biz.name }), onClick: () => business.setActive(back) } : undefined });
      return;
    }
    const act = tg.closest('[data-act]'); if (!act) return;
    const n = notes.find(x => x.id === act.closest('[data-id]')?.dataset.id); if (!n) return;
    if (act.dataset.act === 'dl') openNoteDownload(n);
    else if (act.dataset.act === 'edit') {
      S.editing = n.id; renderComposer({ focus: false });
      const c = $('[data-composer]'); c.scrollIntoView({ block: 'start', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
      const ta = $('#nt-text'); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length);
    } else if (act.dataset.act === 'del') {
      const i = notes.indexOf(n);
      notes = notes.filter(x => x !== n); save();
      if (S.editing === n.id) { S.editing = null; renderComposer(); }
      if (n.madeId) removeMade(n.madeId).catch(() => {});
      renderList(); if (!notes.length) renderComposer();
      (root.querySelector('.nt-note [data-act="dl"]') || $('#nt-text'))?.focus();
      ui.toast(t('Deleted “{title}”', { title: n.title }), { icon: 'trash', duration: 7000, action: { label: 'Undo', onClick: () => {
        if (notes.some(x => x.id === n.id)) return;
        notes.splice(Math.min(i, notes.length), 0, { ...n, madeId: null }); save();
        renderList(); if (notes.length === 1) renderComposer();
        keepMade(n); ui.announce('Note restored');
      } } });
    }
  }, sig);
  root.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.target.id === 'nt-text') { e.preventDefault(); saveNote(); }
    if (e.target.id === 'nt-title' && e.key === 'Enter') { e.preventDefault(); saveNote(); }
  }, sig);
  root.addEventListener('input', e => { if (e.target.id === 'nt-text' && e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); $('[data-hint]').textContent = 'Plain words or Patois are fine.'; } }, sig);

  renderComposer(); renderList();
  const hero = root.querySelector('.nt-hero');
  const heroIn = () => hero.classList.add('is-in');
  if (ctx.reduceMotion) heroIn();
  else if (document.documentElement.classList.contains('launch-on')) ctx.launch.then(heroIn);
  else requestAnimationFrame(() => requestAnimationFrame(heroIn));
}
