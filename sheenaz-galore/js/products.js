/* Product data helpers and the markup shared by the home page, shop,
   quick view and lookbook. Everything shown comes from site.config.js and
   is escaped, so the owner can type any text safely. */

import { isPlaceholder, formatPrice } from "./utils.js";

export const esc = (v) => String(v ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

export function products(config) {
  return (config?.PRODUCTS || []).map((p, i) => ({
    ...p,
    no: String(i + 1).padStart(2, "0"),
    order: i,
    sizes: Array.isArray(p.sizes) ? p.sizes : [],
    colours: Array.isArray(p.colours) ? p.colours : [],
  }));
}

export const isAvailable = (p) => p.status === "available";
export const isSoldOut = (p) => p.status === "sold-out";
export const statusKnown = (p) => p.status === "available" || p.status === "sold-out";
export const hasPrice = (p) => typeof p.price === "number" && Number.isFinite(p.price);

// While SHOW_LOGO_PIECES_ON_HOME is false, the bunny-logo pieces stay off the home page
export const showOnHome = (config) => (p) => config.SHOW_LOGO_PIECES_ON_HOME === true || !p.logoPiece;

export const pieceUrl = (id) => `shop.html?piece=${encodeURIComponent(id)}`;
export const collectionUrl = (id) => `shop.html?collection=${encodeURIComponent(id)}`;

export function priceText(config, p) {
  return hasPrice(p) ? formatPrice(config, p.price) : null;
}

export function fillMessage(template, values) {
  return String(template || "").replace(/\{(\w+)\}/g, (m, k) => values[k] ?? "");
}

export function backInStockText(config, p) {
  const wa = config.WHATSAPP_MESSAGES || {};
  return fillMessage(wa.backInStock || "Hi, please tell me when the {name} is back.", { name: p.name });
}

/* <picture>: WebP sources at their true widths, JPG fallback when there is one */
export function pictureHTML(img, { alt = "", sizes = "100vw", eager = false, priority = false, className = "" } = {}) {
  if (!img || !img.src) return "";
  const widths = [];
  if (img.src540) widths.push(`${esc(img.src540)} 540w`);
  widths.push(`${esc(img.src)} ${Number(img.width) || 720}w`);
  const fallback = img.jpg || img.src;
  return `<picture${className ? ` class="${className}"` : ""}>` +
    `<source type="image/webp" srcset="${widths.join(", ")}" sizes="${esc(sizes)}">` +
    `<img src="${esc(fallback)}" width="${Number(img.width) || 720}" height="${Number(img.height) || 1280}" alt="${esc(alt)}"` +
    `${eager ? "" : ' loading="lazy"'} decoding="async"${priority ? ' fetchpriority="high"' : ""}>` +
    `</picture>`;
}

/* Muted, inline video. The file is only attached (data-src) by js/video.js,
   and never with reduced motion or data saver. */
export function videoHTML(p, { label } = {}) {
  if (!p.video) return "";
  return `<video class="frame__video" data-src="${esc(p.video)}" data-name="${esc(p.name)}" muted loop playsinline preload="none" ` +
    `disablepictureinpicture disableremoteplayback aria-label="${esc(label || `Video: ${p.alt || p.name}`)}"></video>`;
}

/* Media frame: clip-path reveal (outer), reveal and hover zoom (middle),
   parallax (inner). `overlay` (tags) sits on top and does not zoom. */
export function frameHTML(inner, { ratio, reveal = true, parallax = 0, className = "", i = 0, cursor = "", overlay = "" } = {}) {
  const style = [ratio ? `--ar:${ratio}` : "", reveal ? `--i:${i}` : ""].filter(Boolean).join(";");
  return `<div class="frame ${className}"${style ? ` style="${style}"` : ""}${reveal ? ' data-reveal="mask"' : ""}${cursor ? ` data-cursor="${esc(cursor)}"` : ""}>` +
    `<div class="frame__zoom"><div class="frame__plx"${parallax ? ` data-parallax="${parallax}"` : ""}>${inner}</div></div>${overlay}</div>`;
}

export function sizesText(p) {
  return p.sizes.length ? p.sizes.map(esc).join(" · ") : "";
}

/* Status tag over the image. "Sold out" is always written out, never colour alone. */
export function tagHTML(p, { isNew = false } = {}) {
  if (isSoldOut(p)) return '<span class="tag tag--sold">Sold out</span>';
  if (!statusKnown(p)) return "";
  if (isNew && isAvailable(p)) return '<span class="tag tag--new">New</span>';
  return "";
}

/* Product card (home new arrivals and the shop grid) */
export function cardHTML(config, p, { isNew = false, sizes = "(min-width: 1024px) 30vw, 78vw", ratio = "4 / 5", i = 0, quickView = false, eager = false } = {}) {
  const price = priceText(config, p);
  const sold = isSoldOut(p);
  const unknown = !statusKnown(p);
  const media = pictureHTML(p.image, { alt: p.alt || p.name, sizes, eager }) + videoHTML(p);

  const metaParts = [];
  if (price && !sold) metaParts.push(`<span class="card__price">${esc(price)}</span>`);
  if (!sold && p.sizes.length) metaParts.push(`<span class="card__sizes"><span class="visually-hidden">Sizes </span>${sizesText(p)}</span>`);
  if (unknown) metaParts.push('<span class="ph">[Owner to fill in: status, sizes, price]</span>');
  const meta = metaParts.join(" ");

  const actions = [];
  if (quickView) {
    actions.push(`<button class="card__qv text-link" type="button" data-quick-view="${esc(p.id)}">Quick view<span class="visually-hidden">: ${esc(p.name)}</span></button>`);
  }
  if (sold) {
    actions.push(`<a class="card__notify text-link" href="contact.html#whatsapp" data-wa data-wa-text="${esc(backInStockText(config, p))}">` +
      `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#whatsapp"></use></svg>Tell me when it’s back</a>`);
  }

  return `<article class="card${sold ? " is-sold" : ""}" data-id="${esc(p.id)}" data-status="${esc(p.status)}">` +
    `<div class="card__media" data-video-controls>` +
      frameHTML(media, { ratio, i, cursor: "View", className: "card__frame", overlay: tagHTML(p, { isNew }) }) +
    `</div>` +
    `<div class="card__body">` +
      `<p class="card__no" aria-hidden="true">No.&nbsp;${p.no}</p>` +
      `<h3 class="card__name"><a class="card__link" href="${pieceUrl(p.id)}" data-piece="${esc(p.id)}">${esc(p.name)}${sold ? '<span class="visually-hidden"> (sold out)</span>' : ""}</a></h3>` +
      (meta ? `<p class="card__meta">${meta}</p>` : "") +
      (actions.length ? `<div class="card__actions">${actions.join("")}</div>` : "") +
    `</div>` +
  `</article>`;
}

/* "Leopard and plum" -> "Leopard <em>and</em> plum" for the editorial look */
export function editorialName(name) {
  return esc(name).replace(/ (and|&amp;) /, " <em>$1</em> ");
}
