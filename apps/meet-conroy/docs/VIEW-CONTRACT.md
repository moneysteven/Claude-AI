# Meet Conroy · VIEW CONTRACT (read before you build a screen)

The governing spec is `MASTER_PROMPT_APP.md` (it wins). This file is how a screen plugs into the shared foundation.
See every component live at **`docs/kit.html`** (serve the folder, open `/docs/kit.html`), and look at your own
screen with **`node tools/shot.js <route>`**.

---

## 0. The one rule: you edit only your own two files

| You own | You never edit |
|---|---|
| `js/views/<id>.js` | `index.html`, `css/tokens.css`, `css/base.css`, `css/components.css` |
| `css/views/<id>.css` | `js/app.js`, `js/ui.js`, `js/orb.js`, `js/launch.js`, `js/downloads.js`, `js/data.js`, `js/icons.js` |
| | `sw.js`, `manifest.webmanifest`, `assets/`, `vendor/`, `tools/`, other views |

**Need a shared change** (a new token, component, icon, data field, route setting)? Do NOT edit the shared file.
1. Put a comment at the top of your view file: `// SHARED-REQUEST: <what, why, exact proposed code>`.
2. List it under **"Shared change requests"** in your final message to the lead.
3. Meanwhile, work around it inside your own scope (your `.v-<id>` CSS, a local helper in your view JS, extra demo
   rows built in your view from `DEMO`). Never fork a shared component's look.

The router loads `css/views/<id>.css` and `js/views/<id>.js` the first time a route opens (your stylesheet is in
before your view mounts, and it comes after the shared CSS in the cascade). A view's stylesheet is only there once that
route has been opened, so never style another view's markup from yours, and keep every rule under `.v-<id>` (or your
own sheet/overlay class).

---

## 1. Routes (plain `#names`)

| id | title (tab title) | bottom tab lit | back link | floating mic | notes |
|---|---|---|---|---|---|
| `welcome` | Welcome | – | – | – | `chrome:'none'` (no top bar, tab bar, sidebar). First run lands here once. "Let's go" → `#home`, Skip always visible. |
| `home` | Home | Home | – | yes | |
| `conroy` | Conroy | Conroy | – | – | voice entry: `#conroy?voice=1` (FAB + sidebar use this) |
| `create` | Create | Create | – | – | |
| `library` | Library | Library | – | yes | |
| `tools` | Tools | Tools | – | yes | |
| `invoice` · `card` · `qr` | Quotes & Invoices · Business Card · QR Codes | Tools | Tools | – | |
| `autopost` | Auto Post | Create | Create | – | |
| `notes` · `purchases` | Smart Notes · Purchases | Library | Library | – | |
| `health` | Business health check | Home | Home | – | |
| `account` | Account | – | Home | – | |
| `my-data` | Download all my data | – | Account | – | |

**Never** use these hash names anywhere (links, ids you navigate to): `settings`, `sidebar`, `customize`, `upgrade`,
`downloads`, `comment-*`. Unknown hashes fall back to `#home`. Query params are fine: `#invoice?id=INV-0042`,
`#library?item=promo-clip` → `ctx.params.get('id')`. Changing only the params remounts your view.

**Never use `href="#something"` for in-page jumps** (it changes the route). Use a `<button>` + `el.scrollIntoView()`.

---

## 2. The view module

```js
// js/views/home.js
export const meta = { title: 'Home' };            // optional overrides: title, fab, tabbar:false, back:'tools', chrome:'none'

export async function mount(root, ctx) {          // may be sync or async
  const { DEMO, data, ui, downloads, icon, esc } = ctx;
  root.innerHTML = `
    <header class="v-home__hero" data-launch="hero">
      <p class="eyebrow eyebrow--gold">${data.eyebrowDate()}</p>
      <h1 class="display"><span class="mask"><span>${data.greeting().word.toUpperCase()}, ${esc(DEMO.business.owner.toUpperCase())}.</span></span><span class="mask"><span class="gold">LET'S GET PAID.</span></span></h1>
    </header>`;
  const t = setInterval(tick, 1000);
  ctx.onCleanup(() => clearInterval(t));            // or: return () => clearInterval(t);
  root.querySelector('button')?.addEventListener('click', go, { signal: ctx.signal });  // auto-removed on unmount
}
```

