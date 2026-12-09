/* Home page.
   render(): builds New in and the collections from site.config.js, then
   starts the films and the rails.
   enhance(): one scroll loop (requestAnimationFrame) drives every
   scroll-linked effect on the page:
   - the wordmark across the foot of the campaign shrinks into the header,
   - the campaign films drift and the words lift away,
   - the statement lights up word by word as it is read,
   - large photographs drift at their own speed ([data-parallax]),
   - "On film": a portrait frame opens into a full-height film,
   - the monogram pattern on the plum canvas drifts.
   Nothing here runs with reduced motion: the page is then fully static. */

import { $, $$, clamp, prefersReducedMotion, isDesktop } from "./utils.js";
import {
  products, showOnHome, isSoldOut, cardHTML, pictureHTML, frameHTML, collectionUrl, esc,
} from "./products.js";
import { autoplay, addToggle } from "./video.js";
import { initRail } from "./rail.js";
import { bindWhatsApp } from "./config-bind.js";
import { initMagnetic } from "./cursor.js";
import { parallaxEffect } from "./drift.js";

const html = document.documentElement;
const motion = () => html.classList.contains("motion") && !prefersReducedMotion();

/* ---- 1. Build the sections ------------------------------------------------ */
export function render({ config, introDone }) {
  if (config) {
    const all = products(config);
    const onHome = all.filter(showOnHome(config));
    renderNewArrivals(config, onHome);
    renderCollections(config, all);
    bindWhatsApp(config, document.querySelector("main"));
  }
  initMagnetic(document.querySelector("main"));

  // Films: the campaign waits for the page to finish loading; the rest load
  // as they come near the screen
  $$("main video[data-src]").forEach((v) => {
    autoplay(v);
    addToggle(v, v.dataset.name);
  });
  $$("[data-rail]").forEach(initRail);

  // The campaign opens once the curtain of the intro has lifted
  const hero = $("[data-hero]");
  if (hero) {
    const live = () => requestAnimationFrame(() => {
      hero.classList.add("is-live");
      html.classList.remove("hero-wait");
    });
    (introDone || Promise.resolve()).then(live);
  }
}

function renderNewArrivals(config, list) {
  const host = $("[data-new-arrivals]");
  if (!host) return;
  const order = Array.isArray(config.NEW_ARRIVALS) ? config.NEW_ARRIVALS : [];
  const newest = order.map((id) => list.find((p) => p.id === id)).filter(Boolean).filter((p) => !isSoldOut(p));
  const rest = list.filter((p) => !newest.includes(p));
  // New pieces first, then the others still for sale, then sold out
  rest.sort((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)) || a.order - b.order);
  const pieces = [...newest, ...rest];
  host.innerHTML = pieces.map((p, i) => `<li class="newin__item">${cardHTML(config, p, {
    isNew: newest.includes(p),
    i: i % 4,
    ratio: "3 / 4",
    sizes: "(min-width: 1024px) 26vw, 72vw",
  })}</li>`).join("");
  host.closest("section")?.classList.toggle("is-empty", pieces.length === 0);
}

function renderCollections(config, all) {
  const host = $("[data-collections]");
  if (!host) return;
  const visible = (config.COLLECTIONS || []).map((c) => {
    const inCollection = all.filter((p) => p.collection === c.id);
    const shown = inCollection.filter(showOnHome(config));
    return { ...c, count: inCollection.length, shown: shown.length };
  }).filter((c) => c.shown > 0); // never show a collection with nothing in it

  host.innerHTML = visible.map((c, i) => {
    const media = pictureHTML(c.image, { alt: c.alt || c.name, sizes: "(min-width: 768px) 50vw, 100vw" });
    return `<li class="tile">` +
      `<a class="tile__link" href="${collectionUrl(c.id)}" data-cursor="Discover">` +
        frameHTML(media, { ratio: "4 / 5", i, parallax: 0.08, className: "tile__frame" }) +
        `<span class="tile__shade" aria-hidden="true"></span>` +
        `<span class="tile__text">` +
          `<span class="micro tile__count">${c.count} ${c.count === 1 ? "piece" : "pieces"}</span>` +
          `<span class="tile__title">${esc(c.name)}</span>` +
          `<span class="text-link tile__cta" aria-hidden="true"><span>Discover</span></span>` +
        `</span>` +
      `</a></li>`;
  }).join("");
  host.dataset.count = String(visible.length);
}

