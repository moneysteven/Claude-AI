# Meet Conroy preview: survey for the 22 December requests

Surveyed: /home/user/Claude-AI/apps/meet-conroy (read only, nothing changed). Line numbers are from the files as they stand on 22 December 2026. "Usual wait" is worked out from the code (timeouts, fixed delays, the work being done), not measured on a phone. AI answers in the preview go through js/ai.js `ask()`, which gives up after 25 s unless a caller sets less, and then falls back to Conroy's own quick answer.

Sizes used below for a pulsing emblem:
- small inline: 20 to 32 px, next to a line of text or inside a button
- card-sized: 44 to 96 px, centred in the card or panel that is waiting
- full screen: 120 px or more, the whole screen is waiting

---

## How the emblem works today (js/orb.js and its CSS)

**The element.** `<conroy-mark>` is a custom element (js/orb.js, 246 lines). Attributes: `size` (px), `state` (idle, listening, thinking, speaking, success), `label` (if set the mark gets role="img" and that aria-label, otherwise aria-hidden) and `static`. `createMark({ size, state, label, isStatic })` at line 240 builds one in code.

**What is drawn.**
- A still picture of the gold C emblem: `<img class="cm__img">` with `assets/brand/emblem-256.webp` and a srcset of the 256, 512 and 1024 px webp files (line 145, built in `_build()` at 140 to 159). CSS masks it to a circle.
- On top, one `<canvas class="cm__canvas">`, only when the mark is not static. The canvas is 20% larger than the emblem on every side (`PAD = 0.2`), sized to the element times the screen's pixel ratio (capped at 2), and kept in size by a ResizeObserver. CSS places it at -20% / 140% with `mix-blend-mode: screen`, so the light adds onto the gold.
- Geometry `GEO` (line 12) is measured on the emblem picture: the centre spark, the brain ellipse, a small lobe, the C ring with its gap, and the orbit.
- `brainGraph()` (line 27): a fixed, seeded network (seed 7) of 40 nodes inside the brain and 6 in the lobe, each joined to its 3 nearest neighbours, every line pointing outward from the centre spark. Same drawing on every device.
- Drawing helpers: `drawSpark` (57), `drawComet` (72, the orbiting sparks with tails), `drawGlint` (85, the gold success flash), `drawGlow` (98, a soft radial glow).
- `_draw(t)` (167 to 235) draws one frame with `globalCompositeOperation = 'lighter'`:
  - Glow strength per state: idle about 0.10 rising and falling slowly, listening about 0.20, **thinking 0.22 plus a fast swing (about 0.8 s a cycle)**, speaking follows the voice level, success 0.10. While thinking the glow also shifts from blue to violet.
  - **Thinking (191 to 208):** waves of light travel along the network lines from the centre spark outward, once every 1.5 s. Each line carries a small moving spark; each node flashes as the wave reaches it. Colours run electric blue [79,180,255] to violet [185,140,255].
  - Otherwise (210): an idle twinkle, three nodes at a time slowly brighten and fade.
  - Orbit sparks: 2 at normal speed, **3 with longer tails and about 4 times faster while thinking** (line 220).
  - Success: a gold glint over 0.9 s, then the mark returns to the state it had before after about 1.15 s.
- One shared animation loop for every mark on the page (106 to 115). It stops when the tab is hidden and skips marks that are off screen (IntersectionObserver with a 40 px margin).

**The CSS halo** (css/components.css 562 to 577). `conroy-mark::before` is a round halo behind the emblem that "breathes" (`cmBreathe`, 5.5 s, scale 0.96 to 1.04, opacity 0.55 to 0.85). With `state="thinking"` the halo turns violet and blue and breathes every 1.6 s. Listening, speaking and success have their own halo colours. In Day mode a dark disc sits behind the emblem so the light still shows.

**Reduced motion today.**
- js/orb.js line 22: `reduce()` reads `prefers-reduced-motion: reduce`. If it matches (or the element has `static`), `_build()` makes **no canvas at all**: only the still emblem picture is shown, whatever the state.
- css/components.css 577: the halo animation is switched off.
- css/base.css 147 to 152: every animation and transition in the app is cut to 0.001 ms and run once.
- js/launch.js: the launch film never runs with reduced motion.
- Result: a person who asks for less motion sees a still emblem and nothing that says "working" apart from words such as "Thinking…". If the owner wants every wait to show the emblem pulsing, those people need a calm version (for example a slow fade of the halo with no growing or moving parts, plus the words), and base.css would need a narrow exception for it.

**Marks that never animate** because they are built with `static`: the chat message head (js/views/conroy.js 785, 30 px), the Tools card (js/views/tools.js 192, 54 px) and the invoice tips (js/views/invoice.js 391 to 400, 38 px). The chat one matters: while Conroy is working on an answer, the mark on that answer stays still.

**Marks already set to thinking while something loads:** the chat marks (conroy.js 622 to 646), Welcome's read and plan (welcome.js 1113, 1232), the Health check scan (health.js 315), Account's read-back (account.js 462), the design maker (create.js 1222) and the Auto Post idea card (autopost.js 565). The lock screens do **not** change state while checking (no `state =` anywhere in js/lock.js).

---

## A. Waiting spots

