/* The bag, on every page.
   - Saved in this browser only (localStorage), and kept in step across tabs.
   - Opens as a drawer: a bottom sheet on phones and tablets (pull down to
     close), a side panel on desktop.
   - "Send my order on WhatsApp" opens wa.me with every piece, size, colour,
     price and the total written out. No payment is ever taken on the site.
   - Until the WhatsApp number is in site.config.js, a marked notice shows
     instead of the link. */

import { $, $$, formatPrice, whatsappUrl, isPlaceholder, isDesktop, prefersReducedMotion } from "./utils.js";
import { products, esc, hasPrice, isAvailable, pieceUrl } from "./products.js";
import { createDialog } from "./dialog.js";
import { dragToDismiss } from "./sheet.js";

const KEY = "sg-bag-v1";
let memory = [];
let config = null;
let catalogue = new Map();
let dialog = null;
let pieceHandler = null;
const listeners = new Set();

const clean = (v) => (typeof v === "string" ? v.trim() : "");
const keyOf = (l) => `${l.id}|${l.size}|${l.colour}`;

/* ---- Storage -------------------------------------------------------------- */
function read() {
  let list = memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null) list = JSON.parse(raw);
  } catch { /* storage blocked or damaged: use what this page has */ }
  if (!Array.isArray(list)) return [];
  return list
    .filter((l) => l && typeof l.id === "string" && catalogue.has(l.id))
    .map((l) => ({ id: l.id, size: clean(l.size), colour: clean(l.colour) }));
}

function write(list) {
  memory = list.map((l) => ({ ...l }));
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* kept in memory */ }
  changed();
}

function changed() {
  const lines = read();
  updateCount(lines);
  if (dialog?.isOpen) renderDrawer(lines);
  listeners.forEach((fn) => fn(lines));
}

export const onBagChange = (fn) => listeners.add(fn);
export const bagLines = () => read();
export const inBag = (line) => read().some((l) => keyOf(l) === keyOf({ size: "", colour: "", ...line }));

/* A line can be sent only if the piece is still available in that size and colour */
function lineState(line) {
  const p = catalogue.get(line.id);
  if (!p || !isAvailable(p)) return { p, ok: false };
  const sizeOk = p.sizes.length === 0 ? line.size === "" : p.sizes.includes(line.size);
  const colourOk = p.colours.length <= 1 ? true : p.colours.includes(line.colour);
  return { p, ok: sizeOk && colourOk };
}

/* Returns "added", "exists" or "unavailable" */
export function addToBag({ id, size = "", colour = "" }) {
  const line = { id, size: clean(size), colour: clean(colour) };
  if (!lineState(line).ok) return "unavailable";
  const list = read();
  if (list.some((l) => keyOf(l) === keyOf(line))) return "exists";
  list.push(line);
  write(list);
  bump();
  return "added";
}

function removeLine(key) {
  write(read().filter((l) => keyOf(l) !== key));
}

/* ---- Header count ------------------------------------------------------------ */
const piecesText = (n) => `${n} ${n === 1 ? "piece" : "pieces"}`;

function updateCount(lines) {
  const n = lines.length;
  $$("[data-bag-count]").forEach((el) => { el.textContent = String(n); });
  $$("[data-bag-open]").forEach((btn) => btn.setAttribute("aria-label", `Bag, ${piecesText(n)}`));
}

function bump() {
  document.querySelector("[data-header]")?.classList.remove("is-hidden");
  if (prefersReducedMotion()) return;
  $$("[data-bag-count]").forEach((el) => {
    el.classList.remove("is-bump");
    void el.offsetWidth; // restart the animation
    el.classList.add("is-bump");
    el.addEventListener("animationend", () => el.classList.remove("is-bump"), { once: true });
  });
}

/* ---- The WhatsApp message ------------------------------------------------------ */
export function bagMessage(cfg, lines) {
  const wa = cfg.WHATSAPP_MESSAGES || {};
  const code = isPlaceholder(cfg.CURRENCY_CODE) ? "" : ` ${String(cfg.CURRENCY_CODE).trim()}`;
  let total = 0;
  let unpriced = 0;
  const rows = lines.map((l, i) => {
    const p = catalogue.get(l.id);
    const parts = [p.name];
    if (l.colour) parts.push(l.colour);
    if (l.size) parts.push(`size ${l.size}`);
    if (hasPrice(p)) {
      total += p.price;
      parts.push(formatPrice(cfg, p.price) + code);
    } else {
      unpriced += 1;
      parts.push("price to confirm");
    }
    return `${i + 1}. ${parts.join(", ")}`;
  });
  const out = [wa.bagIntro || "Hi, I’d like to order:", ...rows];
  if (lines.length && unpriced < lines.length) {
    out.push("", `${unpriced ? "Total for the priced pieces" : "Total"}: ${formatPrice(cfg, total)}${code}`);
  }
  return out.join("\n");
}

