/* Product page: product.html?piece=<id>, built from site.config.js.
   - Gallery: the studio photos, then the film. One photo at a time in a
     scroll-snap track (swipe on phones, thumbnails and arrows with a mouse,
     arrow keys). A photo opens full screen to zoom: it follows the pointer,
     and can be dragged or pinched on touch screens.
   - Colour and size are radio buttons. Choosing a colour shows its photo.
   - Add to bag, or order this piece on WhatsApp with the choice written in.
   - Sold out: "Tell me when it's back" on WhatsApp instead.
   - Details, size and fit, pickup and delivery, and how ordering works, in
     sections that open and close.
   - "You may also like" (same collection first) and "Recently viewed"
     (kept on this device only). */

import { $, $$, isPlaceholder, whatsappUrl, prefersReducedMotion } from "./utils.js";
import {
  products, esc, galleryOf, photoAlt, shotHTML, priceText, isAvailable, isSoldOut, statusKnown, hasPrice,
  fillMessage, backInStockText, cardHTML, pieceUrl, collectionUrl, swatchColour, videoHTML,
} from "./products.js";
import { addToBag, inBag, openBag, onBagChange } from "./bag.js";
import { openSizeGuide } from "./sizeguide.js";
import { bindWhatsApp } from "./config-bind.js";
import { videosAllowed, play, stop, addToggle } from "./video.js";
import { createDialog } from "./dialog.js";

const RECENT_KEY = "sg-recent";
let config = null;
let piece = null;
let slides = [];
let root = null;
let track = null;
let index = 0;
const choice = { size: "", colour: "" };

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#${name}"></use></svg>`;
const needsSize = (p) => p.sizes.length > 0;
const needsColour = (p) => p.colours.length > 1;

/* ---- Entry ------------------------------------------------------------------------ */
export function render({ config: cfg }) {
  config = cfg;
  root = $("[data-product]");
  if (!root || !config) return;
  const all = products(config);
  const id = new URL(location.href).searchParams.get("piece");
  piece = all.find((p) => p.id === id) || null;
  if (!piece) { renderMissing(all); return; }

  if (piece.colours.length === 1) choice.colour = piece.colours[0];
  if (piece.sizes.length === 1) choice.size = piece.sizes[0];
  slides = slidesFor(piece);

  document.title = `${piece.name} | ${config.BUSINESS_NAME || "Sheena’z Galore"}`;
  setMeta("description", [piece.description, "Order on WhatsApp or pick up at Shop #14, Nepaul’s Plaza, Savanna-la-Mar."].filter(Boolean).join(" "));
  setMeta("og:title", `${piece.name} | ${config.BUSINESS_NAME || "Sheena’z Galore"}`, "property");

  root.innerHTML = pageHTML(piece);
  track = $("[data-track]", root);
  bindGallery();
  bindForm();
  bindWhatsApp(config, root);
  updateWhatsApp();
  updateAdd();
  onBagChange(updateAdd);
  initStickyBar();
  productJSONLD(piece);
  renderShelves(all);
  remember(piece.id);
}

function setMeta(name, content, attr = "name") {
  let m = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!m) { m = document.createElement("meta"); m.setAttribute(attr, name); document.head.append(m); }
  m.setAttribute("content", content);
}

function renderMissing(all) {
  root.innerHTML = `<div class="wrap pdp__wait">` +
    `<h1 class="pdp__title" id="pdp-title">This piece isn’t here</h1>` +
    `<p class="muted">It may have been taken off the site. Every piece still listed is in the shop.</p>` +
    `<a class="btn btn--solid" href="shop.html">Go to the shop</a></div>`;
  document.title = `Piece not found | ${config.BUSINESS_NAME || "Sheena’z Galore"}`;
  renderShelf($("[data-also]"), $("[data-also-list]"), all.slice(0, 4));
}

