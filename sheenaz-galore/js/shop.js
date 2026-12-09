/* Shop page: the grid, filters, sort and the quick view.
   - Filters: All / Available / Sold out, sizes S M L, and a collection
     (from ?collection=, shown as a removable chip). Sort: featured,
     available first, price low to high, price high to low.
   - The choices are kept in the address (shareable, survive a reload).
   - Cards glide to their new places (FLIP: a same-page view transition, or
     the Web Animations API where that is missing). Reduced motion: a fade.
   - ?piece=<id> opens that piece's quick view. */

import { $, $$, hasFinePointer, prefersReducedMotion, isPlaceholder } from "./utils.js";
import {
  products, esc, cardHTML, isAvailable, isSoldOut, statusKnown, hasPrice, pieceUrl,
} from "./products.js";
import { bindWhatsApp } from "./config-bind.js";
import { hoverPreview } from "./video.js";
import { initQuickView, openQuickView } from "./quickview.js";
import { setPieceHandler } from "./bag.js";
import { initSegmented, sizeGuideHTML, bindSizeGuide } from "./sizeguide.js";

const STATUS = ["all", "available", "sold-out"];
const SORTS = ["featured", "available", "price-asc", "price-desc"];
const html = document.documentElement;

let config = null;
let list = [];
let grid = null;
let form = null;
let placeThumb = () => {};
const state = { status: "all", sizes: [], sort: "featured", collection: "" };