/* ---- Drawer ------------------------------------------------------------------- */
function buildDrawer() {
  const el = document.createElement("dialog");
  el.className = "bag sheet";
  el.id = "bag";
  el.setAttribute("aria-labelledby", "bag-title");
  el.innerHTML =
    `<div class="sheet__scrim" data-dialog-close aria-hidden="true"></div>` +
    `<div class="sheet__panel bag__panel">` +
      `<div class="sheet__grab" data-sheet-handle aria-hidden="true"><span></span></div>` +
      `<div class="bag__head">` +
        `<h2 class="bag__title" id="bag-title">Your bag <span class="bag__n" data-bag-n></span></h2>` +
        `<button class="icon-btn bag__close" type="button" aria-label="Close bag" data-dialog-close>` +
          `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#close"></use></svg></button>` +
      `</div>` +
      `<div class="bag__scroll" data-sheet-scroll data-bag-body></div>` +
      `<div class="bag__foot" data-bag-foot></div>` +
      `<p class="visually-hidden" aria-live="polite" data-bag-status></p>` +
    `</div>`;
  document.body.append(el);

  const panel = $(".bag__panel", el);
  dialog = createDialog(el, {
    panel,
    onOpen: () => renderDrawer(read()),
  });
  dragToDismiss({
    dialog: el,
    panel,
    scrim: $(".sheet__scrim", el),
    scroller: $("[data-sheet-scroll]", el),
    axis: () => (isDesktop() ? (window.matchMedia("(pointer: coarse)").matches ? "x" : null) : "y"),
    onDismiss: () => dialog.close({ immediate: true }),
  });

  el.addEventListener("click", (e) => {
    const remove = e.target.closest("[data-bag-remove]");
    if (remove) {
      removeWithMotion(remove.closest(".bag-line"), remove.dataset.bagRemove);
      return;
    }
    if (e.target.closest("[data-bag-clear]")) {
      write([]);
      $("[data-bag-status]", el).textContent = "Your bag is empty.";
      $(".bag__close", el)?.focus();
      return;
    }
    // Already on the shop page: just close the bag
    if (e.target.closest("[data-bag-shop]") && document.body.dataset.page === "shop") {
      e.preventDefault();
      dialog.close();
      return;
    }
    const link = e.target.closest("a[data-piece]");
    if (link && pieceHandler && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      const id = link.dataset.piece;
      dialog.close({ restoreFocus: false }).then(() => pieceHandler(id));
    }
  });
}

