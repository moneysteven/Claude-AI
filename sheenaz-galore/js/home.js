/* Home page: renders new arrivals, collections and the lookbook teaser
   from site.config.js, then adds video, swipe rails and scroll scenes. */

import { $, $$, state, isDesktop } from "./utils.js";
import {
  products, showOnHome, isSoldOut, isAvailable, cardHTML, pictureHTML, frameHTML,
  collectionUrl, editorialName, esc,
} from "./products.js";
import { autoplay, addToggle } from "./video.js";
import { initRail } from "./rail.js";
import { initMarquee } from "./marquee.js";
import { bindWhatsApp } from "./config-bind.js";
import { initMagnetic } from "./cursor.js";

/* ---- 1. Build the sections (runs before scroll libraries load) ---------- */
export function render({ config }) {
  if (!config) return;
  const all = products(config);
  const onHome = all.filter(showOnHome(config));

  renderNewArrivals(config, onHome);
  renderCollections(config, all);
  renderTeaser(config, onHome);
  initMarquee($("[data-marquee]"), config.MARQUEE);

  bindWhatsApp(config, document.querySelector("main"));
  initMagnetic(document.querySelector("main"));

  // Videos (the hero waits for the page to finish loading; cards load lazily)
  // and swipe rails do not depend on the scroll libraries: start them now.
  $$("video[data-src]").forEach((v) => {
    autoplay(v);
    addToggle(v, v.dataset.name);
  });
  $$("[data-rail]").forEach(initRail);
}