The router creates `root` for you: `<section class="view v-<id>" data-view="<id>">` inside `<main id="view">`.
It sets `aria-busy` while you mount, then **focuses your `h1`** (it adds `tabindex="-1"`), sets `document.title`
to `"<title> · Meet Conroy"`, runs `ui.reveal(root)` for your `[data-reveal]` elements and restores scroll on Back.

**`ctx` (everything is also importable directly: `import { openDownloadSheet } from '../ui.js'`)**

| field | what |
|---|---|
| `id`, `params` (URLSearchParams), `sub` (path parts after `/`), `meta`, `root` | where you are |
| `DEMO`, `data` | the demo data block and all helpers from `js/data.js` (§8) |
| `ui` | `js/ui.js` (sheets, toasts, count-up, tabs, download button…) |
| `downloads` | `js/downloads.js` (save + generators) |
| `icon(name, opts)`, `esc(str)` | inline SVG icon, HTML escape |
| `navigate('#tools')` | go somewhere |
| `onCleanup(fn)`, `signal` | cleanup on unmount: timers, observers, rAF, audio. Pass `{ signal }` to listeners. |
| `reduceMotion`, `isDesktop()` | booleans/helpers |
| `launch` | Promise: resolves when the cinematic launch is over (at once if there was none). Start your one orchestrated moment after it. |
| `toast`, `openSheet`, `openDownloadSheet`, `store`, `setTheme`, `getTheme` | shortcuts |

Rules: **exactly one `<h1>` per view.** Build your DOM with template strings and `esc()` any data you insert.
Long work → show skeletons (`ui.skeleton('card', 2)`), never a blank spinner. Clean up everything you start.

---

## 3. Layout: phone and computer