/* ---- Markup ------------------------------------------------------------------------ */
function slidesFor(p) {
  const out = galleryOf(p).map((shot) => ({ shot, alt: photoAlt(p, shot), label: shot.colour ? `${shot.colour}, ${shot.view.toLowerCase()}` : shot.view }));
  if (p.video && p.image && p.image.src) out.push({ film: true, alt: `Video of the ${p.name.toLowerCase()} on a mannequin`, label: "Film" });
  return out;
}

function pageHTML(p) {
  const collection = (config.COLLECTIONS || []).find((c) => c.id === p.collection);
  const crumbs = `<nav class="crumbs" aria-label="Breadcrumb"><ol role="list">` +
    `<li><a href="shop.html">Shop</a></li>` +
    (collection ? `<li><a href="${collectionUrl(collection.id)}">${esc(collection.name)}</a></li>` : "") +
    `<li><span aria-current="page">${esc(p.name)}</span></li></ol></nav>`;
  return `<div class="wrap pdp__wrap">${crumbs}<div class="pdp__grid">${galleryHTML(p)}${infoHTML(p, collection)}</div></div>` +
    stickyBarHTML(p);
}

function galleryHTML(p) {
  const n = slides.length;
  const sizes = "(min-width: 1024px) 42vw, 100vw";
  const thumbs = n > 1
    ? `<ol class="pdp__thumbs" role="list">${slides.map((s, i) =>
        `<li><button class="pdp__thumb${s.film ? " is-film" : ""}" type="button" data-go="${i}" aria-label="Show ${esc(s.label.toLowerCase())}"${i === 0 ? ' aria-current="true"' : ""}>` +
          (s.film
            ? `<img src="${esc(p.image.src540 || p.image.src)}" width="${Number(p.image.width) || 720}" height="${Number(p.image.height) || 1280}" alt="" loading="lazy" decoding="async">${icon("play")}`
            : shotHTML(s.shot, { alt: "", sizes: "80px" })) +
        `</button></li>`).join("")}</ol>`
    : "";
  const items = slides.map((s, i) => {
    if (s.film) {
      return `<li class="pdp__slide pdp__slide--film" data-slide="${i}" data-video-controls data-video-holder aria-label="${i + 1} of ${n}: film">` +
        `<img class="pdp__poster" src="${esc(p.image.src)}" width="${Number(p.image.width) || 720}" height="${Number(p.image.height) || 1280}" alt="${esc(s.alt)}" loading="lazy" decoding="async">` +
        videoHTML(p, { label: s.alt }) + `</li>`;
    }
    return `<li class="pdp__slide" data-slide="${i}" aria-label="${i + 1} of ${n}: ${esc(s.label.toLowerCase())}">` +
      `<button class="pdp__zoom-btn" type="button" data-zoom="${i}" aria-label="Zoom in on the ${esc(s.label.toLowerCase())}">` +
        shotHTML(s.shot, { alt: s.alt, sizes, eager: i === 0, priority: i === 0 }) +
      `</button></li>`;
  }).join("");
  const arrows = n > 1
    ? `<button class="pdp__arrow pdp__arrow--prev" type="button" data-step="-1" aria-label="Previous photo" disabled>${icon("arrow-right")}</button>` +
      `<button class="pdp__arrow pdp__arrow--next" type="button" data-step="1" aria-label="Next photo">${icon("arrow-right")}</button>`
    : "";
  const dots = n > 1
    ? `<div class="pdp__dots" aria-hidden="true">${slides.map((s, i) => `<span${i === 0 ? ' class="is-on"' : ""}></span>`).join("")}</div>`
    : "";
  return `<div class="pdp__gallery${n > 1 ? " has-thumbs" : ""}">${thumbs}` +
    `<div class="pdp__stage">` +
      `<ol class="pdp__track" role="list" data-track tabindex="0" aria-label="Photos of the ${esc(p.name.toLowerCase())}">${items}</ol>` +
      arrows + dots +
      (n > 1 ? `<p class="pdp__count" aria-hidden="true"><span data-count>1</span> / ${n}</p>` : "") +
      `<span class="pdp__hint" aria-hidden="true">${icon("plus")}Zoom</span>` +
    `</div></div>`;
}

