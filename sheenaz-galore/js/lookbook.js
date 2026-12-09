/* Lookbook: the films, one piece at a time.
   - Phones and tablets: a full-screen vertical strip that snaps one film per
     swipe (like Reels). The strip is its own scroller; once the page itself
     has scrolled on (to the footer), the strip rests until you come back.
   - Desktop: the strip runs sideways and moves 1:1 with the page scroll while
     it is pinned (calm: no easing of its own; Lenis smooths the wheel).
   - Only the film in the middle plays; the next one loads ahead. A gold
     segment shows each film's progress.
   - Tap (or click) and hold pauses; let go to carry on. Each film also has
     a pause button for keyboards and screen readers.
   - "View piece" opens the quick view on this page.
   - Reduced motion or data saver: stills only, nothing plays. */

import { $, $$, isDesktop, prefersReducedMotion, state, clamp } from "./utils.js";
import {
  products, esc, pictureHTML, isSoldOut, isAvailable, statusKnown, priceText, pieceUrl, sizesText,
} from "./products.js";
import { play, stop, preload, addToggle, videosAllowed } from "./video.js";
import { initQuickView, openQuickView, onQuickViewChange } from "./quickview.js";
import { setPieceHandler } from "./bag.js";

let root, viewport, track, progress;
let reels = [];
let active = -1;
let paused = false;      // the quick view is open
let live = true;         // the film in the middle is really on screen (not the end card or the footer)
let distance = 0;        // desktop: how far the strip travels sideways
let raf = 0;

/* ---- Markup ---------------------------------------------------------------- */
function statusHTML(config, p) {
  if (isSoldOut(p)) return '<span class="tag tag--sold reel__tag">Sold out</span>';
  if (!statusKnown(p)) return '<span class="ph">[Owner to fill in: status, sizes, price]</span>';
  const parts = [];
  if (isAvailable(p)) parts.push('<span class="reel__avail"><svg class="icon" aria-hidden="true"><use href="img/icons.svg#check"></use></svg>Available</span>');
  if (p.sizes.length) parts.push(`<span class="reel__sizes"><span class="visually-hidden">Sizes </span>${sizesText(p)}</span>`);
  const price = priceText(config, p);
  if (price) parts.push(`<span class="reel__price">${esc(price)}</span>`);
  return parts.join("");
}

function reelHTML(config, p, i) {
  const label = `Video: ${p.alt || p.name}`;
  return `<li class="reel" data-reel data-id="${esc(p.id)}" style="--i:${i}">` +
    `<div class="reel__media" data-video-holder data-video-controls data-qv-frame>` +
      pictureHTML(p.image, { alt: p.alt || p.name, sizes: "(min-width: 1024px) 26vw, 100vw", eager: i < 2, priority: i === 0 }) +
      `<video class="reel__video" data-src="${esc(p.video)}" data-name="${esc(p.name)}" muted loop playsinline preload="none" ` +
        `disablepictureinpicture disableremoteplayback aria-label="${esc(label)}"></video>` +
      `<span class="reel__held" aria-hidden="true"><svg class="icon"><use href="img/icons.svg#pause"></use></svg>Paused</span>` +
    `</div>` +
    `<div class="reel__ui">` +
      `<p class="reel__no micro">Film ${String(i + 1).padStart(2, "0")}</p>` +
      `<h2 class="reel__name">${esc(p.name)}</h2>` +
      (p.lookbookLine ? `<p class="reel__line">${esc(p.lookbookLine)}</p>` : "") +
      `<p class="reel__status">${statusHTML(config, p)}</p>` +
      `<a class="btn btn--light reel__view" href="${pieceUrl(p.id)}" data-piece="${esc(p.id)}">View piece<span class="visually-hidden">: ${esc(p.name)}</span></a>` +
    `</div>` +
  `</li>`;
}