/* ---- 2. Scroll-linked motion ------------------------------------------------ */
export function enhance() {
  if (!motion()) return;

  const effects = [
    heroLogo(),
    heroDrift(),
    statement(),
    parallaxEffect(),
    film(),
    canvasDrift(),
  ].filter(Boolean);
  if (!effects.length) return;

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let queued = false;

  const frame = () => {
    queued = false;
    const y = window.scrollY;
    effects.forEach((fx) => fx.update?.(y, vw, vh));
  };
  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(frame);
    }
  };
  const measure = () => {
    vw = window.innerWidth;
    vh = window.innerHeight;
    effects.forEach((fx) => fx.measure?.(vw, vh));
    frame();
  };

  window.addEventListener("scroll", queue, { passive: true });
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 120);
  }, { passive: true });
  // Line breaks and sizes settle once the web fonts and images are in
  document.fonts?.ready.then(measure);
  window.addEventListener("load", measure, { once: true });
  measure();
}

const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - (1 - t) * (1 - t);

/* The header wordmark starts life as the giant wordmark across the foot of
   the campaign and shrinks into its place as the page scrolls (FLIP: it is
   measured at its real size, then scaled up and moved down). The static
   .hero__giant is the stand-in before this takes over, and stays for
   reduced motion. */
function heroLogo() {
  const hero = $("[data-hero]");
  const logo = $("[data-header-logo]");
  const giant = $(".hero__giant svg", hero || document);
  const header = $("[data-header]");
  const bar = $("[data-announce]");
  if (!hero || !logo || !giant || !header) return null;

  let base = null; // measurements at rest
  let active = true;

  const measure = () => {
    const y = window.scrollY;
    const prev = logo.style.transform;
    logo.style.transform = "none";
    const r = logo.getBoundingClientRect();
    logo.style.transform = prev;
    // The giant stand-in is hidden once this runs, but keeps its box
    const g = giant.getBoundingClientRect();
    const barH = bar ? bar.offsetHeight : 0;
    const shift = Math.min(y, barH);
    const baseTop0 = r.top + shift;              // logo top with the bar showing
    const giantTop = g.top + y;                  // in page coordinates
    const scale = g.width / r.width;
    const dx = (g.left + g.width / 2) - (r.left + r.width / 2);
    const end = Math.max(1, giantTop - (baseTop0 - barH)); // scroll where they meet
    base = { baseTop0, giantTop, scale, dx, end, barH };
  };

  const update = (y) => {
    if (!base) return;
    const { baseTop0, giantTop, scale, dx, end, barH } = base;
    const p = clamp(y / end, 0, 1);
    if (p >= 1) {
      if (active) {
        logo.style.transform = "";
        logo.classList.remove("is-giant");
        active = false;
      }
      return;
    }
    const restTop = baseTop0 - Math.min(y, barH);
    const top = lerp(giantTop - y, restTop, p);
    const s = Math.pow(scale, 1 - p); // even, geometric shrink
    logo.style.transform = `translate3d(${(dx * (1 - p)).toFixed(2)}px, ${(top - restTop).toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    if (!active) {
      logo.classList.add("is-giant");
      active = true;
    }
  };

  // Take over in one frame: measure, place, then swap the stand-in out
  measure();
  update(window.scrollY);
  logo.classList.add("is-giant");
  if (!hero.classList.contains("is-live")) html.classList.add("hero-wait");
  html.classList.add("logo-live");

  return { measure, update };
}

/* Campaign films drift down and grow a touch; the words lift and fade */
function heroDrift() {
  const hero = $("[data-hero]");
  if (!hero) return null;
  const plx = $$("[data-hero-plx]", hero);
  const content = $(".hero__content", hero);
  const shade = $(".hero__shade", hero);
  let h = 1;
  return {
    measure() { h = hero.offsetHeight || 1; },
    update(y) {
      if (y > h * 1.2) return;
      const p = clamp(y / h, 0, 1);
      plx.forEach((el) => { el.style.transform = `translate3d(0, ${(p * h * 0.28).toFixed(1)}px, 0) scale(${(1 + p * 0.06).toFixed(4)})`; });
      if (content) {
        content.style.transform = `translate3d(0, ${(-p * h * 0.12).toFixed(1)}px, 0)`;
        content.style.opacity = String(clamp(1 - p * 3, 0, 1));
      }
      if (shade) shade.style.opacity = String(1 + p * 0.6);
    },
  };
}

/* The statement lights up word by word as it crosses the screen */
function statement() {
  const el = $("[data-statement]");
  if (!el) return null;
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="word">${esc(w)}</span>`).join(" ");
  el.classList.add("is-split");
  const spans = $$(".word", el);
  let top = 0;
  let height = 1;
  let last = -1;
  return {
    measure() {
      const r = el.getBoundingClientRect();
      top = r.top + window.scrollY;
      height = r.height;
      last = -1;
    },
    update(y, vw, vh) {
      const p = clamp((y + vh * 0.88 - top) / (height + vh * 0.42), 0, 1);
      const lit = p * spans.length;
      if (Math.abs(lit - last) < 0.01) return;
      last = lit;
      spans.forEach((s, i) => s.style.setProperty("--lit", clamp(lit - i, 0, 1).toFixed(3)));
    },
  };
}

