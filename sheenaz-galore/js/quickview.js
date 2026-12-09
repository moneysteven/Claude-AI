/* Quick view.
   - Phones and tablets: an iOS-style bottom sheet. Drag it down to close
     (spring physics, rubber band at the top), or tap outside, or Esc.
   - Desktop: a centred panel, video on the left and details on the right.
     The card's image morphs into the panel (same-page view transition).
   - Gallery: video first (with the photo as its poster), then the close-up
     cover photo when there is one. Swipe, use the dots, or the arrows.
   - Sizes and colours are chips. "Add to bag" or "Order this on WhatsApp";
     sold-out pieces get "Tell me when it’s back" instead.
   - The address bar shows ?piece=..., so a piece can be shared, and the
     back button closes the quick view. */

import { $, $$, isDesktop, prefersReducedMotion, whatsappUrl, isPlaceholder } from "./utils.js";
import {
  products, esc, galleryOf, photoAlt, shotHTML, pieceUrl, isAvailable, isSoldOut, statusKnown, priceText, fillMessage,
  backInStockText, pictureHTML, videoHTML,
} from "./products.js";
import { createDialog } from "./dialog.js";
import { dragToDismiss } from "./sheet.js";
import { play, stop, addToggle, videosAllowed } from "./video.js";
import { addToBag, inBag, openBag, onBagChange } from "./bag.js";
import { openSizeGuide } from "./sizeguide.js";

let config = null;
let byId = new Map();
let dlg = null;
let el = null;
let current = null;         // the piece on show
let selection = { size: "", colour: "" };
let pushed = false;         // we added a history entry for this piece
let ignorePop = false;
let addedTimer = 0;
let getCard = () => null;
let onCollection = null;
const changeListeners = new Set();
const emitChange = (open) => changeListeners.forEach((fn) => { try { fn(open); } catch (err) { console.error(err); } });

const html = document.documentElement;

/* ---- URL helpers -------------------------------------------------------------- */
const pieceParam = () => new URL(location.href).searchParams.get("piece");
function urlWithPiece(id) {
  const u = new URL(location.href);
  if (id) u.searchParams.set("piece", id);
  else u.searchParams.delete("piece");
  return u.pathname + u.search + u.hash;
}

/* ---- Building ----------------------------------------------------------------- */
function build() {
  el = document.createElement("dialog");
  el.className = "qv sheet";
  el.id = "quick-view";
  el.setAttribute("aria-labelledby", "qv-title");
  el.innerHTML =
    `<div class="sheet__scrim" data-dialog-close aria-hidden="true"></div>` +
    `<div class="sheet__panel qv__panel">` +
      `<div class="sheet__grab qv__grab" data-sheet-handle aria-hidden="true"><span></span></div>` +
      `<button class="icon-btn qv__close" type="button" aria-label="Close" data-dialog-close>` +
        `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#close"></use></svg></button>` +
      `<div class="qv__scroll" data-sheet-scroll>` +
        `<div class="qv__media" data-qv-media></div>` +
        `<div class="qv__info" data-qv-info></div>` +
      `</div>` +
      `<div class="qv__bar" data-qv-bar></div>` +
    `</div>`;
  document.body.append(el);

  const panel = $(".qv__panel", el);
  dlg = createDialog(el, { panel, onOpen: () => emitChange(true), onClosed });
  dragToDismiss({
    dialog: el,
    panel,
    scrim: $(".sheet__scrim", el),
    scroller: $("[data-sheet-scroll]", el),
    axis: () => (isDesktop() ? null : "y"),
    onDismiss: () => dlg.close({ immediate: true }),
  });

  // Closing (button, backdrop, Esc) goes through closeQuickView for the morph.
  // The capture listeners run before the dialog helper's own.
  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-dialog-close]")) {
      e.stopImmediatePropagation();
      closeQuickView();
    }
  }, true);
  el.addEventListener("cancel", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    closeQuickView();
  }, true);

  el.addEventListener("change", onChange);
  el.addEventListener("click", onClick);
  onBagChange(() => { if (dlg.isOpen) updateAddButton(); });
}

