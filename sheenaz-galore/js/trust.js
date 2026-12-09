/* Reviews and the Instagram grid, built from site.config.js.
   - Reviews: real ones only. Each card shows the quote, the customer's name
     and, if given, a star rating. Placeholders stay clearly marked. There
     is never an average or a count.
   - Instagram: her six latest posts as tiles from local files, each linking
     to the real post. No embed scripts, no API. */

import { $, $$, isPlaceholder } from "./utils.js";
import { products, esc, pictureHTML } from "./products.js";
import { initRail } from "./rail.js";

const ph = (text) => `<span class="ph">${esc(text)}</span>`;

/* ---- Reviews -------------------------------------------------------------- */
function starsHTML(rating) {
  const n = Number(rating);
  if (!Number.isInteger(n) || n < 1 || n > 5) return "";
  const stars = Array.from({ length: 5 }, (_, i) =>
    `<svg class="icon review__star${i < n ? " is-on" : ""}" aria-hidden="true"><use href="img/icons.svg#star"></use></svg>`).join("");
  return `<p class="review__stars" role="img" aria-label="Rated ${n} out of 5">${stars}</p>`;
}

function reviewHTML(r, i) {
  const quote = isPlaceholder(r?.quote) ? ph(r?.quote || "[Owner to fill in: customer review]") : esc(r.quote);
  const name = isPlaceholder(r?.name) ? ph(r?.name || "[Owner to fill in: customer name]") : esc(r.name);
  return `<li class="review" style="--i:${i}">` +
    `<figure class="review__card" data-reveal="fade" style="--i:${i}">` +
      `<span class="review__mark" aria-hidden="true">“</span>` +
      starsHTML(r?.rating) +
      `<blockquote class="review__quote"><p>${quote}</p></blockquote>` +
      `<figcaption class="review__name">${name}</figcaption>` +
    `</figure>` +
  `</li>`;
}

export function renderReviews(config, host) {
  const all = Array.isArray(config.REVIEWS) ? config.REVIEWS : [];
  // Placeholder reviews only show while SHOW_MISSING_DETAILS is on
  const list = config.SHOW_MISSING_DETAILS === true ? all : all.filter((r) => r && !isPlaceholder(r.quote) && !isPlaceholder(r.name));
  const section = host.closest("section");
  if (!list.length) {
    if (section) section.hidden = true;
    return;
  }
  host.innerHTML = list.map(reviewHTML).join("");
  host.dataset.count = String(list.length);
  const rail = host.closest("[data-rail]");
  if (rail) initRail(rail);
}

/* ---- Instagram -------------------------------------------------------------- */
function tileHTML(post, piece, i) {
  // Square crops where there is one; the 9:16 files are cropped by CSS
  const img = piece ? (piece.cover?.width === piece.cover?.height ? piece.cover : piece.image) : null;
  const alt = post.alt || (piece ? `Instagram post: ${piece.name}` : "Instagram post");
  const media = img
    ? pictureHTML(img, { alt, sizes: "(min-width: 1024px) 18vw, 33vw" })
    : `<span class="ig__empty">${esc(alt)}</span>`;
  return `<li class="ig__item" style="--i:${i}">` +
    `<a class="ig__tile" href="${esc(post.url)}" data-reveal="fade" style="--i:${i % 3}">` +
      `<span class="ig__media">${media}</span>` +
      (post.video ? `<span class="ig__play"><svg class="icon" aria-hidden="true"><use href="img/icons.svg#play"></use></svg><span class="visually-hidden"> (video)</span></span>` : "") +
      `<span class="ig__hover" aria-hidden="true"><svg class="icon"><use href="img/icons.svg#instagram"></use></svg></span>` +
    `</a>` +
  `</li>`;
}

export function renderInstagram(config, host) {
  const posts = (Array.isArray(config.INSTAGRAM_POSTS) ? config.INSTAGRAM_POSTS : [])
    .filter((p) => p && /^https:\/\/(www\.)?instagram\.com\//.test(String(p.url)))
    .slice(0, 6);
  const section = host.closest("section");
  if (!posts.length) {
    if (section) section.hidden = true;
    return;
  }
  const byId = new Map(products(config).map((p) => [p.id, p]));
  host.innerHTML = posts.map((post, i) => tileHTML(post, byId.get(post.productId), i)).join("");

  // The profile link follows INSTAGRAM.url in the config
  const url = config.INSTAGRAM?.url;
  if (section && url && !isPlaceholder(url)) $$("[data-ig-profile]", section).forEach((a) => { a.href = url; });
}

/* ---- Everything on the page -------------------------------------------------- */
export function renderTrust(config) {
  if (!config) return;
  $$("[data-reviews]").forEach((host) => renderReviews(config, host));
  $$("[data-instagram]").forEach((host) => renderInstagram(config, host));
}

export const hasTrustSections = () => Boolean($("[data-reviews], [data-instagram]"));
