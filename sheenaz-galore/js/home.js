/* Home page.
   render(): builds New in, the collections and the spotlight from
   site.config.js, then starts the films.
   enhance(): one scroll loop drives the scroll-linked motion: the campaign
   films drift and the title lifts away, and large photographs move at
   their own speed ([data-parallax]). Nothing here runs with reduced
   motion: the page is then fully static. */

import { $, $$, clamp, prefersReducedMotion } from "./utils.js";
import {
  products, showOnHome, isSoldOut, isAvailable, cardHTML, pictureHTML, frameHTML, collectionUrl, esc,
  galleryOf, photoAlt, shotHTML, priceText, pieceUrl, videoHTML,
} from "./products.js";
import { autoplay, addToggle } from "./video.js";
import { bindWhatsApp } from "./config-bind.js";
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
    renderSpotlight(config, onHome);
    bindWhatsApp(config, document.querySelector("main"));
  }

  // Films: the campaign waits for the page to finish loading; the rest load
  // as they come near the screen
  $$("main video[data-src]").forEach((v) => {
    autoplay(v);
    addToggle(v, v.dataset.name);
  });

  const hero = $("[data-hero]");
  if (hero) (introDone || Promise.resolve()).then(() => requestAnimationFrame(() => hero.classList.add("is-live")));
}

function renderNewArrivals(config, list) {
  const host = $("[data-new-arrivals]");
  if (!host) return;
  const order = Array.isArray(config.NEW_ARRIVALS) ? config.NEW_ARRIVALS : [];
  const newest = order.map((id) => list.find((p) => p.id === id)).filter(Boolean).filter((p) => !isSoldOut(p));
  const rest = list.filter((p) => !newest.includes(p));
  // New pieces first, then the others still for sale, then sold out
  rest.sort((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)) || a.order - b.order);
  const pieces = [...newest, ...rest].slice(0, 8);
  host.style.setProperty("--cols", String(clamp(pieces.length, 3, 4)));
  host.innerHTML = pieces.map((p, i) => `<li>${cardHTML(config, p, {
    isNew: newest.includes(p),
    i: i % 4,
    quickView: false,
    sizes: pieces.length > 3 ? "(min-width: 1024px) 24vw, 70vw" : "(min-width: 1024px) 32vw, 70vw",
  })}</li>`).join("");
  host.closest("section")?.toggleAttribute("hidden", pieces.length === 0);
}

function renderCollections(config, all) {
  const host = $("[data-collections]");
  if (!host) return;
  const visible = (config.COLLECTIONS || []).map((c) => {
    const inCollection = all.filter((p) => p.collection === c.id);
    const shown = inCollection.filter(showOnHome(config));
    return { ...c, count: inCollection.length, shown: shown.length };
  }).filter((c) => c.shown > 0 && c.image && c.image.src); // never a collection with nothing in it

  host.dataset.count = String(visible.length);
  host.innerHTML = visible.map((c, i) => {
    const media = pictureHTML(c.image, { alt: "", sizes: visible.length > 1 ? "(min-width: 768px) 50vw, 100vw" : "100vw" });
    return `<li class="edit" style="--i:${i}">` +
      `<a class="edit__link" href="${collectionUrl(c.id)}">` +
        frameHTML(media, { i, parallax: 0.08, className: "edit__media" }) +
        `<span class="edit__shade" aria-hidden="true"></span>` +
        `<span class="edit__text">` +
          `<span class="edit__count">${c.count} ${c.count === 1 ? "piece" : "pieces"}</span>` +
          `<span class="edit__title">${esc(c.name)}</span>` +
          `<span class="edit__cta">Shop the collection</span>` +
        `</span>` +
      `</a></li>`;
  }).join("");
  host.closest("section")?.toggleAttribute("hidden", visible.length === 0);
}

/* One piece shown large: its film on one side, its name, price, a line
   about it and its studio photos on the other */
function renderSpotlight(config, list) {
  const host = $("[data-spotlight]");
  if (!host) return;
  const p = list.find((x) => x.id === config.SPOTLIGHT && !isSoldOut(x));
  if (!p) return;
  const shots = galleryOf(p).slice(0, 2);
  const price = priceText(config, p);
  const film = p.video && p.image && p.image.src
    ? `<div class="spot__film" data-video-controls>` +
        `<a class="spot__film-link frame" href="${pieceUrl(p.id)}" tabindex="-1" aria-hidden="true" data-reveal="mask" style="--ar:4 / 5">` +
          `<span class="frame__zoom">${pictureHTML(p.image, { alt: "", sizes: "(min-width: 1024px) 48vw, 100vw" })}${videoHTML(p, { label: `Video of the ${p.name.toLowerCase()}` })}</span>` +
        `</a></div>`
    : "";
  host.innerHTML = `<div class="wrap spot__grid">` + film +
    `<div class="spot__copy">` +
      `<p class="spot__kicker" data-reveal="fade">Spotlight</p>` +
      `<h2 class="spot__title" id="spot-title" data-reveal="lines">${esc(p.name)}</h2>` +
      (price && isAvailable(p) ? `<p class="spot__price" data-reveal="fade">${esc(price)}</p>` : "") +
      (p.description ? `<p class="spot__text" data-reveal="fade" style="--i:1">${esc(p.description)}</p>` : "") +
      `<div class="spot__links" data-reveal="fade" style="--i:2">` +
        `<a class="btn btn--solid" href="${pieceUrl(p.id)}">Shop the piece</a>` +
        `<a class="btn" href="lookbook.html">Watch the films</a>` +
      `</div>` +
      (shots.length ? `<ul class="spot__shots" role="list">${shots.map((s, i) =>
        `<li><a class="spot__shot frame" href="${pieceUrl(p.id)}" data-reveal="mask" style="--ar:2 / 3;--i:${i + 1}">` +
          `<span class="frame__zoom">${shotHTML(s, { alt: photoAlt(p, s), sizes: "(min-width: 1024px) 14vw, 45vw" })}</span>` +
          `<span class="visually-hidden">: see the piece</span></a></li>`).join("")}</ul>` : "") +
    `</div></div>`;
  host.hidden = false;
}

/* ---- 2. Scroll-linked motion ------------------------------------------------ */
export function enhance() {
  if (!motion()) return;
  const effects = [heroDrift(), parallaxEffect()].filter(Boolean);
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
  document.fonts?.ready.then(measure);
  window.addEventListener("load", measure, { once: true });
  measure();
}

/* The campaign films sink a little slower than the page, and the title lifts away */
function heroDrift() {
  const hero = $("[data-hero]");
  if (!hero) return null;
  const plx = $$("[data-hero-plx]", hero);
  const content = $(".hero__content", hero);
  let h = 1;
  return {
    measure() { h = hero.offsetHeight || 1; },
    update(y) {
      if (y > h * 1.2) return;
      const p = clamp(y / h, 0, 1);
      plx.forEach((el) => { el.style.transform = `translate3d(0, ${(p * h * 0.25).toFixed(1)}px, 0) scale(${(1 + p * 0.05).toFixed(4)})`; });
      if (content) {
        content.style.transform = `translate3d(0, ${(-p * h * 0.1).toFixed(1)}px, 0)`;
        content.style.opacity = String(clamp(1 - p * 2.4, 0, 1));
      }
    },
  };
}