function optionHTML(name, legend, values, chosen, { swatches = false, aside = "" } = {}) {
  return `<fieldset class="pdp__opt pdp__opt--${name}" data-opt="${name}">` +
    `<div class="pdp__opt-head"><legend class="pdp__legend">${esc(legend)}<span class="pdp__chosen" data-chosen="${name}">${chosen ? `: ${esc(chosen)}` : ""}</span></legend>${aside}</div>` +
    `<div class="pdp__choices">${values.map((v) =>
      `<label class="${swatches ? "pdp__swatch" : "pdp__size"}"${swatches ? ` style="--sw:${esc(swatchColour(v))}"` : ""}>` +
        `<input class="visually-hidden" type="radio" name="pdp-${name}" value="${esc(v)}"${v === chosen ? " checked" : ""}>` +
        (swatches ? `<span class="pdp__swatch-dot" aria-hidden="true"></span><span class="visually-hidden">${esc(v)}</span>` : `<span>${esc(v)}</span>`) +
      `</label>`).join("")}</div></fieldset>`;
}

function currencyHTML() {
  const note = config.CURRENCY_NOTE;
  return isPlaceholder(note) ? `<span class="ph">${esc(note || "[Owner to confirm: currency]")}</span>` : esc(note);
}

function infoHTML(p, collection) {
  const price = priceText(config, p);
  const sold = isSoldOut(p);
  const known = statusKnown(p);
  let head = (collection ? `<a class="pdp__collection" href="${collectionUrl(collection.id)}">${esc(collection.name)}</a>` : "") +
    `<h1 class="pdp__title" id="pdp-title">${esc(p.name)}</h1>`;
  if (sold) head += `<p class="pdp__price pdp__price--sold">Sold out</p>`;
  else if (known && price) head += `<p class="pdp__price">${esc(price)} <span class="pdp__currency" data-optional>${currencyHTML()}</span></p>`;
  else if (!known) head += `<p class="pdp__price"><span class="ph">[Owner to fill in: status, sizes, price]</span></p>`;

  let status = "";
  if (isAvailable(p)) status = `<p class="pdp__status"><span class="pdp__dot" aria-hidden="true"></span>Available. Each piece is sold one at a time.</p>`;
  else if (sold) status = `<p class="pdp__status pdp__status--sold">This piece has sold out. Message the shop to hear if it comes back.</p>`;

  let form = "";
  if (isAvailable(p)) {
    const sizeAside = `<button class="pdp__sg" type="button" data-sizeguide>${icon("ruler")}Size guide</button>`;
    form = `<form class="pdp__form" data-pdp-form novalidate>` +
      (needsColour(p) ? optionHTML("colour", "Colour", p.colours, choice.colour, { swatches: true }) : "") +
      (needsSize(p) ? optionHTML("size", "Size", p.sizes, choice.size, { aside: sizeAside }) : `<p class="pdp__note"><span class="ph">[Owner to fill in: sizes]</span></p>`) +
      `<p class="pdp__msg" aria-live="polite" data-msg></p>` +
      `<div class="pdp__actions">` +
        `<button class="btn btn--solid btn--block btn--lg pdp__add" type="submit" data-add>${icon("bag")}<span data-add-label>Add to bag</span></button>` +
        `<a class="btn btn--wa btn--block btn--lg" href="contact.html#whatsapp" data-wa data-pdp-wa>${icon("whatsapp")}<span>Order on WhatsApp</span></a>` +
      `</div></form>`;
  } else if (sold) {
    form = `<div class="pdp__actions"><a class="btn btn--solid btn--block btn--lg" href="contact.html#whatsapp" data-wa data-wa-text="${esc(backInStockText(config, p))}">${icon("whatsapp")}<span>Tell me when it’s back</span></a></div>`;
  } else {
    const ask = fillMessage((config.WHATSAPP_MESSAGES || {}).ask || "Hi, I’d like to ask about the {name}.", { name: p.name });
    form = `<div class="pdp__actions"><a class="btn btn--solid btn--block btn--lg" href="contact.html#whatsapp" data-wa data-wa-text="${esc(ask)}">${icon("whatsapp")}<span>Ask about this piece</span></a></div>`;
  }

  const perks = `<ul class="pdp__perks" role="list">` +
    `<li>${icon("pin")}<span>Pick up at Shop #14, Nepaul’s Plaza, <span class="nowrap">Savanna-la-Mar</span></span></li>` +
    `<li>${icon("whatsapp")}<span>Order on WhatsApp, one piece or a whole bag</span></li></ul>`;

  const a = config.ADDRESS || {};
  const sections = [
    ["Description", (p.description ? `<p>${esc(p.description)}</p>` : "") +
      (p.note ? `<p class="muted">Also listed as ${esc(p.note)}</p>` : "") +
      `<p data-optional><span class="ph">[Owner to fill in: fabric and care]</span></p>`, true],
    ["Size and fit", (p.sizes.length ? `<p>Sizes: ${p.sizes.map(esc).join(", ")}.</p>` : "") +
      `<p>Each size is a single piece, so a size can sell out. Between sizes? Ask on WhatsApp before you order.</p>` +
      `<p><button class="pdp__sg pdp__sg--inline" type="button" data-sizeguide>${icon("ruler")}Open the size guide</button></p>`],
    ["Pickup and delivery", `<p>Pick up at ${esc(a.place || "Nepaul’s Plaza")}, ${esc(a.unit || "Shop #14")}, ${esc((a.landmark || "").toLowerCase())}, ${esc(a.town || "Savanna-la-Mar")}.</p>` +
      `<p data-optional>Pickup hours: <span data-config="PICKUP_HOURS">${valueOrPh(config.PICKUP_HOURS, "[Owner to fill in: pickup hours]")}</span></p>` +
      `<p data-optional>Delivery: <span data-config="DELIVERY">${valueOrPh(config.DELIVERY, "[Owner to fill in: parishes, cost, time, courier]")}</span></p>`],
    ["How to order", `<ol class="pdp__steps"><li>Choose your size and add the piece to your bag.</li>` +
      `<li>Open the bag and send it on WhatsApp, in one message.</li><li>The shop replies on WhatsApp to confirm.</li></ol>` +
      `<p class="muted">No payment is taken on this website.</p>`],
  ];
  const acc = `<div class="pdp__acc">${sections.map(([title, body, open], i) =>
    `<details class="pdp__sec"${open ? " open" : ""}><summary class="pdp__sum"><span>${title}</span><span class="pdp__plus" aria-hidden="true"></span></summary>` +
      `<div class="pdp__body">${body}</div></details>`).join("")}</div>`;

  return `<div class="pdp__info"><div class="pdp__panel">${head}${status}${form}${perks}${acc}</div></div>`;
}