/* ---- Which film is in the middle -------------------------------------------- */
function pick() {
  if (!reels.length) return;
  const vr = viewport.getBoundingClientRect();
  const horizontal = isDesktop();
  const centre = horizontal ? vr.left + vr.width / 2 : vr.top + vr.height / 2;
  let best = 0;
  let bestD = Infinity;
  reels.forEach((r, i) => {
    const b = r.el.getBoundingClientRect();
    const d = Math.abs((horizontal ? b.left + b.width / 2 : b.top + b.height / 2) - centre);
    if (d < bestD) { bestD = d; best = i; }
    if (horizontal && !prefersReducedMotion()) {
      // Films away from the middle sit back a little (transform and opacity only)
      const t = Math.min(1, d / (vr.width * 0.6));
      r.media.style.transform = `scale(${(1 - 0.06 * t).toFixed(4)})`;
      r.media.style.opacity = (1 - 0.4 * t).toFixed(3);
    } else if (r.media.style.transform || r.media.style.opacity) {
      r.media.style.transform = "";
      r.media.style.opacity = "";
    }
  });
  // How much of that film is on screen: none when the end card fills a phone
  // screen or the page has scrolled on to the footer
  const b = reels[best].media.getBoundingClientRect();
  const w = Math.min(b.right, vr.right, window.innerWidth) - Math.max(b.left, vr.left, 0);
  const h = Math.min(b.bottom, vr.bottom, window.innerHeight) - Math.max(b.top, vr.top, 0);
  const seen = b.width && b.height && w > 0 && h > 0 ? (w * h) / (b.width * b.height) : 0;
  const nowLive = seen >= 0.35;
  if (best !== active) {
    live = nowLive;
    setActive(best);
  } else if (nowLive !== live) {
    live = nowLive;
    sync();
  }
}

function canPlay() {
  return live && !paused && !document.hidden;
}

// Plays or rests the film in the middle to match what is on screen
function sync() {
  const r = reels[active];
  if (!r || r.el.classList.contains("is-held")) return;
  if (canPlay()) play(r.video);
  else stop(r.video);
}

function setActive(i) {
  if (i === active) return;
  const prev = reels[active];
  active = i;
  if (prev) {
    stop(prev.video, { rewind: true });
    prev.el.classList.remove("is-active");
  }
  const cur = reels[i];
  cur.el.classList.add("is-active");
  if (canPlay()) play(cur.video);
  // Load the neighbours so a swipe starts playing at once
  [reels[i + 1], reels[i - 1]].forEach((r) => r && preload(r.video));
  updateProgress();
}

/* ---- Progress segments ------------------------------------------------------- */
function buildProgress() {
  if (!progress) return;
  progress.innerHTML =
    `<span class="lookbook__count"><span data-lb-current>01</span> / ${String(reels.length).padStart(2, "0")}</span>` +
    `<span class="lookbook__segs">${reels.map(() => '<span class="lookbook__seg"><i></i></span>').join("")}</span>`;
  progress.hidden = false;
}

function updateProgress() {
  if (!progress) return;
  const cur = $("[data-lb-current]", progress);
  if (cur) cur.textContent = String(active + 1).padStart(2, "0");
  $$(".lookbook__seg", progress).forEach((seg, i) => {
    const fill = i < active ? 1 : i > active ? 0 : (videosAllowed() ? playedRatio(reels[i].video) : 1);
    seg.style.setProperty("--p", fill.toFixed(4));
    seg.classList.toggle("is-active", i === active);
  });
}

function playedRatio(v) {
  return v && v.duration > 0 && Number.isFinite(v.duration) ? clamp(v.currentTime / v.duration, 0, 1) : 0;
}

// Follows the film while it plays, and stops when it pauses
function tick() {
  const r = reels[active];
  const seg = progress?.querySelectorAll(".lookbook__seg")[active];
  if (r && seg) seg.style.setProperty("--p", playedRatio(r.video).toFixed(4));
  raf = r && !r.video.paused ? requestAnimationFrame(tick) : 0;
}
function startTick() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(tick);
}

/* ---- Hold to pause ------------------------------------------------------------ */
function bindHold(r) {
  let timer = 0;
  let held = false;
  const release = () => {
    clearTimeout(timer);
    if (!held) return;
    held = false;
    r.el.classList.remove("is-held");
    if (reels[active] === r) sync();
  };
  r.el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("a, button")) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      held = true;
      r.el.classList.add("is-held");
      stop(r.video);
    }, 180);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => r.el.addEventListener(t, release));
  // No "save image" menu on a long press
  r.media.addEventListener("contextmenu", (e) => e.preventDefault());
}

/* ---- Desktop: the strip moves with the page ---------------------------------- */
function sectionTop() {
  return root.getBoundingClientRect().top + window.scrollY;
}

function measure() {
  if (!isDesktop()) {
    root.classList.remove("is-scrub");
    root.style.removeProperty("--distance");
    track.style.transform = "";
    distance = 0;
    return;
  }
  root.classList.add("is-scrub");
  distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
  root.style.setProperty("--distance", `${distance}px`);
  scrub();
}