| | phone (< 768) | tablet (768–1023) | computer (≥ 1024) |
|---|---|---|---|
| navigation | frosted bottom tab bar (floating island, 68 px) | same, centred, max 560 px | **left sidebar 268 px**, no tab bar |
| top bar | sticky 60 px: emblem (or Back) · DEMO · offline pill · avatar | same | same, without the emblem (it's in the sidebar) |
| your content | `.view`: full width, side padding `var(--pad)` (16–40 px) | same | centred, `max-width: var(--max)` (1180 px) beside the sidebar |
| bottom room | `.view` already pads `var(--tabbar-space)` so nothing hides under the tab bar / FAB | | 72 px |

- Breakpoints to use in your CSS: `min-width: 640px`, `768px`, `1024px`, `1440px`. Phone-first.
- **No horizontal page scroll, ever** (`#view` clips x-overflow, but design for 320 px wide). Long words wrap.
- Full-bleed band (hero light, marquee): put it in a child with `margin-inline: calc(var(--pad) * -1)`; or set
  `export const meta = {...}` and add class `view--bleed` to `root` yourself and pad your own inner `.wrap`.
- `.view--narrow` (760 px) for reading/forms on computers. Two-column layouts only from 1024 px.
- Primary actions sit in thumb reach on phones (lower half). Sticky bottom bars inside a view: `position: sticky;
  bottom: calc(var(--tabbar-h) + 22px + var(--safe-b))` on phones, `bottom: 16px` on computers (or `meta.tabbar:false`).
- Full-height screens (chat): `min-height: calc(100svh - var(--topbar-h) - var(--safe-t))`; set `meta.tabbar:false`
  if your composer needs the bottom edge (the tab bar then slides away and `--tabbar-space` shrinks).
- Safe areas: `--safe-t/-b/-l/-r` tokens exist; the shell already handles the top bar and tab bar.

---

## 4. Look and feel (GOLD CIRCUIT, from the logo)

- **Tokens only.** Colours, radii, shadows, easing come from `css/tokens.css` (both themes define them). Never
  hard-code a hex in a view except inside sample artwork. Day theme = `body.day`; check your screen in both
  (`node tools/shot.js <route> 375 --day`).
- **Metallic gold** (`--metal`): only the ONE main action per screen (`.btn--gold`), the wordmark, and C-ring accents
  (rings, the avatar ring, `.card--gold` edges for premium moments like the Monday report). Gold *text*: `.gold` (hero
  words) or `color: var(--gold-text)`.
- **Blue → violet neural light** (`--neural`, `--electric`, `--violet`): only for Conroy (the mark, Ask bar, Conroy's
  cards/drafts, thinking/listening states).
- **Glass** only on the tab bar and sheets (already done). Elsewhere: depth (`--shadow*`), hairlines (`--line`), the
  sheen in `.card`.
- **Type.** Hero moments (view hero, section heads, celebrations, empty states): `.display` (Cinzel caps), short, ends
  with a period, last word or line in `.gold`: `MORNIN', TASHA.` / `LET'S GET PAID.` Everyday UI: sentence case
  Manrope. Every section gets an `.eyebrow` (2–3 words). Big numbers: `.num` (Manrope 800 tabular) + `ui.countUp` once.
  Nothing under 13 px. **Lines** of a display heading are `.mask` (rises through a line mask) or `.line` wrappers; a
  `<span class="gold">` placed straight inside the heading stays inline ("What I <span class=gold>found.</span>").
  A long caps line that must stay on one row: `ui.fitDisplay(h1)` sets `--em` (longest line in em) for
  `font-size:min(var(--hmax), calc(100cqi / var(--em)))`.
- **Atmosphere:** `<div class="ambient" aria-hidden="true"></div>` as the first child of a `position:relative;
  isolation:isolate` hero gives the soft blue/violet light (`.ambient--gold` swaps violet for gold). `.circuit` adds a
  faint gold circuit engraving to a card/section. The film grain is global already.
- **No emoji, no stock or web images, no other brands' logos.** Icons: `icon('name')` (list in `js/icons.js`:
  home conroy create library tools sparkle chat download share check check-circle lock shield calendar clock mic send
  play pause file pdf image video cube clip note receipt card users user target qr chart pulse bag send2 autopost zip
  copy edit trash plus minus close search chevron-left chevron-right chevron-down arrow-right arrow-up-right more
  refresh wifi-off cloud sun moon info alert bolt hammer wand phone message-share mail map-pin globe link eye palette
  filter grid select heart logout gear scissors wave layers money store). "Send on WhatsApp" = `message-share` + words.
- Sample media: `assets/img/promo-silk-press(-square)-{480,960}.webp` + `.jpg`, original `.png`;
  `assets/video/promo-clip.mp4` + `assets/img/promo-clip-poster.jpg`; e-book cover `assets/img/ebook-salon-pricing-*`.
  Always set `width`/`height`, `loading="lazy"` below the fold, and label generated items **Sample**.
- Brand files: `assets/brand/emblem-{256,512,1024}.webp` (use `<conroy-mark>` for the living one),
  `logo-full-{960,1600}.webp/.jpg` (the full logo, 1024 px source), `wordmark.webp`, `wordmark-name.webp`,
  `wordmark-tag.webp` (transparent). Never redraw the logo.

---

## 5. Components (markup to copy; all live in `docs/kit.html`)

### Buttons (verbs; ≥ 44 px; one `.btn--gold` per screen)
```html
<button class="btn btn--gold" type="button">Make another</button>          <!-- the main action -->
<button class="btn btn--solid" type="button">Save</button>                 <!-- raised secondary -->
<button class="btn btn--ghost" type="button">Send to Auto Post</button>    <!-- outline -->
<button class="btn btn--neural" type="button"><span class="neural-text">Ask Conroy</span></button>
<button class="btn btn--quiet" type="button">Copy</button>                 <!-- text-only, gold -->
<button class="btn btn--danger" type="button">Delete my account</button>   <!-- calm destructive -->
<button class="btn btn--icon" type="button" aria-label="More">${icon('more')}</button>
<!-- sizes: btn--sm (44) · default (50) · btn--lg (58) · btn--block · btn--caps; links: <a class="btn …" href="#tools"> -->
<a class="link" href="#card">Inline link</a>
```

