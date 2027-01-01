/* Stamps the shared header, footer and <head> around tools/pages/*.html
   and writes plain HTML into site/. Run:  node tools/build.mjs
   No dependencies. Edit pages here, not in site/. */
import { skeletons } from './skeletons.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { config, isFilled } from '../site/site.config.js';
import { products, types } from '../site/data/products.js';

const here = new URL('.', import.meta.url);
const site = new URL('../site/', here);
const text = (p) => readFileSync(new URL(p, here), 'utf8');
const crown = text('crown.svgpart').trim();
const { name, tagline } = config.brand;
const { phone, email, tiktok } = config.contact;
const tel = '+1' + phone.replace(/\D/g, '');
const independent = 'PRSamuels Designz is an independent business. It is not affiliated with or endorsed by the Ministry of Education.';
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/* The policies' own version. When the text of a policy page has changed since the
   last build, the version in site.config.js moves on by itself, so customers agree
   to the new text and the page shows a new date. */
const POLICIES = ['terms', 'privacy', 'delivery-returns', 'copyright'];
const print = createHash('sha256').update(POLICIES.map((p) => text(`pages/${p}.html`)).join('\0')).digest('hex');
if (JSON.parse(text('policies.json')).print !== print) {
  const today = new Date().toISOString().slice(0, 10), [day, n] = config.legal.version.split('.'), next = `${today}.${day === today ? Number(n || 0) + 1 : 1}`;
  const file = new URL('site.config.js', site), was = readFileSync(file, 'utf8'), now = was.replace(`version: '${config.legal.version}'`, `version: '${next}'`);
  if (now === was) throw new Error('The policy version in site/site.config.js could not be updated.');
  writeFileSync(file, now); config.legal.version = next;
  writeFileSync(new URL('policies.json', here), `${JSON.stringify({ note: 'Written by build.mjs: a fingerprint of the policy pages.', print })}\n`);
  console.log(`The policies changed, so their version is now ${next}.`);
}

/* The web address, once known. Links for search engines need it in full. */
let base = '';
if (isFilled(config.brand.webAddress)) {
  const u = new URL(config.brand.webAddress);
  if (u.protocol !== 'https:') throw new Error('brand.webAddress must start with https://');
  base = u.href.replace(/\/?$/, '/');
}
const address = (page) => base + (page === 'index' ? '' : `${page}.html`);

const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="assets/icons/sprite.svg#${id}"/></svg>`;
const crownSvg = `<svg class="crown" viewBox="0 0 48 44" aria-hidden="true">${crown}</svg>`;
const here_ = (on) => (on ? ' aria-current="page"' : '');

const SERVICES = [['wall', 'My classroom wall'], ['custom', 'Custom charts'], ['schools', 'School orders']];
const MENU = [['index', 'Home'], ['shop', 'Shop'], ['wall', 'Wall'], ['custom', 'Custom']];
const TABS = [['index', 'Home', 'home'], ['shop', 'Shop', 'shop'], ['wall', 'Wall', 'wall'], ['cart', 'Cart', 'cart'], ['order', 'Orders', 'orders']];
const CSS = { index: ['hero', 'home'], shop: ['shop'], product: ['product'], checkout: ['forms', 'legal'], order: ['forms'], custom: ['forms', 'legal'], schools: ['forms', 'legal'], cart: ['forms'], wall: ['wall'], privacy: ['legal'], terms: ['legal'], 'delivery-returns': ['legal'], copyright: ['legal'] };
const PRELOAD = ['site.config.js', 'data/products.js', ...['core/backend', 'core/pictures', 'core/catalog', 'core/cart', 'core/format', 'core/search', 'core/settings', 'core/storage', 'ui/card', 'ui/cart', 'ui/flip', 'ui/fly', 'ui/sheet', 'ui/icon', 'ui/glass', 'ui/header', 'ui/motion', 'ui/searchbar', 'ui/accordion', 'ui/controls', 'ui/fill', 'ui/papers', 'ui/form', 'ui/guard', 'ui/arrive', 'ui/phone', 'ui/theme', 'core/orders', 'pages/legal'].map((m) => `assets/js/${m}.js`)];
const PREFETCH = '{"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}';
const cartIcon = `<span class="cart-icon">${icon('cart')}<span class="count" hidden></span></span>`;

const store = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'Store', name, telephone: tel, email,
  description: config.brand.line, ...(base && { url: base, image: `${base}assets/share.jpg` }), sameAs: [`https://www.tiktok.com/@${tiktok}`],
});