function slidesFor(p) {
  // The studio photos, then the film last (when there is one)
  const slides = galleryOf(p).map((shot) => ({ shot, alt: photoAlt(p, shot) }));
  if (p.video && p.image && p.image.src) slides.push({ img: p.image, alt: `Video: ${p.alt || p.name}`, video: p.video });
  return slides;
}

function mediaHTML(p) {
  const slides = slidesFor(p);
  const many = slides.length > 1;
  const sizes = "(min-width: 1024px) 36vw, (min-width: 600px) 36rem, 100vw";
  const slideHTML = slides.map((s, i) =>
    `<figure class="qv-slide" data-video-holder${many ? ` role="group" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}"` : ""}>` +
      (s.shot ? shotHTML(s.shot, { alt: s.alt, sizes, eager: i < 2, priority: i === 0 }) : pictureHTML(s.img, { alt: s.alt, sizes })) +
      (s.video ? videoHTML(p) : "") +
    `</figure>`).join("");
  const shapeOf = 2 / 3;
  return `<div class="qv-gallery" data-video-controls style="--ar:${shapeOf.toFixed(4)}">` +
      `<div class="qv-gallery__track" data-qv-track${many ? ` tabindex="0" role="region" aria-label="Photos of the ${esc(p.name.toLowerCase())}"` : ""}>${slideHTML}</div>` +
      (many
        ? `<div class="qv-gallery__dots">${slides.map((s, i) =>
            `<button class="qv-gallery__dot" type="button" data-qv-dot="${i}" aria-label="Show ${s.video ? "the film" : s.shot && s.shot.view ? `the ${esc(s.shot.view.toLowerCase())}${s.shot.colour ? ` in ${esc(s.shot.colour.toLowerCase())}` : ""}` : "the photo"}"${i === 0 ? ' aria-current="true"' : ""}><span></span></button>`).join("")}</div>` +
          `<button class="qv-gallery__arrow qv-gallery__arrow--prev" type="button" data-qv-step="-1" aria-label="Previous" disabled>` +
            `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#arrow-right"></use></svg></button>` +
          `<button class="qv-gallery__arrow qv-gallery__arrow--next" type="button" data-qv-step="1" aria-label="Next">` +
            `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#arrow-right"></use></svg></button>`
        : "") +
    `</div>`;
}

function chipsHTML(name, label, values, selected) {
  return `<fieldset class="qv__opt" data-qv-opt="${name}">` +
    `<legend class="qv__legend">${label}<span class="qv__chosen" data-qv-chosen="${name}">${selected ? `: ${esc(selected)}` : ""}</span></legend>` +
    `<div class="chips">${values.map((v) =>
      `<label class="chip"><input type="radio" name="qv-${name}" value="${esc(v)}"${v === selected ? " checked" : ""}><span class="chip__face">${esc(v)}</span></label>`).join("")}` +
    `</div>` +
  `</fieldset>`;
}