### Download (item 140): the same pattern everywhere
Every item a customer makes, generates, records or buys gets a **Download** that really saves a file.
```js
import { dlButton, bindDownload, openDownloadSheet } from '../ui.js';
import { makePDF, csv } from '../downloads.js';

// a) In-card button that saves directly (idle → "Getting it ready…" → gold check "Saved" → "Saved · Download again")
root.querySelector('.slot').innerHTML = dlButton({ label: 'Download PDF', variant: 'ghost' });      // variant: gold|ghost|solid|icon
bindDownload(root.querySelector('.slot .dl'), async () => ({
  filename: 'monday-report.pdf', mime: 'application/pdf', data: await makePDF({ /* §6 */ }) }), { name: 'Monday report' });
// icon-only in lists/grids: dlButton({ variant: 'icon', name: 'Invoice INV-0042', format: 'PDF' })  → aria-label "Download Invoice INV-0042, PDF"

// b) The Download sheet (preview thumb, name, REAL size, format chips, the three promises, Save to this device)
openDownloadSheet({
  title: 'Silk Press Sunday promo', subtitle: 'Sample · made yesterday', thumb: 'assets/img/promo-silk-press-480.webp',
  formats: [
    { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', url: 'assets/img/promo-silk-press.png' },   // real file: size read from it
    { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', url: 'assets/img/promo-silk-press.jpg' },
  ], defaultFormat: 'png',
}).then(({ saved, format }) => { /* optional */ });
// generated formats: { id:'pdf', label:'PDF', ext:'pdf', sizeHint:'about 20 KB', make: () => makePDF({...}) }
//                    { id:'csv', label:'CSV', ext:'csv', make: () => csv(rows) }   (make may return a Blob or a string)
// thumb: url string | { src, alt } | { icon: 'pdf' }
```
- The sheet already says, once: **Original quality · Free — doesn't use your plan · Works offline for things saved on
  this phone.** Don't repeat it. Under a big result-screen Download you may add the trust line:
  `<p class="trust">${icon('shield')}<span>Original quality · No watermark · Doesn't use your plan</span></p>`
  (free tools: "Made on your phone · Works offline"; free taste: "Includes a small "Made with Meet Conroy — meetconroy.si" line").
- Saved messages come from `downloads.save()` and never claim a place the app can't confirm.
- `getFile` may return `{ filename, mime, data, prefer: 'share', title }`: on phones that opens the share sheet
  (e.g. "Send on WhatsApp"), and computers fall back to a normal download.
- Real progress (e.g. "Packing 2 of 3…"): `ui.runDownload(btn, async progress => { progress(.5, 'Packing 2 of 3…'); return file }, { name })`
  runs the same idle → preparing → saved → settled flow once, now. `ui.showPreview({ title, result })` is the Copy fallback.
- Wide previews in the sheet: `thumb: { src, alt, fit: 'contain' }` (e.g. a 1.75:1 business card).
- Inside a claude.ai Artifact the file goes through the viewer's confirmation (`claude.use('downloads')`). Extensions
  it accepts: `gif png jpg jpeg webp mp4 webm txt json md docx pptx epub csv ttf html svg pdf xlsx zip`. Anything else
  (e.g. `.vcf`) or no capability → the sheet shows the file's text with **Copy** (or the image to press-and-hold). That
  is handled for you.
- Locked purchase: **no Download button at all** until payment is confirmed (show the waiting state + "Check again").

### Chips · pills · DEMO
```html
<div class="chips" role="group" aria-label="Filter">             <!-- .chips--scroll = one scrolling row -->
  <button class="chip" type="button" aria-pressed="true">All <span class="count">12</span></button>
  <button class="chip" type="button" aria-pressed="false">${icon('image')}Images</button>
</div>
<button class="chip chip--neural" type="button">${icon('sparkle')}Make a promo</button>   <!-- Conroy suggestions -->
<span class="pill">Neutral</span> <span class="pill pill--gold">Sample</span> <span class="pill pill--success">Paid</span>
<span class="pill pill--warn">Waiting</span> <span class="pill pill--danger">Overdue</span>
<span class="pill pill--neural pill--live"><span class="pill__dot"></span>Listening</span>
<span class="pill pill--caps pill--gold">Sample</span>
```
Pills are labels, not buttons. A chip radio group uses `role="radiogroup"` + `role="radio" aria-checked`.