function valueOrPh(v, text) {
  return isPlaceholder(v) ? `<span class="ph">${esc(text)}</span>` : esc(v);
}

function stickyBarHTML(p) {
  if (!isAvailable(p)) return "";
  const price = priceText(config, p);
  return `<div class="pdp-bar" data-pdp-bar aria-hidden="true" inert>` +
    `<div class="pdp-bar__text"><span class="pdp-bar__name">${esc(p.name)}</span>${price ? `<span class="pdp-bar__price">${esc(price)}</span>` : ""}</div>` +
    `<button class="btn btn--solid" type="button" data-bar-add>Add to bag</button></div>`;
}

/* ---- Gallery ------------------------------------------------------------------------- */
function bindGallery() {
  const items = $$(".pdp__slide", track);
  const thumbs = $$("[data-go]", root);
  const dots = $$(".pdp__dots span", root);
  const count = $("[data-count]", root);
  const prev = $('[data-step="-1"]', root);
  const next = $('[data-step="1"]', root);
  const filmSlide = $(".pdp__slide--film", track);
  const film = filmSlide ? $("video", filmSlide) : null;
  if (film && videosAllowed()) addToggle(film, piece.name);

  const show = (i) => {
    index = i;
    thumbs.forEach((t, k) => (k === i ? t.setAttribute("aria-current", "true") : t.removeAttribute("aria-current")));
    dots.forEach((d, k) => d.classList.toggle("is-on", k === i));
    if (count) count.textContent = String(i + 1);
    if (prev) prev.disabled = i === 0;
    if (next) next.disabled = i === items.length - 1;
    if (film) {
      if (items[i] === filmSlide) play(film);
      else stop(film);
    }
  };

  // The photo that fills the track is the current one
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting && e.intersectionRatio > 0.6) show(Number(e.target.dataset.slide)); });
  }, { root: track, threshold: [0.6] });
  items.forEach((it) => io.observe(it));

  root.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) { goTo(Number(go.dataset.go)); return; }
    const step = e.target.closest("[data-step]");
    if (step) { goTo(index + Number(step.dataset.step)); return; }
    const z = e.target.closest("[data-zoom]");
    if (z) openZoom(Number(z.dataset.zoom), z);
  });
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); }
  });
}