/* ---- State <-> address ---------------------------------------------------------- */
function readURL() {
  const q = new URL(location.href).searchParams;
  const status = q.get("status");
  state.status = STATUS.includes(status) ? status : "all";
  state.sizes = (q.get("size") || "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => ["S", "M", "L"].includes(s));
  const sort = q.get("sort");
  state.sort = SORTS.includes(sort) ? sort : "featured";
  const col = q.get("collection");
  state.collection = (config.COLLECTIONS || []).some((c) => c.id === col) ? col : "";
}

function writeURL() {
  const u = new URL(location.href);
  const set = (k, v) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
  set("status", state.status === "all" ? "" : state.status);
  set("size", state.sizes.join(","));
  set("sort", state.sort === "featured" ? "" : state.sort);
  set("collection", state.collection);
  history.replaceState(history.state, "", u.pathname + u.search + u.hash);
}

/* ---- Matching and sorting --------------------------------------------------------- */
function matches(p, { ignoreStatus = false } = {}) {
  if (!ignoreStatus && state.status === "available" && !isAvailable(p)) return false;
  if (!ignoreStatus && state.status === "sold-out" && !isSoldOut(p)) return false;
  if (state.sizes.length && !state.sizes.some((s) => p.sizes.includes(s))) return false;
  if (state.collection && p.collection !== state.collection) return false;
  return true;
}

const rank = (p) => (isAvailable(p) ? 0 : statusKnown(p) ? 2 : 1);
function sorted(items) {
  const out = items.slice();
  const byOrder = (a, b) => a.order - b.order;
  if (state.sort === "available") out.sort((a, b) => rank(a) - rank(b) || byOrder(a, b));
  else if (state.sort === "price-asc" || state.sort === "price-desc") {
    const dir = state.sort === "price-asc" ? 1 : -1;
    out.sort((a, b) => {
      if (hasPrice(a) && hasPrice(b)) return (a.price - b.price) * dir || byOrder(a, b);
      if (hasPrice(a)) return -1;
      if (hasPrice(b)) return 1;
      return byOrder(a, b);
    });
  } else out.sort(byOrder);
  return out;
}

/* ---- Rendering --------------------------------------------------------------------- */
const cardSizes = "(min-width: 1024px) 30vw, (min-width: 768px) 31vw, 46vw";

function renderGrid() {
  grid.innerHTML = list.map((p, i) => {
    const square = p.image && Number(p.image.width) === Number(p.image.height);
    return `<li class="shop-grid__item" data-item="${esc(p.id)}">` +
      cardHTML(config, p, { sizes: cardSizes, ratio: square ? "1 / 1" : "2 / 3", i: i % 3, quickView: true, eager: i < 2 }) +
    `</li>`;
  }).join("");
  bindWhatsApp(config, grid);

  // Hover preview: a short muted clip on devices with a mouse
  if (hasFinePointer()) {
    $$(".card", grid).forEach((card) => {
      const video = $("video", card);
      if (video) hoverPreview(card, video);
    });
  }
}

function itemOf(id) { return grid.querySelector(`[data-item="${CSS.escape(id)}"]`); }

/* Puts the grid in the chosen state: order, visibility, counts, chips */
function applyState() {
  const shown = sorted(list.filter((p) => matches(p)));
  const shownIds = new Set(shown.map((p) => p.id));
  // Order: shown pieces in sort order, then the hidden ones
  const order = [...shown, ...list.filter((p) => !shownIds.has(p.id))];
  order.forEach((p) => {
    const li = itemOf(p.id);
    if (!li) return;
    const show = shownIds.has(p.id);
    if (show && li.hidden) {
      // Coming back into view: no second reveal on top of the glide
      $$("[data-reveal]", li).forEach((r) => r.classList.add("is-in"));
    }
    li.hidden = !show;
    grid.append(li);
  });
  // Counts on the status options take the other filters into account
  const base = list.filter((p) => matches(p, { ignoreStatus: true }));
  const counts = {
    all: base.length,
    available: base.filter(isAvailable).length,
    "sold-out": base.filter(isSoldOut).length,
  };
  Object.entries(counts).forEach(([k, n]) => {
    const el = $(`[data-count="${k}"]`, form);
    if (el) el.innerHTML = `${n}<span class="visually-hidden"> ${n === 1 ? "piece" : "pieces"}</span>`;
  });

  const total = list.length;
  const countEl = $("[data-shop-count]");
  if (countEl) {
    countEl.textContent = shown.length === total
      ? `${total} ${total === 1 ? "piece" : "pieces"}`
      : `Showing ${shown.length} of ${total} ${total === 1 ? "piece" : "pieces"}`;
  }
  const empty = $("[data-shop-empty]");
  if (empty) empty.hidden = shown.length > 0;
  const sizesNote = $("[data-shop-empty-sizes]");
  if (sizesNote) sizesNote.hidden = state.sizes.length === 0;
  grid.classList.toggle("is-empty", shown.length === 0);
  renderActive();
}

function renderActive() {
  const box = $("[data-shop-active]");
  if (!box) return;
  const col = (config.COLLECTIONS || []).find((c) => c.id === state.collection);
  box.hidden = !col;
  box.innerHTML = col
    ? `<span class="shop-active__label">Collection</span>` +
      `<button class="chip chip--remove" type="button" data-remove-collection>` +
        `<span class="chip__face">${esc(col.name)}<svg class="icon" aria-hidden="true"><use href="img/icons.svg#close"></use></svg></span>` +
        `<span class="visually-hidden">: remove this filter</span></button>`
    : "";
}

function syncControls() {
  $$('input[name="status"]', form).forEach((r) => { r.checked = r.value === state.status; });
  $$('input[name="size"]', form).forEach((c) => { c.checked = state.sizes.includes(c.value); });
  const sel = $('select[name="sort"]', form);
  if (sel) sel.value = state.sort;
  placeThumb();
}

/* ---- Layout animation ---------------------------------------------------------------- */
function readEasing(name, fallback) {
  return getComputedStyle(html).getPropertyValue(name).trim() || fallback;
}

let busy = Promise.resolve();
function animateChange(update) {
  busy = busy.then(() => runChange(update)).catch((err) => { console.error(err); update(); });
  return busy;
}

async function runChange(update) {
  const visible = () => $$(".shop-grid__item:not([hidden])", grid);

  if (prefersReducedMotion()) {
    // Simple opacity only
    await grid.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "linear", fill: "forwards" }).finished;
    update();
    grid.getAnimations().forEach((a) => a.cancel());
    await grid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "linear" }).finished;
    return;
  }

  if (typeof document.startViewTransition === "function" && !html.classList.contains("vt-local")) {
    const items = $$(".shop-grid__item", grid);
    items.forEach((li) => { li.style.viewTransitionName = `shop-${li.dataset.item}`; });
    html.classList.add("vt-local", "vt-filter");
    try {
      const vt = document.startViewTransition(update);
      await vt.finished.catch(() => {});
    } finally {
      items.forEach((li) => { li.style.viewTransitionName = ""; });
      html.classList.remove("vt-local", "vt-filter");
    }
    return;
  }

  // FLIP with the Web Animations API
  const before = new Map(visible().map((li) => [li, li.getBoundingClientRect()]));
  grid.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  const ghosts = [];
  update();
  const after = visible();
  const spring = readEasing("--ease-spring-soft", "cubic-bezier(0.32, 0.72, 0, 1)");
  const gridBox = grid.getBoundingClientRect();

  // Pieces leaving: a copy fades out where the card was
  before.forEach((rect, li) => {
    if (after.includes(li)) return;
    const ghost = li.cloneNode(true);
    ghost.hidden = false;
    ghost.removeAttribute("data-item");
    ghost.setAttribute("aria-hidden", "true");
    ghost.inert = true;
    Object.assign(ghost.style, {
      position: "absolute",
      left: `${rect.left - gridBox.left}px`,
      top: `${rect.top - gridBox.top}px`,
      width: `${rect.width}px`,
      margin: "0",
      pointerEvents: "none",
    });
    grid.append(ghost);
    ghosts.push(ghost.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.94)" }],
      { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" }).finished.then(() => ghost.remove()));
  });

  const anims = after.map((li, i) => {
    const first = before.get(li);
    const last = li.getBoundingClientRect();
    if (!first) {
      return li.animate([{ opacity: 0, transform: "scale(0.94)" }, { opacity: 1, transform: "none" }],
        { duration: 420, delay: 120 + i * 30, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "backwards" }).finished;
    }
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return Promise.resolve();
    return li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
      { duration: 620, easing: spring }).finished;
  });
  await Promise.allSettled([...anims, ...ghosts]);
}

