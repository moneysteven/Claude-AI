#!/usr/bin/env node
/* =====================================================================
   tools/sync.mjs: copies the shared head, header and footer from
   /partials into every page, marks the current page in the navigation,
   copies the questions in partials/faq.html into the shop page (all of
   them) and the home page (those marked data-preview), and writes the
   tags that need the website address (canonical link, social preview
   image, sitemap.xml, robots.txt).

   Run it after editing a file in /partials, or after setting SITE_URL in
   site.config.js:      node tools/sync.mjs
   Needs Node.js 18 or newer. Nothing here is needed on the live site.
   ===================================================================== */

import { readFile, writeFile, rm, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFile(path.join(root, f), "utf8");
const write = (f, s) => writeFile(path.join(root, f), s, "utf8");
const exists = (f) => access(path.join(root, f)).then(() => true, () => false);

// self = how other pages link to this page; loc = its path in the sitemap
const PAGES = [
  { file: "index.html", self: "./", loc: "" },
  { file: "shop.html", self: "shop.html", loc: "shop.html" },
  // One page shows every piece (product.html?piece=...): no single canonical address
  { file: "product.html", self: null, loc: null },
  { file: "lookbook.html", self: "lookbook.html", loc: "lookbook.html" },
  { file: "about.html", self: "about.html", loc: "about.html" },
  { file: "contact.html", self: "contact.html", loc: "contact.html" },
  // The 404 page is served at any broken address, so its links must be
  // absolute (/shop.html rather than shop.html).
  { file: "404.html", self: null, loc: null, absolute: true },
];

const SOCIAL_IMAGE = {
  // JPG rather than WebP: link previews in WhatsApp and older apps read JPG most reliably.
  path: "assets/photos/stills/plum-leopard-halter-mini-still.jpg",
  width: 720,
  height: 1280,
  alt: "Plum leopard-print halter mini dress on a mannequin",
};

/* ---- Read the owner's settings ------------------------------------- */
const configSource = await read("site.config.js");
const config = (await import("data:text/javascript;charset=utf-8," + encodeURIComponent(configSource))).default;

function cleanSiteUrl(value) {
  const v = String(value || "").trim();
  if (!/^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?(\/[^\s]*)?$/i.test(v)) return null;
  return v.replace(/\/+$/, "");
}
const siteUrl = cleanSiteUrl(config.SITE_URL);

/* ---- Helpers ---------------------------------------------------------- */
function replaceRegion(html, name, content, file) {
  const re = new RegExp(`(<!-- @${name} -->)[\\s\\S]*?(<!-- /@${name} -->)`);
  if (!re.test(html)) throw new Error(`${file}: missing <!-- @${name} --> ... <!-- /@${name} --> markers`);
  return html.replace(re, `$1\n${content.trim()}\n$2`);
}

function markCurrent(html, self) {
  if (!self) return html;
  const href = self.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return html.replace(new RegExp(`<a ([^>]*?)href="${href}"([^>]*)>`, "g"), (tag, before, after) => {
    if (/class="(wordmark|logo)"/.test(tag) || /aria-current=/.test(tag)) return tag;
    return `<a ${before}href="${self}" aria-current="page"${after}>`;
  });
}

function absolutize(html) {
  return html.replace(/\b(href|src)="([^"]*)"/g, (m, attr, url) => {
    if (/^(\/|#|https?:|mailto:|tel:|data:)/i.test(url)) return m;
    if (url === "./" || url === "") return `${attr}="/"`;
    return `${attr}="/${url.replace(/^\.\//, "")}"`;
  });
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function storeJsonLd() {
  const a = config.ADDRESS || {};
  const data = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: config.BUSINESS_NAME,
    ...(siteUrl ? { url: `${siteUrl}/`, image: `${siteUrl}/${SOCIAL_IMAGE.path}` } : {}),
    sameAs: [config.INSTAGRAM && config.INSTAGRAM.url].filter(Boolean),
    address: {
      "@type": "PostalAddress",
      streetAddress: `${a.place} ${a.unit}`.trim(),
      addressLocality: a.town,
      addressCountry: "JM",
    },
  };
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, "\\u003c")}\n</script>`;
}

function seoBlock(page) {
  const lines = [];
  if (page.loc !== null && siteUrl) {
    const url = page.loc ? `${siteUrl}/${page.loc}` : `${siteUrl}/`;
    const img = `${siteUrl}/${SOCIAL_IMAGE.path}`;
    lines.push(
      `<link rel="canonical" href="${esc(url)}">`,
      `<meta property="og:url" content="${esc(url)}">`,
      `<meta property="og:image" content="${esc(img)}">`,
      `<meta property="og:image:width" content="${SOCIAL_IMAGE.width}">`,
      `<meta property="og:image:height" content="${SOCIAL_IMAGE.height}">`,
      `<meta property="og:image:alt" content="${esc(SOCIAL_IMAGE.alt)}">`,
      `<meta name="twitter:image" content="${esc(img)}">`,
    );
  } else if (page.loc !== null) {
    lines.push("<!-- SITE_URL is not set in site.config.js yet: canonical and social-image tags are added by tools/sync.mjs once it is. -->");
  }
  if (page.file === "index.html") lines.push(storeJsonLd());
  return lines.join("\n") || "<!-- none -->";
}

/* ---- Stamp every page ------------------------------------------------- */
const partials = {
  head: await read("partials/head.html"),
  header: await read("partials/header.html"),
  footer: await read("partials/footer.html"),
};

/* FAQ: the full list (shop page) and the short list (questions marked
   data-preview, home page). Pages without the markers are left alone. */
const faqItems = (await read("partials/faq.html")).match(/<div class="faq__item"[\s\S]*?<!-- \/faq-item -->/g) || [];
const optional = {
  faq: faqItems.join("\n"),
  "faq-preview": faqItems.filter((item) => /^<div class="faq__item"[^>]*\bdata-preview\b/.test(item)).join("\n"),
};
// On the page itself, "shop.html#size-guide" becomes "#size-guide" (no reload)
const localAnchors = (html, self) => (self ? html.split(`href="${self}#`).join('href="#') : html);

