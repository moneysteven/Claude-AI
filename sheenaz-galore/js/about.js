/* About page: shows the shop-front photo once ABOUT.shopPhoto is set in
   site.config.js (until then a marked placeholder sits in its frame).
   Her story, the address and the reviews are filled in by the shared code. */

import { $, isPlaceholder } from "./utils.js";
import { esc } from "./products.js";

export function render({ config }) {
  const host = $("[data-about-photo]");
  const about = config?.ABOUT || {};
  if (!host || isPlaceholder(about.shopPhoto)) return;

  const alt = isPlaceholder(about.shopPhotoAlt)
    ? "The shop front of Sheena’z Galore at Nepaul’s Plaza, Shop #14, Savanna-la-Mar"
    : about.shopPhotoAlt;
  const img = new Image();
  img.alt = alt;
  img.decoding = "async";
  img.onload = () => {
    // The frame keeps its 4:5 shape, so the photo never moves the page
    host.innerHTML = `<img src="${esc(img.src)}" alt="${esc(alt)}" width="${img.naturalWidth}" height="${img.naturalHeight}" decoding="async">`;
  };
  img.onerror = () => console.error(`ABOUT.shopPhoto: could not load "${about.shopPhoto}". Check the file name and that it was uploaded.`);
  img.src = new URL(about.shopPhoto, document.baseURI).href;
}