### Cards
```html
<article class="card">…</article>                    <!-- standard: surface, sheen, hairline -->
<article class="card card--raised">…</article>        <!-- above the page -->
<article class="card card--gold circuit">…</article>  <!-- premium moment (Monday report, totals): max one per screen -->
<article class="card card--neural">…</article>        <!-- Conroy's own drafts/suggestions -->
<a class="card card--interactive" href="#health">…</a> <!-- hover lift + press -->
<div class="card__actions">… Download is last …</div>
<div class="section-head"><div class="section-head__text"><p class="eyebrow">Made this week</p><h2>Ready to share</h2></div><a class="btn btn--quiet btn--sm" href="#library">See all</a></div>
<div class="empty"><h2 class="display">Nothing yet.</h2><p>…</p></div>
<span class="icon-tile">${icon('receipt')}</span>   <!-- --neural --gold --lg -->
```

### Media card + snap rail ("Made this week")
```html
<div class="rail" aria-label="Made this week">
  <article class="media-card">
    <div class="media-card__media" style="--ar:4/5">
      <span class="sample-tag"><span class="pill pill--caps">Sample</span></span>
      <span class="type-badge">${icon('image')}PNG</span>
      <img src="assets/img/promo-silk-press-480.webp" alt="Silk Press Sunday promo" width="480" height="600" loading="lazy">
    </div>
    <div class="media-card__body"><div class="media-card__text"><p class="media-card__title">Silk Press Sunday</p><p class="media-card__meta">Yesterday</p></div>
      ${dlButton({ variant: 'icon', name: 'Silk Press Sunday promo', format: 'PNG' })}</div>
  </article>
</div>
```

### List rows · key/value
```html
<ul class="list" role="list">
  <li><a class="list-row" href="#invoice?id=INV-0042"><span class="icon-tile">${icon('receipt')}</span>
    <span class="list-row__body"><span class="list-row__title">INV-0042 · Kerry-Ann M.</span><span class="list-row__sub tnum">J$11,500 · 5 days ago</span></span>
    <span class="list-row__trail"><span class="pill pill--warn">Sent</span>${icon('chevron-right', { cls: 'list-row__chev' })}</span></a></li>
</ul>
<dl class="kv"><dt>Subtotal</dt><dd>J$11,500</dd><dt class="total">Total</dt><dd class="total">J$11,500</dd></dl>
```

### Inputs · Ask bar · switch
```html
<div class="field"><label class="label" for="cn">Client name</label><input class="input" id="cn" autocomplete="name"><span class="hint">As it shows on the invoice.</span></div>
<div class="field"><label class="label sr-only" for="q">Search</label>
  <div class="input-wrap">${icon('search')}<input class="input input--pill" id="q" type="search" placeholder="Search everything"></div></div>
<select class="select">…</select>  <textarea class="textarea"></textarea>  <input class="input input--num" inputmode="decimal">
<a class="ask-bar" href="#conroy"><conroy-mark size="46"></conroy-mark><span class="ask-bar__text">Ask Conroy anything, in plain words or Patois</span><span class="ask-bar__go" aria-hidden="true">${icon('mic')}</span></a>
<div class="toggle-row"><span id="bm">Build mode</span><button class="switch" type="button" role="switch" aria-checked="false" aria-labelledby="bm"><span class="switch__track"></span></button></div>
```
Every input has a visible `<label>` (or `.sr-only` label). Toggle `aria-checked` / `aria-pressed` yourself.

