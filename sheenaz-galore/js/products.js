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

export const pieceUrl = (id) => `product.html?piece=${encodeURIComponent(id)}`;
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

/* Studio photos: the product's gallery (front first), or its old still when it has none */
export function galleryOf(p) {
  const g = Array.isArray(p.gallery) ? p.gallery.filter((x) => x && x.src) : [];
  if (g.length) return g;
  return p.image && p.image.src ? [{ view: "Front", src: p.image.src, src480: p.image.src540, width: p.image.width, height: p.image.height }] : [];
}

export function photoAlt(p, shot) {
  const base = p.alt || p.name;
  if (!shot || !shot.view || shot.view === "Front") return shot && shot.colour ? `${p.name} in ${shot.colour.toLowerCase()}, front` : base;
  return `${p.name}${shot.colour ? ` in ${shot.colour.toLowerCase()}` : ""}, ${shot.view.toLowerCase()} view`;
}

/* One studio photo: WebP at its two widths */
export function shotHTML(shot, { alt = "", sizes = "100vw", eager = false, priority = false, className = "" } = {}) {
  if (!shot || !shot.src) return "";
  const w = Number(shot.width) || 720;
  const h = Number(shot.height) || 1080;
  const set = [shot.src480 ? `${esc(shot.src480)} 480w` : "", `${esc(shot.src)} ${w}w`].filter(Boolean).join(", ");
  return `<img${className ? ` class="${className}"` : ""} src="${esc(shot.src)}" srcset="${set}" sizes="${esc(sizes)}" width="${w}" height="${h}" alt="${esc(alt)}"` +
    `${eager ? "" : ' loading="lazy"'} decoding="async"${priority ? ' fetchpriority="high"' : ""}>`;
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

/* Product card (home and shop): the studio photo, the next angle on hover,
   then name, price and colours, the way a store lists its pieces.
   The whole card opens the product page; the quick view button sits above it. */
export function cardHTML(config, p, { isNew = false, sizes = "(min-width: 1024px) 25vw, 50vw", i = 0, quickView = true, eager = false } = {}) {
  const price = priceText(config, p);
  const sold = isSoldOut(p);
  const unknown = !statusKnown(p);
  const shots = galleryOf(p);
  const first = shots[0];
  const second = shots.find((s, k) => k > 0 && (!first.colour || s.colour !== first.colour || shots.length < 3)) || null;
  const media = shotHTML(first, { alt: photoAlt(p, first), sizes, eager, className: "card__img" }) +
    (second ? shotHTML(second, { alt: "", sizes, className: "card__img card__img--alt" }) : "");

  let tag = "";
  if (sold) tag = '<span class="card__tag card__tag--sold">Sold out</span>';
  else if (isNew && isAvailable(p)) tag = '<span class="card__tag">New in</span>';

  const qv = quickView && !sold
    ? `<button class="card__qv" type="button" data-quick-view="${esc(p.id)}" aria-label="Quick view: ${esc(p.name)}">` +
        `<svg class="icon" aria-hidden="true"><use href="img/icons.svg#plus"></use></svg><span class="card__qv-label">Quick view</span></button>`
    : "";

  let meta = "";
  if (price && !sold) meta = `<p class="card__price">${esc(price)}</p>`;
  else if (sold) meta = '<p class="card__price card__price--sold">Sold out</p>';
  else if (unknown) meta = '<p class="card__price"><span class="ph">[Owner to fill in: status, sizes, price]</span></p>';

  const swatches = p.colours.length > 1
    ? `<p class="card__colours"><span class="visually-hidden">Colours: </span>${p.colours.map((c) =>
        `<span class="swatch" style="--sw:${esc(swatchColour(c))}" title="${esc(c)}"></span>`).join("")}` +
      `<span class="card__colours-n" aria-hidden="true">${p.colours.length} colours</span><span class="visually-hidden">${p.colours.map(esc).join(", ")}</span></p>`
    : "";

  const notify = sold
    ? `<a class="card__notify" href="contact.html#whatsapp" data-wa data-wa-text="${esc(backInStockText(config, p))}">Tell me when it’s back</a>`
    : "";

  return `<article class="card${sold ? " is-sold" : ""}${second ? " has-alt" : ""}" data-id="${esc(p.id)}" data-status="${esc(p.status)}" style="--i:${i}">` +
    `<div class="card__media">` +
      `<div class="frame card__frame" data-reveal="mask" style="--ar:2 / 3;--i:${i}"><div class="frame__zoom">${media}</div></div>` +
      tag + qv +
    `</div>` +
    `<div class="card__body">` +
      `<h3 class="card__name"><a class="card__link" href="${pieceUrl(p.id)}" data-piece="${esc(p.id)}">${esc(p.name)}${sold ? '<span class="visually-hidden"> (sold out)</span>' : ""}</a></h3>` +
      meta + swatches + notify +
    `</div>` +
  `</article>`;
}

/* The colour a swatch shows, for the colour names used in the config */
const SWATCHES = { brown: "#6B4A33", pink: "#E7A9BF", plum: "#4A1A28", black: "#15110F", white: "#F7F4EF", grey: "#9C9A97", gray: "#9C9A97", cream: "#EADFCB" };
export const swatchColour = (name) => SWATCHES[String(name || "").trim().toLowerCase()] || "#B9ADA0";

export const editorialName = (name) => esc(name);
