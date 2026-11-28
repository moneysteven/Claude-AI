// One self-contained HTML file with the whole site, for previewing or sending the pitch.
//   npm run build && node scripts/build-standalone.mjs [outDir]     -> standalone/island-lumber.html
//
// The four built pages (home, products, pro desk, careers) become four views in one document.
// Every photo, font, video, SVG and the script are embedded, so the file opens straight from disk
// or an attachment. Menu and footer links switch views (#page-products, #page-pro, ...); section
// links (#visit, #about, ...) still scroll; the back button works.
//
// For the real site, deploy dist/: it is far smaller, serves a right-sized image to each screen and
// caches. This file trades that for portability (one WebP per photo, about 10 MB).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'standalone'));
const FILE = 'island-lumber.html';
const VIEWS = [
  ['home', 'index.html'],
  ['products', 'products/index.html'],
  ['pro', 'pro/index.html'],
  ['careers', 'careers/index.html'],
];
const MIME = { '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' };

if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error('Run `npm run build` first.');
fs.mkdirSync(OUT, { recursive: true });
const read = (rel) => fs.readFileSync(path.join(DIST, rel), 'utf8');
const dataUri = (urlPath) => {
  const file = path.join(DIST, decodeURIComponent(urlPath.split('?')[0]));
  return `data:${MIME[path.extname(file)] || 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;
};
const between = (html, start, end) => {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw new Error(`Markers not found: ${start} ... ${end}`);
  return [a, b];
};
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/* 1. One JavaScript module, lightbox and form included (nothing to fetch). */
const bundle = await rolldown({
  input: path.join(ROOT, 'src/js/main.js'),
  platform: 'browser',
  transform: { define: { 'process.env.NODE_ENV': '"production"' } },
});
const { output } = await bundle.generate({ format: 'esm', codeSplitting: false, minify: true });
const js = output[0].code.replace(/<\/script/gi, '<\\/script');

/* 2. Assemble: home document, shared header/footer, four <main> bodies as views. */
const pages = Object.fromEntries(VIEWS.map(([name, rel]) => [name, read(rel)]));
const titles = Object.fromEntries(VIEWS.map(([name]) => [name, decode(pages[name].match(/<title>([^<]+)<\/title>/)[1])]));
const MAIN_OPEN = '<main id="main" tabindex="-1">';

/** Make IDs unique per view: id, for, aria-* references and same-page #links get a prefix. */
function prefixIds(html, p) {
  return html
    .replace(/\sid="([^"]+)"/g, (m, id) => ` id="${p}-${id}"`)
    .replace(/\sfor="([^"]+)"/g, (m, id) => ` for="${p}-${id}"`)
    .replace(/\saria-(labelledby|describedby|controls)="([^"]+)"/g, (m, attr, ids) => ` aria-${attr}="${ids.split(/\s+/).map((id) => `${p}-${id}`).join(' ')}"`)
    .replace(/\shref="#([^"]+)"/g, (m, id) => ` href="#${p}-${id}"`);
}
const mainOf = (html) => {
  const [a, b] = between(html, MAIN_OPEN, '</main>');
  return html.slice(a + MAIN_OPEN.length, b);
};

let html = pages.home;
// Header: on the real site its links point at home page sections on the home page and at the
// other pages everywhere else. Each link keeps both targets; the router picks one per view.
{
  const LINK = /(<a class="(?:brand|site-nav__link|menu__link)" href="([^"]*)")([^>]*)>/g;
  const linksOf = (page) => {
    const [a, b] = between(page, '<header class="site-header"', MAIN_OPEN);
    return [...page.slice(a, b).matchAll(LINK)].map((m) => ({ href: m[2], current: /\saria-current="page"/.test(m[3]) }));
  };
  const links = Object.fromEntries(VIEWS.map(([name]) => [name, linksOf(pages[name])]));
  for (const [name] of VIEWS.slice(1)) {
    if (links[name].map((l) => l.href).join() !== links.products.map((l) => l.href).join()) throw new Error(`Header links on ${name} differ from products`);
  }
  const [a, b] = between(html, '<header class="site-header"', MAIN_OPEN);
  let i = 0;
  const header = html.slice(a, b).replace(LINK, (m, start, href, rest) => {
    const current = VIEWS.map(([name]) => name).filter((name) => links[name][i].current).join(' ');
    const extra = ` data-href-home="${href}" data-href-page="${links.products[i].href}" data-current="${current}"`;
    i++;
    return `${start}${extra}${rest}>`;
  });
  if (i !== links.products.length) throw new Error(`Header links differ: ${i} on home, ${links.products.length} on products`);
  html = html.slice(0, a) + header + html.slice(b);
}
{
  const views = VIEWS.map(([name]) => {
    const body = name === 'home' ? mainOf(pages.home) : prefixIds(mainOf(pages[name]), name);
    return `<div class="view" data-view="${name}" id="page-${name}"${name === 'home' ? '' : ' hidden'}>${body}</div>`;
  }).join('\n');
  const [a, b] = between(html, MAIN_OPEN, '</main>');
  html = html.slice(0, a + MAIN_OPEN.length) + views + html.slice(b);
}

/* 3. Links: /products/ becomes #page-products; /#visit becomes #visit; /products/#paint becomes #products-paint. */
const VIEW_AT = { '/': 'home', '/products/': 'products', '/pro/': 'pro', '/careers/': 'careers' };
html = html.replace(/\s(href|data-href-home|data-href-page)="(\/(?:products\/|pro\/|careers\/)?)(#[^"]*)?"/g, (m, attr, p, hash) => {
  const view = VIEW_AT[p];
  const to = !hash || hash === '#' ? `#page-${view}` : view === 'home' ? hash : `#${view}-${hash.slice(1)}`;
  return ` ${attr}="${to}"`;
});