### ARIA tabs (Create types) · segmented
```html
<div class="tabs" role="tablist" aria-label="What to make">
  <button class="tab" role="tab" id="t-img" aria-controls="p-img" aria-selected="true" style="--accent:var(--tab-image)">Image</button>
  <button class="tab" role="tab" id="t-vid" aria-controls="p-vid" aria-selected="false" tabindex="-1" style="--accent:var(--tab-video)">Video</button>
</div>
<div class="tab-panel" role="tabpanel" id="p-img" aria-labelledby="t-img" tabindex="0">…</div>
<div class="tab-panel" role="tabpanel" id="p-vid" aria-labelledby="t-vid" tabindex="0" hidden>…</div>
<div class="seg" role="group" aria-label="Theme"><button type="button" aria-pressed="true">Night</button><button type="button" aria-pressed="false">Day</button></div>
```
```js
const select = ui.wireTabs(root.querySelector('[role=tablist]'), { onChange(tab, panel, i) { /* crossfade */ } });  // arrows, Home/End
```
Accents: `--tab-image` gold, `--tab-video` violet, `--tab-3d` electric, `--tab-clip` coral.

### Ring · bar · count-up · skeleton · marquee
```js
el.innerHTML = ui.ring({ value: .7, size: 150, label: '<span class="num num--sm" data-n>0%</span><span class="small muted">of target</span>', title: '70% of today\'s target' });
ui.countUp(el.querySelector('[data-n]'), 70, { format: n => Math.round(n) + '%' });   // once, when visible; instant if reduced motion
ui.countUp(numEl, DEMO.target.sofar, { format: data.jmd });
// <div class="bar" style="--v:.7"><span></span></div>   (.bar--neural)   ring({ neural: true }) for Conroy scores
host.innerHTML = ui.skeleton('card', 2) + ui.skeleton('text', 3);       // kinds: text, title, card, circle
host.innerHTML = ui.marquee(data.MEDIA.capabilities, { band: true });   // Cinzel caps, gold diamonds, pauses on hover
```

### Sheets · toasts · focus
```js
const s = ui.openSheet({ title: 'Privacy', eyebrow: 'Conroy', body: '<p>…</p>' /* or a Node */,
  foot: '<button class="btn btn--gold btn--block" type="button" data-sheet-close>Got it</button>', size: 'md' /* sm|md|lg */ });
// s.body, s.foot, s.close(), await s.closed. role="dialog", aria-modal, focus trap, Esc / scrim / swipe-down, focus returns to the opener.
ui.toast('Copied', { tone: 'success' });     // tones: default | success | neural | warn ; { action: { label, onClick } }
ui.announce('3 results');                    // screen readers only
ui.setShell({ fab: false, toastLift: 96 });  // your own bottom bar is up: hide the floating mic, lift toasts above it (px or CSS length)
ui.setShell({ fab: true, toastLift: 0 });    // back to normal (the router also resets both on every route change)
const release = ui.trapFocus(panelEl);       // for your own overlays (e.g. the Library viewer); call release() on close
```
Your own full-screen overlay (Library viewer): `position: fixed; inset: 0; z-index: var(--z-sheet)`, set `inert` on
`#app`, `#tabbar`, `#fab-mic` while open, Esc closes, focus returns to the opener.

---

## 6. Files that really download (`js/downloads.js`)

```js
import { save, makePDF, makeZip, csv, vcard, qrSVG, qrPNG, canvasToBlob, fetchBlob, loadJsPDF, loadJSZip, loadQR, slug } from '../downloads.js';
await save({ filename: 'caption.txt', mime: 'text/plain', data: 'Silk Press Sunday is here…' });  // → { ok, method, where, cancelled? }
```
- **PDF**: `makePDF({ eyebrow, title, subtitle, meta: [...], blocks: [...], footer, sample: true, format: 'a4'|'letter' })` →
  Blob, branded (emblem header, MEET CONROY, "Sample data" footer, page numbers). Blocks: `{h}`, `{p}`, `{list:[]}`,
  `{ol:[]}`, `{kv:[[k,v]], strong:true}`, `{table:{head, rows, align, widths}}`, `{rank, title, body, items}`
  (bottlenecks), `{note}`, `{space}`, `{image: dataURL, w, h}`. Need full control? `const jsPDF = await loadJsPDF()`.
