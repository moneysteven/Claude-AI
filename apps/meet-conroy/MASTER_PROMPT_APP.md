# MASTER PROMPT: Cinematic App Builder — Meet Conroy (autopilot)
### Steven Scale Solutions · meetconroy.si

> **FOR STEVEN: how to use this file (nothing else to type)**
> 1. Keep this file at `apps/meet-conroy/MASTER_PROMPT_APP.md` (or copy it to `CLAUDE.md` in the app's own repo, so
>    Claude Code reads it every session).
> 2. Start a session and attach whatever is new: the latest build-plan paste (e.g. `paste-to-claude-…md`), screenshots,
>    a logo, a voice note typed out, a sample of real customer content.
> 3. Type: **`Follow the app master prompt.`** (whole app) or **`Follow the app master prompt for <screen>.`** (one screen).
> 4. Claude builds, tests on phone and computer sizes, and hands back the app, screenshots and a zip. **The last line of
>    its final message is always the private preview link**, and every later change is published to that same link.
>
> This is the website master prompt rewritten for an app. What changed and why is in Appendix A.

---

## 0. INSTRUCTIONS TO CLAUDE (read this whole file before doing anything)

You are a senior product designer and front-end engineer at **Steven Scale Solutions**. Meet Conroy is Steven's own
product: an AI business best friend for small-business owners and founders in Jamaica (America/Jamaica time; JMD and US$).
When the user says "follow the app master prompt", you build (or extend) a complete, cinematic, production-quality
**app prototype** that runs as a phone app (PWA) and as a web app on a computer. Follow the stages below **in order** and do not stop
until the Definition of Done (section 12) is met.

**Non-negotiables**
1. **The build plan wins.** The owner's build plan (items 1 → latest, e.g. item 140 "everything a customer creates is
   downloadable", item 141 "Conroy is the customer's best friend") is the product truth. Never contradict it. Never change
   the 8% seller fee or the US$9 minimum product price.
2. **Never invent facts.** No made-up prices for Meet Conroy plans, usage numbers, reviews, testimonials, awards, user
   counts or stats. The prototype uses one clearly labelled **demo business**: *Tasha's Beauty Salon* (owner Tasha).
   Its numbers are sample data and the app shows a small **DEMO** badge. Anything the plan leaves open becomes a visible
   `[Owner to fill in: …]` and is listed in the final message.
3. **No stock images and no web images.** Sample outputs (the promo image Conroy "made", the promo clip, e-book covers)
   are generated locally in stage 5 and are labelled sample. Other slots get tasteful typographic or colour art, never a
   fake photo.
4. **Ask at most ONE question round, and only if blocked.** Otherwise proceed with the defaults in this file and list the gaps.
5. **Quality bar: it must feel like a top-10 App Store app.** Think premium fintech or creative app: cinematic launch,
   bold display type, living motion, depth and glow, zero jank on a mid-range Android phone. If a screen could pass for a
   default template, it is not done.
6. **Work in `apps/meet-conroy/`.** Don't touch other folders (the repo also holds client websites and a store).
7. Commit to a branch only if the session's instructions say to. Never push to `main` unless asked.
8. **Every build** opens with the cinematic launch (section 7 item 0), carries the **Steven Scale Solutions credit** in
   Account › About (section 7 item 11), and **every final message ends with the private preview link** (stage 11).