function infoHTML(p) {
  const price = priceText(config, p);
  const sold = isSoldOut(p);
  const known = statusKnown(p);
  const currencyNote = config.CURRENCY_NOTE;
  const currency = isPlaceholder(currencyNote)
    ?`<span class="ph">${esc(currencyNote || "[Owner to confirm: currency]")}</span>`
    : esc(currencyNote);
  const collection = (config.COLLECTIONS || []).find((c) => c.id === p.collection);
  const post = (config.INSTAGRAM_POSTS || []).find((x) => x.productId === p.id && x.url);

  let status = "";
  if (sold) status = `<p class="qv__status"><span class="tag tag--sold">Sold out</span></p>`;
  else if (!known) status = `<p class="qv__status"><span class="ph">[Owner to fill in: status, sizes, price]</span></p>`;
  else status = `<p class="qv__status qv__status--in"><svg class="icon" aria-hidden="true"><use href="img/icons.svg#check"></use></svg>Available</p>`;

  let out = (collection ? `<p class="qv__no micro">${esc(collection.name)}</p>` : "") +
    `<h2 class="qv__title" id="qv-title">${esc(p.name)}</h2>` +
    status;

  if (!sold && known) {
    out += price
      ? `<p class="qv__price">${esc(price)}</p><p class="qv__currency" data-optional>Prices in ${currency}</p>`
      : `<p class="qv__price"><span class="ph">[Owner to fill in: price]</span></p>`;
  }
  if (p.note) out += `<p class="qv__note">${esc(p.note)}</p>`;

  if (isAvailable(p)) {
    if (p.colours.length > 1) out += chipsHTML("colour", "Colour", p.colours, selection.colour);
    if (p.sizes.length) {
      out += chipsHTML("size", "Size", p.sizes, selection.size) +
        `<button class="text-link qv__sg" type="button" data-qv-sizeguide>` +
          `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#ruler"></use></svg>Size guide</button>`;
    } else {
      out += `<p class="qv__sizes"><span class="ph">[Owner to fill in: sizes]</span></p>`;
    }
  } else if (sold) {
    out += `<p class="qv__lead">This piece has sold out. Message the shop to ask about it coming back.</p>`;
  }
  out += `<p class="qv__msg" aria-live="polite" data-qv-msg></p>`;

  const links = [`<a class="text-link" href="${pieceUrl(p.id)}">Full details<svg class="icon" aria-hidden="true"><use href="img/icons.svg#arrow-right"></use></svg></a>`];
  if (collection) {
    links.push(`<a class="text-link" href="shop.html?collection=${encodeURIComponent(collection.id)}" data-qv-collection="${esc(collection.id)}">` +
      `More in ${esc(collection.name.toLowerCase())}<svg class="icon" aria-hidden="true"><use href="img/icons.svg#arrow-right"></use></svg></a>`);
  }
  if (post) {
    links.push(`<a class="text-link" href="${esc(post.url)}" target="_blank" rel="noopener">` +
      `See it on Instagram<span class="visually-hidden"> (opens Instagram)</span><svg class="icon" aria-hidden="true"><use href="img/icons.svg#arrow-up-right"></use></svg></a>`);
  }
  if (links.length) out += `<div class="qv__links">${links.join("")}</div>`;
  return out;
}

function waLink(message, label, { short = "", cls = "" } = {}) {
  const url = whatsappUrl(config, message);
  const href = url || "contact.html#whatsapp";
  const ext = url ? ' target="_blank" rel="noopener"' : "";
  // One span, so the button's flex gap doesn't fall inside the label
  const shortHTML = short
    ? `<span><span class="qv__wa-long">${esc(label.slice(0, label.length - short.length))}</span>${esc(short)}</span>`
    : `<span>${esc(label)}</span>`;
  return `<a class="btn btn--wa ${cls}" href="${esc(href)}"${ext} data-qv-wa>` +
    `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#whatsapp"></use></svg>${shortHTML}` +
    (url ? `<span class="visually-hidden"> (opens WhatsApp)</span>` : "") +
  `</a>`;
}

function barHTML(p) {
  let out;
  if (isAvailable(p)) {
    out = `<button class="btn btn--solid qv__add" type="button" data-qv-add><span class="qv__add-label" data-qv-add-label>Add to bag</span></button>` +
      waLink(pieceMessage(p), "Order this on WhatsApp", { short: "WhatsApp" });
  } else if (isSoldOut(p)) {
    out = `<p class="qv__soldout">Sold out</p>` +
      waLink(backInStockText(config, p), "Tell me when it’s back");
  } else {
    const ask = fillMessage((config.WHATSAPP_MESSAGES || {}).ask || "Hi, I’d like to ask about the {name}.", { name: p.name });
    out = waLink(ask, "Ask about this piece", { cls: "qv__wa-wide" });
  }
  const missing = whatsappUrl(config, "x")
    ? ""
    : `<p class="qv__wa-missing"><span class="ph">[Owner to fill in: WhatsApp number]</span></p>`;
  return `<div class="qv__actions">${out}</div>${missing}`;
}