- **ZIP**: `makeZip([{ name: 'notes/sunday.md', data: '…' }, { name: 'images/promo.png', url: 'assets/img/promo-silk-press.png' }], { onProgress })`.
- **CSV**: `csv(rowsOfObjects)` or `csv(rowsOfArrays, headers)` (UTF-8 BOM, CRLF, quoting). **vCard**: `vcard({ name, org,
  title, tel, whatsapp, email, url, address, note })`. **QR**: `await qrSVG(text, { ecc, margin, dark, light, size })` →
  SVG string; `await qrPNG(text, { size: 1024 })` → Blob. **Canvas art**: `await canvasToBlob(canvas, 'image/png')`.
- Vendor libraries load lazily, once (`vendor/jspdf.umd.min.js`, `jszip.min.js`, `qrcode.js`). Never add a CDN.
- MP4/PNG samples: pass their `url` to the Download sheet (original quality file).

---

## 7. The Conroy mark (`<conroy-mark>`, `js/orb.js`)

```html
<conroy-mark size="180" state="idle"></conroy-mark>        <!-- the real emblem + neural light canvas -->
<conroy-mark size="44" static></conroy-mark>               <!-- no canvas: lists, tiny places -->
<conroy-mark size="120" label="Conroy is thinking"></conroy-mark>   <!-- label → role="img"; otherwise aria-hidden -->
```
```js
const mark = root.querySelector('conroy-mark');
mark.state = 'listening';   // idle | listening | thinking | speaking | success
mark.speak(0.7);            // while speaking: feed a level 0..1 per frame (optional; it animates by itself)
mark.success();             // gold glint sweeps across the C once, then back to the previous state
// or: import { createMark } from '../orb.js'; createMark({ size: 160, state: 'thinking' })
```
Used in the Home hero, the chat header, the Ask bar, the floating mic and the sidebar. Sizes: 44–64 small, 120–220
hero (on phones keep ≤ 200). One shared rAF loop; paused off-screen and when the tab is hidden; a static emblem under
reduced motion. Never a cartoon, never emoji. Its canvas is 140% of the size, so leave ~20% room around it.

---

## 8. Data (`js/data.js`) — sample only, Jamaica time

`DEMO` (one editable block, every item is **sample** for the demo salon):
`business {name, owner, type, tagline, area, address, phone, whatsapp, email, website}` · `hours {sun..sat: [['10:00','16:00']]}`
· `services [{id, name, price, mins, note}]` · `clients [{id, name, phone, last, service, visits, note}]` ·
`invoices [{id, client, issued, due, status: sent|paid|overdue|quote, items:[{desc, qty, price}]}]` ·
`target {goal, sofar, bookings}` · `bottlenecks {week, items:[{rank, title, impact, evidence[], fix}]}` ·
`health {score, ran, sections[{id,name,score}], findings[{tone: good|fix, title, detail}]}` ·
`library [{id, type: image|video|document|note|chat, title, made, format, src?, bytes?, mime?, thumb?{w480,w960,jpg}, poster?, make?}]`
(`make` is a key like `'invoice:INV-0042'`, `'report:bottlenecks'`, `'card:png'`, `'clients:csv'`, `'note:n1'`, `'chat:seed'` —
the Library builds those files with the generators) · `posts [{id, date, time, platform, media, status, caption}]` ·
`notes [{id, title, made, hasAudio:false, duration, transcript, summary[], backup}]` ·
`purchases [{id, title, seller, kind, priceUSD, status: confirmed|waiting, bought, cover?, format, make?}]` ·
`downloadLimits` · `chat [{from: tasha|conroy, text, draft?}]` · `account {name, email, plan:'[PLAN NAME]', usage:'[x of y left]', since}`.
Also `MISSING` (open owner questions) and `MEDIA` (brand paths, `capabilities` words for the marquee).

Helpers: `jaToday()`, `jaParts()`, `greeting()` → `{part, word}` ("Mornin'"/"Afternoon"/"Evenin'"), `eyebrowDate()`
("WEDNESDAY · 2 DECEMBER"), `fmtDate(iso, opts)`, `relDay(iso)`, `addDays`, `daysAgo`, `daysAhead`, `mondayOf`,
`weekDays()`, `daysBetween`, `fmtTime('14:00')` → "2pm", `openNow(hours)` → `{open, label}`, `DAY_NAMES`, `DAY_ORDER`,
`jmd(4500)` → "J$4,500", `usd(9)` → "US$9", `money(n, cur)`, `lineTotal`, `invoiceTotal`, `findInvoice`,
`findLibrary`, `findService`. Dates are `'YYYY-MM-DD'` strings in America/Jamaica.