function goTo(i, { smooth = !prefersReducedMotion() } = {}) {
  const items = $$(".pdp__slide", track);
  const k = Math.max(0, Math.min(items.length - 1, i));
  track.scrollTo({ left: items[k].offsetLeft, behavior: smooth ? "smooth" : "instant" });
}

/* ---- Zoom -------------------------------------------------------------------------- */
let zoom = null;
let zoomAt = 0;

function buildZoom() {
  const el = document.createElement("dialog");
  el.className = "zoom";
  el.setAttribute("aria-label", `Photos of the ${piece.name.toLowerCase()}, zoomed in`);
  el.innerHTML = `<div class="zoom__stage" data-zoom-stage data-dialog-close><img class="zoom__img" data-zoom-img alt=""></div>` +
    `<button class="zoom__close" type="button" data-dialog-close>${icon("close")}<span class="visually-hidden">Close</span></button>` +
    `<button class="zoom__arrow zoom__arrow--prev" type="button" data-zstep="-1" aria-label="Previous photo">${icon("arrow-right")}</button>` +
    `<button class="zoom__arrow zoom__arrow--next" type="button" data-zstep="1" aria-label="Next photo">${icon("arrow-right")}</button>` +
    `<p class="zoom__count" aria-live="polite" data-zoom-count></p>`;
  document.body.append(el);
  const stage = $("[data-zoom-stage]", el);
  // With a mouse, the photo follows the pointer up and down
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = stage.getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height;
    const x = (e.clientX - r.left) / r.width;
    stage.scrollTop = (stage.scrollHeight - stage.clientHeight) * y;
    stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) * x;
  });
  el.addEventListener("click", (e) => {
    const st = e.target.closest("[data-zstep]");
    if (st) zoomTo(zoomAt + Number(st.dataset.zstep));
  });
  el.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") zoomTo(zoomAt + 1);
    if (e.key === "ArrowLeft") zoomTo(zoomAt - 1);
  });
  zoom = { el, stage, img: $("[data-zoom-img]", el), count: $("[data-zoom-count]", el), dlg: createDialog(el) };
}

const photoSlides = () => slides.map((s, i) => ({ ...s, i })).filter((s) => s.shot);