/* 4. Embed media. */
function pickWebp(sources, sizes) {
  const list = sources.split(',').map((s) => s.trim().split(/\s+/)).map(([u, w]) => [u, parseInt(w, 10)]).sort((x, y) => x[1] - y[1]);
  const vw = Math.max(0, ...[...sizes.matchAll(/(\d+)vw/g)].map((m) => Number(m[1])));
  const px = Math.max(0, ...[...sizes.matchAll(/(\d+)px/g)].map((m) => Number(m[1])));
  const target = px >= 1200 ? 1600 : vw >= 60 || px >= 560 ? 1080 : 768;
  return (list.filter(([, w]) => w <= target).at(-1) || list[0])[0];
}
const videos = new Map();
html = html
  .replace(/<link rel="(?:preload|modulepreload|icon|apple-touch-icon|manifest)"[^>]*>\n?/g, '')
  .replace('</title>', () => `</title>\n<link rel="icon" href="${dataUri('/favicon.svg')}">`)
  .replace(/<script type="module" crossorigin src="\/assets\/[^"]+"><\/script>/, () => '<!--standalone-module-->')
  .replace(/url\((\/(?:fonts|assets)\/[^)]+)\)/g, (m, u) => `url(${dataUri(u)})`)
  .replace(/<picture([^>]*)>([\s\S]*?)<\/picture>/g, (m, attrs, inner) => {
    const webp = inner.match(/<source type="image\/webp" srcset="([^"]+)" sizes="([^"]+)"/);
    const img = inner.match(/<img\b[^>]*>/)[0]
      .replace(/\s(?:srcset|sizes)="[^"]*"/g, '')
      .replace(/\ssrc="[^"]*"/, () => ` src="${dataUri(pickWebp(webp[1], webp[2]))}"`);
    return `<picture${attrs}>${img}</picture>`;
  })
  .replace(/\sposter="([^"]+)"/g, (m, u) => ` poster="${dataUri(u)}"`)
  .replace(/<source src="(\/media\/video\/[^"]+\.mp4)" type="video\/mp4">/g, (m, u) => {
    const key = path.basename(u, '.mp4');
    videos.set(key, u);
    return `<source data-standalone-video="${key}" type="video/mp4">`;
  })
  .replace(/\ssrc="(\/assets\/[^"]+\.svg)"/g, (m, u) => ` src="${dataUri(u)}"`)
  .replace(/\shref="\/media\/[^"]+"/g, ' href="#gallery"');