### A.1 Whole app

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A1 | js/app.js:108 (timer), 235 to 240 (`showSkeleton`) | Grey shimmer blocks (`.view-loading`, aria-label "Loading"): a title bar at 55% width, two text lines, a card and a 120 px card. Only appears if the screen's code and CSS are not ready after 140 ms. Shimmer CSS: css/components.css 298 to 309 (`.skel`, 1.4 s). | Usually never seen (screens are fetched ahead while idle, app.js 195). First visit or slow line: 0.2 to 1 s. | Card-sized (64 px) centred above the shimmer blocks. |
| A2 | js/app.js:111 | Nothing new. On the very first screen in a language other than English the app waits for the language file. | Up to 1.2 s (hard limit). | Full screen, or keep the launch emblem showing until it is ready. |
| A3 | js/app.js:176 | The shimmer from A1 stays while the screen's CSS loads. | Up to 5 s on a bad line (hard limit). | Same as A1. |
| A4 | js/launch.js:131, 137 | First open in a session: the launch film with the emblem. Waits up to 0.6 s for the emblem picture. | About 4.6 s, stopped at 6 s at the latest. Never with reduced motion. | Already the emblem, full screen. |
| A5 | js/made.js:46 (3 s), js/views/card.js:134 (1.5 s), js/views/create.js:117 to 122 (`once()`, 6 s) | Nothing. These are hidden waits (opening the on-device store, a race, a picture or video loading). | Normally under 0.3 s; the numbers are the limits. | Small inline only if they show up as a pause in testing. |

### A.2 Chat with Conroy

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A6 | js/views/conroy.js:620 (`PRESENCE_TEXT`), 622 to 627 (`setPresence`), 633 to 646 (`syncBrain`) | The status line under the chat changes from "I'm here for you" to "Reading…", "Remembering…", "Thinking…", "Writing…". Every mark on the screen (hero mark, size set at 516, and the 40 px brain button at 544) switches to thinking; the brain button gets `.is-busy`. Screen readers hear "Conroy is thinking" (1177). | 2 to 10 s for an AI answer, up to 25 s (`ask()` at 1191). Quick answers on the phone: under 0.4 s. | Already pulses. Keep. |
| A7 | js/views/conroy.js:731 to 736 (`thinkHTML`), 785, 790 | Inside the new answer bubble: a small drawn line of dots (`.cx-think__net`, CSS css/views/conroy.css 130 to 142) and a word. The bubble's own 30 px mark is `static` and stays still. Body has aria-busy. | Same as A6. | Small inline: drop `static` while the answer is pending and set that 30 px mark to thinking. This is where people look. |
| A8 | js/views/conroy.js:1133 to 1155 (`moneyReply`), js/conroy-money.js:242 (AI, 25 s), 395 to 396 | Thinking presence while Conroy reads a money request, then a card that says "Getting it ready…" while the money code loads. | AI part 2 to 10 s; the card under 1 s. | Small inline in the card. |
| A9 | js/views/conroy.js:1249, js/brain.js:394 to 404 (AI, 15 s at 398) | "Remembering…" shows if saving a memory takes more than 160 ms. Runs in the background. | 1 to 5 s, up to 15 s. | Already covered by A6 (brain button pulses). |
| A10 | js/views/conroy.js:1272 to 1284 (`revealText`) | A quick answer types itself out. | Up to 0.36 s. | Not needed (not a real wait). |

