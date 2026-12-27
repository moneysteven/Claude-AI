# Meet Conroy · VIEW CONTRACT (read before you build a screen)

The governing spec is `MASTER_PROMPT_APP.md` (it wins). This file is how a screen plugs into the shared foundation.
See every component live at **`docs/kit.html`** (serve the folder, open `/docs/kit.html`), and look at your own
screen with **`node tools/shot.js <route>`**.

---

## 0. The one rule: you edit only your own files

> **Round 2:** who owns which files is in **§14.9**. Read all of §14 before you start: the new shared modules,
> the starter-state rule, the colour circle, languages, speed and the word rule.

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
| `store` | Storefront | Library | Library | – | Whop seller side (CHANGES §7). Sidebar: More › Storefront. |
| `money` | Money | Tools | Tools (`?from=` none) | – | CHANGES-2026-12-16 (§16). Payments by Whop: `#money?tab=paid\|locked\|more`. Sidebar: More › Money (above Storefront). `invoice` lists `backFrom: ['money']`: `#invoice?…&from=money` puts "Money" on Back. |
| `crm` | CRM & Accounting | Tools | Tools | – | Round 3 (CHANGES-2026-12-12 §R3.4). Sidebar: More › CRM & Accounting; a wide tile in Tools. A CRM-only business (`kind: 'crm'`) opens on it. `#crm?tab=deals` picks a tab. |

`#welcome?add=1` opens Welcome to add another business (the route stays `welcome`; read `ctx.params.get('add')`).
`#welcome?account=new` opens Welcome to open another account under another email (round 3, §15.4).
`#conroy?ask=<text>&send=1` opens Conroy and asks at once (the router splits on the first `?` before decoding, so an
encoded `?` or `&` inside the question stays in it).

**Never** use these hash names anywhere (links, ids you navigate to): `settings`, `sidebar`, `customize`, `upgrade`,
`downloads`, `comment-*`. Unknown hashes fall back to `#home` (`#crm` for a CRM-only business). Query params are fine: `#invoice?id=INV-0042`,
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
      <h1 class="display"><span class="mask"><span>${data.greeting().word.toUpperCase()}, <span translate="no">${esc((ctx.biz.owner || ctx.biz.name).toUpperCase())}</span>.</span></span><span class="mask"><span class="gold">LET'S GET PAID.</span></span></h1>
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
| `launch` | Promise: resolves when the cinematic launch is over and the person is past the lock screen (at once if there was neither). Start your one orchestrated moment after it, and anything a deep link opens (a sheet, the viewer, listening): never behind the lock. |
| `toast`, `openSheet`, `openDownloadSheet`, `store`, `setTheme`, `getTheme` | shortcuts |
| `business`, `biz` | round 2: `js/business.js` (the module) and the ACTIVE business profile (§14.2). Read `ctx.biz`, never `DEMO.business`, for names. |
| `t(str, named)`, `lang` | round 2: translate a string you build in code (toasts, aria text) · the language code in use (§14.4) |

Rules: **exactly one `<h1>` per view.** Build your DOM with template strings and `esc()` any data you insert.
Long work → the Thinking Brain (§17, `js/thinking.js`) with plain words, over skeletons where the layout is known
(`ui.skeleton('card', 2)`), never a blank spinner. Clean up everything you start.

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
- **"Powered by StevenScaleSolutions.com" (27 December 2026, the owner; `js/powered.js`, docs/CHANGES-2026-12-27.md).**
  The router puts one `<div class="powered" data-powered>` at the very end of your `root` after `mount()` and keeps it
  last if you re-render (`root.innerHTML = …` is fine). Do not add your own, do not style it, do not put anything under
  it. If the end of your screen is not the end of `root` (a composer or a pinned bar after your content), put
  `<div data-powered-slot></div>` where the line belongs and it goes there instead (Conroy: above the composer;
  Welcome: above Back / Continue while they are pinned, after them otherwise). Every lock gets one from `js/lock.js`.
  It is one small 12 px line (the owner, 27 December 2026: "a little smaller"): about 24 px above it and 8 px below, about
  50 px of the page in all (its 44 px tap height is hidden padding). If your slot puts something tappable closer than
  13 px above or below the line, move that hidden padding to the free side (Conroy, Welcome's pinned bar and the locks
  do: `css/views/conroy.css`, `css/views/welcome.css`, `css/components.css`), so all 44 px reach the link; keyboard focus
  rings the name only. Never on documents, PDFs, e-books, emails or shared cards. Checks: `node tools/qa.js --r2=footer`.
  **Not on the seller's shop** (the owner's answer of 27 December 2026: "No leave it out of the sellers shop page"): the
  router leaves it off the routes in `NO_POWERED` (`js/powered.js`, today only `store`; ask `showsPowered(route)`), so the
  Storefront screen has no line, and nothing on it (the checkout page preview included) says "Made with Meet Conroy"
  either. The shop page buyers see carries no app line of any kind; "Payments by Whop" and the seller's own words stay.
  Do not add a route to `NO_POWERED` without the owner's word. tools/qa-footer.js F8 checks it.