function renderNewArrivals(config, list) {
  const host = $("[data-new-arrivals]");
  if (!host) return;
  const order = Array.isArray(config.NEW_ARRIVALS) ? config.NEW_ARRIVALS : [];
  const newest = order.map((id) => list.find((p) => p.id === id)).filter(Boolean).filter((p) => !isSoldOut(p));
  const sold = list.filter((p) => isSoldOut(p) && !newest.includes(p));
  const pieces = [...newest, ...sold];
  host.innerHTML = pieces.map((p, i) => `<li class="arrivals__item">${cardHTML(config, p, {
    isNew: newest.includes(p),
    i: i % 3,
    ratio: p.image.width === p.image.height ? "1 / 1" : "2 / 3",
    sizes: "(min-width: 1024px) 30vw, (min-width: 768px) 44vw, 72vw",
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
    const ratio = c.image.width === c.image.height ? "1 / 1" : "3 / 4";
    const media = pictureHTML(c.image, { alt: c.alt || c.name, sizes: "(min-width: 1024px) 45vw, 100vw" });
    return `<li class="collection collection--${i + 1}">` +
      `<a class="collection__link" href="${collectionUrl(c.id)}" data-cursor="View">` +
        frameHTML(media, { ratio, i: 0, parallax: 0.1, className: "collection__frame" }) +
        `<span class="collection__caption">` +
          `<span class="collection__no" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span> ` +
          `<span class="collection__name">${editorialName(c.name)}</span> ` +
          `<span class="collection__count"><span class="visually-hidden">, </span>${c.count} ${c.count === 1 ? "piece" : "pieces"}</span>` +
        `</span>` +
      `</a></li>`;
  }).join("");
  host.dataset.count = String(visible.length);
}

function renderTeaser(config, list) {
  const root = $("[data-lb-teaser]");
  if (!root) return;
  // Stills from the films, in lookbook order (pieces with a video only)
  const order = Array.isArray(config.LOOKBOOK_ORDER) ? config.LOOKBOOK_ORDER : list.map((p) => p.id);
  const frames = order.map((id) => list.find((p) => p.id === id)).filter((p) => p && p.video);
  if (!frames.length) {
    root.hidden = true;
    return;
  }
  root.style.setProperty("--frames", frames.length);

  $("[data-lb-stage]", root).innerHTML = frames.map((p, i) =>
    `<figure class="lbt__frame" style="--i:${i}">` +
      pictureHTML(p.image, { alt: p.alt || p.name, sizes: "(min-width: 1024px) 34vw, 70vw" }) +
      `<figcaption class="lbt__caption"><span class="lbt__caption-line">${esc(p.lookbookLine || p.name)}</span> <span class="lbt__caption-name">${esc(p.name)}</span></figcaption>` +
    `</figure>`).join("");

  $("[data-lb-lines]", root).innerHTML = frames.map((p, i) =>
    `<li class="lbt__line" style="--i:${i}"><span>${esc(p.lookbookLine || p.name)}</span></li>`).join("");

  const total = $("[data-lb-total]", root);
  if (total) total.textContent = String(frames.length).padStart(2, "0");
}

/* ---- 2. Motion (after GSAP/Lenis are ready) ------------------------------ */
export function enhance() {
  const { gsap, ScrollTrigger } = state;
  if (!gsap || !ScrollTrigger) return; // reduced motion, or the libraries failed

  const mm = gsap.matchMedia();

  // Hero: the media drifts slower than the page and grows a little;
  // the words lift away faster.
  mm.add("(min-width: 1024px)", () => {
    gsap.to("[data-hero-panel]", { yPercent: 8, scale: 1.04, ease: "none", scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true } });
    gsap.to("[data-hero-frame-line]", { yPercent: 14, ease: "none", scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true } });
    gsap.to("[data-hero-copy]", { yPercent: -10, opacity: 0.35, ease: "none", scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true } });
  });
  mm.add("(max-width: 1023px)", () => {
    gsap.to("[data-hero-panel] .frame__plx", { yPercent: 10, scale: 1.08, ease: "none", scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true } });
    gsap.to("[data-hero-copy]", { yPercent: -12, opacity: 0, ease: "none", scrollTrigger: { trigger: "[data-hero]", start: "35% top", end: "bottom top", scrub: true } });
  });

  // Large images drift at their own speed (data-parallax = 0.06 to 0.12)
  $$("[data-parallax]").forEach((el) => {
    const amount = Math.min(0.12, Math.max(0.06, parseFloat(el.dataset.parallax) || 0.1));
    gsap.fromTo(el,
      { yPercent: -amount * 45, scale: 1 + amount },
      { yPercent: amount * 45, scale: 1 + amount, ease: "none", scrollTrigger: { trigger: el.closest(".frame") || el, start: "top bottom", end: "bottom top", scrub: true } });
  });

  initTeaserScene(gsap, ScrollTrigger);

  // Line breaks change once fonts arrive: measure again
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

/* Lookbook teaser: the section is pinned (CSS sticky) while the stills
   cross-fade and the italic line changes, all scrubbed by the scroll. */
function initTeaserScene(gsap, ScrollTrigger) {
  const root = $("[data-lb-teaser]");
  if (!root) return;
  const frames = $$(".lbt__frame", root);
  const lines = $$(".lbt__line", root);
  const current = $("[data-lb-current]", root);
  const bar = $("[data-lb-bar]", root);
  if (frames.length < 2) return;

  root.classList.add("is-scene");
  const n = frames.length;
  gsap.set(frames.slice(1), { autoAlpha: 0, scale: 1.06 });
  gsap.set(lines.slice(1), { yPercent: 110, autoAlpha: 0 });

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: root,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.6,
      onUpdate(self) {
        // Change k happens around timeline time k - 0.5 (one unit per frame)
        const idx = Math.min(n - 1, Math.round(self.progress * tl.duration()));
        if (current) current.textContent = String(idx + 1).padStart(2, "0");
        if (bar) bar.style.setProperty("--p", self.progress.toFixed(4));
      },
    },
  });
  // Each change takes the middle 30% of its stretch of scroll, so most
  // stopping points show one still and one line, settled.
  for (let i = 1; i < n; i++) {
    const at = i - 1;
    tl.to(frames[i - 1], { autoAlpha: 0, scale: 0.98, duration: 0.3 }, at + 0.35)
      .to(frames[i], { autoAlpha: 1, scale: 1, duration: 0.3 }, at + 0.35)
      .to(lines[i - 1], { yPercent: -110, autoAlpha: 0, duration: 0.15 }, at + 0.35)
      .to(lines[i], { yPercent: 0, autoAlpha: 1, duration: 0.15 }, at + 0.5);
  }
  tl.to({}, { duration: 0.35 }); // hold on the last frame
  ScrollTrigger.refresh();
}