### A.3 Welcome (first open and adding a business)

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A11 | js/views/welcome.js:1085 to 1100 (`runRead`), 1110 to 1117 (`renderThinking`) | 44 px thinking mark, "Reading what you wrote…" and shimmer lines. "Use my quick read instead" appears after 4 s (1096). | 3 to 10 s, up to 20 s. | Already pulses. Could grow to card-sized (72 to 96 px), since the whole panel is waiting. |
| A12 | js/views/welcome.js:1199 to 1215 (`runPlan`), 1232 to 1233 | 44 px thinking mark, "Making your plan…", five shimmer lines. Quick plan button after 4 s (1209). | 3 to 10 s, up to 20 s. | Same as A11. |
| A13 | js/views/welcome.js:967 to 969 | Button marked busy while the account opens. | Under 0.5 s (on the phone). | Small inline in the button. |
| A14 | js/views/welcome.js:1476 to 1481 | Face ID or fingerprint switch marked busy while the phone asks. | 2 to 10 s (the person answers the phone's prompt). | Small inline next to the switch. |
| A15 | js/views/welcome.js:1530 to 1532 | PIN save marked busy (the PIN is scrambled 210,000 times, js/pin.js). | 0.3 to 1 s. | Small inline in the button. |
| A16 | js/views/welcome.js:1585 to 1600 | Password save: the box and the button show busy (1592). Scrambled 600,000 times (js/password.js:72). | 1 to 2.5 s on a phone. | Small inline in the button, or the welcome mark (593) set to thinking. |

### A.4 Lock screen and signing in

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A17 | js/lock.js:156 to 163 | PIN pad: the dots pulse; "Checking…" if it takes more than 120 ms. Dots CSS css/components.css 866 to 867. | 0.3 to 1 s. | Card-sized: the lock screen's own 72 px mark (lock.js 736) should switch to thinking. |
| A18 | js/lock.js:426 to 436 | Password box busy. CSS 801, 825. | 1 to 2.5 s. | Card-sized: the 72 px mark at lock.js 822. |
| A19 | js/lock.js:685 to 723 | Face lock: 132 px mark (692), "Checking…" (713) while the phone's prompt is open. The mark stays idle. | 1 to 10 s (the person). | Full screen: set the 132 px mark to thinking. |
| A20 | js/lock.js:1012 to 1017 | "Email me a code" button busy. Preview only pretends to send. | Real app: 1 to 3 s (server sends the email). | Small inline in the button. |
| A21 | js/lock.js:1096 | Typing the emailed code: "Checking…". | Under 1 s; real app 0.5 to 2 s (server). | Small inline. |
| A22 | js/lock.js:1478 to 1500 (`askPin`), 1546 (`askPassword`), 1588 (`askBio`) | The same PIN pad, password box or phone prompt, inside a sheet, before Money, Remove business and other guarded steps. | As A17 to A19. | Card-sized mark in the sheet. |
| A23 | js/lock.js:606 | After a right PIN: gold glint, 0.42 s later the lock fades. | 0.42 s. | Already the emblem. Not a wait. |

### A.5 Health check

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A24 | js/views/health.js:306 to 392 (`showScan`), 275 to 303 (`finishAsk`, AI 20 s at 286), timings at 34 | Thinking mark (315), "Starting the check…" or "Scoring your answers…" (319), each area says "Checking…" (356) and fills a bar, then "Writing what I found…" (365). "Skip to the report" and "Show my report now" let people leave early. With reduced motion the scan is skipped. | Sample: about 1.2 s of fixed delays, then a success glint. Real answers: 0.6 s, then the AI up to 20 s. | Already pulses, card-sized. Keep; the fixed delays are pretend waits that could be shortened. |

### A.6 Storefront, payments and Whop

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A25 | js/views/store.js:563 to 595 | QR code panel: a shimmer card (563) and the pill "Checking it scans…" (564, 590) while the QR maker loads and the code is test-read. | 0.2 to 1 s. | Card-sized, inside the empty QR square. |
| A26 | js/views/store.js:932 to 950 | "Write it for me": button reads "Writing… tap to stop" (939), hint "Conroy is writing…" (940). AI at 944. | 3 to 10 s, up to 25 s. | Small inline next to "Conroy is writing…". |
| A27 | js/views/store.js:965 | "Saving…" in the save button (product and file kept on the phone). | Under 0.5 s; real app longer for a large file upload. | Small inline in the button when it is an upload. |
| A28 | js/views/store.js:1002 to 1025 | "Thinking… tap to stop" (1007), "Conroy is thinking about what you could sell…" (1008). AI at 1009. | 3 to 10 s, up to 25 s. | Card-sized in the ideas area. |
| A29 | js/views/store.js:671 to 697 | Preview only: a message and steps for connecting Whop. No wait in the preview. | Real app: Whop's own screens, seconds to minutes. | Full screen while handing over to Whop and while checking on return. |
| A30 | js/money.js:586 to 606 | Payment link QR: a shimmer card in `.mo-qr__art` (591), aria-busy until drawn (606). | Under 1 s. | Card-sized inside the square. |
| A31 | js/money.js:366 to 386, 362 | Money asks for the PIN or password (see A22); after 2 minutes idle it locks again. | As A17 and A18. | As A22. |
| A32 | js/views/money.js:155, 309, 835 | Everything is sample data and instant. Messages say "Sample: in the real app, Whop's secure screens…". | Real app: balance, sales, payouts and refunds come from the server and Whop, 0.5 to 3 s each. | Card-sized on the balance card; small inline on refund and payout buttons. |
| A33 | js/views/purchases.js:225 to 247 | "Getting a secure link…" in the download button (229), 30% progress, while the PDF is really made. | 0.5 to 2 s; real app asks the server for a link. | Small inline in the button. |
| A34 | js/views/purchases.js:252 onward | "Check again" for a purchase that has not shown up. Instant, with no pretend wait. | 0 s (real app: one server call). | Small inline when it becomes a server call. |

### A.7 Downloads, files and making things

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A35 | js/ui.js:214 (spinner icon), 226 (`setDlState`), 233 to 236 (`fakeProgress`, creeps toward 90% in 90 ms steps), 259 to 289 (`runDownload`, "Getting it ready…" at 260) | Every Download button: a spinning ring (css/components.css 96, `spin`), "Getting it ready…" and a progress fill that is partly pretend. | 0.2 to 3 s (PDFs, PNGs, ZIPs). | Small inline: the emblem in place of the spinning ring. |
| A36 | js/ui.js:388 to 420 | The download sheet: "Getting it ready…" in the button and in the status line (391 to 392). | 0.2 to 3 s. | Small inline in the status line. |
| A37 | js/views/my-data.js:107, 124 (`businessZip`), 218 ("Starting…"), 321 ("Packing it up…"), 336, 364 ("Zipping it all up…") | Whole account download: a progress ring, step tiles that tick, "Made on this device · file n of m". "You can keep using the app while it packs." | 2 to 30 s, longer with many pictures and videos. | Card-sized in the middle of the progress ring. |
| A38 | js/views/library.js:487 ("Opening…"), 797 to 818 (ZIP of chosen files, "Packing 1 of n…") | Text file viewer says "Opening…"; the ZIP button counts files. | Opening under 0.3 s; ZIP 1 to 20 s. | Small inline in the ZIP button. |
| A39 | js/views/notes.js:584, 634 to 645 (AI 20 s at 643) | A new note's summary box says "Conroy is reading it…" and is marked busy. The quick summary shows meanwhile. | 2 to 10 s, up to 20 s. | Small inline beside "Conroy is reading it…". |
| A40 | js/views/account.js:461 to 487 | "Reading it…" on the button; the account mark turns to thinking (462); answer box busy. AI at 464 (25 s). | 2 to 10 s. | Already pulses. Keep. |
| A41 | js/views/account.js:797 to 823, 913 to 923 | Face ID and PIN switches marked busy; "Follow the prompt on your device…" (818). | 1 to 10 s (the person). | Small inline next to the switch. |
| A42 | js/views/create.js:1221 to 1230, 1249 (AI 22 s) | Design maker: 100 px (phone) or 128 px (computer) thinking mark over the canvas, step text, a progress bar, "Use the quick design instead". Button says "Designing…" (1229). | 3 to 12 s, up to 22 s. | Already pulses, card-sized. Keep. |
| A43 | js/views/create.js:1296 | "Getting your first idea ready…" as the title while the first design is set up. | Under 0.3 s. | Not needed. |
| A44 | js/views/create.js:1871, 86 (`MOTION_SECS = 6`) | "Recording…" or "Saving…" on the save button while a video is recorded in real time, or a trim plays through. | 6 s for a motion video; a trim takes as long as it plays. | Card-sized over the stage, with "Recording, 4 s left" style text. |
| A45 | js/views/autopost.js:527 to 536, 135 (AI 20 s) | "Write it for me": button says "Writing…", hint "Conroy is writing…" (530). | 3 to 10 s. | Small inline beside the hint. |
| A46 | js/views/autopost.js:557 to 580 | Idea card: its mark turns to thinking (565), card busy, "On it. Writing your post…" (567), then a success glint. | 3 to 10 s. | Already pulses. Keep. |
| A47 | js/views/qr.js:142, 305, 317 (240 ms pause), 534 to 567 | QR maker: "Checking it scans" pill while the code is test-read after each change; "Surprise me" and "Fix it" mark themselves busy. | 0.2 to 0.6 s. | Small inline in the pill. |

### A.8 CRM, and things not built yet

| # | Where | What shows today | Usual wait | Pulsing emblem |
|---|---|---|---|---|
| A48 | js/views/crm.js | No real waits: everything is on the phone. The pauses at 878 to 883, 1023 and 1050 are 0.34 to 0.36 s hand-offs between sheets. Downloads (customers CSV, three PDF reports, 1207 onward) use A35. Country details load quietly (27). | Real app: customers, deals, invoices and reports come from the server, 0.5 to 3 s each screen. | Card-sized above shimmer rows for each list; small inline on report buttons. |
| A49 | js/views/conroy.js:255 (`websiteReply`) | No website builder in the preview. Conroy says "I'll build you a modern website. The website maker is on its way to the app." | Real app: building a site will take 30 s to several minutes. | Full screen with steps ("Writing your pages", "Choosing pictures", "Checking it on a phone"). |
| A50 | (none) | No research feature in the preview (no file mentions research). | Real app: 10 s to several minutes. | Card-sized with steps and a "Show what you have so far" button. |

**Count for Part A:** 50 entries. 41 are waits a person meets in the preview today; 6 are waits that only come with the real app or with features not built yet (A29 Whop hand-over, A32 money loads, A34 purchase check, A48 CRM server loads, A49 website builder, A50 research); 3 are not real waits (A10, A23, A43). Of the 41, 8 already show a moving emblem (A4, A6, A11, A12, A24, A40, A42, A46), 6 show shimmer blocks (A1, A3, A11, A12, A25, A30), and the rest show only words, a spinning ring or a hidden busy flag. 6 have a way out while waiting (A11, A12, A24, A26, A28, A42). 3 marks are built still on purpose and never move (conroy.js 785, tools.js 192, invoice.js 391 to 400).

---

## B. Where Conroy guesses instead of asking

Rule text first. Conroy's AI is told not to invent facts in several places, but every one of them lets him leave a gap in the text (a placeholder) instead of asking a question first:
- js/views/conroy.js:1040: "Never invent prices… if something is unknown, say so plainly, ask, or write [Owner to fill in: …]."
- js/advice.js:58 to 67 (`RULE_PARTS`, honesty part): "If a price or fact is unknown, write [YOUR PRICE] or … or ask."
- js/views/autopost.js:127: "If you need a price, write [YOUR PRICE]."
- js/views/welcome.js:450 to 456 (setup prompt): "Never invent facts they did not give."
None of them say "before you write a plan, a sales message or research, ask for the facts that are missing". That is the main gap.

### B.1 Chat (js/views/conroy.js, js/advice.js, js/ai.js, js/brain.js)

| # | Where | What he assumes | Question that would avoid it | Asks today? |
|---|---|---|---|---|
| B1 | conroy.js:172 to 190 (`adviceIntent`, `salesIntent`), 115 (`INDUSTRY`) | Picks a kind of answer from key words. A message that matches nothing useful gets a general answer. | "Do you want help selling, pricing, or something else?" when the words are unclear. | No |
| B2 | conroy.js:1335 | Whether people **book** or **order**, from the industry name. | "Do customers book a time with you, or order something?" | No |
| B3 | conroy.js:193 (`benefitFor`) | Writes a stock selling line for the industry (for example "Hot, fresh and ready when you are") into sales messages. | "What do your happiest customers say they love about it?" | No |
| B4 | conroy.js:1426 | Writes the sales message with [YOUR PRICE] when no price is known, and says "I never guess a price". | "What's the price, and is there an offer this week?" before writing. | Partly (tells, does not ask first) |
| B5 | conroy.js:1441 (and 321 for the sample) | Seven-day plan assumes WhatsApp and "30 people in your phone". | "Where do your customers find you now: WhatsApp, Instagram, walk-ins, friends? About how many people could you message today?" | No |
| B6 | conroy.js:1465 | A post with [YOUR PRICE] for the person to fill in. | Price, which platform, which day. | Partly |
| B7 | conroy.js:1480 to 1488 | Prices: "I don't know your prices yet, so I won't guess. Tell me two things: what one costs you… how long it takes you." Then "How long does one take you?" (1482). | (already asks) | **Yes**, the model to copy |
| B8 | conroy.js:1492 | Getting customers: assumes WhatsApp, three posts a week, friends sharing. Ends with "Want me to write the WhatsApp message?" (an offer, not a fact question). | "Who is your best customer, and where do they spend time?" | Offers only |
| B9 | conroy.js:1498 | Someone starting out: "Tell 30 people on WhatsApp and take pre-orders." | "How much can you put in to start, and how many hours a week do you have?" | No |
| B10 | conroy.js:1511 | Opening hours: "I don't know your hours yet. Tell me, and I'll remember them for your posts." | (already asks) | **Yes** |
| B11 | conroy.js:1377 to 1385 | "Help me with this: <plan step>" answers the step straight away with general steps. | One or two questions about that step (who it is for, the price, the date). | No |
| B12 | conroy.js:1416, advice.js:357 (`capitalAnswer`) | Money to start or grow: a general answer, then offers pre-orders. | "What do you need the money for, how much, and by when?" | No |
| B13 | conroy.js:344 | Sample salon: no day named means **Sunday**. | "Which day?" | No |
| B14 | conroy.js:333 | Sample follow-up leaves "[Owner to fill in: the real open times]". | "Which times are still open?" | Placeholder |
| B15 | conroy.js:1078 (`bizCurrency`), 1080 (`todayLine`); js/ai.js:59 to 80 (`businessContext`) | Money is in **JMD** unless the profile says otherwise; time is the phone's time zone; ai.js falls back to America/Jamaica when no country. | Currency is set from the country picked at Welcome step 1; if a person sells in another currency: "Which currency do your customers pay in?" | Country yes, currency no |
| B16 | conroy.js:255 (`websiteReply`) | "I'll build you a modern website" without asking anything. | What it should do (sell, take bookings, show work), the pages, the look, a name for the web address. | No |
| B17 | advice.js:72 to 76 (`countryOf`) | No country on the business means the account's or phone's country. | "Which country do you sell in?" | Asked at Welcome; guessed elsewhere |
| B18 | advice.js:391 to 425 (`productPhrase`, `productOf`) | Pulls "what you sell" out of the free text and uses it in messages. | "In a few words, what do you sell?" when the phrase found is weak. | No |
| B19 | advice.js:308 to 352 (`registerAnswer`, `taxAnswer`) | Registering and tax: "I won't guess a deadline or a rate", and names the office to ask. | (already refuses to guess) | **Yes** |
| B20 | advice.js:372 to 385 (`planPriceAnswer`) | Only states the Enterprise price; "I won't guess the price of any other plan." | (already safe) | **Yes** |
| B21 | js/brain.js:358 to 367 (`RX`), 379 to 392 (`heuristicExtract`), 394 to 404 (`learnFrom`) | Saves sentences as memories without asking (any amount of money becomes "Price mentioned", 359). A "Saved to Conroy's Brain" chip with Undo shows afterwards (conroy.js 742). | For prices, hours and customers: "Should I remember that your price is US$40?" | After the fact (Undo) |
| B22 | conroy.js:1133 to 1155 (`moneyReply`) | Fills a money card from what was typed (see B.3). | See B.3. | Partly |

### B.2 Welcome and the five-things plan (js/views/welcome.js)

| # | Where | What he assumes | Question that would avoid it | Asks today? |
|---|---|---|---|---|
| B23 | welcome.js:79 (`KINDS`), 326 (`detect`), 377 (`localRead`) | The industry, from key words in what the person wrote, when the AI is not there. | "Is this right: a food business?" with a change button. | No |
| B24 | welcome.js:424 (`workingName`) | A working business name made from the idea. | "Do you have a name yet?" (the field exists; the guess fills it). | Partly |
| B25 | welcome.js:269 to 275 (`TIME`, `BUDGET`) | Time and budget, from words like "weekends" or "little money". | "How many hours a week can you give it?" and "How much can you put in to start: nothing, under US$100, more?" | Only in the explore path hint (1004, free text) |
| B26 | welcome.js:1182 to 1186 | Every plan is "with little or no money up front", for everyone. | The budget question in B25. | No |
| B27 | welcome.js:458 (`ACTIONS_SPEC`), 476 (`planInput`) | The AI must give exactly five actions, digital first (WhatsApp, social media, pre-orders, Storefront, Auto Post, QR codes), with an example time "Friday 7 pm". | The goal for the next 30 days, the best customer, where they sell now, the price, the hours. | No |
| B28 | welcome.js:1192 to 1197 (`goPlan`), 1199 to 1215 (`runPlan`), 246 (`GENERIC`), 261 (`EXPLORE_ALL`) | The five actions are set without a single question, filled up from a general list when the AI gives fewer than five. | Two or three tap questions before the plan (see B27). | No |
| B29 | welcome.js:996 to 1017, 1070 | The "tell me" step asks only what they do, the industry, the business name and their first name. Country is asked at step 1. | Add: who buys, price range, where they sell, goal. | Partly |

### B.3 Money cards (js/conroy-money.js)

| # | Where | What he assumes | Question that would avoid it | Asks today? |
|---|---|---|---|---|
| B30 | conroy-money.js:70 (`priceIn`) | A bare number ("at 40") is US dollars. | "Is that US$40 or J$40?" | No |
| B31 | conroy-money.js:167 | No code given: makes one up, `SAVE` plus the percent (for example SAVE20). | "What should people type at checkout?" (offer SAVE20 as a suggestion). | No |
| B32 | conroy-money.js:181 | No "every month" means a one-time payment. | "One payment, or every month?" | No |
| B33 | conroy-money.js:270 to 283 | Refund: the sale named, else the last sale shown in chat, else the newest sale that can be refunded, for the full amount left. | "Which sale, and all of it or part?" | No (Confirm still needed) |
| B34 | conroy-money.js:293, 301 | Receipt: US$ if any item has a price, otherwise the business currency (JMD when unknown); paid today. | "When did they pay, and in which currency?" | No |
| B35 | conroy-money.js:187 to 193 (`missingOf`), 196 to 209 (`MONEY_SYSTEM`, "never invent") | Missing title, price, buyer, items or code are marked on the card for the person to fill in; nothing happens without Confirm. | (already partly asks) | **Partly** |

### B.4 Storefront, Auto Post, Create, Health, CRM

| # | Where | What he assumes | Question that would avoid it | Asks today? |
|---|---|---|---|---|
| B36 | store.js:779 to 790 (`openEditor`) | Kind is "Guide"; the cover layout is picked by count; the title hint comes from his own ideas. Price is left empty and must be at least US$9 (49, 73). | "What are you selling: a guide, an e-book, templates, a course?" | Price yes, kind no |
| B37 | store.js:937 | "Write it for me" needs a title: "Add a title first, so I know what to write about." | (already asks) | **Yes** |
| B38 | store.js:998 | The quick description leaves "[Say what the buyer gets in one line.]". | "What will the buyer be able to do after reading it?" | Placeholder |
| B39 | store.js:1003 to 1025 (`askIdeas`) | Three product ideas from the profile alone. | "Who would buy it, what do people ask you for help with, and what price range?" | No |
| B40 | autopost.js:55 (`openOn`), 90 (`quietDays`) | A real business is open every day, so any day is a good posting day; the first quiet day is picked. | "Which days are you open?" | No |
| B41 | autopost.js:144, 164 (platform), 476, 541 (time) | Instagram, at 10:00. | "Where do you post, and what time do your customers look?" | No |
| B42 | autopost.js:114 to 115 | Starter caption ends "Prices from [YOUR PRICE]". | The price. | Placeholder |
| B43 | create.js:554 (`ctaFor`), 564 (`templateFor`), 573 to 598 (`localSpec`), 582 | The call to action ("Book your spot", "Order today", "Shop now", WhatsApp if a number is saved), the style, and a stock line "Made with care, every day." | "What should people do after they see it: call, WhatsApp, book, buy?" | No |
| B44 | create.js:1249 | The AI design follows the sales and honesty rules (no made-up prices or reviews). | (safe) | n/a |
| B45 | health.js (eight tap questions, panel at 229) | The check asks eight fixed questions and scores only those answers. | (already asks) | **Yes** |
| B46 | js/views/crm.js:74; js/crm.js:84 to 91 (`defaultAreas`), 224, 305 | Setup starts with Sales and Accounting ticked, one person each; each department gets standard access areas from its name; the first person in a department becomes its manager. | "Who leads this department?" and "What should this person see?" (both can be changed later). | Editable, not asked |
| B47 | js/views/crm.js:607, 625 to 629 | Sales tax: shows "Add your rate"; the person types it; Conroy never assumes it. | (already asks) | **Yes** |
| B48 | js/views/notes.js:434 (`SUM_PROMPT`), js/views/account.js:464 | Summaries and read-backs: "only list a next action the owner wrote", "use only what they wrote". | (safe) | n/a |
| B49 | Research | No research feature in the preview. The real one should ask what decision it is for, which country or market, and how recent. | Scope questions before starting. | n/a |
| B50 | Website builder | Not built; see B16. | See B16. | n/a |

**Count for Part B:** 50 entries. 31 are guesses, where he acts on what was typed or picked without asking (8 of those ask part of what is needed: B8, B15, B17, B22, B25, B29, B36, B46). 7 leave a gap such as [YOUR PRICE] or ask only after acting (B4, B6, B14, B21, B24, B38, B42). 7 already ask or refuse to guess (B7, B10, B19, B20, B37, B45, B47). 1 partly asks on a card before Confirm (B35). 4 are safe or not built (B44, B48, B49, B50). Sales help (B2 to B9, B11) and the five-things plan (B25 to B28) hold the most guesses.

---

## C. CRM seats today

**How it works now.** One seat is one person. Seats = the owner + every person in every department, including "open seats" that do not have a name yet (js/crm.js:15, 258 to 261). Monthly total = seats × US$25 (js/crm.js:263). There is no idea of a department plan, a shared seat or a split price. Each person has their own name, email, role (manager or staff) and access areas. The price lives in **two separate constants** (js/crm.js:40 and js/advice.js:53) plus many hard-coded "US$25" strings. content/plans.json has the Enterprise plan, but **no JavaScript file reads plans.json** (a later plan in docs/ROUND-4-PLAN.md 392 to 393 says the constants should read from it).

Note for the builder: the owner's December decision ("US$25 per person a month, as many seats as needed") is what the preview shows. The real app's plan v2 has different Judy prices (Team Standard US$50 a seat and up). Any new department pricing has to replace both, and "several people share a department seat" must still mean each person signs in as themselves; only the price is shared, never a login.

### C.1 Code that counts or prices seats

| # | Where | What it is |
|---|---|---|
| C1 | js/crm.js:40 | `export const SEAT_PRICE_USD = 25;` (comment at 5) |
| C2 | js/crm.js:258 to 261 | `seats(org)`: `1 + all people in all departments` (comment at 15: "open seats count: a seat is a place for a person") |
| C3 | js/crm.js:262 to 263 | `monthlyUSD(org) = seats(org) * SEAT_PRICE_USD` (comment at 16) |
| C4 | js/crm.js:41 | `SUGGESTED_DEPARTMENTS`: Sales, Accounting, Customer service, Operations, Marketing, Human resources |
| C5 | js/crm.js:24 to 31 | Org shape: `departments: [{ id, name, people: [{ id, name, email, role, areas }] }]` |
| C6 | js/crm.js:84 to 91, 108 to 110, 121 | `defaultAreas` by department name; up to 500 people per department; up to 60 departments |
| C7 | js/crm.js:164 to 206 | Sample org: Customer service (2), Accounting (1), Marketing (1), so 5 seats with the owner |
| C8 | js/crm.js:214 to 233 | `create()`: each department gets n open seats (0 to 500), the first one a manager (224) |
| C9 | js/crm.js:273, 287 to 296, 300 to 308, 310, 322 | `people()`, add, rename and remove department, add person ("Add a person (a seat)"), update person, remove person |
| C10 | js/advice.js:53 | `export const ENTERPRISE_SEAT_USD = 25;` (second copy of the price) |
| C11 | js/advice.js:54 | `ENTERPRISE_FACT = 'Enterprise is US$25 per person a month, as many seats as needed'` |
| C12 | js/advice.js:64 | The AI's PLANS rule quotes `ENTERPRISE_FACT` |
| C13 | js/advice.js:369 to 385 | `planPriceAnswer`: 373 "Enterprise is US$25 per person a month, as many seats as you need."; 375 "Your team has 1 seat (you), so that is US$25 a month."; 376 "{n} seats … {n} × US$25 = {total} a month" (works out the total with `ENTERPRISE_SEAT_USD`); 377 "Adding a person adds a seat. [Owner to confirm: billed monthly; the owner counts as a seat]" |
| C14 | js/views/conroy.js:39 (import), 154 (chip "How much will my team plan cost a month?"), 174 (spots "seats", "per person", "enterprise"), 307 (sample answer, `crm.seats`), 1409 (answer for a real business), 1045 (AI facts quote `ENTERPRISE_FACT`) | Conroy's answers about the team price |
| C15 | js/ai.js:68 | Tells the AI the business is CRM-only |

### C.2 Screens

| # | Where | What it shows |
|---|---|---|
| C16 | js/views/welcome.js:26 to 33 (header comment), 556 to 558 (steps: company, owner, departments, seats, plan, password) | CRM-only sign-up path |
| C17 | js/views/welcome.js:1321 to 1343 (departments; a new one starts at 1 person, 1339), 1383 to 1385 (errors) | Departments step |
| C18 | js/views/welcome.js:748 to 754, 1389 to 1437 | "WHO NEEDS ACCESS?" step: "For each department, how many people need the CRM? Count the head of the department too." (751); steppers up to 500 (1391); "{n} people with access, plus you." (1407); "One less person in {name}", "One more person in {name}", "People in {name}" |
| C19 | js/views/welcome.js:757 to 762, 1439 to 1457 | "YOUR PLAN." card: price per person (1442, 1448 "per person a month"), "As many seats as you need." (1449), rows "You (owner)" 1 and each department (1450 to 1453), "{n} seats × {price}" (1455), "{amount} a month" (1456); notes "Owner to confirm: billed monthly, and the owner counts as a seat." (761) and "Nothing is charged in this preview…" (762) |
| C20 | js/views/crm.js:14 (header), 74 (setup starts with Sales 1, Accounting 1), 105 to 114 (setup form: "People per department", "How many people in each department need access?", plan line 111, owner-confirm 113), 130 to 141 (steppers and sum: "{n} seats, you included · {total} a month", worked out at 141 with `SEAT_PRICE_USD`), 149, 156, 168 (adding and stepping, up to 500) | CRM setup inside the app (for a business that has no CRM yet) |
| C21 | js/views/crm.js:297 to 306 | Header: "{n} seats", "{n} departments" |
| C22 | js/views/crm.js:245 to 246, 357 to 388, 889 to 902 | Org chart: "Open seat", "{n} open seats", "Seats paid for, waiting for a name." (372), "{n} seats" per department (388); "View as" list groups open seats |
| C23 | js/views/crm.js:720 to 745 | "Seats & plan" card: "Enterprise · US$25 per person a month · as many seats as you need" (729), seats used (732), monthly total (733, `monthlyUSD`), rows owner + each department (735 to 737), "Add seats" (740), "Adding a seat is adding a person to your team." (741), owner-confirm line (743), "Prototype: nothing is charged here." (744) |
| C24 | js/views/crm.js:868 | Menu row "Seats & plan · Enterprise · US$25 per person a month" |
| C25 | js/views/crm.js:926, 949, 961, 989, 996, 1012, 1044 | "The owner sees everything and counts as a seat."; "Leave it empty to keep an open seat…"; add-person sheet heading "Adds a seat · US$25 a month"; "Added {name}. One more seat." / "Added an open seat"; "Removed an open seat"; "Remove {dept} and its {n} seats?"; department defaults note |
| C26 | js/views/tools.js:136 to 149 | Tools CRM tile: "{n} seats" (138), "US$25 per person a month · as many seats as you need" (146) |
| C27 | js/views/home.js:620 to 630 | Home CRM card: "{n} seats" (622) |
| C28 | js/views/account.js:15, 208, 209 | Account: "Enterprise · US$25 per person a month, unlimited seats" (208; note it says "unlimited", the others say "as many as you need"); "{n} seats · {total} a month" link (209) |
| C29 | js/app.js:283, 299 | "CRM & Accounting" label; a CRM-only business opens on #crm (no price) |
| C30 | css/views/crm.css:310 to 317 onward (`.crm-plan…`), css/views/welcome.css:267 to 285 (`.wl-seats`, `.wl-ent`), css/views/account.css:178 to 180, css/views/tools.css:307 | Styles for the plan and seat blocks (layout only) |

### C.3 Content, words and translations

| # | Where | What it is |
|---|---|---|
| C31 | content/plans.json:101 to 112 | Enterprise plan: price `{ amount: 25, currency: USD, per: month, unit: person }` (105), blurb "Teams and the CRM, as many seats as needed" (106), includes crm and seats (107), limits seats "As many as needed" (108), billing owner-confirm (109), notes (111). Also 20 (status line), 56 to 57 (features "crm" and "seats"), 71, 81, 94 (other plans: "per account or per person" left for the owner). Not loaded by the app. |
| C32 | content/app.json:10, 14, 23, 42, 43 | Description of the app: "US$25 per person a month, as many seats as needed", "seats x US$25", open owner questions on billing |
| C33 | content/strings.en.json, seat and price words: 16, 22, 87, 89, 104 to 108, 155, 160, 168 to 171, 277 ("ACCESS?"), 337, 367, 370, 373, 374, 376, 435, 1325 to 1329, 1394, 1445, 1726, 1733, 1971, 2228, 2468, 2474, 2546, 2604, 2713, 2722, 2739, 3096, 3097, 3131, 3354 to 3358, 3904, 4426 ("WHO NEEDS"), 4821, 4822 | The English source list for translation. Prices are placeholders ({0}, {price}, {total}), so "US$25" itself is filled in at run time. |
| C34 | content/strings.en.json, department words: 56, 57, 143, 159, 303, 1068 to 1072, 1258, 1340, 2252, 2757, 2773, 3106, 3700, 3892, 4210, 4667, 4717 | Department names, labels and errors |
| C35 | js/i18n/ar.js, de.js, es.js, fil.js, fr.js, hi.js, ht.js, it.js, ja.js, jam.js, ko.js, nl.js, pt.js, ru.js, sw.js, tr.js, vi.js, yo.js, zh.js | 19 translation files, each with 38 seat or "per person" entries (fil.js has 41), at about the same line as strings.en.json plus 2 (for example es.js 91, 107, 110, 171 to 173, 375, 378, 1327 to 1331, 2606, 2741, 3906, 4823, 4824). None has a literal "US$25". The "[Owner to confirm…]" line is left in English on purpose (es.js 24). A new pricing model means new English keys in strings.en.json and all 19 files. |

### C.4 Tests and docs that will break or go stale

| # | Where | What it checks or says |
|---|---|---|
| C36 | tools/qa.js:65, 579 to 596, 760, 787 to 788, 801, 923, 1058 | QA expects "4 seats × US$25" = "US$100 a month", "7 seats × US$25" = "US$175 a month", "US$25 per person a month", "As many seats as you need", "Owner to confirm", and `crm.seats` / `crm.monthlyUSD` values |
| C37 | README.md:33; docs/SECURITY.md:255; docs/ROUND-4-PLAN.md:386 to 397, 495; docs/VIEW-CONTRACT.md:845 to 847, 906, 929 to 932, 947 | Docs that state US$25 per person, the two constants and seats × 25 |

**Count for Part C:** 37 entries: 15 in code that counts or prices seats, 15 on screens (plus styles), 5 in content, words and translations (covering 1 English list and 19 translation files with 38 to 41 seat entries each), and 2 in tests and docs. The price "25" is set in 2 constants and written out by hand in 11 more places in the code and plans.json (content/app.json and the docs not counted): js/advice.js 54, 373, 375, 376; js/views/crm.js 111, 729, 868, 961; js/views/tools.js 146; js/views/account.js 208; content/plans.json 105 (not wired). Wording differs in one place: Account says "unlimited seats", everywhere else says "as many seats as you need".