function scrub() {
  if (!root.classList.contains("is-scrub")) return;
  const x = clamp(window.scrollY - sectionTop(), 0, distance);
  track.style.transform = `translate3d(${-x}px, 0, 0)`;
  viewport.scrollLeft = 0; // a focused link must never scroll the strip by itself
}

// Keyboard: when focus moves into a film off to the side, scroll the page so
// that film comes to the middle.
function centreOn(el) {
  if (!root.classList.contains("is-scrub")) return;
  const item = el.closest(".reel, .lookbook__intro, .lookbook__end");
  if (!item) return;
  const x = clamp(item.offsetLeft + item.offsetWidth / 2 - viewport.clientWidth / 2, 0, distance);
  const y = sectionTop() + x;
  if (Math.abs(window.scrollY - y) < 2) return;
  const calm = prefersReducedMotion();
  if (state.lenis) state.lenis.scrollTo(y, { immediate: calm, duration: 0.9 });
  else window.scrollTo({ top: y, behavior: calm ? "auto" : "smooth" });
}

/* ---- Phones: the strip rests while the page is scrolled on -------------------- */
function park() {
  viewport.classList.toggle("is-parked", !isDesktop() && window.scrollY > 2);
}

/* ---- Build ------------------------------------------------------------------- */
export function render({ config, introDone }) {
  root = $("[data-lookbook]");
  if (!root) return;
  if (!config) {
    $(".reel--ghost", root)?.remove();
    root.classList.add("is-built");
    return;
  }
  viewport = $("[data-lb-viewport]", root);
  track = $("[data-lb-track]", root);
  progress = $("[data-lb-progress]", root);
  const host = $("[data-lb-reels]", root);

  const all = products(config);
  const order = Array.isArray(config.LOOKBOOK_ORDER) && config.LOOKBOOK_ORDER.length
    ? config.LOOKBOOK_ORDER
    : all.map((p) => p.id);
  const films = order.map((id) => all.find((p) => p.id === id)).filter((p) => p && p.video && p.image);
  if (!films.length) {
    host.innerHTML = "";
    root.classList.add("is-built");
    return;
  }
  host.innerHTML = films.map((p, i) => reelHTML(config, p, i)).join("");
  // The snap scroller keeps whatever it was snapped to before the films went
  // in (the end card): start again at the first film.
  viewport.scrollTop = 0;
  root.classList.add("is-built");

  reels = $$("[data-reel]", host).map((el) => ({
    el,
    id: el.dataset.id,
    media: $(".reel__media", el),
    video: $("video", el),
  }));
  reels.forEach((r) => {
    addToggle(r.video, films.find((p) => p.id === r.id)?.name);
    bindHold(r);
    r.video.addEventListener("playing", () => { if (reels[active] === r) startTick(); });
  });
  buildProgress();

  // Quick view on this page
  const getCard = (id) => reels.find((r) => r.id === id)?.el || null;
  initQuickView(config, { getCard });
  const open = (id, trigger) => openQuickView(id, { trigger: trigger || getCard(id)?.querySelector(".reel__view") });
  setPieceHandler((id) => open(id));
  host.addEventListener("click", (e) => {
    const link = e.target.closest("a[data-piece]");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    open(link.dataset.piece, link);
  });
  onQuickViewChange((isOpen) => {
    paused = isOpen;
    sync();
  });

  // Which film is in the middle: on the strip's own scroll (phones) and the
  // page scroll (desktop)
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; pick(); });
  };
  viewport.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("scroll", () => {
    scrub(); // same frame as the scroll, so the strip never lags behind
    park();
    onScroll();
  }, { passive: true });
  root.addEventListener("focusin", (e) => centreOn(e.target));

  let resizeTimer = 0;
  const remeasure = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { measure(); park(); pick(); }, 60);
  };
  window.addEventListener("resize", remeasure);
  if ("ResizeObserver" in window) new ResizeObserver(remeasure).observe(track);
  document.fonts?.ready.then(remeasure);

  document.addEventListener("visibilitychange", sync);

  measure();
  park();
  pick();

  // lookbook.html?piece=<id> opens that piece once the intro has gone
  const piece = new URL(location.href).searchParams.get("piece");
  if (piece) {
    if (all.some((p) => p.id === piece)) {
      (introDone || Promise.resolve()).then(() => {
        if (new URL(location.href).searchParams.get("piece") === piece) openQuickView(piece, { push: false });
      });
    } else {
      const u = new URL(location.href);
      u.searchParams.delete("piece");
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    }
  }
}