/* ---- Product data for Google ---------------------------------------------------------- */
// Only pieces with a known price and status, and only once the currency code
// is set, get Product data with an offer. Nothing is guessed.
function productJSONLD() {
  if (isPlaceholder(config.CURRENCY_CODE)) return;
  const abs = (path) => new URL(path, document.baseURI).href;
  const items = list.filter((p) => statusKnown(p) && hasPrice(p));
  if (!items.length) return;
  const data = items.map((p) => ({
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": abs(`${pieceUrl(p.id)}#product`),
    name: p.name,
    image: [...new Set([p.image?.jpg || p.image?.src, p.cover?.jpg || p.cover?.src].filter(Boolean))].map(abs),
    sku: p.id,
    brand: { "@type": "Brand", name: config.BUSINESS_NAME },
    ...(p.sizes.length ? { size: p.sizes.join(", ") } : {}),
    offers: {
      "@type": "Offer",
      url: abs(pieceUrl(p.id)),
      price: p.price.toFixed(2),
      priceCurrency: String(config.CURRENCY_CODE).trim().toUpperCase(),
      availability: isAvailable(p) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "ClothingStore", name: config.BUSINESS_NAME },
    },
  }));
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.dataset.products = "";
  s.textContent = JSON.stringify(data.length === 1 ? data[0] : data);
  document.head.append(s);
}

/* ---- Wiring ------------------------------------------------------------------------------ */
function bindForm() {
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("change", (e) => {
    const t = e.target;
    if (t.name === "status") state.status = t.value;
    else if (t.name === "size") state.sizes = $$('input[name="size"]:checked', form).map((c) => c.value);
    else if (t.name === "sort") state.sort = t.value;
    else return;
    writeURL();
    animateChange(applyState);
  });

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-remove-collection]")) {
      state.collection = "";
      writeURL();
      animateChange(applyState).then(() => $('input[name="status"]:checked', form)?.focus());
      return;
    }
    if (e.target.closest("[data-shop-clear]")) {
      Object.assign(state, { status: "all", sizes: [], collection: "" });
      syncControls();
      writeURL();
      animateChange(applyState).then(() => $('input[name="status"]:checked', form)?.focus());
    }
  });
}

function bindCards() {
  grid.addEventListener("click", (e) => {
    const qv = e.target.closest("[data-quick-view]");
    const link = e.target.closest("a.card__link");
    if (!qv && !link) return;
    if (link && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) return;
    e.preventDefault();
    const id = (qv || link).dataset.quickView || link.dataset.piece;
    openQuickView(id, { trigger: qv || link });
  });
}

function showCollection(id) {
  state.collection = id;
  state.status = "all";
  state.sizes = [];
  syncControls();
  writeURL();
  animateChange(applyState).then(() => {
    const top = $("[data-shop]")?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > innerHeight * 0.6) $("[data-shop]")?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  });
}

/* The size guide section (ivory), from SIZE_GUIDE in site.config.js */
function renderSizeGuide() {
  const host = $("[data-size-guide-host]");
  if (!host) return;
  host.innerHTML = sizeGuideHTML(config, { id: "sg-page", headingLevel: 3 });
  bindSizeGuide(host);
}

export function render({ config: cfg, introDone }) {
  if (!cfg) return;
  config = cfg;
  list = products(cfg);
  renderSizeGuide();
  grid = $("[data-shop-grid]");
  form = $("[data-shop-filters]");
  if (!grid || !form) return;

  readURL();
  renderGrid();
  placeThumb = initSegmented($("[data-segmented]", form)) || placeThumb;
  syncControls();
  applyState();
  bindForm();
  bindCards();
  productJSONLD();

  const getCard = (id) => itemOf(id)?.querySelector(".card") || null;
  initQuickView(cfg, { getCard, onCollection: showCollection });
  setPieceHandler((id) => openQuickView(id, { trigger: getCard(id)?.querySelector("[data-quick-view]") }));

  // ?piece=<id>: open that piece (from the home page, the bag or a shared link)
  const piece = new URL(location.href).searchParams.get("piece");
  if (piece) {
    if (list.some((p) => p.id === piece)) {
      // After the intro loader, which would otherwise sit under the sheet
      (introDone || Promise.resolve()).then(() => {
        if (new URL(location.href).searchParams.get("piece") !== piece) return;
        const card = getCard(piece);
        openQuickView(piece, { push: false, trigger: card?.querySelector("[data-quick-view]") });
      });
    } else {
      const u = new URL(location.href);
      u.searchParams.delete("piece");
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    }
  }
}