**Never invent facts.** No plan prices, usage numbers, reviews, user counts or stats. Anything open is a visible
`[Owner to fill in: …]`. Never change the 8% seller fee or the US$9 minimum. Show sample things with a **Sample** label.
Need more demo rows? Derive them in your view from `DEMO`, and request a data change (§0).

---

## 9. Motion

- **One orchestrated moment per screen** (stagger ≤ 5 items, 40 ms apart). Scroll reveals: add `data-reveal` to an
  element (fade-rise when it scrolls in); put `data-stagger` on a parent so its children get `--i` (0..5) for the delay.
- First open of a session: the launch wipes up and the app forms in. Hook your hero into it: `data-launch="hero"` on
  the hero media wrapper (settles from 1.08 scale) and `data-launch="stagger"` on a parent whose children should
  stagger in. Start your own entrance after `await ctx.launch`.
- Press: `.btn`, `.chip`, `.card--interactive`, `.list-row`, `[data-press]` scale to .97 with a light haptic on the gold
  button (global). View changes use the View Transitions API (fade-and-rise fallback). Sheets use the spring.
- Easing: `var(--ease)`, `var(--spring)`; durations `--fast .2s`, `--med .45s`, `--slow .9s`.
- **`prefers-reduced-motion`**: base.css collapses CSS animations/transitions to their end state. In JS check
  `ctx.reduceMotion` and skip rAF loops, parallax, tilt, count-ups (use `ui.countUp`, it handles it), autoplay.
- Canvas/rAF: pause when off-screen (IntersectionObserver) and when `document.hidden`; clean up in `onCleanup`.

---

## 10. Accessibility (non-negotiable)

One `h1` per view · landmarks are the shell's (use `<section aria-labelledby>`/`<h2>` inside) · real `<button>`,
`<a href>`, `<input>` + `<label>` · `aria-label` on icon-only buttons, `aria-hidden="true"` on decorative SVG (icon()
does it) · `aria-pressed` / `aria-checked` / `aria-selected` / `aria-expanded` kept in sync · targets ≥ 44 px ·
visible focus is global (gold ring), never remove it · AA contrast with tokens (re-check any new pair) · `alt` on
every `<img>` (empty `alt=""` when decorative) · live results/counts in an `aria-live="polite"` element or
`ui.announce()` · Download states are announced for you · text must survive 200% zoom (no fixed heights on text boxes).

## 11. Storage

`ui.store.get('key', fallback)` / `.set('key', value)` / `.remove()` (localStorage, JSON, keys auto-prefixed `mc-`,
never throws) and `ui.session` (sessionStorage). Taken: `mc-theme`, `mc-welcomed`, `mc-launch-seen`. Prefix yours with
your view id: `ui.store.set('conroy-draft', text)`.

## 12. Copy

Conroy's voice: a warm, sharp best friend. Short sentences, plain words. Light Jamaican warmth only in Conroy's own lines
("Mornin'", "Yuh good?"), never forced. Buttons are verbs (Download PDF · Make another · Send to Auto Post · Ask Conroy ·
Save to this device). Money `J$4,500` / `US$9`, tabular numerals (`.tnum`). Times in America/Jamaica.

## 13. Check your work

```bash
node tools/shot.js <route>                 # 375 + 1440 full-page shots → qa/shots/<route>-<w>.png, prints console errors
node tools/shot.js <route> 375,768,1440    # more widths;  --day for Day theme;  --viewport for the first screen only
node tools/shot.js docs/kit.html           # the component kit
```
**Read your PNGs** and fix anything cramped, overlapping, clipped, low-contrast, empty or plain. The console must be
clean. Test every Download you add actually produces a non-empty file. Then hand back: files changed (only your two),
screenshots, and any Shared change requests.