for (const page of PAGES) {
  let html = await read(page.file);
  const before = html;
  for (const name of ["head", "header", "footer"]) {
    let part = partials[name];
    if (name !== "head") part = localAnchors(markCurrent(part, page.self), page.self);
    if (page.absolute) part = absolutize(part);
    html = replaceRegion(html, name, part, page.file);
  }
  for (const [name, part] of Object.entries(optional)) {
    if (html.includes(`<!-- @${name} -->`)) html = replaceRegion(html, name, localAnchors(part, page.self), page.file);
  }
  html = replaceRegion(html, "seo", seoBlock(page), page.file);
  if (html !== before) {
    await write(page.file, html);
    console.log(`updated  ${page.file}`);
  } else {
    console.log(`same     ${page.file}`);
  }
}

/* ---- robots.txt and sitemap.xml ---------------------------------------- */
const today = new Date().toISOString().slice(0, 10);
if (siteUrl) {
  const urls = PAGES.filter((p) => p.loc !== null)
    .map((p) => `  <url>\n    <loc>${esc(p.loc ? `${siteUrl}/${p.loc}` : `${siteUrl}/`)}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
    .join("\n");
  await write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  await write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  console.log(`wrote    sitemap.xml and robots.txt for ${siteUrl}`);
} else {
  await write("robots.txt", "User-agent: *\nAllow: /\n\n# The sitemap line is added by tools/sync.mjs once SITE_URL is set in site.config.js.\n");
  if (await exists("sitemap.xml")) await rm(path.join(root, "sitemap.xml"));
  console.log("note     SITE_URL is not set in site.config.js: no sitemap.xml written, and no canonical or");
  console.log("         social-image tags. Set it, then run this again.");
}