/* 5. Scripts: video blobs, the view router (runs before the module), then the module. */
const payload = Object.fromEntries([...videos].map(([k, u]) => [k, fs.readFileSync(path.join(DIST, u)).toString('base64')]));
const videoLoader = `<script>(function(m){for(var k in m){var b=atob(m[k]),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);var url=URL.createObjectURL(new Blob([a],{type:'video/mp4'}));document.querySelectorAll('source[data-standalone-video="'+k+'"]').forEach(function(s){s.src=url;s.parentNode.load();});}})(${JSON.stringify(payload)});</script>`;
const router = `<script>
// Four pages in one file. Each page is a view; a link to another page switches views the way a
// page load would (title, focus, scroll position), and back/forward return to where you were.
(function () {
  var root = document.documentElement;
  var titles = ${JSON.stringify(titles)};
  var views = {};
  [].forEach.call(document.querySelectorAll('[data-view]'), function (v) { views[v.getAttribute('data-view')] = v; });
  var navLinks = document.querySelectorAll('[data-href-page]');
  var current = 'home';
  var n = 0;
  function newKey() { return Date.now().toString(36) + '.' + (++n); }
  var key = newKey();
  var positions = {}; // scroll position of each history entry
  var push = history.pushState;

  history.scrollRestoration = 'manual';
  addEventListener('scroll', function () { positions[key] = scrollY; }, { passive: true });
  function go(state, url) { positions[key] = scrollY; key = state.k; push.call(history, state, '', url); }
  // The smooth-scroll script adds entries for section links; key those too.
  history.pushState = function (state, title, url) { go({ k: newKey(), v: current }, url); };

  // Header links: home page sections on the home page, the other pages elsewhere (as on the site).
  function mark(name) {
    [].forEach.call(navLinks, function (a) {
      var href = a.getAttribute(name === 'home' ? 'data-href-home' : 'data-href-page');
      a.setAttribute('href', href);
      if ((' ' + a.getAttribute('data-current') + ' ').indexOf(' ' + name + ' ') >= 0) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  // Jump, not glide: a page load does not smooth-scroll either.
  function jump(y, target) {
    var behavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    if (typeof y === 'number') scrollTo(0, y);
    else if (target) target.scrollIntoView();
    else scrollTo(0, 0);
    root.style.scrollBehavior = behavior;
  }

  function show(name, target, o) {
    o = o || {};
    if (!views[name]) name = 'home';
    function change() {
      for (var v in views) views[v].hidden = v !== name;
      current = name;
      document.title = titles[name];
      root.setAttribute('data-page', name);
      mark(name);
      jump(o.y, target);
      if (o.initial) return;
      var el = target || views[name].querySelector('h1');
      if (el) {
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
        el.focus({ preventScroll: true });
      }
    }
    if (o.animate && root.classList.contains('motion-ok') && document.startViewTransition) document.startViewTransition(change);
    else change();
  }

  // '#page-pro' is a page; '#visit' or '#pro-q-name' is something inside one.
  function resolve(hash) {
    var id;
    try { id = decodeURIComponent((hash || '').replace(/^#/, '')); } catch (err) { return null; }
    if (!id) return { view: null, target: null };
    if (id.indexOf('page-') === 0 && views[id.slice(5)]) return { view: id.slice(5), target: null };
    var el = document.getElementById(id);
    if (!el) return null;
    var v = el.closest('[data-view]');
    return { view: v ? v.getAttribute('data-view') : null, target: el };
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    var r = resolve(href);
    if (!r || !r.view || (r.view === current && r.target)) return; // a section of this page scrolls as usual
    e.preventDefault();
    go({ k: newKey(), v: r.view }, href);
    // From the menu sheet, switch once the sheet has started closing and the page is live again.
    if (a.closest('[data-menu]')) setTimeout(function () { show(r.view, r.target); }, 0);
    else show(r.view, r.target, { animate: true });
  }, true);

  addEventListener('popstate', function (e) {
    var st = e.state;
    var r = resolve(location.hash) || { view: null, target: null };
    if (!st || !st.k) { // a new entry from a plain #link: the browser scrolls to it
      var v = r.view || current;
      key = newKey();
      history.replaceState({ k: key, v: v }, '');
      if (v !== current) show(v, r.target, { animate: true });
      return;
    }
    var saved = positions[st.k];
    key = st.k;
    var target = r.view === st.v ? r.target : null;
    if (st.v !== current) show(st.v, target, { y: saved, animate: true });
    else jump(saved, target);
  });

  var first = resolve(location.hash);
  if (first && first.view && first.view !== 'home') show(first.view, first.target, { initial: true });
  else mark('home');
  history.replaceState({ k: key, v: current }, '');
})();
</script>`;
html = html
  .replace('</body>', () => `${videoLoader}\n${router}\n</body>`)
  .replace('<!--standalone-module-->', () => `<script type="module">${js}</script>`); // function replacers: '$' in code stays literal

const ids = [...html.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
if (dupes.length) throw new Error(`Duplicate ids: ${dupes.join(', ')}`);
const leftovers = [...html.matchAll(/\s(?:src|href|poster|data-href-home|data-href-page)="(\/(?!\/)[^"]*)"/g)].map((m) => m[1]);
if (leftovers.length) throw new Error(`Unresolved paths: ${[...new Set(leftovers)].join(', ')}`);

fs.writeFileSync(path.join(OUT, FILE), html);
console.log(`${path.join(OUT, FILE)}  ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB, ${VIEWS.length} pages, ${ids.length} unique ids`);