/* ---- Messages ------------------------------------------------------------------- */
function pieceMessage(p) {
  const wa = config.WHATSAPP_MESSAGES || {};
  const price = priceText(config, p);
  return fillMessage(wa.piece || "Hi, I’d like to order the {name}{colour}{size}{price}.", {
    name: p.name,
    colour: selection.colour ? ` in ${selection.colour}` : "",
    size: selection.size ? `, size ${selection.size}` : "",
    price: price ? `, ${price}` : "",
  });
}

function updateWhatsApp() {
  if (!current || !isAvailable(current)) return;
  const a = $("[data-qv-wa]", el);
  const url = whatsappUrl(config, pieceMessage(current));
  if (a && url) a.href = url;
}

/* ---- Add to bag -------------------------------------------------------------------- */
const needsColour = (p) => p.colours.length > 1;
const needsSize = (p) => p.sizes.length > 0;
const chosenLine = () => ({ id: current.id, size: selection.size, colour: needsColour(current) ? selection.colour : "" });
const complete = () => (!needsColour(current) || selection.colour) && (!needsSize(current) || selection.size);

function setAddLabel(text, { icon = "" } = {}) {
  const label = $("[data-qv-add-label]", el);
  if (!label) return;
  label.innerHTML = (icon ? `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#${icon}"></use></svg>` : "") + esc(text);
}

function updateAddButton() {
  const btn = $("[data-qv-add]", el);
  if (!btn || !current) return;
  clearTimeout(addedTimer);
  const inside = complete() && inBag(chosenLine());
  btn.dataset.mode = inside ? "view" : "add";
  setAddLabel(inside ? "View bag" : "Add to bag");
}

function say(text) {
  const msg = $("[data-qv-msg]", el);
  if (!msg) return;
  msg.textContent = "";
  // A fresh node so screen readers announce repeats too
  requestAnimationFrame(() => { msg.textContent = text; });
}

function nudge(fieldset) {
  if (!fieldset || prefersReducedMotion()) return;
  fieldset.classList.remove("is-wrong");
  void fieldset.offsetWidth;
  fieldset.classList.add("is-wrong");
  fieldset.addEventListener("animationend", () => fieldset.classList.remove("is-wrong"), { once: true });
}

async function goToBag() {
  const card = getCard(current?.id);
  const back = card?.querySelector("[data-quick-view]") || card?.querySelector(".card__link") || null;
  await closeQuickView({ restoreFocus: false, morph: false });
  openBag(back || $("[data-bag-open]"));
}

function onAdd() {
  const btn = $("[data-qv-add]", el);
  if (btn?.dataset.mode === "view") { goToBag(); return; }
  const missing = [];
  if (needsColour(current) && !selection.colour) missing.push("colour");
  if (needsSize(current) && !selection.size) missing.push("size");
  if (missing.length) {
    say(missing.length === 2 ? "Choose a colour and a size." : `Choose a ${missing[0]}.`);
    const first = $(`[data-qv-opt="${missing[0]}"]`, el);
    missing.forEach((m) => nudge($(`[data-qv-opt="${m}"]`, el)));
    $("input", first)?.focus();
    return;
  }
  const line = chosenLine();
  const result = addToBag(line);
  const desc = [current.name, line.colour, line.size ? `size ${line.size}` : ""].filter(Boolean).join(", ");
  if (result === "added") {
    say(`Added to your bag: ${desc}.`);
    btn.dataset.mode = "view";
    btn.classList.add("is-added");
    setAddLabel("Added", { icon: "check" });
    clearTimeout(addedTimer);
    addedTimer = setTimeout(() => {
      btn.classList.remove("is-added");
      if (btn.isConnected && btn.dataset.mode === "view") setAddLabel("View bag");
    }, 1600);
  } else if (result === "exists") {
    say(`This is already in your bag: ${desc}.`);
    btn.dataset.mode = "view";
    setAddLabel("View bag");
  } else {
    say("Sorry, this piece can’t be added right now.");
  }
}