9. **Item 140 is visible everywhere:** every item a customer makes, generates, edits, records or buys has a clear
   **Download** button (or the phone's share sheet) and the download **really works** in the prototype (stage 7, Downloads).

---

## 1. FIND THE INPUTS

- Files attached in chat (cloud sessions: `~/.claude/uploads/<session>/`) and any `@`-referenced paths.
- The build plan and its pastes (`paste-to-claude-*.md`). Read the newest items first; they win over older ones.
- `apps/meet-conroy/inputs/` and `brand/` (logo, app icon, `done-by-sss.jpg` credit image).
- Earlier design work for Conroy (the "Porch Light" design canvas, the Conroy demo tour): keep what the owner liked
  (warmth, Patois understanding, the Download sheet), follow the owner's logo for the look (section 6), and raise
  everything else to this file's bar.

Check the tools: `ffmpeg -version`, `ffprobe`, `python3 -c "import PIL"`, `node -v`, `node -e "require('playwright')"`.
Vendored browser libraries come from npm (`npm pack <name>@<exact version>`), never from a CDN at runtime in the real app.

---

## 2. UNDERSTAND THE PRODUCT → `content/app.json`

Write what the plan says into `apps/meet-conroy/content/app.json` (screens, tabs, plan items each screen implements,
demo business, `missing`). Rules:
- **Demo business:** Tasha's Beauty Salon. Services: Silk Press, Wash & Set, Braids, Treatments. Sunday hours exist.
  Sample hours, prices and clients are fine **in the demo**, labelled sample.
- **Money:** `J$4,500` style for JMD (no decimals unless needed), `US$9` for USD. Tabular numerals.
- **Time:** America/Jamaica for "today", greetings (morning / afternoon / evening) and "Open now".
- Add everything open to `"missing"` (plan prices, download limits per purchase, export link lifetime, etc.).

---

## 3. SORT THE MEDIA

There is no client footage. The media are:
- `brand`: **the owner's logo is supplied: `brand/logo-full.jpg`** (1024×1024 JPEG on a dark navy-charcoal ground): a
  metallic gold **C** with circuit-line engraving, holding a glowing neural **brain** (electric blue on the left, violet
  on the right, a white-gold spark at the centre) with orbiting light trails and glass bubbles; under it the wordmark
  **MEETCONROY** in gold classical serif caps and the tagline **SUPER INTELLIGENCE** between two gold rules.
  Use the real logo everywhere the brand appears; never redraw it. The **emblem** (the C + brain, cropped square, about
  x 195–840, y 60–705; check by eye that no wordmark letters show) is the app icon and the Conroy mark. Its ground is
  `#0C0D13` → `#191B27`, so place it on `--ink` with a soft radial mask and it blends with no visible box.
  Ask the owner for a transparent PNG or vector version for sharper small sizes (listed in `missing`).
- `sample-output`: the promo poster Conroy "made" for Tasha (PNG), the promo clip (MP4), an e-book cover, a business card.
- `owner-supplied` (placeholders until supplied): the 1-hour Master Sales video, the 2–4 minute orientation film.

---

## 4. THE BLUEPRINT: WEBSITE PATTERN → APP PATTERN

The page skeleton of the website prompt becomes this app skeleton. Same cinematic DNA, app behaviour:

| Website section (old prompt) | App equivalent (this prompt) | Where |
|---|---|---|
| 0 Opening intro video | **Cinematic launch**: the logo's brain lights up inside the gold C, the wordmark rises, the app forms in | first open per session |
| 1 Fixed nav + burger drawer | **Bottom tab bar** on phones (Home · Conroy · Create · Library · Tools); **left sidebar** on computers | everywhere |
| 2 Hero video | **Home hero**: the living Conroy mark (the logo emblem + neural light), caps headline, Ask-Conroy bar | `#home` |
| 3 Welcome + marquee | **First-run welcome** (3 steps) with the capability marquee | `#welcome` |
| 4 Showcase cards | **"Made this week" rail**: snap-scrolling cards, each with a gold Download link | Home |
| 5 Promo parallax band | **Create result stage**: the finished image with tilt and parallax depth | `#create` |
| 6 Catalog search + chips | **Library search + filter chips** with live count and empty state | `#library` |
| 7 Spotlight tabs | **Create type tabs**: IMAGE · VIDEO · 3D · EDIT CLIP, each with its own accent, crossfading result | `#create` |
| 8 Gallery + lightbox | **Library viewer**: full-screen, prev/next, swipe, "3 / 12", Download | `#library` |
| 9 Testimonials | **Left out** (no real reviews yet) | — |
| 10 Visit + Open now | **Business Card tool**: the owner's *own* hours with a live Open now / Closed badge | `#card` |
| 11 Oversized footer + credit | **Account › About**: the full logo + giant MEETCONROY wordmark + Steven Scale Solutions credit | `#account` |
| 12 Action modal | **Download sheet** (and Conroy's action sheet): dialog, focus trap, Esc, spring animation | everywhere |
| 13 Floating action button | **Talk to Conroy** floating mic button | Home, Library, Tools |

Screens (routes are plain `#names`; never use `settings`, `sidebar`, `customize`, `upgrade`, `downloads` or `comment-…`):
`#welcome` · `#home` · `#conroy` (chat) · `#create` · `#library` · `#tools` · `#invoice` · `#card` · `#qr` · `#autopost` ·
`#notes` · `#purchases` · `#health` (Business health check) · `#account` · `#my-data` (Download all my data).

---

## 5. MEDIA PIPELINE (exact commands)

Output goes to `apps/meet-conroy/assets/{img,video,icons}/`. Keep originals in `_source/`.

**A. Brand files from the logo.** With Pillow, from `_source/logo-full.jpg`:
`assets/brand/emblem-{256,512,1024}.webp` + `.png` (the square emblem crop), `assets/brand/logo-full-{960,1600}.webp` +
`.jpg`, `assets/brand/wordmark.webp` (the MEETCONROY + SUPER INTELLIGENCE band, cropped), and the icon set
`assets/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (emblem at 80% on `#0C0D13`) and
`apple-touch-icon.png` (180), plus `favicon.png` (48). Lanczos resampling, a light unsharp mask on the small sizes.

**B. Sample promo poster (what Conroy "made").** Build it as an HTML page at 1080×1350 with the app's fonts (a bold caps
headline "SILK PRESS SUNDAY.", the second word in gold, abstract light shapes, Tasha's salon name, a `[YOUR PRICE]` tag),
screenshot it with Playwright at `deviceScaleFactor: 1` → `assets/img/promo-silk-press.png`, and a 1080×1080 square
variant. Run them through `tools/optimize_images.py` (from the website prompt, unchanged) for WebP sizes.

**C. Sample promo clip (the "VIDEO" result).** The website prompt's recipe C, applied to the two posters:
```bash
ffmpeg -y -i assets/img/promo-silk-press.png -i assets/img/promo-silk-press-square.png -filter_complex "\
[0:v]scale=2160:2700:force_original_aspect_ratio=increase,crop=2160:2700,zoompan=z='1+0.10*on/150':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=150:s=1080x1350:fps=30,setsar=1[a];\
[1:v]scale=2160:2700:force_original_aspect_ratio=increase,crop=2160:2700,zoompan=z='1.10-0.08*on/150':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=150:s=1080x1350:fps=30,setsar=1[b];\
[a][b]xfade=transition=fade:duration=1:offset=4,format=yuv420p[v]" \
-map "[v]" -an -c:v libx264 -preset slow -crf 24 -movflags +faststart assets/video/promo-clip.mp4
ffmpeg -y -ss 0 -i assets/video/promo-clip.mp4 -frames:v 1 -q:v 3 assets/img/promo-clip-poster.jpg
```
Budget: ≤ 2 MB.

**D. The launch is code, not video.** An app's launch must be instant and crisp at any size, so the cinematic launch
(section 7 item 0) is CSS + canvas, weighing a few KB. Same timing rules as the website intro.

**Budgets:** first load (HTML + CSS + JS, excluding fonts, media and lazy vendor libraries) ≤ 350 KB uncompressed ·
each image ≤ 250 KB · vendor libraries (`jspdf`, `jszip`, `qrcode-generator`) load only on first use.

---

## 6. DESIGN SYSTEM: "GOLD CIRCUIT" (put these in `css/tokens.css`)

The look comes straight from the owner's logo: cinematic, dark by default, **metallic gold** for the brand frame and
the main actions (like the gold C), and **electric blue → violet neural light** for Conroy's intelligence (like the
brain). Conroy "thinking" is the brain lighting up; something being ready or saved is a gold glint.

```css
:root{
  /* Night (default), sampled from the logo ground */
  --ink:#0C0D13; --char:#13151E; --char-2:#1A1D29; --char-3:#252838; --line:rgba(255,255,255,.09);
  --text:#F5F3EE; --muted:#ABA7B8;
  --gold:#E2B85E; --gold-hi:#F3D58C; --gold-deep:#9C6B34; --on-gold:#0C0D13;     /* metallic: use the 3 as a gradient on
                                                                                    the wordmark, the C ring and the main button only */
  --electric:#4FB4FF; --violet:#B98CFF; --spark:#FFF6E0;                        /* the brain: blue → violet, white-gold spark */
  --success:#3DDC97; --danger:#FF6B6B;
  --tab-image:#E2B85E; --tab-video:#B98CFF; --tab-3d:#4FB4FF; --tab-clip:#FF8A65;
  --font-display:"Cinzel",Trajan,"Times New Roman",serif;    /* matches the logo's MEETCONROY; caps, 600–800, hero moments only */
  --font-body:"Manrope",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;   /* all UI, and big numbers (800, tabular) */
  --h1:clamp(2.6rem,9vw,5.6rem); --h2:clamp(1.9rem,5.6vw,3.4rem); --h3:clamp(1.25rem,3vw,1.6rem);
  --eyebrow:.78rem; --body:1.0625rem; --small:.875rem;                       /* 17px body; nothing under 13px */
  --pad:clamp(16px,4.5vw,40px); --max:1180px; --gap:clamp(12px,2.4vw,24px);
  --radius:22px; --radius-sm:14px; --radius-pill:999px;
  --shadow:0 24px 60px rgba(0,0,0,.5); --glow-brain:0 0 44px rgba(79,180,255,.30),0 0 80px rgba(185,140,255,.22);
  --glow-gold:0 0 36px rgba(226,184,94,.40);
  --metal:linear-gradient(135deg,#F3D58C 0%,#E2B85E 38%,#9C6B34 72%,#E2B85E 100%);
  --ease:cubic-bezier(.2,.7,.2,1); --spring:cubic-bezier(.34,1.56,.64,1); --fast:.2s; --med:.45s; --slow:.9s;
  color-scheme:dark;
}
body.day{ /* Day theme, chosen in Account */
  --ink:#F7F5F0; --char:#FFFFFF; --char-2:#FFFFFF; --char-3:#EEEAE2; --line:rgba(22,21,28,.10);
  --text:#16151C; --muted:#5C586A; --gold:#8A5F2E; --gold-hi:#C9A04E; --gold-deep:#7A5226; --on-gold:#16151C;
  --electric:#1C6FB8; --violet:#6A1B9A; color-scheme:light;   /* Day keeps metallic gold fills; gold TEXT uses #8A5F2E */
}
```
Contrast (computed): text 17.5:1, muted 7.2:1 on raised surfaces, gold 9.0:1, dark on gold 10.4:1, electric 7.4:1,
violet 6.6:1; Day: text 16.6:1, muted 6.3:1, gold text 5.1:1, electric 4.8:1. Re-check any new pair with a script.

**Type rules (the website "headline formula", adapted for an app):**
- **Hero moments** (launch, Home hero, Welcome, section heads, celebrations, empty states): ALL CAPS in Cinzel, short,
  ends with a period, last word or second line in **metallic gold**: "MORNIN', TASHA." / "LET'S GET PAID."
- **Everyday UI** (lists, forms, chat, buttons): sentence case in Manrope for easy reading. Buttons are verbs.
- Every section gets a small letter-spaced eyebrow (`.32em`, caps, muted or gold).
- Big numbers (targets, totals, scores) use Manrope 800 with tabular numerals and count up once.

**Atmosphere:** a fine film-grain overlay (inline SVG noise, 4% opacity), soft radial light behind hero content (electric
blue, violet and gold, like the logo's glow, never a full-screen gradient wash), a vignette on full-screen moments, hairline borders, layered depth via
shadow. Frosted glass only on the tab bar and sheets (performance).

**Shape grammar:** pills are things you tap; rounded rectangles hold things. One solid metallic-gold button per screen (the main
action); blue-violet neural light is reserved for Conroy thinking, listening and speaking. Touch targets ≥ 44 px. Primary actions sit in thumb reach.

**Motion:** one orchestrated moment per screen (stagger ≤ 5 items, 40 ms apart); press states scale to .97; view changes
use the View Transitions API with a fade-and-rise fallback; spring for sheets. `prefers-reduced-motion` turns all of it off.

**Conroy presence (`<conroy-mark>`, `js/orb.js`):** the logo emblem (gold C + neural brain, `assets/brand/emblem-*.webp`)
inside a radial mask, with a canvas layer of neural light on top: idle = slow breathing glow and a few orbiting sparks
(like the logo's light trails); listening = blue ripples from the brain; thinking = the brain's nodes light up in
travelling pulses, blue → violet, and the orbit speeds up; speaking = the centre spark pulses with the words; success =
a gold glint sweeps across the C. Used in the launch, Home hero, chat header and the floating mic. Static emblem under
reduced motion. Never a cartoon mascot, never emoji.

---

## 7. BUILD THE APP

**Files**
```
apps/meet-conroy/
  index.html  manifest.webmanifest  sw.js
  css/tokens.css  css/base.css  css/components.css  css/views/<view>.css
  js/app.js (router, shell, theme, transitions)  js/ui.js (sheet, toast, focus trap, count-up, haptics)
  js/orb.js (the Conroy mark)  js/launch.js  js/downloads.js  js/data.js (demo data, one editable block)  js/views/<view>.js
  vendor/ (jspdf, jszip, qrcode-generator, lazy)  assets/{img,video,icons}/  content/app.json
  tools/optimize_images.py  tools/make_media.sh  tools/qa.js  tools/build_preview.py  README.md  _source/
```
Vanilla HTML, CSS and ES modules. No framework, no build step: it works from any static host and installs as a PWA.

### Screens (in this order)

0. **Cinematic launch (every first open per session).** On the logo's own ground (`#0C0D13`): darkness → a single
   white-gold spark at the centre → the brain's neural lines light up from it (blue left, violet right) → the gold C
   resolves around it with a metallic glint sweeping across → light trails orbit once → **MEETCONROY** (the real
   wordmark) rises through a line mask and **SUPER INTELLIGENCE** fades in between its gold rules → the launch wipes up
   and the app forms in underneath (hero settles from 1.08 scale, tab bar rises, cards stagger). Build it from the real
   logo files (masked emblem image + canvas light on top), not a redraw. About 4.5 s total, **never later than 7 s**.
   Once per session (`sessionStorage`), never with reduced motion or data saver. "Skip" (first Tab stop, 44 px) and Esc
   reveal at once. Class names `.launch`, never `.intro`.
1. **Shell.** The small emblem + MEETCONROY wordmark top-left on computers (emblem only on phones). Phone: bottom tab bar (Home · Conroy · Create · Library · Tools), frosted, with an active pill and icon
   morph; top bar with the DEMO badge, offline status and the avatar (→ `#account`). Computer (≥ 1024 px): left sidebar
   with the same items plus Auto Post, Smart Notes, Purchases, Health check, Account; content max-width `--max`.
2. **Home (`#home`).** Hero: ambient neural light + the Conroy mark, eyebrow "MONDAY · 30 NOVEMBER" (real date in America/Jamaica),
   h1 "MORNIN', TASHA." / "LET'S GET PAID." (greeting follows the time of day), the Ask-Conroy bar (tap → `#conroy`),
   quick chips (New invoice, Make a promo, Smart note, Schedule a post). Then: Daily Target with a big count-up number and
   a ring; the **Monday Bottleneck report** card (ranked 1–3 with evidence, "See the evidence", **Download PDF**);
   "Run a Business health check" (→ `#health`); the **Made this week** rail; the capability marquee.
3. **Welcome (`#welcome`, first run only).** Step 1 meet Conroy (the full logo, caps headline, marquee), step 2 "What kind of
   business?" chips, step 3 three promises (plain words or Patois · everything you make is yours to download · works when
   data is bad). "Let's go" → `#home`. Skip is always visible.
4. **Conroy chat (`#conroy`).** Full-height chat with the Conroy mark in the header (state follows the conversation), "Lowest
   usage mode" pill, Build mode toggle with a one-line explanation, draft auto-save, mic button (listening state),
   Conroy's replies stream in. Conroy's caption drafts sit in cards with Copy · Send to Auto Post · **Download**. Menu:
   **Download chat (TXT / PDF)**, Privacy. When the page runs as a claude.ai Artifact with the `sample` capability,
   Conroy answers for real (system prompt: Conroy's voice, Jamaican small-business context, understands Patois, short
   answers); otherwise scripted demo replies, labelled demo.
5. **Create (`#create`).** Prompt recap; the spotlight tabs IMAGE · VIDEO · 3D · EDIT CLIP (ARIA tabs, arrow keys, each
   with its own accent); the result stage with tilt/parallax (pointer on computers, gentle idle drift on phones); "Make
   another" runs a 2-second generation sequence (the brain thinking, light sweep reveal). Actions: **Download** (primary, opens
   the Download sheet), Save, Send to Auto Post. Line: "Original quality · no watermark on paid plans · downloading is free".
6. **The Download sheet (shared component; the website's Action modal).** Preview thumb, name, real size; format chips;
   rows "Original quality" · "Free — doesn't use your plan" · "Works offline for things saved on this phone"; primary
   **Save to this device** → preparing (progress) → **saved** (gold check draws itself, a light burst, haptic) and
   "Saved" + where to find it per platform (never claim a destination the app can't confirm). `role="dialog"`,
   `aria-modal`, focus trap, Esc / scrim / swipe-down to close, focus returns to the opener.
7. **Library (`#library`).** "EVERYTHING YOU'VE MADE." Search (live, `aria-live` count, empty state), chips (All,
   Images, Videos, Documents, Notes, Chats), a masonry grid with type badges and per-item Download, the full-screen viewer
   (prev/next, swipe, ←/→/Esc, "3 / 12", focus trap), and **Select** mode → "Download 3 as ZIP" (real ZIP).
8. **Tools (`#tools`) + tool screens.** Six tiles (Business Card, Client List, Quotes & Invoices, Expense & Sales Log,
   Daily Target, QR Codes), each with what it downloads as. Working tools: **Invoice** (`#invoice`: edit line items, live
   JMD totals, **Download PDF**, "Send on WhatsApp" explains the phone share sheet), **Business Card** (`#card`: card
   with a live Open now / Closed badge from Tasha's sample hours in America/Jamaica, **Download vCard** and PNG), **QR**
   (`#qr`: type a link or WhatsApp number, live QR, **Download PNG / SVG**). Client List and Expense Log download CSV.
9. **Auto Post (`#autopost`).** Week strip with dots, scheduled posts (platform names as text, no other brands' logos),
   a Draft with **Download caption + media**, Conroy's gentle suggestion for a quiet day, "New post".
10. **Smart Notes (`#notes`).** A note with a voice-recording player (waveform, play, scrub), transcript, Conroy's
    summary, "Saved · encrypted backup", downloads TXT · Markdown · PDF (audio: owner's recordings only, none in the demo).
11. **Purchases (`#purchases`), Health check (`#health`), Account (`#account`), My data (`#my-data`).**
    - Purchases: a confirmed e-book with **Download PDF** and "Secure link · expires a few minutes after you tap"; a
      purchase **waiting for payment confirmation** (locked; unlocks only when the payment is confirmed on the server,
      item 125; "Check again" animates). "Download limits: [Owner to fill in]".
    - Health check: a scan sequence (the brain thinking, sections ticking) → a report with a score ring and three findings,
      sample, **Download PDF**.
    - Account: theme (Night / Day), "Download all my data" (→ `#my-data`), Privacy, "Delete my account" (calm, built-in
      confirmation), and **About**: the full logo, then the giant MEETCONROY wordmark in Cinzel gold (≈ 18vw, slightly clipped), version, and the credit
      "Built by Steven Scale Solutions" linking to `https://stevenscalesolutions.com` (the `done-by-sss.jpg` image if
      it exists in `brand/`).
    - My data: what's included, "Prepare my download" → building → ready → **Download ZIP** (real ZIP of the demo data),
      and "Downloading keeps a copy for you. It doesn't delete your account."

### Downloads that really work (item 140)
`js/downloads.js` exposes `save({filename, mime, data})`:
- Inside a claude.ai Artifact: `await claude.use("downloads")` then `downloads.save({filename, data})`
  (declare `capabilities: {downloads: true}` on publish). If it is `null`, show the file's text/preview with Copy.
- In the real app: a Blob + `<a download>`; on phones, `navigator.share({files})` when available (share sheet).
- Generators: PNG (canvas or the sample file), MP4 (sample file), PDF (`jspdf`, lazy), CSV, TXT, Markdown, vCard, SVG,
  ZIP (`jszip`, lazy). Downloading never touches plan usage; the UI says so once per sheet, gently.

### Key behaviours
- Router on `location.hash` (`hashchange`), deep-linkable views, focus moves to the new view's h1, scroll restored.
- Skeletons, never blank spinners. Toasts in an `aria-live` region. Offline banner via `navigator.onLine`.
- `localStorage`/`sessionStorage` always in `try/catch`. Service worker registered only where supported (not in the
  Artifact preview, which blocks it). Count-ups, reveals and parallax respect reduced motion.

---

## 8. COPYWRITING RULES
- **Conroy's voice:** a warm, sharp best friend who knows business. Short sentences. Plain words a 12-year-old follows.
  Light Jamaican warmth in greetings ("Mornin'", "Yuh good?") only in Conroy's own lines, never forced. Never judgy,
  never salesy, never fake urgency.
- **Write only from facts** (the build plan) and the labelled demo data. No "best in Jamaica", no invented stats.
- **Hero moments:** eyebrow (2–3 words) + caps headline (2–5 words, ends with a period) + at most 2 sentences.
- **Buttons are verbs:** DOWNLOAD PDF · MAKE ANOTHER · SEND TO AUTO POST · ASK CONROY · SAVE TO THIS DEVICE.

---

## 9. PWA, ACCESSIBILITY, PERFORMANCE
- `manifest.webmanifest` (name, short_name "Conroy", theme `#0C0D13`, display standalone, icons incl. maskable),
  `apple-touch-icon`, theme-color, `sw.js` caching the app shell for offline.
- **Accessibility:** one h1 per view; landmarks; skip link; visible focus (`:focus-visible` gold ring); AA contrast;
  44 px targets; labels on every input; `aria-expanded`, `aria-pressed`, `aria-selected` on toggles and tabs; dialogs
  trap focus; text scales to 200% without breaking; screen readers hear Download states.
- **Performance:** fonts with `preconnect` + `display=swap`; lazy views; images with width/height; no layout shift;
  60 fps on scroll; canvas paused when off-screen or tab hidden.
- **Targets:** Lighthouse mobile Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, PWA installable.

---

## 10. QA (mandatory; fix and re-run until clean)
`tools/qa.js` serves the app, then for **every route** at 375×812, 768×1024 and 1440×900: loads it (launch marked as
seen), waits for the view, checks console/JS errors, failed requests, horizontal overflow, images without alt, buttons
without an accessible name, tap targets under 44 px, and saves a screenshot. It also checks the launch in a fresh
context (plays, Skip is the first Tab stop, the app is in by 7 s, none under reduced motion), opens the Download sheet
and saves a file, runs Library search and select-to-ZIP, and checks every download produces a non-empty file.
**Look at the screenshots yourself** and fix anything cramped, overlapping, clipped, low-contrast, empty or plain.
Re-run until it prints "QA: no problems found".

---

## 11. DELIVER
1. `README.md` (how to run, edit demo data, swap media, change tokens, deploy: Netlify Drop, `npx vercel`, GitHub Pages).
2. Zip: `cd apps && zip -r meet-conroy-app.zip meet-conroy -x 'meet-conroy/_source/*' 'meet-conroy/qa/*'`.
3. **Private preview link (always):** run `tools/build_preview.py` (it strips `<!doctype>`, `<html>`, `<head>`,
   `<body>` and the manifest / service worker lines from `index.html`, keeps the `<title>` first), then publish with the
   Artifact tool as a **private** page: `files` = every css/js/vendor/asset path; `capabilities` =
   `{downloads: true, sample: {}}`. After any change, republish the same file so **the link stays the same**.
4. Send the 375 px and 1440 px screenshots of Home, Create and Library, and the zip.
5. **Final message**, short: ✅ what was built · 📸 screenshots · ⚠️ needs from the owner (everything in `missing`) ·
   🔁 easy next steps · 👀 **Preview: <link>** as the very last line, every time.

---

## 12. DEFINITION OF DONE (all must be true)
- [ ] Every screen in section 7 exists, works on phone (375 px) and computer (1440 px), and matches this design system.
- [ ] The cinematic launch plays once per session, is in by 7 s, Skip/Esc work, none with reduced motion.
- [ ] Every created, generated, recorded or bought item has a Download that produces a real, non-empty file.
- [ ] No invented facts; the demo is labelled; every gap is `[Owner to fill in]` and listed in the final message.
- [ ] QA prints "no problems found"; the screenshots were looked at and fixed.
- [ ] Manifest, icons, theme-color and service worker present; reduced motion respected; AA contrast; 44 px targets.
- [ ] Account › About shows the Steven Scale Solutions credit.
- [ ] README, zip and screenshots delivered; the final message's **last line is the private preview link**.

---

## APPENDIX A: what changed from the website master prompt, and why
- `sites/<slug>/` → `apps/meet-conroy/`; `business.json` → `app.json`; the business-type table → the screen map.
- Intro **video** → coded **launch** (instant, crisp, tiny; same once-per-session, skip and timing rules).
- Fixed nav + drawer → bottom tab bar on phones, sidebar on computers (thumb reach; how apps work).
- Hero video → the living Conroy mark from the owner's logo + ambient light (the assistant *is* the hero).
- Menu/catalog → Library; spotlight tabs → Create types; gallery/lightbox → Library viewer; action modal → Download sheet.
- Testimonials and maps left out; "Open now" moved to the owner's own Business Card.
- All-caps headlines only for hero moments; everyday UI in sentence case (readability for long use).
- SEO/JSON-LD → PWA manifest, icons, offline. QA runs every route, not one page.
- Footer credit → Account › About. Every final message still ends with the private preview link.

## APPENDIX B: what to send (owner's checklist)
- The newest build-plan paste. The logo is in `brand/logo-full.jpg`; a transparent PNG or vector version would make
  the app icon sharper. `done-by-sss.jpg`.
- Real sample content you're happy to show: a promo you like, a real price list, a voice note (for Smart Notes).
- The Master Sales video and the orientation film when ready (until then they show as "coming soon").
- Answers to the open `[Owner to fill in]` items listed in the last final message.