function zoomTo(k) {
  const list = photoSlides();
  const at = Math.max(0, Math.min(list.length - 1, k));
  zoomAt = at;
  const s = list[at];
  zoom.img.src = s.shot.src;
  zoom.img.width = Number(s.shot.width) || 720;
  zoom.img.height = Number(s.shot.height) || 1080;
  zoom.img.alt = s.alt;
  zoom.count.textContent = list.length > 1 ? `${at + 1} / ${list.length}` : "";
  $$("[data-zstep]", zoom.el).forEach((b) => { b.hidden = list.length < 2; });
  $('[data-zstep="-1"]', zoom.el).disabled = at === 0;
  $('[data-zstep="1"]', zoom.el).disabled = at === list.length - 1;
  requestAnimationFrame(() => {
    zoom.stage.scrollTop = (zoom.stage.scrollHeight - zoom.stage.clientHeight) * 0.3;
    zoom.stage.scrollLeft = (zoom.stage.scrollWidth - zoom.stage.clientWidth) / 2;
  });
}

function openZoom(slideIndex, trigger) {
  if (!zoom) buildZoom();
  const list = photoSlides();
  zoomTo(Math.max(0, list.findIndex((s) => s.i === slideIndex)));
  zoom.dlg.open(trigger);
}

/* ---- Choosing and adding -------------------------------------------------------------- */
function bindForm() {
  const form = $("[data-pdp-form]", root);
  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-sizeguide]")) openSizeGuide(config, e.target.closest("[data-sizeguide]"));
    if (e.target.closest("[data-bar-add]")) onAdd({ fromBar: true });
  });
  if (!form) return;
  form.addEventListener("change", (e) => {
    const input = e.target;
    if (!input.matches('input[type="radio"][name^="pdp-"]')) return;
    const key = input.name.slice(4);
    choice[key] = input.value;
    const chosen = $(`[data-chosen="${key}"]`, root);
    if (chosen) chosen.textContent = `: ${input.value}`;
    $("[data-msg]", root).textContent = "";
    $(`[data-opt="${key}"]`, root)?.classList.remove("is-missing");
    if (key === "colour") {
      const k = slides.findIndex((s) => s.shot && s.shot.colour === input.value);
      if (k >= 0) goTo(k);
    }
    updateAdd();
    updateWhatsApp();
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); onAdd(); });
}

function missing() {
  const out = [];
  if (needsColour(piece) && !choice.colour) out.push("colour");
  if (needsSize(piece) && !choice.size) out.push("size");
  return out;
}

const line = () => ({ id: piece.id, size: choice.size, colour: needsColour(piece) ? choice.colour : "" });

function say(text) { const m = $("[data-msg]", root); if (m) m.textContent = text; }

function onAdd({ fromBar = false } = {}) {
  const btn = $("[data-add]", root);
  if (btn?.dataset.mode === "view") { openBag(btn); return; }
  const gaps = missing();
  if (gaps.length) {
    say(gaps.length === 2 ? "Choose a colour and a size." : `Choose a ${gaps[0]}.`);
    gaps.forEach((g) => {
      const fs = $(`[data-opt="${g}"]`, root);
      fs?.classList.remove("is-missing");
      void fs?.offsetWidth;
      fs?.classList.add("is-missing");
    });
    const first = $(`[data-opt="${gaps[0]}"]`, root);
    if (fromBar) first?.scrollIntoView({ behavior: prefersReducedMotion() ? "instant" : "smooth", block: "center" });
    $("input", first)?.focus({ preventScroll: fromBar });
    return;
  }
  const l = line();
  const result = addToBag(l);
  const desc = [piece.name, l.colour, l.size ? `size ${l.size}` : ""].filter(Boolean).join(", ");
  if (result === "added") {
    say(`Added to your bag: ${desc}.`);
    btn?.classList.add("is-added");
    setTimeout(() => btn?.classList.remove("is-added"), 1400);
    openBag(btn);
  } else if (result === "exists") {
    say(`This is already in your bag: ${desc}.`);
    openBag(btn);
  } else {
    say("Sorry, this piece can’t be added right now.");
  }
  updateAdd();
}