- **Documents carry "Created by MeetConroy.si" (27 December 2026, the owner; `js/credit.js`).** Every business document
  or file the app makes for the person (invoices, quotes, receipts, the health check, the CRM's reports, Run my business,
  the Monday report, the Daily Target, chat and notes copies, Conroy's Brain, the QR sign PDF) carries ONE small credit,
  "Created by MeetConroy.si", the name never translated (`t('Created by {site}', { site: CREDIT_SITE })`) and, in a PDF, a
  link to https://meetconroy.si. `makePDF` adds it to every footer for you (§6); a plain-text or Markdown copy writes
  `creditText('en')` on its last line (or `creditText()` when its other words are in the app's language: the receipt
  as text, `receiptText`, ends with it; the share sheet that sends the receipt's own file leaves it off the words, so the
  customer sees it once); a PDF you draw yourself calls `pdfCredit(doc, creditText(), x, y, { align })` (the QR sign does,
  in the app's language like its other words; an Arabic line on a page that is not mirrored is laid right to left), and a
  line that may not fit goes through `creditLines(doc, line, maxW, { bold })` first; a picture fits its line with
  `fitCredit(own, creditText(), measure, max)`. The credit is never split across lines or cut: only the business's own
  words around it are. Never on what a seller sells or publishes under their business name (promo pictures, clips,
  captions, e-books, the shop page and the Storefront's QR sign for a product (`pdf: { credit: false }`), the builder's
  websites and apps, the business card: plan v2 item 140) and never on data files (CSV, JSON, ZIP, vCard). Never
  "Powered by" on a document. Checks: `node tools/qa.js --r2=credit` (tools/qa-credit.js).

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
  filter grid select heart logout gear scissors wave layers money store org (+ later additions; `org` = the CRM's org
  chart, round 3). "Send on WhatsApp" = `message-share` + words.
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
- The sheet already says, once: **Original quality · Included · doesn't use your plan · Works offline for things saved
  on this phone.** Don't repeat it. Under a big result-screen Download you may add the trust line:
  `<p class="trust">${icon('shield')}<span>Original quality · No watermark · Doesn't use your plan</span></p>`
  (tools: "Made on your phone · Works offline"; a plan or the taste plan card: "Created by MeetConroy.si", the same
  credit as every document, §3; the "Made with Meet Conroy" line is gone, the owner, 27 December 2026). Never the word
  "free" (§14).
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
  Blob, branded (emblem header, MEET CONROY, "Sample data" footer, page numbers). Every page's footer carries the credit
  "Created by MeetConroy.si" (in the app's language, the name a link to https://meetconroy.si; `js/credit.js`, §3): with
  no `footer` it is the credit alone, a `footer` without the name gets " · " and the credit after it ("tashasbeauty.com ·
  Created by MeetConroy.si"), and a `footer` that already holds the name keeps its own sentence (the CRM's "Created by
  MeetConroy.si from the records in your CRM. …"). A footer too long for one line takes two (the credit whole, a break at
  a " · " first, the business's own part cut short with "…" only past two lines). `credit: false` leaves it off, only for
  something a seller sells or publishes under their business name. Blocks: `{h}`, `{p}`, `{list:[]}`,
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
`[Owner to fill in: …]`. The seller fee (3%, `WHOP.feePct`, the owner's since 17 December 2026; it was 8%), Whop's
processing fee (`WHOP.processingFee`, "2.7% + US$0.30", set by Whop) and the US$9 minimum are the owner's: only the owner
changes them, in `js/data.js` `WHOP`. Work every fee amount out from `WHOP.feePct` (`money.feeSplit`), never type one. Show
sample things with a **Sample** label.
Need more demo rows? Derive them in your view from `DEMO`, and request a data change (§0).

---

## 9. Motion

- **One orchestrated moment per screen** (stagger ≤ 5 items, 40 ms apart). Scroll reveals: add `data-reveal` to an
  element (fade-rise when it scrolls in); put `data-stagger` on a parent so its children get `--i` (0..5) for the delay.
- First open of a session: the launch wipes up and the app forms in. Hook your hero into it: `data-launch="hero"` on
  the hero media wrapper (settles from 1.08 scale) and `data-launch="stagger"` on a parent whose children should
  stagger in. Start your own entrance after `await ctx.launch`.
- Press: `.btn`, `.chip`, `.card--interactive`, `.list-row`, `[data-press]` scale to .97 with a light haptic on the gold
  button (global). View changes are a 160 ms cross-fade (the old screen fades out as an inert ghost). Sheets use the spring.
- Easing: `var(--ease)`, `var(--spring)`; durations `--fast .2s`, `--med .45s`, `--slow .9s`. Reveals are 320–420 ms with a
  30 ms stagger, and anything above the fold starts on the first frame (round 2 speed rules: §14.7).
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
never throws) and `ui.session` (sessionStorage). Taken: `mc-theme`, `mc-welcomed`, `mc-launch-seen`, and in round 2
`mc-ground`, `mc-lang`, `mc-businesses`, `mc-made` (+ IndexedDB `meet-conroy`), `mc-unlock`, session `mc-unlocked`,
and for the app PIN (CHANGES 0.11) `mc-pin` (a hash, never the PIN; never in "Download all my data"), session
`mc-pin-open` + `mc-pin-bg`. Round 3 (§15): `mc-country`, `mc-accounts`, `mc-crm-<businessId>`, `mc-crm-tab`,
session `mc-crm-viewas-<businessId>`, `mc-advice-register-<businessId>`, `mc-advice-income-<businessId>`, and Welcome's
drafts `mc-welcome-draft` / `mc-welcome-add-draft` / `mc-welcome-acct-draft`. A password for CRM accounts
(CHANGES-2026-12-13.md, §14.8c): `mc-pw` (per account: a PBKDF2 hash, never the password; never in "Download all my
data"; not per business, so removing a business never touches it), session `mc-pw-open` + `mc-pw-bg`. None of them holds
a tax login, a PIN, a password or a code.
Money (CHANGES-2026-12-16, §16): `mc-money-links-<businessId>`, `mc-money-sample-<businessId>` (sample states only:
refunded sale ids, frozen yes or no, promo codes, stopped links), `mc-whop-ok-<businessId>` (`{ notice, agreed, at }`),
receipts inside `mc-invoices-<businessId>`, and the receipt draft `mc-receipt-draft-<businessId>`. Never stored: whether
Money is unlocked, any balance, payout, card or transaction figure, any card number.
Prefix yours with your view id: `ui.store.set('conroy-draft', text)`. Anything that belongs to one business is stored
per business: `ui.store.set(`invoice-draft-${ctx.biz.id}`, …)`.

## 12. Copy

Conroy's voice: a warm, sharp best friend. Short sentences, plain words. Light Jamaican warmth only in Conroy's own lines
("Mornin'", "Yuh good?"), never forced. Buttons are verbs (Download PDF · Make another · Send to Auto Post · Ask Conroy ·
Save to this device). Money `J$4,500` / `US$9`, tabular numerals (`.tnum`). Times in America/Jamaica.

**Typing (the owner, 17 December 2026).** Nothing under a box a person writes in counts, measures or fills up while they
type: no word count, no progress line, no "characters left" (a line under the Welcome box made people feel there was a
limit). A box where they write freely (Welcome's three "tell me" boxes and "Anything else", Account › Edit details,
Smart Notes, Conroy's message box, Home's "Anything else", CRM notes, Conroy's Brain "What should I remember?" and "What I
remember", Create's "What should I make…", a Storefront product's description, an invoice's "Note to your client") has no
`maxlength`, and nothing cuts what they wrote when it is saved. A hint above the box may invite more ("Say as much as you
like. There's no limit."). Short fields (names, titles, phone numbers, emails, links) keep sensible limits.
The only free-writing boxes with a limit, each for a reason outside the app: QR Codes › Text (600, as much as a QR code
holds; at the limit, and only then, it says "That's as much as a QR code can hold."), QR Codes › First message (300) and
Email message (400) for the same reason, Auto Post's caption (2,200, Instagram's limit), Money's dispute "What happened, in
your own words" (2,000, the 16 December plan), a refund's reason (200) and an invoice's "How clients pay you" (240: bank
details for the "How to pay" box on every invoice, not a story). None of them shows a running count.

## 13. Check your work

```bash
node tools/shot.js <route>                 # 375 + 1440 full-page shots → qa/shots/<route>-<w>.png, prints console errors
node tools/shot.js <route> 375,768,1440    # more widths;  --day for Day theme;  --viewport for the first screen only
node tools/shot.js docs/kit.html           # the component kit
node tools/shot.js home 375 --biz=starting # a realistic non-sample business: --biz=running|starting|exploring
node tools/shot.js home 375 --lang=ar      # a language (ar = right to left);  --ground=190,.8 a ground colour;  --theme=day
node tools/qa.js --only=<route>            # the full QA for your route (lists your "free" to-dos; --strict counts them)
node tools/navbench.js --width=375         # tab-to-tab speed (median ms)
```
**Read your PNGs** and fix anything cramped, overlapping, clipped, low-contrast, empty or plain. The console must be
clean. Test every Download you add actually produces a non-empty file. Then hand back: files changed (only your two),
screenshots, and any Shared change requests.

---

## 14. Round 2 shared modules (CHANGES-2026-12-03.md)

Everything here is built, wired into the shell and frozen for builders. `docs/kit.html` shows the colour circle,
language sheet, business switcher, Studio style sheet and the unlock check live. Import from your view with
`../<module>.js`. Three rules come first, for every builder:

- **The word rule (0.1).** Never write the word "free" (nor "for free", "free of charge", "no cost", "at no cost",
  "no extra cost") in anything a person sees or hears: text, aria-labels, toasts, file contents, PDFs. Say what it is:
  "Included", "doesn't use your plan", "yours to keep". `node tools/qa.js` lists every one it finds in your screen.
- **No artificial waits (0.2).** Never put a `wait()` / `setTimeout` in front of something the person asked for
  (a save, a download, a reply, a step). Show progress while real work runs; never invent work to show.
- **`translate="no"` (0.3)** on what must never be translated: what the person typed, the business name, people's
  names, brand and product names (Meet Conroy, Whop, WhatsApp, Instagram…), file names, hex codes, codes like INV-0042.

### 14.1 The active business: `js/business.js` (CHANGES 0.6) — `ctx.business`, `ctx.biz`

```js
ctx.biz                          // the ACTIVE profile (never null). Read names from here, never from DEMO.business
ctx.business.isSample(ctx.biz)   // true only for the built-in sample salon (all of DEMO belongs to it)
ctx.business.list() · get(id) · active() · activeId() · setActive(id)
const p = ctx.business.add({ name, stage, does, industry, about, owner, area, ai, colors })   // → stored profile, becomes active
ctx.business.update(p.id, { colors: { brand: '#0F6B5E' } })        // deep-merges ai / colors / contact (the sample too)
const undo = ctx.business.remove(p.id);  …  undo();                  // put Undo in your toast
ctx.business.restoreSample({ activate: true })
ctx.business.openBusinessSwitcher()                                  // the shell's sheet (Add another business → #welcome?add=1); async:
                                                                     // with more than one account it groups businesses under each account
ctx.business.STAGES · stageLabel(stage, short) · monogram(name) · BLANK · onChange(fn) → off
ctx.business.hasOwnName(ctx.biz)  // true when the person typed the name: only then greet the business by name
ctx.business.nameSource(ctx.biz)  // 'owner' | 'idea' (a working name from their idea, "Candle business") | 'default' ("My new business")
document.addEventListener('mc:business', e => e.detail, { signal: ctx.signal })   // { type, id, active, previous, activeChanged }
```

Profile: `{ id, name, nameFrom, stage: 'running'|'starting'|'exploring', does, industry, about, owner?, area?, currency,
ai: { summary, focus[], firstSteps[], matches: [{ name, why, firstStep }] }, colors: { brand }, contact: {}, createdAt,
sample? }`. With every business removed, `active()` is `BLANK` (`blank: true`, name "Your business").
A name the business did not get from the person (`nameFrom` 'idea' or 'default') is never a greeting: Home says
"MORNIN’." and "Let’s get your candle business off the ground.", never "MORNIN’, MY NEW BUSINESS."
The Daily Target PDF has one builder for Home and Tools: `dailyTargetPDF(biz, { goal, sofar }?)` and
`dailyTargetFilename(biz)` in `js/views/home.js` (like `mondayReportPDF`).

**Starter-state rule (CHANGES §8).** Every main screen reads `ctx.biz`. When `!ctx.business.isSample(ctx.biz)` show
the starter state for THAT business (its name, its `ai.summary` / `focus` / `firstSteps` / `matches`, empty lists with
one clear first action) and never the salon's sample numbers, clients, files or chats. Sample data stays labelled
sample. Home's starter greeting says **"I'm here for you."** Test with `node tools/shot.js <route> 375 --biz=starting`
(also `running`, `exploring`).

**Switching re-mounts your screen.** When the active business changes, the router mounts the current view again with
the new `ctx.biz` (Back history and scroll are kept). A view that handles the switch itself exports
`meta = { remountOnBusiness: false }` (Welcome and Account do) and listens to `mc:business`. Store anything per
business: `ui.store.set(`quote-draft-${ctx.biz.id}`, …)`.

### 14.2 What the person made: `js/made.js`

```js
import { addMade, listMade, getMadeBlob, removeMade, thumbFrom } from '../made.js';
const rec = await addMade({ businessId: ctx.biz.id, kind: 'image', title: 'Opening day promo', ext: 'png',
                            mime: 'image/png', thumb: await thumbFrom(canvas) }, blob);
listMade(ctx.biz.id)       // → [{ id, businessId, kind, title, ext, mime, thumb, bytes, createdAt, stored }] newest first (sync)
await getMadeBlob(rec.id)  // → Blob | null   e.g. Download sheet: formats: [{ id: 'png', label: 'PNG', ext: 'png', make: () => getMadeBlob(rec.id) }]
await removeMade(rec.id)
document.addEventListener('mc:made', e => e.detail, { signal: ctx.signal })   // { type: 'add'|'remove', id, businessId }
```

`kind`: `image | video | 3d | clip | doc | note | caption | card | qr`. Thumbnails: `thumbFrom(canvas | img | blob |
url, { size: 240 })` → a small JPEG data URL. Create, Tools, QR, Card, Invoice and Notes call `addMade` for every
file a person makes; Library shows `listMade(ctx.biz.id)` ("Made on this device") above or instead of the sample items.

### 14.3 The ground: `js/ground.js` (CHANGES 0.4)

The person picks the app's background colour. Only the ground changes (`--ink --char --char-2 --char-3`, glass and
scrim): gold, text and the neural colours stay, and AA holds for every hue × richness (proved by
`contrastReport()`, run by `tools/qa.js`: 22,176 pairs, worst 4.59:1). It is applied before first paint (no flash).

```js
import { getGround, setGround, resetGround, applyGround, groundHex, groundColors, isCustom } from '../ground.js';
getGround()                              // → { h: 0..359, c: 0..1 } (c 0 = the logo black)
setGround({ h, c }, { persist: false })  // preview while the finger moves;  setGround({ h, c }) saves;  resetGround()
document.addEventListener('mc:ground', e => e.detail)   // { h, c, hex }
```

Never hard-code `#0C0D13` / `#F7F5F0` for page or surface colours in view CSS: use `var(--ink)`, `var(--char)`,
`var(--char-2)`, `var(--char-3)` so the ground reaches your screen.

### 14.4 The colour circle: `js/color-wheel.js` (CHANGES 0.5) — the ONE way to pick a colour

Never a grid of swatches, never `<input type="color">`.

```js
import { colorWheel, wheelColor } from '../color-wheel.js';
const cw = colorWheel({
  label: 'Brand colour',                 // shown and spoken: "Brand colour, Rich teal"
  mode: 'any',                           // 'ground' (app background) | 'ink' (dark: QR, text) | 'paper' (light) | 'any' (+ lightness)
  value: ctx.biz.colors.brand,           // ground: { h, c }; others: '#RRGGBB'
  onInput: hex => preview(hex),          // every frame while the finger / thumb moves
  onChange: (hex, d) => ctx.business.update(ctx.biz.id, { colors: { brand: hex } }),   // chosen
  constrain: hex => ensureContrast(hex, '#FFFFFF', 4.5),  // optional (import { ensureContrast } from '../color.js')
  resetTo: '#E2B85E',                    // optional
  compact: false,                        // true: the 52 px swatch only (label kept for screen readers)
});
host.append(cw);   // cw.value → hex · cw.detail → { hex, h, c, l, name, mode } · cw.setValue(v) · cw.open() · cw.close() · cw.destroy()
ctx.onCleanup(() => cw.destroy());
wheelColor('any')  // a tasteful random pick ("Surprise me")
```

Tap: a popover (wheel, Lightness for `any`, Hex, Reset, Done; arrow keys change hue / richness, Enter or Esc closes,
focus returns). Press, hold and move: the wheel blooms under the finger with a live preview and the colour's name;
lift to choose. Where: Account › Appearance (`ground`, preview with `setGround(…, { persist: false })` on input, save
on change), Create brand colour (`any`), invoice accent (`any`), QR ink (`ink`) and background (`paper`), card colours,
Storefront accent. Colour helpers: `js/color.js` (`colorName`, `ensureContrast`, `textOn`, `contrast`, `mix`,
`hexToOklch`, `oklchToHex`, `COLOR_NAMES`).

### 14.5 Languages: `js/i18n.js` (CHANGES 0.3)

```js
import { LANGS, getLang, setLang, t, openLanguageSheet, langInfo, isRTL } from '../i18n.js';
await openLanguageSheet({ eyebrow: 'Step 1 of 3' })    // the searchable sheet (20 languages, native names) → code | null
await setLang('es')                                    // persists, sets <html lang dir>, translates, fires 'mc:lang'
t('Switched to {name}', { name: ctx.biz.name })        // code-built text; named values are never translated
ctx.t, ctx.lang                                        // the same, on ctx
```

How it works: while a language other than English is on, the shell translates every text node and `aria-label`,
`placeholder`, `title`, `alt` on the page by exact match (trimmed; numbers, money, dates and hex become `{0}` `{1}`),
from `js/i18n/<code>.js`, and restores English when switched back. The strings come from
`node tools/extract_strings.js` → `content/strings.en.json` (it crawls every route with the sample and the starter
businesses, plus the shared sheets, and it also reads the source: literal `t('…')` calls, English sentences in
string literals, and whole static text nodes and `aria-label`/`placeholder`/`title`/`alt` values inside template
literals, so a sheet or empty state the crawl never opens is still covered). The crawl runs on a fixed clock (Thursday
3 December 2026, 10:30 in Jamaica) and does not read the colour circle's spoken colour (a listed colour name + its hex,
caught on some runs only), so the list is the same whatever day or hour it is made, and `--check` only fails when the
UI text really changed (it then lists what is new and what is gone). So, builders:

1. **Write UI strings as plain English in your markup.** No string tables, no keys. Keep a sentence in one element
   (a `<strong>` number inside is fine: numbers become placeholders).
2. **`translate="no"`** on names, the business name, typed text, file names, brand names, hex and codes (see top of §14).
   On an `<input>` / `<textarea>` it keeps the typed value as written, but the field's own placeholder, aria-label and
   title are still translated (they are UI text). A placeholder that is the person's data (their initials) goes inside
   a `translate="no"` wrapper (QR studio: `.qr-mono-keep`, `display: contents`).
3. A sentence with a name or other typed value inside it: build it with `t('Evenin’, {name}.', { name })`, never by
   concatenating, and put `translate="no"` on the element only if the whole element is the person's own text. To keep
   just the name as written inside the sentence: `ui.keepAsWritten(t('Everything you make for {name} lands here.',
   { name }), [name])` (escapes the rest). The t() call must have the literal string as its first argument (write
   `n > 1 ? t('{n} posts', …) : t('{n} post', …)`, not `t(n > 1 ? …)`), so `tools/extract_strings.js` collects it;
   `tr()` (create.js), `tKeep()` (my-data.js) and `withName()` (home, autopost) are collected too.
4. The language changes → your view is re-mounted (so `t()` text and `Intl` formats follow). A view holding on-screen
   state opts out with `meta.remountOnLang: false` and listens to `mc:lang` (Welcome does).
5. Right to left (Arabic): the shell mirrors. In your CSS use logical properties (`margin-inline-start`,
   `padding-inline`, `inset-inline-end`, `text-align: start`), and flip directional arrows with `[data-mirror]`
   (`scale: -1 1` in RTL). Check: `node tools/shot.js <route> 375 --lang=ar`.
6. Conroy answers in the picked language: `js/ai.js` adds it to every request for you.

Fonts fall back to the system's Arabic, Devanagari, Chinese, Japanese and Korean faces; Cinzel falls back to a serif.

### 14.6 AI and the Studio style: `js/ai.js` (0.7) + `js/house-style.js` (0.8)

```js
import { ask, available, lastError } from '../ai.js';
const text = await ask({ system: 'You are Conroy…', input: 'Write a caption for…', onText: s => (out.textContent = s), signal });
if (text == null) useLocalFallback(lastError().code);    // unavailable | not_granted | rate_limited | cancelled | timeout | bad_json | empty | error
const spec = await ask({ ...artDirectorPrompt(userText, ctx.biz, { aspect: '4:5' }) });   // json: true → { headline, subline, cta, palette[], layout, mood, imagePrompt }

import { imagePrompt, videoPrompt, model3DPrompt, clipPrompt, copyPrompt, artDirectorPrompt, localDesign, docStyle,
         palette, LAYOUTS, DESIGN_SCHEMA, STUDIO_PROMPT, openStudioStyleSheet } from '../house-style.js';
imagePrompt(text, biz, { aspect: '4:5', text: 'SUNDAY SPECIAL', purpose: 'promo' })  // → { prompt, negative, aspect }
videoPrompt(text, biz, { aspect: '9:16', seconds: 8 })   // → { prompt, negative, aspect, seconds }
model3DPrompt(text, biz, { style: 'realistic' })          // → { prompt, negative }
clipPrompt(text, biz, { seconds: 20, aspect: '9:16' })    // → { prompt, negative }
copyPrompt(task, biz, { kind: 'caption'|'post'|'message'|'product'|'reminder'|'bio', platform, tone })  // → { system, input } for ask()
localDesign(text, biz, { aspect })                         // the same shape as an art-director answer, made locally (the fallback)
docStyle(biz)   // → { name, colors{brand,onBrand,brandDeep,brandSoft,brandLight,ink,muted,line,paper,gold,goldText,accentText},
                //     type{family,display,css,cssDisplay,pt{…},px{…},weight,lineHeight,tracking}, space{mm{…},px{…}}, radius, stage }
palette(biz)    // → { brand, deep, light, gold, accent, onBrand, list, names }
```

Rules: AI is never called on load, only when a person asks (`available()` too). Every AI moment has a good local
fallback and labels demo output as sample. The Studio style is applied silently to every generation; generating
screens show **"Studio style on · What's this?"** → `openStudioStyleSheet()`. Documents (PDF quotes, reports, cards,
QR exports) take their colours, type and spacing from `docStyle(ctx.biz)`. The prompt words live in
`content/house-style.md` (`node tools/build_house_style.js` regenerates the module).

### 14.7 Speed (CHANGES 0.2) — measured with `node tools/navbench.js`

The router prefetches every view module and stylesheet while the app is idle (after the first screen and the launch),
cross-fades screens in 160 ms, and reveals above-the-fold content on the first frame. Builders:
- `mount()` paints something real at once: build the first screen synchronously, then fill slow parts (skeleton →
  content). Never `await` a network call or a timer before the first paint.
- No `wait()` in front of a user action (see the top of §14). Fake progress only while real work runs.
- Heavy work (canvas, PDF fonts, big lists) after first paint: `requestIdleCallback` or `await ctx.launch`.
- Reveals: `data-reveal` (≤ 420 ms, 30 ms stagger). Don't add your own long entrance animations to above-the-fold content.
- Targets are `touch-action: manipulation` globally (no double-tap delay). Never set `touch-action: none` except on a
  drag surface.

### 14.8 Unlock and QR scanning: `js/unlock.js` (0.9) · `js/qr-loader.js`

```js
import { support, enable, disable, isEnabled, unlock, deviceLabel } from '../unlock.js';
const s = await support();   // → { available, label: 'Face ID'|'Touch ID'|'fingerprint or face unlock'|'Windows Hello'|'screen lock',
                             //     reason: null|'frame'|'insecure'|'unsupported'|'no-authenticator', message }
if (!s.available) note.textContent = s.message;      // in the claude.ai preview: "Works in the installed app on your phone."
const r = await enable();    // → { ok: true, label } | { ok: false, code: 'cancelled'|'frame'|'unsupported'|'exists'|'error', message }
isEnabled() · disable() · await unlock()            // unlock(): { ok } — the shell's lock screen uses it for you
document.addEventListener('mc:unlock', e => e.detail)  // { enabled, label? }

import { loadJsQR, scanQR } from '../qr-loader.js';  // jsQR (vendor/jsqr.min.js, Apache-2.0), loaded on first use
const text = await scanQR(canvas);                    // → the decoded text or null ("Hard to scan")
```

Offered at the end of Welcome and in Account › Security ("Unlock with Face ID", label from `support()`). When on, the
shell shows the lock once per app session, after the launch: "Welcome back", one gold "Unlock with …", "Use another
way" (an honest demo fallback). It never blocks the launch; Esc does not get past it. Tested by
`node tools/unlock_test.js` (Chromium virtual authenticator). `unlock.js` also exports `isUnlocked()`,
`markUnlocked()`, `enabledLabel()` and `APP_MESSAGE` for the lock screen.

### 14.8b The app PIN and the lock screen: `js/pin.js` + `js/lock.js` (CHANGES 0.11)

```js
import * as pin from '../pin.js';
pin.available()                     // false where the browser keeps nothing: the PIN can't be switched on (say so: pin.UNAVAILABLE_MESSAGE)
pin.isSet() · pin.state()           // → { available, on, fails, left, waitUntil, blocked, lockAfter, email, hasEmail }
pin.weak('123456')                  // → null | 'length' | 'same' | 'run'   ·   pin.weakMessage(code) → the words
await pin.set('582039', { email })  // → { ok } | { ok: false, code: 'weak'|'storage', message }   (6 digits, not 111111 / 123456 / 654321)
await pin.verify(p)                 // → { ok } | { ok: false, left, waitUntil, blocked }   5 wrong: 30 s · 10: 5 min · 15: 15 min · 20: only "Forgot PIN?"
await pin.change(current, next) · await pin.turnOff(current)
pin.LOCK_AFTER · pin.getLockAfter() · pin.setLockAfter(ms)          // 0 · 60 000 (default) · 300 000 · 900 000
pin.email() · pin.masked() → 's•••••@gmail.com' · pin.validEmail(e) · pin.accountEmail() · pin.setEmail(e) → true | false
await pin.sendCode({ previewLost }) → { ok, to, expiresAt, resendAt, previewCode }   // 15 minutes, single use, resend after 30 s, 5 wrong → a new code
                                    // (previewLost: the page reloaded and can't show the last email, so the preview sends a new code at once)
pin.resetPending()                  // → { sentAt, expiresAt, resendAt, tries, expired } of the code waiting to be used, or null
await pin.checkCode(code) → { ok } | { ok: false, code: 'wrong'|'expired'|'used'|'none'|'too-many', left }
await pin.setAfterReset(next)       // after a good code (this page, 15 minutes): the new PIN, wrong-try waits cleared
pin.clearTries()                    // a Face ID / fingerprint unlock clears the wrong-PIN count and any wait, like the right PIN (the lock does it)
pin.needsOwnEmail()                 // PIN on, but no reset email, or still the sample's demo address while the person has a business of their own
pin.needsLock() · pin.isOpen() · pin.markOpen() · pin.closeSession() · pin.watchBackground(onLock)   // the shell does this for you
document.addEventListener('mc:pin', e => e.detail)  // { on, what: 'set'|'changed'|'reset'|'off'|'fails'|'lockAfter'|'email'|'code' }

import { showLock, pinPad, pinChooser, openForgot, openPinOn, openPinOff, openPinChange, pinEmailField } from '../lock.js';
const pad = pinPad({ label: () => t('Create your app PIN') });   // six dots + 12 round keys; pad.onFull = v => …; pad.handleKey(e)
pinChooser(pad, { onStep, onDone: pin => … });                   // "Create your app PIN" → "Type it again" (weak PINs refused)
await openForgot()                                                // the email-code sheet (Preview inbox) → a new PIN → true
await openPinOn() · openPinOff() · openPinChange()               // the Account › Security sheets
isLocked() · afterWrong(pad, verifyResult)                       // is the lock up? · paint a wrong pin.verify() answer on a pad
```

The shell (`js/app.js`) calls `showLock({ launch })` at boot and again from `pin.watchBackground` when the app comes
back after "Lock after". One lock for three cases: PIN only, Face ID / fingerprint only (unchanged), both (the PIN pad
with the Face ID / fingerprint key bottom-left). The app behind it is inert and hidden (`html.is-locked`): every body
child but the lock, the launch and `#sheet-root` is held inert (and every open sheet but the lock's own "Forgot PIN?"),
including whatever is added while the lock is up (a viewer, a popover, a live region); focus that lands outside goes
back to the lock; Esc never gets past it. `ctx.launch` waits for the lock, so a deep link (`#conroy?past=1`,
`#library?item=…`, `#conroy?voice=1`) acts only once the person is in; after unlocking, focus goes back where it was,
else to the top open sheet, else the view's h1. "Lock after" fails closed (time running backwards locks); waits are
never longer than their own step and count down on the steady clock; wrong tries from two tabs are each counted
(`navigator.locks`). The keypad, dots and code boxes stay left to right in Arabic. A view never shows its own lock. Tested by `node tools/qa.js --r2=pin` (+ `unlock` for PIN + Face ID); `node tools/shot.js home --pin`
shoots the lock.

### 14.8c A password for CRM accounts: `js/password.js` + `js/lock.js` (CHANGES-2026-12-13.md "Password for CRM accounts")

```js
import * as password from '../password.js';
password.MIN (15) · password.MAX (128) · password.rules(pw, { names }) → { length, len, name, common, commonKind, problem, message, ok }
password.problem(pw, { names }) → null | 'too_short' | 'too_long' | 'contains_name' | 'common' · password.problemMessage(code, why?)
password.wanted(id?) · password.isSet(id?) · password.uses(id?) · password.namesFor(id?)   // default: the account in use
await password.prepare(pw, { names }) → { ok, rec } · password.store(prepared, { accountId, email }) · await password.set(pw, { accountId, email })
await password.verify(pw, { accountId }) → { ok } | { ok: false, left, waitUntil, blocked }   // the PIN's waits
await password.change(current, next, { accountId }) · password.state(id?) · password.getLockAfter / setLockAfter (default 5 minutes)
await password.sendCode({ accountId }) · password.resetPending(id?) · await password.checkCode(code, { accountId }) · await password.setAfterReset(next, { accountId })
password.needsLock(id?) · password.isOpen(id?) · password.markOpen(id?) · password.close(id?) · password.watchBackground(onLock)   // every open account
document.addEventListener('mc:password', e => e.detail)  // { on, what: 'set'|'changed'|'reset'|'fails'|'lockAfter'|'email'|'code', accountId }

import { passwordBox, lockKind, watchLock, openForgot, openPasswordCreate, openPasswordChange, confirmLock } from '../lock.js';
const box = passwordBox({ mode: 'new' | 'current', email, names: () => [company, name] });   // Show / Hide, Caps Lock, the checklist
box.check() → rules · box.tried() · box.say(text, tone) · box.busy(on) · box.hide() · box.refresh()    // wrap it in a <form>: Enter submits
lockKind() → 'password' | 'pin' | 'face' | null   ·   watchLock(onLock)   // the shell: back from the background, or another account
await openForgot({ kind: 'password', accountId }) · await openPasswordCreate() · await openPasswordChange()
await confirmLock({ accountId })   // the account's own lock again (before Face ID / fingerprint is switched on for it)
// js/unlock.js: the passkey is per account: isEnabled(id?) · isUnlocked(id?) · markUnlocked(id?) · enable({ accountId }) ·
// disable({ accountId }) · unlock({ accountId }) · deviceHasPasskey()
```

A CRM-only account (a business with `kind: 'crm'`, or an account opened as `kind: 'crm'`) uses a password typed on a
keyboard, never the PIN: 15–128 characters after NFC, not the company's or the person's name, not a common one (the
Conroy CRM web app's rules). The PIN belongs to the device; a password to one account; an account with both a CRM-only
and a normal business uses the password (the stronger lock) and hides its PIN controls. The lock asks for the account in
use: its password, else the PIN, else Face ID / fingerprint, else nothing; switching to another account asks for that
account's lock unless this app session opened it (`watchLock`). Welcome's CRM path ends on "Create your password" when
the account it goes into has none (first run, `?add=1`, `?account=new`). `?account=new` with an email that already has an
account here asks for that account's own lock before anything is added to it. A view never asks for a password itself,
and a view that exports or shows data reads the account in use only (`accounts.businessesOf()`, never
`business.list()` across accounts: "Download all my data" is per account). The locks offer "Use another account".
Tested by `node tools/qa.js --r2=password`.

### 14.9 Who owns what (round 2)

| builder | owns (edit only these) |
|---|---|
| welcome | `js/views/welcome.js`, `css/views/welcome.css` |
| account | `js/views/account.js`, `css/views/account.css`, `js/views/my-data.js`, `css/views/my-data.css` |
| tools | `js/views/tools.js`, `css/views/tools.css`, `js/views/qr.js`, `css/views/qr.css`, `js/views/card.js`, `css/views/card.css`, NEW `js/qr-art.js` |
| create | `js/views/create.js`, `css/views/create.css` |
| documents | `js/downloads.js` (keep every existing export and its signature), `js/views/invoice.js`, `css/views/invoice.css`, `js/views/health.js`, `css/views/health.css` |
| store | `js/views/store.js`, `css/views/store.css` (a stub is there), `js/views/purchases.js`, `css/views/purchases.css` |
| home | `js/views/home.js`, `css/views/home.css`, `js/views/autopost.js`, `css/views/autopost.css`, `js/views/notes.js`, `css/views/notes.css`, `js/views/brain.js`, `css/views/brain.css` (Conroy's Brain screen, CHANGES 10) |
| conroy | `js/views/conroy.js`, `css/views/conroy.css`, `js/views/library.js`, `css/views/library.css` |

**Frozen for builders (the lead's):** `index.html`, `js/app.js`, `js/ui.js`, `js/data.js`, `js/icons.js`, `js/orb.js`,
`js/launch.js`, `css/tokens.css`, `css/base.css`, `css/components.css`, `js/i18n.js`, `js/ground.js`, `js/color.js`,
`js/color-wheel.js`, `js/business.js`, `js/made.js`, `js/ai.js`, `js/house-style.js`, `content/house-style.md`,
`js/unlock.js`, `js/pin.js`, `js/lock.js`, `js/qr-loader.js`, `vendor/`, `tools/`, `sw.js`, `manifest.webmanifest`, `content/`. Need something
there? `// SHARED-REQUEST:` at the top of your file (§0). Views that import from another view (Welcome imports
`dialSVG` from home.js; Library imports from notes.js) must keep those exports working.

### 14.10 Found by the lead in your files (fix in round 2)

- **"free"** (0.1): account.js (Download section), conroy.js (chat TXT/PDF footer and the "It's yours to keep" line),
  create.js (Download facts + trust line), library.js (hero lede), my-data.js (pack footer, twice), tools.js + tools.css
  ("Free business tools", "ALL FREE.", "Free to use", "Free tool" sheet eyebrows, file comments), welcome.js
  (promise "Everything you make is yours").
- **Waits in front of actions** (0.2): autopost.js (typing effect `wait(12)` per 3 characters, `wait(1500)`),
  conroy.js (`wait(150–260)`, `wait(520)` before replies), create.js (`wait(380/620/400/420)` steps), my-data.js
  (`ui.wait(left)`, `ui.wait(260)`), purchases.js (`ui.wait(650)` beside the PDF). Show real progress instead.
- **Conroy (0.10):** the presence line reads "Here for you"; it must say **"I'm here for you"** (header and presence).
- **Starter states (§8):** every view still reads `DEMO.business` for names; switch to `ctx.biz` + the starter rule.
- **Shell pieces now shared:** the sidebar card and the phone top-bar chip show the active business and open the
  switcher; the Download sheet's row now reads "Included · doesn't use your plan".

### 14.x Owner follow-ups (added by the lead after the foundation): Conroy's Brain and keep-or-delete removal

Read `docs/CHANGES-2026-12-03.md` sections 9 and 10. Both shared pieces exist and are frozen for builders:

```js
import * as brain from '../brain.js';            // Conroy's Brain (CHANGES 10): what Conroy remembers per business
brain.TOPICS                                     // [{ id, title, hint, icon }] the titled sections, in order
brain.byTopic(ctx.biz.id)                        // [{ topic, title, icon, hint, items }] (only topics with memories)
brain.list(ctx.biz.id, { topic, q }) · brain.count(id) · brain.isOn() · brain.setOn(bool)
brain.remember({ businessId, topic, title, text, source: { kind: 'chat'|'onboarding'|'note'|'manual', label } })
brain.update(id, { title, text, topic, pinned }) · const undo = brain.forget(id) · brain.forgetBusiness(businessId)
brain.contextFor(ctx.biz.id, { query, thread })  // facts + recalled past messages, for an AI system prompt
brain.logMessage(ctx.biz.id, { role, text, thread }) · brain.conversations(id) · brain.messages(id, thread) · brain.recall(id, query) · brain.newThreadId()   // every conversation (CHANGES 10b)
await brain.learnFrom({ businessId, userText, conroyText, source })   // → saved records (AI, else the local reader)
brain.exportMarkdown(ctx.biz.id, ctx.biz.name)   // for TXT / MD / PDF downloads
document.addEventListener('mc:brain', e => e.detail)  // { type, id, businessId }

// "What Conroy is processing" (CHANGES 10c): record each real step, show it live when the brain is tapped
const g = brain.gather(ctx.biz.id, { query, thread })   // { facts, relevant, past, text } — text for the system prompt
const run = brain.startRun({ businessId: ctx.biz.id, kind: 'chat', label })
brain.step(run, { stage: 'read'|'recall'|'brain'|'think'|'write'|'learn', detail, items })   // brain.STAGES → label, icon
brain.endRun(run, { status: 'done'|'error'|'cancelled' })
brain.currentRun(ctx.biz.id) · brain.runs(ctx.biz.id, { max })   // the run in progress (or null) · newest first
document.addEventListener('mc:brain-activity', e => e.detail)    // { type: 'start'|'step'|'end'|'sync', runId, businessId }

// "Remove business" (CHANGES 9): never "Delete business"; ask keep everything / delete everything
const undo = ctx.business.remove(id, { keep: true });   // Keep everything → ctx.business.archived(), bringBack(id)
const undo2 = ctx.business.remove(id);                  // Delete everything → after the Undo window, the caller erases
                                                        // made items (made.js) and brain.forgetBusiness(id)
ctx.business.eraseArchived(id)                          // a kept business, erased for good (caller purges data too)
```

Ownership: the NEW Conroy's Brain screen `#brain` → home builder (`js/views/brain.js`, `css/views/brain.css`; the
route, sidebar link and a stub exist; Smart Notes shows only the owner's notes, no memories). Chat learning, the
"Saved to Conroy's Brain" chip and `contextFor` in the system prompt → conroy builder (`js/views/conroy.js`), plus the processing
steps and the "What I'm processing" sheet when the brain is tapped mid-answer (CHANGES 10c). The "Right now / Last thing
I processed" card on `#brain` → home builder.
Account's keep/delete sheet and Kept businesses → account builder. Welcome's onboarding memories → welcome builder.

---

## 15. Round 3 shared modules (CHANGES-2026-12-12.md)

Built, wired into the shell (`js/app.js` imports `js/accounts.js` at boot so the shell's business switcher keeps the
current account in step) and cached offline (`sw.js` SHELL). Import from a view with `../<module>.js`. The round 3
house rules on top of §14: every prompt follows `advice.RULES`; Conroy may state only the CRM and Judy Enterprise facts
(`CRM_FACT`, `ENTERPRISE_FACT`) and what `content/plans.json` says (decided by the owner on 23 December 2026:
`docs/design-2026-12-23/pricing-crm-enterprise.md`, built as `docs/design-2026-12-22/BUILD-BRIEF-preview-round5.md`
Part C), never the cloud computer or single sign-on as usable today; the seller fee (3%, the owner's since 17 December 2026) and the US$9
minimum change only when the owner says so; no tax login, PIN or
code is ever stored.

| builder | owns |
|---|---|
| brain | `js/country.js`, `js/advice.js`, `js/views/conroy.js` + `.css`, `js/views/home.js` + `.css`, Auto Post's prompt text |
| CRM | `js/crm.js`, `js/accounts.js`, `js/views/crm.js` + `.css`, `js/views/account.js` + `.css` |
| welcome | `js/views/welcome.js` + `.css` |
| colour + security | `js/color-wheel.js`, `js/color.js`, `js/ground.js`, `docs/SECURITY.md`, the CSP in `index.html` |

### 15.1 The country: `js/country.js` (§R3.2, §R3.3) — `[Owner to confirm the official links before launch]`

```js
import { COUNTRIES, getCountry, setCountry, countryName, countryInfo, openCountrySheet, onCountry, money } from '../country.js';
COUNTRIES                       // every ISO 3166-1 alpha-2 code (249), frozen
guessCountry()                  // the device time zone (America/Jamaica → 'JM'), then the language's region, else 'JM'
getCountry() · hasChosenCountry()   // the stored choice (localStorage 'mc-country'), else the guess · was it picked?
setCountry('TT')                // stores it; fires 'mc:country' { detail: { code } } on window and document → code | null
onCountry(code => …)            // → off()
countryName(code = getCountry(), lang = getLang())   // Intl.DisplayNames in the app language, English fallback
countryInfo(code = getCountry())  // { code, name, currency, salesTax, registry: { name, url } | null, tax: { name, url } | null,
                                  //   known, steps: [], note, salesTaxNote, noSalesTax }   (url: null when not sure; never invented;
                                  //   noSalesTax: true where there is no VAT / general sales tax, e.g. the Cayman Islands)
await openCountrySheet({ eyebrow, current = null, save = true })   // searchable sheet (local name, English name or code),
                                      // `current` (else the account's country) first, arrow / Home / End keys, the result count
                                      // announced through t('{n} countries') → the code picked, or null. save: false only picks
                                      // (Account › Edit details uses it for one business's country)
money(4500, 'TTD')              // 'TT$4,500' · isKnown(code) · KNOWN · currencyOf(code) · countryForTimeZone(tz)
```
Curated packs: Jamaica, Trinidad and Tobago, Barbados, Bahamas, Guyana, Haiti, Dominican Republic, Cayman Islands, United
States, Canada, United Kingdom, Ireland, Nigeria, Ghana, Kenya, South Africa, India, Philippines, Brazil, Mexico, Spain,
France, Germany, Italy, Netherlands, Turkey, China, Japan, South Korea, Vietnam, United Arab Emirates, Saudi Arabia.
Every other country gets `known: false` and Conroy says it doesn't know the details and names the kind of office to ask.
Country is account-wide; a business also keeps `profile.country` (and `profile.currency`) from when it was made, and that
wins for everything about the business (`advice.countryOf(profile)`: profile.country → the sample salon's JM → the account's
country). The CRM reads `org.country`, then `profile.country`, the same way. When the account's country changes, Account
asks "Use this country for your business too?" and, on yes, updates `profile.country`, `profile.currency` and the
org's `country` / `currency`; Account › Edit details changes one business's country the same way.

### 15.2 How Conroy advises: `js/advice.js` (§R3.3, §R3.5)

```js
import { RULES, rulesFor, countryContext, incomeSignals, registerNudge, setRegisterNudge, planOf } from '../advice.js';
RULES / RULE_PARTS              // English AI instructions: capital (digital first), sales, honesty, register, country, portals
                                // (on tax and government websites the person signs in, presses Submit and pays; Conroy never
                                // does), plans (the plan facts, written once in the prompt; FACTS in conroy.js points to them)
                                // (3% + Whop's 2.7% + US$0.30, from WHOP), website (only ever "a modern website": never the
                                // method, a skill, a template or a prompt; docs/CHANGES-2026-12-17.md item 6)
rulesFor(profile, { only, country = true, income = true })   // the rules (or some parts) + country context + income line
countryContext(code)            // one paragraph: the country, its registry, tax office and sales-tax name (or "not known")
incomeSignals(profile)          // { making, why[] }: paid invoices, logged sales, regular customers, "I made money"
registerNudge(profile)          // { show, state, why, country, making, sample }: the one-time "make it official" card
setRegisterNudge(profile, 'done' | 'later' | 'shown' | 'asked')   // 'later' / 'asked' come back after 14 days; fires 'mc:advice'
registerQuestion(profile) · registryName(profile) · registerAnswer(profile)   // "Show me how" question · office · local answer
countryOf(profile)              // the business's country (profile.country → sample 'JM' → getCountry())
saysMadeMoney(text)             // "they told me they made money" (English and Patois; wishes, questions and "no … yet" never count)
taxAnswer(profile) · capitalAnswer()   // local answers: filing tax, loans/equipment
planPriceAnswer(profile, crm.bill(org) | null, which, quote?, topic?)   // the plan price: which = planWhich(text, hasCrm) →
                                // 'enterprise' | 'crm' | 'both' | 'cloud' | 'sso' ("team plan" is Enterprise only without a CRM);
                                // quote = planQuoteFrom(text) → { people, heads, clientCompanies, named, team } | null ("for 5
                                // people", "team of 14", an accountant's "25 clients"); topic = planTopic(text) → 'hours' |
                                // 'cloud' | 'questions' | 'storage' | 'sso' | 'yearly' | 'other' (another plan: no guess) | null.
                                // Enterprise uses the number asked: under 10 no Enterprise total, above 300 "talk to us first"
portalAnswer(profile, text)     // signing in on a tax or government website: the person signs in, presses Submit and pays
productPhrase(text) · productOf(profile)   // what the business sells ("candles"), '' when unsure → sales drafts use [WHAT YOU SELL]
armAsk(text) · takeArmedAsk()   // #conroy?ask=…&send=1 sends at once only after a tap inside the app (advice.js arms it from
                                // a capture-phase click listener); from outside the app the same link only fills the box
planOf(profile) · planPatch(profile, list, i, status) · planAddExtra(profile, text) · planPrompt(profile)
CRM_FACT · ENTERPRISE_FACT     // English, for the Smart model; built from the constants (the CRM's in js/crm.js), never typed twice
ENTERPRISE_ORG_USD (400) · ENTERPRISE_PERSON_USD (25) · ENTERPRISE_MIN_PEOPLE (10) · ENTERPRISE_MAX_SELF_SERVE (300)
ENTERPRISE_SHARED_BASE_USD (100) · ENTERPRISE_SHARED_PER_PERSON_USD (10) · ENTERPRISE_SMALLEST_USD (650) · TEAM_SEAT_USD ([50, 110])
TEAM_MIN_SEATS (2) · TEAM_MAX_SEATS (150)
```
Stored: `mc-advice-register-<id>` (the card's state) and `mc-advice-income-<id>` (which kinds of signal were seen).

### 15.3 Conroy's plan and the CRM-only business (fields on a business profile, via `business.update`)

```js
profile.plan = { actions: [{ id: 'a1'…'a5', do, result, status: 'todo'|'doing'|'done' }],   // exactly 5 (Welcome writes it)
                 extras:  [{ id: 'x1'…, text, status }],                                       // "Anything else you'd like me to do?"
                 madeAt: ISO }
profile.kind = 'crm'      // "I only want the CRM": name = the company's name; the app opens on #crm
profile.country · profile.currency · profile.accountId      // set at creation (accountId: §15.4)
profile.about             // everything they wrote, never shortened (business.js no longer cuts it)
profile.does              // the first line, no longer cut to 400 characters either (Account › Edit details has no maxlength)
profile.product           // what they sell, read by Welcome from what they wrote ("candles"), '' when unsure
```
Readers fall back to the older `profile.ai.focus` / `profile.ai.firstSteps` when there is no `plan` (old saved businesses).
Home shows the plan (To do → Doing → Done, extras, "Add to my plan"); Conroy's prompt gets `planPrompt(biz)`.

### 15.4 CRM & Accounting: `js/crm.js` · accounts: `js/accounts.js` (§R3.4, §R3.5)

```js
import * as crm from '../crm.js';
// the price (Part C, decided 23 December 2026; US$ a month, monthly through Whop; nothing is charged in the preview)
crm.BUSINESS_USD (39) · crm.BUSINESS_BEFORE_CLOUD_USD (35) · crm.CLOUD_COMPUTER_OPEN (false) · crm.EXTRA_PERSON_USD (14)
crm.CLIENT_BLOCK_USD (20) · crm.CLIENT_BLOCK_SIZE (10) · crm.QUESTIONS_PACK_USD (16) · crm.STORAGE_PACK_USD (5) · crm.HOURS_PACK_USD (15)
crm.EXTRAS_LIMIT_USD (50) · crm.PACKS · crm.ALLOWANCE { business, person, block } · crm.MAX_CLIENT_COMPANIES (5,000)
crm.cloudOpen(opts?) · crm.businessUSD(opts?) (35 now, 39 with { cloudOpen: true }) · crm.peopleCount(org) (the owner + named people)
crm.openPlaces(org) (waiting for a name, not billed) · crm.clientCompanies(org) · crm.clientBlocks(n) (Math.ceil(n / 10))
crm.priceFor({ people, clientCompanies }, opts?) · crm.monthlyUSD(org, opts?) (today) · crm.plannedUSD(org, opts?) (everyone joined)
crm.allowance(org, opts?) · crm.bill(org, opts?) / crm.billFor({ people, open, clientCompanies }, opts?) (one source for every
screen and Conroy) · crm.calcText(bill, { planned }?) ("US$35 + 3 × US$14 + 3 × US$20") · crm.priceWords(opts?) (the shared lines)
crm.extraLine(n) · crm.clientsLine(n)
crm.SUGGESTED_DEPARTMENTS · crm.AREAS · crm.AREA_LABELS · crm.areaLabel(id) · crm.defaultAreas(dept)
crm.create({ businessId, company, owner: { name, email }, departments: [{ name, seats }], clientCompanies, currency, country }) → org
                                // (`seats`: how many places a department starts with, an internal word never shown)
crm.get(businessId = business.activeId()) → org | null   // the sample salon gets a sample org (rows sample: true)
crm.update(id, patch) · crm.forget(id) · crm.onChange(fn) ('mc:crm')
crm.people(org) · crm.person(org, id) · crm.canSee(org, personId, area) · add/rename/removeDepartment · add/update/removePerson
crm.addRow / updateRow / removeRow(id, 'customers'|'deals'|'tasks'|'expenses'|'income'|'files', …) · DEAL_STAGES · EXPENSE_CATEGORIES

import * as accounts from '../accounts.js';
accounts.list() · accounts.current() · accounts.add({ email, name, kind: 'business'|'crm' }) · accounts.switchTo(id)
accounts.update(id, { email, name }) · accounts.accountOf(profile) · accounts.businessesOf(accountId) · accounts.onChange(fn) ('mc:accounts')
```
Storage: `mc-crm-<businessId>` (the org; in memory when storage is full), `mc-accounts` ({ list, current }: ids, emails
and names only), `mc-crm-tab`, session `mc-crm-viewas-<businessId>`. Businesses without an `accountId` belong to the
first account (`'a-main'`), so everything saved before accounts existed stays put. "Delete everything" (js/purge.js)
erases the business's CRM and every other `mc-<what>-<business id>` key in localStorage and sessionStorage, so name
any per-business key that way. Session `mc-crm-fold-<businessId>` remembers which departments are folded.
Prototype notes the screens must keep: "In the real app each person signs in with their own email and password, and
the server enforces what they can see." · "The cloud computer runs in the real app." · "Meet Conroy never stores your tax
login." · `[Owner to approve the provider before anything is opened or bought: Browserbase first, Anchor second]` · "Billed
monthly in US dollars. You are the first person, included in your business price." · "Prototype: nothing is charged here.
Billing runs in the real app." The words "seat", "open seat" and "Enterprise" are never shown for the CRM (Judy Enterprise
is a different plan, only in Conroy's facts and `content/plans.json`); `tools/qa-pricing.js` scans for them.

### 15.5 Security (§R3.6): `docs/SECURITY.md`

`index.html` carries a Content-Security-Policy (scripts from this site plus the two inline scripts by sha256). After any
edit to an inline script, recompute its hash (`node tools/qa.js` prints the new one). No key-shaped text in any shipped
file (the QA static step fails the build). `t('…', { x })` does NOT escape its values: `esc()` user text yourself.
`csv()` (js/downloads.js) makes a text cell that starts with = @ + - or a tab safe with a leading ' (numbers and phone
numbers stay as they are). A link that makes Conroy send at once must be an `<a href="#conroy?ask=…&send=1">` tapped
inside the app (see `armAsk`).

### 15.6 Checks (round 3)

`node tools/qa.js --r2=r3` runs the round 3 flows only (country button + sheet + persistence + the Account row; the
describing box with no maxlength keeping a 3,000-word paste through the draft to the saved business; the CRM-only path
end to end to `#crm`; the five actions + "Anything else" on Home; the register card; CRM "View as" and the cloud computer
preview; and the review fixes: income heard in English and Patois and never from "no customers yet", the country
question and Edit details › Country, Edit details with no limits, plan / tax / capital answers, "I made money" answered
at once, a 3,200-word message reaching the AI whole, an outside `send=1` link not sending, and a 56-seat chart at 375,
1024 and 1440 with folds, "Go to" and the US sales-tax note). The static step always runs the secrets check, the CSP
hash check and the ground contrast proof.
Strings (round 3 freeze): every visible sentence is a literal `t('…')` (placeholders `{n}` `{country}` …), or whole literal
text in a template's markup; never a sentence glued from pieces around a `${}`. AI instructions are never collected: start
them with a caps label (`'SELL: …'`, like `RULE_PARTS`) or keep them in one template literal with a `${}` in it. Bare names
of sample people are left out of `content/strings.en.json` (tools/extract_strings.js reads the sample salon's clients and
its CRM team and customers as names).

## 16. Money section (CHANGES-2026-12-16.md, Build A)

`#money` (js/views/money.js, css/views/money.css, class prefix `mo-`) and its module `js/money.js`. Meet Conroy is not a
financial app: every money screen names Whop, Inc. (`money.WHOP_LINE`) and the preview makes no Whop calls (sample data
with the "Sample" pill). The fee is explained in one place, "How payments work" in Money, and where a price is set
(Storefront's price step, the link maker, Get paid with Whop). The Storefront top has no fee line (D4).

**Fees (the owner, 17 December 2026).** Meet Conroy's fee is 3% of each sale (`WHOP.feePct`, was 8%), to the nearest cent,
half up; the lowest price stays US$9. Whop's processing fee is `WHOP.processingFee`, written exactly "2.7% + US$0.30"
(per payment): it replaced every "[Owner to fill in]" for Whop's fee (Storefront's split, product sheet, Whop sheet and
Payouts card; Money's "How payments work", the balance card's "This month", Get paid with Whop, the link maker; both sales
CSVs), and each of those explanations says once "Whop sets this fee and can change it." The same goes wherever paying or
selling through Whop is explained next to the 3%: Quotes & Invoices' "Let them pay online through Whop" note, Purchases'
"Selling? Open your Storefront" card and the local Conroy's answer to "What's the fee?". Inside a sentence use
`WHOP_FEE_TEXT` (js/data.js: the same words with no-break spaces, so "2.7% + US$0.30" never splits across two lines); a
table cell keeps `WHOP.processingFee` in a `<bdi>`. Get paid names whose fee is whose: "Meet Conroy's fee is 3% of each
sale. Whop's processing fee: 2.7% + US$0.30." (never "3% Meet Conroy fee + 2.7% + US$0.30"). Amounts a seller receives ("You'll
receive about …", "You get", "Yours after the 3% fee") take off only the Meet Conroy fee and say "before Whop's processing
fee": Whop's fee is never subtracted inside them.

**Ways in:** sidebar More › Money · Storefront's [Open Money] (payment links, Payouts card) · `#invoice?type=receipt&from=money`
and back · Tools tile and Home "Get paid" (Build B) · "Open in Money" on Conroy's money cards (Build B).

**Receipts are a document type in Quotes & Invoices** (`R-0001` per business, the same counter as the real app):
`#invoice?type=receipt` (`&from=money` for Back, `&buyer=` to prefill). `js/views/invoice.js` exports what Money uses:
`receiptDocs(biz)`, `saveDoc(biz, doc)`, `nextDocId(type, biz)`, `invoiceState(id, biz)`, `invoicePDF`, `receiptPNG(st, biz)`
(1080 × 1350), `receiptText`, `receiptLinks(st, biz)` (`{ whatsapp, email, text, subject }`), `docCurrency`, `ownInvoices`.
Invoices have the switch "Let them pay online through Whop" (`payOnline`; `&pay=whop` turns it on once Whop is set up),
which adds a "Pay online" line to the PDF. Money's sheets load `css/views/money.css` themselves (`ensureCSS`), so they
look right when opened from Storefront, Quotes & Invoices or Conroy.

**The lock.** The "Balance and card" tab asks for the code every time it opens and locks again on leave, 2 minutes
without use, the background, a business switch and [Lock now]; the unlocked state is in memory only, and the panel holds
no balance, payout or card markup until then (docs/SECURITY.md §1.3d). Arriving on `#money?tab=locked` asks at once; a
remount (business switch, new language) shows the lock panel and waits. Event on `document`: `'mc:money'`,
detail `{ unlocked: true, how }` | `{ unlocked: false, why }` | `{ setUp: true }` (Whop set-up changed).

**`js/money.js` (Build A).**
- Amounts are integer cents. `bizId` defaults to `business.active().id`.
- Every function returns a value; none throws.
- English strings come back untranslated, and the caller passes them through `t()`.

```js
// constants and helpers
export const FEE_PCT;                 // 3, from WHOP.feePct (the owner's, 17 December 2026; was 8)
export const MIN_PRICE_CENTS;         // 900, from WHOP.minPriceUSD
export const WHOP_LINE;               // 'Payments, identity checks and payouts are provided by Whop, Inc., an independent company. Meet Conroy does not hold, transfer or store your money.'
export const FRAUD_LINE;              // 'Fraudulent activity is strictly prohibited. Any attempt to commit fraud will result in serious repercussions.'
export function fmtUSD(cents)         // → 'US$40.00'
export function feeSplit(priceCents)  // → { priceCents, feeCents, afterFeeCents }   feeCents = priceCents × 3% to the nearest cent,
                                      //   half up (US$9 → 27¢, US$40 → US$1.20); afterFeeCents is before Whop's processing fee
export function checkPrice(raw)       // raw '40' | '40.50' | '9,99' | 40 → { ok: true, cents } | { ok: false, error: 'empty'|'nan'|'comma'|'min'|'max', message }
export { parseAmount, AMOUNT_FORMAT_MESSAGE }   // from js/amount.js (fix batch 1, F4): the one amount reader for prices, refunds, withdraw,
                                      // promo amounts and Conroy. '9,99' → 999, '1,234.50' / '1.234,50' → 123450; '1.234' and '1,2345' refused
                                      // → { ok: true, cents } | { ok: false, error: 'empty'|'format', message: 'Use a dot for cents, like 9.99.' }
export function isSampleBiz(bizId)    // → boolean

// Whop set-up (D3.1)
export function whopReady(bizId)      // → boolean (always true for the sample salon)
export function openGetPaid()         // → Promise<boolean>  fraud notice if not yet accepted, then Get paid with Whop; true once agreed

// the lock (D2)
export function lockState()           // → { unlocked: boolean, how: 'pin'|'password'|'bio'|'none'|null }
export function unlockMoney({ reason = '' } = {})   // → Promise<boolean>; already unlocked: touches the timer, resolves true at once
export function lockMoney(why = 'manual')           // why: 'manual'|'leave'|'idle'|'background'|'business'
export function touchMoney()                        // restarts the 2-minute idle timer (no-op while locked)
// event on document: 'mc:money', detail { unlocked: true, how } | { unlocked: false, why }

// payment links (open)
export function listLinks({ bizId } = {})           // → Link[] newest first
export function makeLink({ title, priceCents, billing = 'one_time', limit = null, endsOn = null, by = 'you' })
                                                    // → { ok: true, link, leftOutOf: [code] } | { ok: false, error: 'title'|'price'|'billing'|'limit'|'ends'|'not-ready', field, message }
                                                    // leftOutOf: codes for everything that now leave this link out, so it never goes below US$9 (F3)
export function stopLink(id)                        // → boolean
export function linkActions(id)                     // → { copy: () => Promise<boolean>, share: () => void, qr: () => void } | null
export function openLinkMaker(prefill = {})         // → Promise<Link|null>  (the full sheet; prefill has makeLink's fields)
// Link = { id, title, priceCents, billing: 'one_time'|'monthly', limit: number|null, endsOn: 'YYYY-MM-DD'|null, url,
//          status: 'active'|'ended'|'sold-out'|'stopped', sold: number, made: ISO, by: 'you'|'conroy', sample: boolean, fromStore: boolean }

// products and sales (open to read)
export function listProducts()                      // → [{ id, title, priceCents }]  Storefront products, for name matching
export function listSales({ day = null, limit = 50 } = {})   // day 'YYYY-MM-DD' (Jamaica) → Sale[] newest first
export function findSale(text)                      // → Sale | null  (an id, or the newest sale whose buyer name starts with text)
// Sale = { id, buyer, items: [{ title, qty, unitCents }], totalCents, feeCents, afterFeeCents,
//          status: 'paid'|'waiting'|'refunded'|'part-refunded'|'disputed', paidAt: ISO, linkId: string|null, receiptId: string|null }

// receipts (open)
export function listReceipts({ bizId } = {})        // → Receipt[] newest first
export function makeReceipt({ buyer, items, paidBy, paidOn, currency, email = '', phone = '', saleIds = [], note = '', by = 'you' })
   // buyer 1..80 chars; items 1..40 of { desc 1..120, qty 1..99, unitCents >= 0 }; paidBy 'whop'|'cash'|'bank'|'other';
   // paidOn 'YYYY-MM-DD'; currency 'USD' or the business currency (saleIds force 'whop' and 'USD')
   // → { ok: true, receipt } | { ok: false, error: 'buyer'|'items'|'paidBy'|'paidOn'|'email'|'phone'|'sales', field, message }
export function receiptsForSales(saleIds, { combine = false } = {})
   // → { ok: true, receipts: Receipt[] } | { ok: false, error: 'empty'|'buyers'|'has-receipt', message }
export async function receiptFile(id, { format = 'pdf' } = {})   // format 'pdf'|'png' → { filename, mime, data: Blob }
export async function receiptsZip(ids)                           // → { filename, mime: 'application/zip', data: Blob }
export function shareReceipt(id, channel)                        // channel 'whatsapp'|'email'|'device' → void
export function openReceipt(id)                                  // → void  (navigates to #invoice?id=<id>&from=money)
// Receipt = { id: 'R-0001', buyer, email, phone, items: [{ desc, qty, unitCents }], currency, totalCents, paidBy, paidOn, saleIds, note, made: ISO, by }

// promo codes (open)
export function makePromo({ code, percentOff = null, amountOffCents = null, endsOn = null, appliesTo = null, leaveOut = [] })
   // → { ok: true, promo } | { ok: false, error: 'code'|'amount'|'below-min'|'ends', field, message, vars, items?, all? }
   // Checked against every active link AND every Storefront product, for every business (F3). leaveOut: ids (link ids,
   // 'sf-<product id>') a code for everything does not cover; Conroy's card and the promo sheet ask to leave out what
   // would go below US$9 (U5). On 'below-min', items lists those and all is true when that is everything it covers.
export function promoBelow({ percentOff, amountOffCents, appliesTo, leaveOut })   // → [{ id, title, priceCents }] a new code would take below US$9
export function fitPromos({ items, apply = true })    // a new link or Storefront price against every code (on or off): a code for everything
   // leaves the item out; a code kept to that item refuses → { ok: true, leftOutOf: [code] } | { ok: false, code, title }
export function promoClash({ items })                // the same without writing → null | { code, title } (Storefront price save)

// behind the code: each returns { ok: false, error: 'locked' } while locked
export function balance()             // → { ok: true, sample, connected, currency: 'USD', availableCents, pendingCents, onItsWayCents,
                                      //     monthSoldCents, monthFeeCents, monthAfterFeeCents, asOf: ISO }
export function payouts()             // → { ok: true, sample, connected, list: [{ id, amountCents, status: 'paid'|'on-its-way'|'failed', date }] }
export function card()                // → { ok: true, sample, card: null | { status: 'active'|'frozen'|'unavailable', last4, expMonth, expYear,
                                      //     monthLimitCents, spentThisMonthCents } }   (exactly these keys; never more digits)
export function cardTransactions({ limit = 20 } = {})   // → { ok: true, sample, list: [{ id, merchant, amountCents, date, status: 'done'|'pending'|'declined' }] }
export function setCardFrozen(frozen)                   // → { ok: true, card } | { ok: false, error: 'locked'|'no-card' }
export function refund(saleId, { amountCents = null, reason = '' } = {})   // null = refund all → { ok: true, sale } | { ok: false, error: 'locked'|'not-found'|'amount'|'status', message }
export function withdraw({ amountCents })               // → { ok: true, sample: true } (nothing paid out) | { ok: false, error: 'locked'|'amount', message }
```

**Callers show a Confirm first.** These functions do not ask: `makeLink`, `stopLink`, `makeReceipt`,
`receiptsForSales`, `makePromo`, `setCardFrozen`, `refund` and `withdraw`. The Money view's own sheets and B's
Conroy cards are those confirms.

**`js/lock.js` (Build A; one new export appended, nothing else in the file changes).**

```js
export function askCode({ title = t('Unlock Money'), lead = '', accountId = password.currentId() } = {})
// → Promise<{ ok: boolean, how: 'pin'|'password'|'bio'|'none'|null }>
// Always asks (unlike confirmLock). Password account → password box; else PIN pad (+ Face ID / fingerprint key when
// unlock.isEnabled(accountId)); same waits (afterWrong / pwWrong, resumeTries / resumePwTries); Forgot PIN / password.
// No code set → "Keep Money private" sheet ([Set my app PIN] → openPinOn, [Open without a code] → { ok: true, how: 'none' }).
// pin.available() false → explains, [Continue] → { ok: true, how: 'none' }. Closed or Escape → { ok: false, how: null }.
// Face ID / fingerprint as the only lock (fix batch 1, F1): Face ID and [Try again] only, never how: 'none'; when it
// can't run here, [Set my app PIN] (openPinOn, then the new PIN once). A full phone: the try is refused, not checked.
export async function confirmFace({ accountId } = {})   // → Promise<boolean>; Account asks it before Face ID, the only lock, is
// switched off or replaced by a new app PIN
```

**`js/theme-tiles.js` (Build B; Account and Welcome use it, A does not).**

```js
export function themeTilesHTML({ id = 'theme', heading = 'Night or Day', headingTag = 'h3', headingClass = '', compact = false } = {})
// → markup: <div class="theme-tiles[ theme-tiles--compact]" data-theme-tiles><{headingTag} id="{id}-h">…</…>
//   <div class="theme-tiles__opts" role="radiogroup" aria-labelledby="{id}-h"> two <button class="theme-opt theme-opt--night|day"
//   type="button" role="radio" aria-checked data-theme="night|day"> (labels "Night" / "Easy on the eyes", "Day" / "Clear in the sun")
export function wireThemeTiles(groupEl, { getTheme, setTheme, reduceMotion, signal })
// → { sync() }  roving tabindex, arrows (Left/Right swapped in RTL), click; wipe from the tile (plain swap when reduced
//   motion); announces t('Day theme on') / t('Night theme on'); listens to 'mc:theme' and 'mc:ground' (paints
//   --theme-night, --theme-night-2, --theme-day on groupEl through groundColors).
```

**Also exported by `js/money.js`** (used by Money, Storefront and My data; Build B may read them): `MAX_PRICE_CENTS`,
`IDLE_MS` (120000), `splitSale(priceUSD)` and `parsePrice(raw)` (Storefront's, moved here), `PRICE_MESSAGES`,
`SMALL_PRICE_WARNING`, `SAMPLE_PRODUCTS`, `SAMPLE_SALES`, `MONEY_SAMPLE`, `sampleReceiptDocs`, `whopStage(bizId)`
(`'none'|'notice'|'agreed'|'sample'`), `whopSetUp(bizId)`, `listCustomers()`, `salesRows()` (CSV rows), `STATUS_WORDS`,
`billingWords(link)`, `PAID_BY_WORDS`, `receiptShareLinks(id)`, `listPromos()`, `setPromoActive(code, on)` (→ `{ ok }` or
`{ ok: false, error: 'below-min', message, vars }`: turning a code on runs the US$9 rule again),
`removePromo(code)`, `promoWords(promo)`, `answerDispute(saleId, { accept, text })`, `confirmSheet({ title, eyebrow, body,
confirm, cancel, danger, icon, guard })` → `Promise<boolean>` (guard: true closes it when Money locks), `guardSheet(sheet)`
(a sheet holding figures closes and empties at once when Money locks, fix batch 1 F2), `soonWords` ("Coming when Whop allows it"), `fmtIn(cents, currency)`,
`dayText(iso)`, `daysLeft(iso)`. Every function takes an optional `bizId`.

**Checks:** `node tools/qa.js --r2=money` (A list in CHANGES-2026-12-16 "QA checks to add"); `--r2=money-b` runs
`tools/qa-money-b.js` (Build B) when it exists; `--r2=money-fix` runs `tools/qa-money-fix.js` (fix batch 1, one check
per review finding). `#money` is in every route × width pass and in the string crawl.

---

## 17. Round 5: the Thinking Brain, every wait (BUILD-BRIEF-preview-round5.md part A, design-2026-12-22/thinking-brain.md)

One mark for "Conroy is working": the gold C with its brain pulsing once every 1.6 s, the same beat on every brain on
the page, and plain words read once. Import from `js/thinking.js`; never build your own spinner or pulse.

```js
import { createThinking, withThinking, idleWait, WORDS, STEPS } from '../thinking.js';
// a place of its own (a card, a panel, a whole screen): small 24 px beside words, medium 64-80 px, large 132-160 px
const tb = createThinking({ size: 'medium', label: WORDS.researching(), steps: STEPS.research(), step: 1,
  slowAfter: 20, onRetry: () => run({ again: true }) });   // also: px, labelHidden, announce: 'off', progress, delay
host.setAttribute('aria-busy', 'true'); host.prepend(tb);
tb.step = 2; tb.progress = .4;                              // real progress only, it never goes back
await tb.done();                                            // it fades (done({ glint: true }): a short gold glint first); or tb.fail(words)
// a control (Save, Send): the button gets aria-busy and a 20 px brain; swap: the label element shows the words
await withThinking(save(), { host: button, label: WORDS.saving(), swap: button.querySelector('span') });
// no place on screen (opening storage, fonts): the small floating status, only if it takes over 300 ms
await withThinking(work(), { label: WORDS.ready() });
// the wait is on the person (Face ID, fingerprint, recording): the calm idle emblem, never a pulse (TB-4)
msg.replaceChildren(idleWait({ label: WORDS.prompt() }));
```

- **The 300 ms rule:** nothing shows for a wait under a third of a second (`delay`, default 300); once shown, at least
  600 ms, then a 0.2 s fade. Only when the person waits on Conroy: never in front of something they asked for.
- **Slow:** after `slowAfter` seconds (20 by default; 15 for the Welcome read and plan and the notes summary, 17 for the
  design maker) the words become "This is taking longer than usual." with [Try again] when you give `onRetry`; Try
  again starts exactly one new attempt. Fires a `slow` event. `'off'` for real, measured progress. Never later than 5 s
  before the wait's own limit (ask() gives up at 25 s by default). With `onRetry`, no connection shows "You're offline.
  I'll try again when you're back online." and it tries again by itself once back online.
- **Every Smart wait gets Try again**, through `retryable()`: one AbortController per attempt under the screen's own
  stop (Stop, closing the sheet, leaving), so Try again aborts the attempt in flight and runs it once more:

  ```js
  const tries = retryable(stopCtl.signal);
  box.append(createThinking({ size: 'small', label: t('Conroy is writing…'), slowAfter: 20, onRetry: tries.retry }));
  const text = await tries.run(signal => ask({ system, input, signal }));
  // where a lit <conroy-mark> is the brain (Account A40, the Auto Post idea A46), slowWatch() adds the same words and button
  const end = slowWatch({ say: w => { note.textContent = w; }, box: card, slowAfter: 20, onRetry: tries.retry }); … end();
  ```

  Done today: the chat answer (A7), the Welcome read and plan (A11, A12), the money card's loading (A8: js/money.js is
  asked for again), Storefront "Write it for me" and product ideas (A26, A28), the notes summary (A39), the Account
  read-back (A40), the design maker (A42), Auto Post "Write it for me" and the idea card (A45, A46). Two waits keep
  the slow words with no Try again, on purpose: the emailed code check (A21: checking the same code again would count
  as another try against the code's limit; "Send it again" is the way out) and "Download all my data" (A37: the ZIP is
  packed on this device, so there is nothing to ask for again; slow only after 20 s with no new file packed).
- **Words:** `WORDS.*` and `STEPS.*` only (all through `t()`, in all 19 languages). The research steps are the one list
  for parts B and D. Status text is announced once (`role="status"`, polite); put `announce: 'off'` on a brain inside
  a region that already speaks, so it is not heard twice.
- **Every `aria-busy` area holds a brain** (`conroy-thinking`, a thinking `<conroy-mark>`, a preparing Download button)
  or is a busy control with words. Off screen, a brain pauses and joins the beat again when it comes back.
- **Reduced motion:** a 3.2 s opacity fade only (no scale, no rings, no hard flash); the words always show. A brain
  comes and goes with a .4 s fade (`FADE_SLOW`), never on or off in one frame, and the 300 ms rule still holds (the
  Download button's brain shows nothing for a quick download, then cross-fades with the arrow).
- **`<conroy-mark>`:** under 100 px in `state="thinking"` it uses the same CSS light; 100 px and up the canvas breathes
  on the beat. `syncBeat(el)` (js/orb.js) and `joinBeat(el)` (js/thinking.js) set `--tb-sync` from the page clock.
- Demo: `docs/kit.html` "Thinking Brain". **Checks:** `node tools/qa.js --r2=round5-a` (tools/qa-round5-a.js).

## 18. Round 5: asking before guessing (BUILD-BRIEF-preview-round5.md part B, design-2026-12-22/ask-first.md)

When a job needs a fact Conroy does not have (a price, who it is for, the day, the country, the budget) and a wrong
guess would change the result, ask first with one question card. Import from `js/ask.js`; never write your own
question form, and never ask in plain chat text.

```js
import * as AQ from '../ask.js';
// what the job needs that the profile, Conroy's Brain and the words already typed do not give (null: nothing to ask)
const plan = AQ.needed('mkt.post', { profile: biz, text: typed, ctx: { keys: ['biz.open_days', 'biz.post_where'], vars: { day } } });
if (plan) {
  plan.button = tr('Make it');                       // optional: the screen's own words for the main button
  const { answers, form } = await AQ.card(host, plan, { signal: ctx.signal, sample: isSample });   // a <div class="ask"> inside a form
  const res = AQ.save(biz, answers, plan); AQ.savedToast(biz, res);                  // business facts → the profile + Brain
  AQ.markDone(form); form.insertAdjacentHTML('beforeend', AQ.basedOnHTML(AQ.usedFrom(plan, answers)));
}
// "just do it" in the words: no card; say what was used instead ("I used: … Change any of these before you confirm.")
if (AQ.justDoIt(typed)) line = AQ.usedLine(['US$40', t('one payment')]);   // plain labels of what Conroy chose
```

- **The card:** 1 to 3 questions from `AQ.BANK` (word for word as ask-first.md 3 and 5.3), at most 6 taps on a pick-one
  question and 8 on a pick-all one, and always "Type my own" and "Skip, use your best judgement". The main button says
  what it does ("Write it", "Make the link", "Start research") and works with nothing answered. Under it the "Then I'll
  …" line (`aria-live="polite"`) and "I'll remember your answers about the business, so I don't ask again."
- **After the card:** the finished result, never a list of options to choose from, with a "Based on:" line where each
  fact is marked (you said), (your usual) or (my choice). A skipped price is written [YOUR PRICE], never made up.
- **Remembered:** business facts are saved on the profile and in Conroy's Brain and are not asked again; a saved price,
  offer or hours is re-confirmed after 90 days ("Still {price}?"). Skipping a whole card twice for the same kind of job
  turns asking off for that kind (never money or legal jobs); the person can turn it back on in Memory.
- **Research** (`research.*`) asks first, shows "This uses about {amount} of your plan. Nothing is used until you tap
  Start research." (the caps: a quick look 5 searches and 5 pages, full research 20 and 20), then the medium brain with
  the research steps, then the seven headings. Rules and tax add the legal line.
- **Where it shows:** in chat the card is Conroy's answer (`showCard`); a tall card opens at its first question. On a
  screen, `AQ.card()` mounts it where the person tapped and brings its first question into view.
- **Reduced motion:** the card fades in over 0.6 s (opacity only). Taps are at least 44 px.
- **Checks:** `node tools/qa.js --r2=round5-b` (tools/qa-round5-b.js).

## 19. Round 5: Run my business (BUILD-BRIEF-preview-round5.md part D, design-2026-12-22/business-os.md)

`#run` is the owner's desk (route `run`, tab Home, Back Home; `js/views/run.js`, `css/views/run.css`). Its screens
are sub-views of the one route, by `view`:

| Hash | What |
|---|---|
| `#run` | The one thing now (gold card), this week, the hand-offs summary, the nine departments in order (Next badge), results, Show me once, the owner's ready jobs; for the sample also Month check and Your quarter (PDFs) and Team check-in (Sample + Preview). |
| `#run?view=week[&run=1]` | Check my week. The sample runs the medium brain with its four steps; any other business answers part B's card for `owner.week`, then "Tell me your week" (typed or pasted, sorted on the device). |
| `#run?view=board` | The Hand-offs board: To start, Trying, Running, Working well, Our way, Stopped. Move (a sheet), Remove from the board (Undo). No sliding motion. |
| `#run?view=next` | Plan my next week. Protected time first; each day's protected time is one line in that day's Daily Target (Home). "Book my week" is Preview. |
| `#run?view=guide[&id=…\|&note=…]` | Show me once: a "Quick guide" from a Smart Note (Smart Notes has "Make a guide from this") or typed steps. A made guide is saved for the business (`run-guides-<biz>`, ids `mg-…`), so `&id=` opens it again, it shows in its department's Guides, a board card of the same name links to it, and [Give it to a person] takes that guide (the OS-07 [Hide these] check runs for it). |
| `#run?view=dept&id=<dept>[&focus=needs]` | A department: Conroy handles · Ready jobs · Guides. Departments: comms, care, sales, finance, marketing, content, ops, hr, build. `&focus=needs` (the hub's "Check them") opens Communications at its drafts: each reads in full, with [Send as is] [Change] (Preview). |
| `#run?view=friday` | This week's results. Its first card's first line is the Friday question; Home shows the same card on Fridays only. |
| `#run?view=numbers` | The numbers page (eyebrow Insights). It is the only numbers page: never add a second KPI screen. "Ask Conroy about this" adds `&num=<k>`, and the sample chat answers from that row (`numberLabel`, `numberSentence` exported from run.js), never the day's target. |

- **Sample and Preview:** every card with a sample figure carries the Sample pill (or sits in a section whose heading row
  does); every PDF passes `sample` so it prints SAMPLE DATA. Anything the real app would connect to (calendar, inbox,
  booking, sending, photos, staff answers) says "Preview: in the real app" and does nothing. Never "Connected",
  "Synced" or "Live" on preview data.
- **Ready jobs** are one catalogue with part B's: `AQ.OS_JOBS` in `js/ask.js` (`AQ.jobsOf(dept)` lists a department's).
  A row links to `#conroy?job=<key>`: Conroy's chat shows the owner's ask, then part B's card (only what is missing, at
  most 3 questions), then one result card (Sample in the preview). `another: true` jobs (a script, an ad, a video idea)
  put "Make another" under it. `research: true` runs "Researching your field…" with the research steps first.
- **Give it to Conroy** opens "When this happens" with a test run that sends nothing; [Turn it on] says "In the real
  app". **Give it to a person** adds a task to a person in the CRM (`crm.addRow(biz.id, 'tasks', …)`, with Undo); for
  someone outside the app, the guide's customer names and phone numbers are found first, with [Hide these] [Keep them].
- **The Business profile** is the "Your business" tab in Conroy's Brain (`#brain?tab=business`, `brain.profile(bizId)`
  over about, goals, customers, offers, preferences, decisions), never a new page or a second store.
- **Words:** plain names exactly as the brief's D.3; never a D.6 phrase; Conroy never offers ("Want me to…").
- **State** stays on the device, per business: `run-board-<biz>`, `run-week-<biz>`, `run-friday-<monday>-<biz>`, `run-guides-<biz>`.
  Checking the week again replaces only the week-made cards still in To start; a card the owner moved stays, and a line
  that matches a card already on the board is not added twice. After Move, Remove or "Sum it up for me" the focus goes to
  the card, the next card or the column heading, or the summary: never the page. Ready job `owner.week` opens
  `#run?view=week&run=1`; heavy jobs (`research: true`) show the usage line and "Start research".
- **Checks:** `node tools/qa.js --r2=round5-d` (tools/qa-round5-d.js).