const header = (page) => `
<a class="skip" href="#main">Skip to content</a>
<div class="loader" aria-hidden="true">${crownSvg}<span class="script">${name}</span></div>
<header class="site-header"><div class="bar">
  <a class="wordmark script glass" data-lens href="index.html" aria-label="${name}, home">${crownSvg}<span>${name}</span></a>
  <nav class="menu glass" data-lens aria-label="Main menu"><i class="menu-glow" aria-hidden="true"></i>${MENU.map(([id, label]) => `<a href="${id}.html"${here_(page === id)}>${label}</a>`).join('')}</nav>
  <form class="search" action="shop.html" role="search">
    <div class="search-box glass">
      <button class="search-go" aria-label="Search">${icon('search')}<i class="spin"></i></button>
      <input type="search" name="q" aria-label="Search charts, subjects and grades" placeholder="Search charts, subjects, grades" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" role="combobox" aria-expanded="false" aria-controls="suggest" aria-autocomplete="list">
      <button class="search-clear" type="button" aria-label="Clear search" hidden>${icon('close')}</button>
      <button class="search-shut" type="button" aria-label="Close search">${icon('close')}</button>
    </div>
    <div class="suggest" id="suggest" role="listbox" aria-label="Suggestions" hidden></div>
    <span class="sr-only" role="status"></span>
  </form>
  <div class="bar-links">
    <button class="theme-switch glass" data-lens type="button" role="switch" data-theme-switch aria-label="Dark mode" aria-checked="false" hidden><i class="knob" aria-hidden="true"></i>${icon('sun')}${icon('moon')}<i class="theme-dot" aria-hidden="true"></i></button>
    <button class="round glass search-open" data-lens type="button" aria-label="Search" aria-expanded="false">${icon('search')}</button>
    <a class="round glass cart" data-lens href="cart.html" data-cart-link aria-label="Cart"${here_(page === 'cart')}>${cartIcon}</a>
    <button class="round glass" data-lens type="button" data-open-browse aria-label="Browse and more" aria-haspopup="dialog" hidden>${icon('menu')}</button>
  </div>
</div></header>
<div class="scrim" data-scrim></div>
<dialog class="panel browse" id="browse" data-side="left" aria-labelledby="browse-title">
  <div class="panel-head"><h2 id="browse-title">Browse charts</h2><button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div>
  <div data-browse-grades></div>
  <ul>
    <li><a href="shop.html">All charts</a></li>
    ${types.filter((t) => t.id !== 'chart').map((t) => `<li><a href="shop.html?type=${t.id}">${t.name}</a></li>`).join('')}
    ${SERVICES.map(([id, label]) => `<li><a href="${id}.html">${label}</a></li>`).join('')}
    <li><a href="order.html">My orders</a></li>
    <li><a href="about.html">About</a></li>
    <li><a href="contact.html">Contact and questions</a></li>
  </ul>
</dialog>`;

const footer = (page) => `
<footer class="site-footer">
  <div class="wrap"><div class="footer-card">
    <div class="footer-brand">
      <a class="wordmark script" href="index.html" aria-label="${name}, home">${crownSvg}<span>${name}</span></a>
      <p class="tagline">${tagline}</p>
      <p>${config.brand.line}</p>
    </div>
    <div><h2>Shop</h2><ul>
      <li><a href="shop.html">All charts</a></li><li><a href="wall.html">My classroom wall</a></li>
      <li><a href="custom.html">Custom charts</a></li><li><a href="schools.html">School orders</a></li>
    </ul></div>
    <div><h2>Contact</h2><ul>
      <li><a href="tel:${tel}" data-link="tel" data-text="phone">${phone}</a></li>
      <li><a href="mailto:${email}" data-link="mail" data-text="email">${email}</a></li>
      <li><a href="https://www.tiktok.com/@${tiktok}" data-link="tiktok" data-text="tiktok-label" rel="noopener">TikTok: ${tiktok}</a></li>
      <li><a href="about.html">About</a></li>
    </ul></div>
    <div><h2>Delivery</h2><ul data-methods='<li><a href="order.html">My orders</a></li>'>${config.delivery.methods.map((m) => `<li>${m.name}</li>`).join('')}<li><a href="order.html">My orders</a></li></ul></div>
  </div></div>
  <div class="footer-base"><div class="wrap"><nav aria-label="Policies"><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><a href="delivery-returns.html">Delivery and returns</a><a href="copyright.html">Copyright</a></nav><p class="independent">${independent}</p><p>Powered by <a href="https://stevenscalesolutions.com" rel="noopener">stevenscalesolutions.com</a></p></div></div>
</footer>
<nav class="tabbar glass" aria-label="Main">
  ${TABS.map(([id, label, ic]) => `<a href="${id}.html"${id === 'cart' ? ' data-cart-link' : ''}${here_(page === id)}>${page === id || (id === 'shop' && page === 'product') ? '<i class="tab-mark"></i>' : ''}${id === 'cart' ? cartIcon : icon(ic)}<span>${label}</span></a>`).join('\n  ')}
</nav>`;