function updateAdd() {
  const btn = $("[data-add]", root);
  if (!btn) return;
  const done = missing().length === 0 && inBag(line());
  btn.dataset.mode = done ? "view" : "add";
  const label = $("[data-add-label]", btn);
  if (label) label.textContent = done ? "In your bag. View bag" : "Add to bag";
  const bar = $("[data-bar-add]", root);
  if (bar) bar.textContent = done ? "View bag" : "Add to bag";
}

function updateWhatsApp() {
  const a = $("[data-pdp-wa]", root);
  if (!a) return;
  const price = priceText(config, piece);
  const msg = fillMessage((config.WHATSAPP_MESSAGES || {}).piece || "Hi, I’d like to order the {name}{colour}{size}{price}.", {
    name: piece.name,
    colour: choice.colour && needsColour(piece) ? ` in ${choice.colour}` : "",
    size: choice.size ? `, size ${choice.size}` : "",
    price: price ? ` (${price})` : "",
  });
  a.dataset.waText = msg;
  const url = whatsappUrl(config, msg);
  if (url) a.href = url;
}

/* Phones: once the buttons scroll away, a slim bar keeps "Add to bag" in reach */
function initStickyBar() {
  const bar = $("[data-pdp-bar]", root);
  const actions = $(".pdp__actions", root);
  if (!bar || !actions) return;
  let on = false;
  let queued = false;
  const check = () => {
    queued = false;
    const past = actions.getBoundingClientRect().bottom < 0;
    if (past === on) return;
    on = past;
    bar.classList.toggle("is-on", on);
    bar.toggleAttribute("inert", !on);
    bar.setAttribute("aria-hidden", String(!on));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue, { passive: true });
  check();
}

/* ---- Shelves ------------------------------------------------------------------------- */
function renderShelf(section, list, items) {
  if (!section || !list || !items.length) return;
  list.innerHTML = items.map((p, i) => `<li>${cardHTML(config, p, { i, quickView: false, sizes: "(min-width: 1024px) 22vw, 50vw" })}</li>`).join("");
  section.hidden = false;
  bindWhatsApp(config, list);
}

function renderShelves(all) {
  const others = all.filter((p) => p.id !== piece.id);
  const rank = (p) => (p.collection === piece.collection ? 0 : 1) + (isSoldOut(p) ? 2 : 0);
  const also = others.slice().sort((a, b) => rank(a) - rank(b) || a.order - b.order).slice(0, 4);
  renderShelf($("[data-also]"), $("[data-also-list]"), also);

  const seen = readRecent().filter((id) => id !== piece.id).map((id) => all.find((p) => p.id === id)).filter(Boolean).slice(0, 4);
  if (seen.length) renderShelf($("[data-recent]"), $("[data-recent-list]"), seen);
}

function readRecent() {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; }
  catch { return []; }
}
function remember(id) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...readRecent().filter((x) => x !== id)].slice(0, 8))); } catch { /* private mode */ }
}

/* ---- Search engines: product details once price, status and currency are set ------------ */
function productJSONLD(p) {
  if (isPlaceholder(config.CURRENCY_CODE) || !statusKnown(p) || !hasPrice(p)) return;
  const abs = (path) => new URL(path, document.baseURI).href;
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    ...(p.description ? { description: p.description } : {}),
    image: galleryOf(p).map((s) => abs(s.src)),
    sku: p.id,
    brand: { "@type": "Brand", name: config.BUSINESS_NAME },
    offers: {
      "@type": "Offer",
      url: abs(pieceUrl(p.id)),
      price: p.price.toFixed(2),
      priceCurrency: String(config.CURRENCY_CODE).trim().toUpperCase(),
      availability: isAvailable(p) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.textContent = JSON.stringify(data);
  document.head.append(s);
}