/* ---- Events ---------------------------------------------------------------------- */
function onChange(e) {
  const input = e.target;
  if (!input.matches('input[type="radio"][name^="qv-"]')) return;
  const key = input.name.slice(3);
  selection[key] = input.value;
  const chosen = $(`[data-qv-chosen="${key}"]`, el);
  if (chosen) chosen.textContent = `: ${input.value}`;
  $("[data-qv-msg]", el).textContent = "";
  // Choosing a colour shows that colour's photo
  if (key === "colour" && current) {
    const k = slidesFor(current).findIndex((sl) => sl.shot && sl.shot.colour === input.value);
    if (k >= 0) goToSlide(k);
  }
  updateAddButton();
  updateWhatsApp();
}

function onClick(e) {
  const t = e.target;
  if (t.closest("[data-qv-add]")) { onAdd(); return; }
  if (t.closest("[data-qv-sizeguide]")) { openSizeGuide(config, t.closest("[data-qv-sizeguide]")); return; }
  const dot = t.closest("[data-qv-dot]");
  if (dot) { goToSlide(Number(dot.dataset.qvDot)); return; }
  const step = t.closest("[data-qv-step]");
  if (step) { goToSlide(activeSlide() + Number(step.dataset.qvStep)); return; }
  const col = t.closest("[data-qv-collection]");
  if (col && onCollection && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    const id = col.dataset.qvCollection;
    closeQuickView({ morph: false }).then(() => onCollection(id));
  }
}

/* ---- Gallery ------------------------------------------------------------------------ */
const track = () => $("[data-qv-track]", el);
function activeSlide() {
  const tr = track();
  if (!tr || !tr.clientWidth) return 0;
  return Math.round(tr.scrollLeft / tr.clientWidth);
}
function goToSlide(i) {
  const tr = track();
  if (!tr) return;
  const n = tr.children.length;
  const idx = Math.max(0, Math.min(n - 1, i));
  tr.scrollTo({ left: idx * tr.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}
function syncGallery() {
  const i = activeSlide();
  $$("[data-qv-dot]", el).forEach((d, k) => {
    if (k === i) d.setAttribute("aria-current", "true");
    else d.removeAttribute("aria-current");
  });
  const n = track()?.children.length || 1;
  const prev = $('[data-qv-step="-1"]', el);
  const next = $('[data-qv-step="1"]', el);
  if (prev) prev.disabled = i <= 0;
  if (next) next.disabled = i >= n - 1;
  const video = $("video", el);
  if (video) {
    const onVideoSlide = video.closest(".qv-slide") === track()?.children[i];
    if (onVideoSlide) play(video);
    else stop(video);
  }
}

function startMedia() {
  const video = $("video", el);
  if (!video || !videosAllowed()) return;
  addToggle(video, current.name);
  play(video);
}

function stopMedia() {
  $$("video", el).forEach((v) => stop(v, { rewind: true }));
}

/* ---- Fill ---------------------------------------------------------------------------- */
function fill(p) {
  current = p;
  selection = {
    size: p.sizes.length === 1 ? p.sizes[0] : "",
    colour: p.colours.length === 1 ? p.colours[0] : "",
  };
  stopMedia();
  $("[data-qv-media]", el).innerHTML = mediaHTML(p);
  $("[data-qv-info]", el).innerHTML = infoHTML(p);
  $("[data-qv-bar]", el).innerHTML = barHTML(p);
  $("[data-sheet-scroll]", el).scrollTop = 0;
  $(".qv__info", el).scrollTop = 0;
  el.dataset.status = p.status;
  updateAddButton();

  const tr = track();
  if (tr && tr.children.length > 1) {
    let raf = 0;
    tr.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(syncGallery);
    }, { passive: true });
  }
}

