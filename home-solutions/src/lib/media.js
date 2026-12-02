// BUILD-TIME ONLY (runs in Node inside vite.config.js): emits <picture> and
// <video> markup from public/img/manifest.json. Do not import from client code.
import fs from "node:fs";
import { esc } from "./format.js";

const manifest = JSON.parse(fs.readFileSync(new URL("../../public/img/manifest.json", import.meta.url), "utf8"));

/**
 * picture("photo-patio-doors-garden", { alt, sizes, className, imgClass, eager, priority, width })
 *  - alt is REQUIRED (pass "" for decorative images).
 *  - width/height attributes come from the manifest (prevents CLS).
 *  - lazy by default; `eager:true` for above-the-fold, `priority:true` adds fetchpriority=high.
 *  - `deferred:true` (lazy images just below the hero, e.g. the catalogue): the real srcset/src sit in
 *    data-srcset/data-src and main.js swaps them in at start-up, so they cannot be requested before the
 *    page's first paint (Lighthouse LCP/FCP on phones). A <noscript> copy keeps them without JS.
 */
export function picture(name, opts = {}) {
  if (opts.deferred) {
    const plain = picture(name, { ...opts, deferred: false });
    const held = plain
      .replace("<picture", "<picture data-defer")
      .replace(/ srcset="/g, ' data-srcset="')
      .replace(/<img src="/, `<img src="${BLANK}" data-src="`);
    return `${held}<noscript>${plain}</noscript>`;
  }
  return pictureTag(name, opts);
}
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function pictureTag(name, { alt, sizes = "100vw", className = "", imgClass = "", eager = false, priority = false, attrs = "" } = {}) {
  const m = manifest[name];
  if (!m) throw new Error(`picture(): unknown image "${name}"`);
  if (alt === undefined) throw new Error(`picture(): alt text required for "${name}"`);
  const set = (ext, ws) => ws.map((w) => `/img/${name}-${w}.${ext} ${w}w`).join(", ");
  const largest = m.widths[m.widths.length - 1];
  const fallbackW = m.widths.find((w) => w >= 1024) || largest;
  const h = Math.round((m.h * largest) / m.w);
  return `<picture${className ? ` class="${className}"` : ""}>` +
    (m.avif.length ? `<source type="image/avif" srcset="${set("avif", m.avif)}" sizes="${sizes}">` : "") +
    `<source type="image/webp" srcset="${set("webp", m.widths)}" sizes="${sizes}">` +
    `<img src="/img/${name}-${fallbackW}.webp" alt="${esc(alt)}" width="${largest}" height="${h}"` +
    `${imgClass ? ` class="${imgClass}"` : ""} decoding="async"${eager ? "" : ' loading="lazy"'}${priority ? ' fetchpriority="high"' : ""}${attrs ? " " + attrs : ""}></picture>`;
}

/** Path of one rendition, e.g. for CSS backgrounds / video posters. */
export function imgSrc(name, minWidth = 1024) {
  const m = manifest[name];
  if (!m) throw new Error(`imgSrc(): unknown image "${name}"`);
  const w = m.widths.find((x) => x >= minWidth) || m.widths[m.widths.length - 1];
  return `/img/${name}-${w}.webp`;
}

export const imageInfo = (name) => manifest[name];

/**
 * Lazy section video (BRIEF §0 secondary clips): 720p mp4 + webm, sources in
 * data-src until near the viewport (see motion.initLazyVideos). Muted, looped,
 * inline, decorative (aria-hidden). The poster shows for reduced motion / Save-Data / no JS.
 */
export function sectionVideo(base, { poster, className = "" } = {}) {
  // The poster sits in data-poster (browsers fetch a poster="" eagerly, even far below the fold);
  // motion.initLazyVideos sets it as the video nears the viewport. Without JS the same image shows
  // as a CSS background (html:not(.js) .bg-video in base.css), fetched only in that case.
  const p = poster ? imgSrc(poster, 1024) : "";
  return `<video class="${className}" data-lazy muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"` +
    `${p ? ` data-poster="${p}" style="--poster:url('${p}')"` : ""}>` +
    `<source data-src="/video/${base}.webm" type="video/webm">` +
    `<source data-src="/video/${base}.mp4" type="video/mp4"></video>`;
}