function removeWithMotion(li, key) {
  const name = li?.dataset.name || "Piece";
  const status = $("[data-bag-status]", dialog.el);
  const done = () => {
    removeLine(key);
    status.textContent = `${name} removed from your bag.`;
    // Keep focus inside the drawer
    const next = $("[data-bag-remove]", dialog.el) || $(".bag__close", dialog.el);
    next?.focus();
  };
  if (!li || prefersReducedMotion()) { done(); return; }
  const h = li.offsetHeight;
  li.style.overflow = "hidden";
  const anim = li.animate(
    [{ opacity: 1, height: `${h}px`, transform: "none" }, { opacity: 0, height: "0px", paddingBlock: "0px", marginBlock: "0px", transform: "translateX(1.5rem)" }],
    { duration: 380, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" },
  );
  anim.finished.catch(() => {}).then(done);
}

function renderDrawer(lines) {
  const el = dialog.el;
  const body = $("[data-bag-body]", el);
  const foot = $("[data-bag-foot]", el);
  $("[data-bag-n]", el).textContent = lines.length ? `(${lines.length})` : "";

  if (!lines.length) {
    body.innerHTML =
      `<div class="bag__empty">` +
        `<p class="bag__empty-title">Your bag is empty.</p>` +
        `<p class="bag__empty-text">Pieces you add are saved in this browser until you send them on WhatsApp.</p>` +
        `<a class="btn btn--ghost" href="shop.html" data-bag-shop>Shop the edit</a>` +
      `</div>`;
    foot.innerHTML = `<p class="bag__note">${noteText()}</p>`;
    return;
  }

  const states = lines.map((l) => ({ l, ...lineState(l) }));
  body.innerHTML = `<ul class="bag__list">${states.map(({ l, p, ok }) => lineHTML(l, p, ok)).join("")}</ul>`;

  const sendable = states.filter((s) => s.ok).map((s) => s.l);
  const priced = sendable.filter((l) => hasPrice(catalogue.get(l.id)));
  const total = priced.reduce((sum, l) => sum + catalogue.get(l.id).price, 0);
  const unpriced = sendable.length - priced.length;
  const currency = isPlaceholder(config.CURRENCY_NOTE)
    ? `<span class="ph">${esc(String(config.CURRENCY_NOTE || "[Owner to confirm: currency]"))}</span>`
    : esc(config.CURRENCY_NOTE);

  let html = "";
  if (sendable.length) {
    html +=
      `<div class="bag__total">` +
        `<span class="bag__total-label">${unpriced ? "Total for the priced pieces" : "Total"}</span>` +
        `<span class="bag__total-value">${priced.length ? esc(formatPrice(config, total)) : "To confirm"}</span>` +
      `</div>` +
      `<p class="bag__currency" data-optional>Prices in ${currency}</p>`;
    if (unpriced) html += `<p class="bag__note">The shop will confirm the price of ${unpriced === 1 ? "one piece" : `${unpriced} pieces`} on WhatsApp.</p>`;
    const url = whatsappUrl(config, bagMessage(config, sendable));
    html += url
      ? `<a class="btn btn--wa btn--block bag__send" href="${esc(url)}" target="_blank" rel="noopener">` +
          `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#whatsapp"></use></svg>Send my order on WhatsApp` +
          `<span class="visually-hidden"> (opens WhatsApp)</span></a>`
      : `<p class="bag__missing"><span class="ph">[Owner to fill in: WhatsApp number]</span></p>`;
  } else {
    html += `<p class="bag__note">None of these pieces can be ordered right now.</p>`;
  }
  html += `<p class="bag__note">${noteText()}</p>` +
    `<button class="bag__clear" type="button" data-bag-clear>Empty the bag</button>`;
  foot.innerHTML = html;
}

const noteText = () => "No payment is taken on this website. Your order is sent as a WhatsApp message, and everything else is arranged with the shop in that chat.";

function lineHTML(l, p, ok) {
  const img = p.image || {};
  const thumb = img.src540 || img.src;
  const opts = [l.colour, l.size ? `Size ${l.size}` : ""].filter(Boolean);
  const label = [p.name, l.colour, l.size ? `size ${l.size}` : ""].filter(Boolean).join(", ");
  let price;
  if (!ok) price = `<span class="bag-line__gone">No longer available</span>`;
  else if (hasPrice(p)) price = esc(formatPrice(config, p.price));
  else price = `<span class="ph">[Owner to fill in: price]</span>`;
  return `<li class="bag-line${ok ? "" : " is-gone"}" data-name="${esc(p.name)}">` +
    `<a class="bag-line__img" href="${pieceUrl(p.id)}" data-piece="${esc(p.id)}" tabindex="-1" aria-hidden="true">` +
      (thumb ? `<img src="${esc(thumb)}" alt="" width="${Number(img.width) || 720}" height="${Number(img.height) || 1280}" loading="lazy" decoding="async">` : "") +
    `</a>` +
    `<div class="bag-line__body">` +
      `<h3 class="bag-line__name"><a href="${pieceUrl(p.id)}" data-piece="${esc(p.id)}">${esc(p.name)}</a></h3>` +
      (opts.length ? `<p class="bag-line__opts">${opts.map(esc).join(" · ")}</p>` : "") +
      `<p class="bag-line__price">${price}</p>` +
    `</div>` +
    `<button class="icon-btn bag-line__remove" type="button" data-bag-remove="${esc(keyOf(l))}" aria-label="Remove ${esc(label)}">` +
      `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#close"></use></svg></button>` +
  `</li>`;
}

/* ---- Public ---------------------------------------------------------------------- */
export function openBag(trigger) {
  if (!config) return;
  if (!dialog) buildDrawer();
  dialog.open(trigger || $("[data-bag-open]"));
}

// The shop page opens pieces in its quick view instead of reloading
export function setPieceHandler(fn) { pieceHandler = fn; }

export function initBag(cfg) {
  config = cfg;
  catalogue = new Map(products(cfg).map((p) => [p.id, p]));
  // Drop pieces that are no longer in site.config.js
  const lines = read();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null && JSON.parse(raw).length !== lines.length) localStorage.setItem(KEY, JSON.stringify(lines));
  } catch { /* fine */ }
  updateCount(lines);
  $$("[data-bag-open]").forEach((btn) => {
    btn.setAttribute("aria-haspopup", "dialog");
    btn.addEventListener("click", () => openBag(btn));
  });
  window.addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) changed(); });
}