const faq = config.content.faq.map((f, i) => `<details class="fold"${i ? '' : ' open'}><summary>${attr(f.q)}${icon('down')}</summary><p>${attr(f.a)}</p></details>`).join('');
/* The policy pages: each <section icon="..."> in tools/pages becomes a folding card
   with a place in the contents menu. All are open in the HTML itself, so the full
   text is there for search engines and for anyone without scripts. */
const PAPERS = [['terms', 'Terms'], ['privacy', 'Privacy'], ['delivery-returns', 'Delivery'], ['copyright', 'Copyright']];
function paper(page, meta, body) {
  const at = body.indexOf('<section '), contents = [];
  const folds = body.slice(at).replace(/<section icon="(\w+)"(?: id="([\w-]+)")?><h2>(.*?)<\/h2>([\s\S]*?)<\/section>/g, (_, ic, id, title, text) => {
    id ||= title.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''); contents.push([id, title]);
    return `<details class="fold paper" id="${id}" open><summary><i class="disc">${icon(ic)}</i><h2>${title}</h2>${icon('down')}</summary><div class="fold-body">${text.trim()}</div></details>`;
  });
  const day = new Date(`${config.legal.version.slice(0, 10)}T12:00Z`).toLocaleDateString('en-JM', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `<article class="wrap legal">
  <header class="paper-head"><i class="disc big glass">${icon(meta.paper)}</i><h1>${meta.title}</h1><p class="lede">${meta.lede}</p><p class="paper-dates"><span class="date-pill">${icon('clock')}Last updated <span data-legal="updated">${day}</span></span><span class="date-pill" data-optional hidden>In effect from <span data-legal="effective"></span></span></p></header>
  <nav class="seg-nav" aria-label="Policies">${PAPERS.map(([id, t]) => `<a href="${id}.html"${here_(id === page)}>${id === page ? '<i class="seg-mark"></i>' : ''}<span>${t}</span></a>`).join('')}</nav>
  <section class="glance-card glass" aria-labelledby="glance"><h2 id="glance">At a glance</h2>${body.slice(0, at).trim()}</section>
  <div class="paper-cols"><nav class="toc glass" aria-label="On this page"><strong>On this page</strong><div><i class="toc-glow" aria-hidden="true"></i>${contents.map(([id, t]) => `<a href="${page}.html#${id}">${t}</a>`).join('')}</div></nav>
  <div class="folds">${folds.trim()}</div></div>
</article>`;
}
function render(file) {
  const raw = text(`pages/${file}`);
  const [, front, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = Object.fromEntries(front.split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  const page = file.replace('.html', '');
  const title = page === 'index' ? `${name} | ${meta.title}` : `${meta.title} | ${name}`;
  const html = `<!doctype html>
<html lang="en-JM">
<head>
<meta charset="utf-8">
${page === '404' ? `<base href="${base || '/'}">\n` : ''}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${attr(title)}</title>
<meta name="description" content="${attr(meta.description)}">
${meta.index === 'no' ? '<meta name="robots" content="noindex">\n' : ''}${page === 'index' ? '<meta name="live-hero" content="1">\n' : ''}<meta name="theme-color" content="#F7F4EE">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${name}">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(meta.description)}">
<meta property="og:locale" content="en_JM">
<meta property="og:image" content="${base}assets/share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(`${name}. ${tagline}`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(title)}">
<meta name="twitter:description" content="${attr(meta.description)}">
<meta name="twitter:image" content="${base}assets/share.jpg">
<meta name="twitter:image:alt" content="${attr(`${name}. ${tagline}`)}">
${base && page !== '404' && page !== 'product' ? `<link rel="canonical" href="${address(page)}">\n<meta property="og:url" content="${address(page)}">\n` : ''}<link rel="icon" href="assets/icons/favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/hanken-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/fraunces-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/caveat-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
${['tokens', 'base', 'glass', 'layout', 'components', 'controls', 'cards', ...(CSS[page] || []), 'motion', 'skeleton', 'guard'].map((c) => `<link rel="stylesheet" href="assets/css/${c}.css">`).join('\n')}
<link rel="stylesheet" href="assets/css/phone.css" media="(max-width: 767px)">
${page === 'product' ? '<link rel="expect" href="#product-media" blocking="render">\n' : ''}<script src="assets/js/theme.js"></script>
<script src="assets/js/boot.js"></script>
<script type="module" src="assets/js/main.js"></script>
${PRELOAD.map((m) => `<link rel="modulepreload" href="${m}">`).join('\n')}
<script type="speculationrules">${PREFETCH}</script>
<script type="application/ld+json">${store}</script>
</head>
<body data-page="${page}">
${header(page)}
<main id="main" tabindex="-1">
${(meta.paper ? paper(page, meta, body) : body).replace(/\{\{icon (\w+)\}\}/g, (_, i) => icon(i)).replace(/\{\{hold (\w+)\}\}/g, (_, k) => skeletons[k]).replace(/\{\{(\w+)\}\}/g, (_, k) => ({ faq, independent, window: config.delivery.window, makes: config.content.about.list.map((t) => `<li>${attr(t)}</li>`).join(''), about: config.content.about.text, aboutTitle: config.content.about.title, phone, email, tiktok, tel, tagline })[k]).trim()}
</main>
${footer(page)}
</body>
</html>
`;
  writeFileSync(new URL(file, site), html);
  return { file, page, listed: meta.index !== 'no' && !['404', 'product'].includes(page) };
}
const done = readdirSync(new URL('pages/', here)).filter((f) => f.endsWith('.html')).map(render);
writeFileSync(new URL('owner/index.html', site), text('owner.html')
  .replaceAll('{{base}}', base)
  .replace('{{css}}', ['tokens', 'base', 'glass', 'components', 'controls', 'cards', 'forms', 'motion', 'owner', 'skeleton'].map((c) => `<link rel="stylesheet" href="assets/css/${c}.css">`).join('\n') + '\n<link rel="stylesheet" href="assets/css/phone.css" media="(max-width: 767px)">')
  .replaceAll('{{name}}', name)
  .replace('{{crown}}', `<a class="wordmark script" href="owner/#/home" aria-label="${name}, owner home">${crownSvg}<span>${name}</span></a>`));

/* The owner's side as an app of its own on a home screen. Every address is relative,
   so it works at whatever web address the shop gets. */
writeFileSync(new URL('owner/app.webmanifest', site), `${JSON.stringify({
  name: `${name} Owner`, short_name: 'PRS Owner', description: 'Charts, orders and requests.', start_url: './', scope: './', display: 'standalone', background_color: '#F7F4EE', theme_color: '#F7F4EE', lang: 'en-JM',
  icons: [['icon-192.png', '192x192', 'any'], ['icon-512.png', '512x512', 'any'], ['icon-mask.png', '512x512', 'maskable']].map(([src, sizes, purpose]) => ({ src, sizes, type: 'image/png', purpose })),
}, null, 2)}\n`);
writeFileSync(new URL('owner/.htaccess', site), '# Written by tools/build.mjs. Keeps this folder out of search results.\n<IfModule mod_headers.c>\n  Header always set X-Robots-Tag "noindex, nofollow"\n</IfModule>\n');

/* Search engines. The owner's charts come from the live shop. Samples are never listed. */
let shown = products;
if (base && config.supabase.url) {
  try { shown = (await (await fetch(`${config.supabase.url}/rest/v1/rpc/site_data`, { method: 'POST', headers: { apikey: config.supabase.anonKey, 'Content-Type': 'application/json' }, body: '{}' })).json()).products; } catch { console.log('The live shop could not be read, so the sitemap lists pages only.'); shown = []; }
}
const pages = [...done.filter((d) => d.listed).map((d) => address(d.page)), ...shown.filter((p) => !p.sample && p.status !== 'hidden').map((p) => `${base}product.html?id=${encodeURIComponent(p.id)}`)];
writeFileSync(new URL('robots.txt', site), `User-agent: *\nAllow: /\n${base ? `\nSitemap: ${base}sitemap.xml\n` : ''}`);
if (base) writeFileSync(new URL('sitemap.xml', site), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((u) => `  <url><loc>${attr(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
else rmSync(new URL('sitemap.xml', site), { force: true });
/* Security headers, from one list: .htaccess for Apache and LiteSpeed hosts such as
   Hostinger, _headers for hosts such as Netlify and Cloudflare Pages. */
const db = new URL(config.supabase.url).host, human = 'https://challenges.cloudflare.com'; // the optional Turnstile check
const hash = createHash('sha256').update(PREFETCH).digest('base64');
const policy = [
  "default-src 'self'", `script-src 'self' 'sha256-${hash}' ${human}`, "style-src 'self'", "font-src 'self'", `img-src 'self' data: blob: https://${db}`,
  `connect-src 'self' https://${db} wss://${db}`, `frame-src ${human}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');
const HEADERS = {
  'Content-Security-Policy': policy, 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()', 'Strict-Transport-Security': 'max-age=31536000',
};
writeFileSync(new URL('.htaccess', site), text('htaccess.txt').replace('{{headers}}', Object.entries(HEADERS).map(([k, v]) => `  Header always set ${k} "${v}"`).join('\n')));
writeFileSync(new URL('_headers', site), `/*\n${Object.entries(HEADERS).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n  Cache-Control: no-cache\n\n/owner/*\n  X-Robots-Tag: noindex, nofollow\n\n/assets/fonts/*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n`);

console.log(`Built ${done.length} pages: ${done.map((d) => d.file).join(', ')}`);
if (!base) console.log('No sitemap yet: fill in brand.webAddress in site/site.config.js, then build again.');
