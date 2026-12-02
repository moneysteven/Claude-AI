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
    + `---\nMade with Meet Conroy. Downloading keeps a copy for you and doesn't use your plan.\n`;
}
/** A note as plain text. */
export function noteText(n) {
  return `${n.title}\nSample note · ${DEMO.business.name} · ${fmtLong(n.made)} · ${clock(durOf(n))}\n${n.backup}\n\n`
    + `CONROY'S SUMMARY\n${n.summary.map(s => `- ${s}`).join('\n')}\n\nTRANSCRIPT\n${sentences(n.transcript).join('\n')}\n`;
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