function firstImageReady(timeout = 300) {
  const img = $(".qv-slide img", el);
  if (!img || img.complete) return Promise.resolve();
  return Promise.race([
    img.decode ? img.decode().catch(() => {}) : Promise.resolve(),
    new Promise((r) => setTimeout(r, timeout)),
  ]);
}

/* ---- Open / close ------------------------------------------------------------------- */
function canMorph(frame) {
  if (!frame || !isDesktop() || prefersReducedMotion() || typeof document.startViewTransition !== "function") return false;
  if (html.classList.contains("vt-local")) return false;
  const r = frame.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight && r.width > 0;
}

// The image the quick view grows from: a card's frame, or any [data-qv-frame]
function frameOf(id) {
  return getCard(id)?.querySelector("[data-qv-frame], .card__frame") || null;
}

async function runMorph(update) {
  html.classList.add("vt-local");
  try {
    const vt = document.startViewTransition(update);
    vt.ready.catch(() => {});
    await vt.finished.catch(() => {});
  } finally {
    html.classList.remove("vt-local");
  }
}

export async function openQuickView(id, { trigger = null, push = true } = {}) {
  const p = byId.get(id);
  if (!p) return false;
  if (!el) build();

  if (dlg.isOpen) {
    if (current?.id !== id) {
      fill(p);
      history.replaceState(history.state, "", urlWithPiece(id));
      startMedia();
    }
    return true;
  }

  fill(p);
  if (push && pieceParam() !== id) {
    history.pushState({ ...(history.state || {}), sgPiece: id }, "", urlWithPiece(id));
    pushed = true;
  } else {
    pushed = Boolean(history.state && history.state.sgPiece === id);
  }

  const frame = frameOf(id);
  if (canMorph(frame)) {
    await firstImageReady();
    const gallery = $(".qv-gallery", el);
    frame.style.viewTransitionName = "qv-media";
    await runMorph(async () => {
      frame.style.viewTransitionName = "";
      gallery.style.viewTransitionName = "qv-media";
      await dlg.open(trigger, { instant: true });
    });
    gallery.style.viewTransitionName = "";
  } else {
    await dlg.open(trigger);
  }
  if (dlg.isOpen && current === p) startMedia();
  return true;
}

export async function closeQuickView({ restoreFocus = true, morph = true } = {}) {
  if (!dlg?.isOpen) return;
  const frame = current ? frameOf(current.id) : null;
  if (morph && canMorph(frame) && !el.classList.contains("is-dragging")) {
    const gallery = $(".qv-gallery", el);
    stopMedia();
    gallery.style.viewTransitionName = "qv-media";
    await runMorph(() => {
      gallery.style.viewTransitionName = "";
      frame.style.viewTransitionName = "qv-media";
      dlg.close({ immediate: true, restoreFocus });
    });
    frame.style.viewTransitionName = "";
    return;
  }
  await dlg.close({ restoreFocus });
}

// Runs however the dialog closed: tidy up and take ?piece= off the address
function onClosed() {
  emitChange(false);
  stopMedia();
  clearTimeout(addedTimer);
  current = null;
  if (pieceParam()) {
    if (pushed && history.state && history.state.sgPiece) {
      ignorePop = true;
      history.back();
    } else {
      history.replaceState(history.state, "", urlWithPiece(null));
    }
  }
  pushed = false;
}

export function initQuickView(cfg, opts = {}) {
  config = cfg;
  byId = new Map(products(cfg).map((p) => [p.id, p]));
  getCard = opts.getCard || getCard;
  onCollection = opts.onCollection || null;

  window.addEventListener("popstate", () => {
    if (ignorePop) {
      ignorePop = false;
      return;
    }
    const id = pieceParam();
    if (id && byId.has(id)) {
      openQuickView(id, { push: false });
    } else if (dlg?.isOpen) {
      pushed = false;
      closeQuickView({ morph: false });
    }
  });
}

export const quickViewOpen = () => Boolean(dlg?.isOpen);

/* Called with true when the quick view opens and false when it closes
   (the lookbook pauses its film meanwhile) */
export function onQuickViewChange(fn) {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}