/* "On film": the section is tall and its content sticks to the screen.
   A small portrait frame opens into a full-height film while the two halves
   of the title are pushed apart; then the note and the link arrive. */
function film() {
  const root = $("[data-film]");
  const frame = $("[data-film-frame]", root || document);
  if (!root || !frame) return null;
  root.classList.add("is-live");
  let top = 0;
  let span = 1;
  let w1 = 1;
  let h1 = 1;
  let w0 = 1;
  let h0 = 1;
  let ended = false;
  return {
    measure(vw, vh) {
      const r = root.getBoundingClientRect();
      top = r.top + window.scrollY;
      span = Math.max(1, root.offsetHeight - vh);
      w1 = frame.offsetWidth;
      h1 = frame.offsetHeight;
      h0 = Math.min(h1 * 0.56, 560);
      w0 = h0 * 9 / 16;
      if (!isDesktop()) {
        w0 = Math.min(vw * 0.62, w0);
        h0 = w0 * 16 / 9;
      }
    },
    update(y, vw, vh) {
      const raw = (y - top) / span;
      if (raw < -1.2 || raw > 1.2) return;
      const p = clamp(raw, 0, 1);
      const e = easeInOut(clamp(p / 0.62, 0, 1));
      root.style.setProperty("--w", `${lerp(w0, w1, e).toFixed(1)}px`);
      root.style.setProperty("--h", `${lerp(h0, h1, e).toFixed(1)}px`);
      root.style.setProperty("--e", e.toFixed(4));
      const end = p > 0.7;
      if (end !== ended) {
        ended = end;
        root.classList.toggle("is-end", end);
      }
    },
  };
}

/* The plum card widens from an inset card to the full screen as it comes
   up to the middle, and the monogram pattern drifts against the scroll */
function canvasDrift() {
  const root = $("[data-canvas]");
  const pattern = $("[data-canvas-pattern]", root || document);
  if (!root || !pattern) return null;
  root.classList.add("is-live");
  let top = 0;
  let h = 1;
  let inset = 0;
  return {
    measure(vw) {
      const r = root.getBoundingClientRect();
      top = r.top + window.scrollY;
      h = root.offsetHeight || 1;
      inset = isDesktop() ? Math.min(vw * 0.07, 120) : vw * 0.045;
    },
    update(y, vw, vh) {
      const t = (y + vh - top) / (vh + h);
      if (t < -0.1 || t > 1.1) return;
      pattern.style.transform = `translate3d(0, ${(lerp(-60, 60, clamp(t, 0, 1))).toFixed(1)}px, 0)`;
      // 0 as the card's top enters the screen, 1 as it nears the top
      const open = easeOut(clamp((y + vh - top) / (vh * 0.9), 0, 1));
      root.style.setProperty("--cx", `${(inset * (1 - open)).toFixed(1)}px`);
    },
  };
}
