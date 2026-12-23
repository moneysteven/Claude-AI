# Build brief: preview round 5 (22 December 2026 requests)

For the builder of the Meet Conroy preview at `/home/user/Claude-AI/apps/meet-conroy` (phone-first web app, plain
JavaScript, 19 languages). Build in the order of the parts below: **A** the thinking brain, **B** asking before
guessing, **C** the CRM price (decided by the owner on 23 December 2026; rewritten that day), **D** the business
operating system screens. Each part lists the files to change, the exact English words, and what the reviewer checks.

Designs behind this brief (read them for the reasons; this brief is what to build):
`crm-seats.md`, `ask-first.md`, `thinking-brain.md`, `business-os.md`, `os-feature-map.md` and `preview-survey.md`, in
`/tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad/dec22/` today, and in
`/home/user/meet-conroy/docs/design/2026-12-22/` once copied (business-os.md 9.2).

---

## 0. Before you start (applies to every part)

1. **Finish the 17 December work first** and commit it. These parts are added alongside it without slowing it: the
   thinking brain is self-contained and goes in first. Parts B, C and D follow once the owner has answered the
   questions each part names (CHANGES-2026-12-22.md item 1, reworded as in business-os.md 9.2).
2. **Find places by function and by the words in the code, not by line number.** The 17 December edits move lines.
   `preview-survey.md` gives line numbers as they were on 22 December; use them only as a starting point.
3. **Words.** Every new customer-facing string goes through `t()` and into `content/strings.en.json`, then into all
   19 language files (`js/i18n/ar.js`, `de.js`, `es.js`, `fil.js`, `fr.js`, `hi.js`, `ht.js`, `it.js`, `ja.js`,
   `jam.js`, `ko.js`, `nl.js`, `pt.js`, `ru.js`, `sw.js`, `tr.js`, `vi.js`, `yo.js`, `zh.js`). Lines in square brackets
   that start "Owner to confirm" stay in English on purpose, as today.
4. **Wording rules for every customer string.** Never "free" or "no cost" (say "included" or "at no extra charge",
   and only when exactly true). No emoji. "Smart", never "AI". "Remove business", never the other word. The exact
   phrase "I'm here for you". Plain words for people who are not comfortable with computers. No coach's phrases
   (the list in part D, D.6). Conroy never says "Want me to" or "Would you like me to".
5. **Security in the preview.** Nothing secret in the page. Anything that would be a real rule (who may pay, who may
   change access) is shown as "In the real app this is checked on the server" where it matters. Each person signs in
   as themselves; the preview never suggests sharing a password.
6. **Checks after every part** (all must pass before the next part starts):
   - `node tools/qa.js` (with the new checks each part adds),
   - `node tools/build_dict.js --all --check`,
   - `node tools/extract_strings.js --check`,
   - screenshots with `tools/shot.js` at phone **390** and laptop **1440**, in **Night** and **Day**
     (`--theme=day`), and in **Arabic** (`--lang=ar`), for every screen the part touches, for example
     `node tools/shot.js conroy 390,1440 --theme=day` and `node tools/shot.js conroy 390,1440 --lang=ar`,
   - **reduced motion**: run the screens with Playwright `reducedMotion: 'reduce'` (and once by hand with Chrome
     DevTools Rendering, "prefers-reduced-motion: reduce").

---

## Part A. The thinking brain, and every waiting spot it replaces

Design: `thinking-brain.md` (all sections). Owner question first (thinking-brain.md section 11): the two exceptions
(nothing under a third of a second; the CRM web app keeps grey blocks except where Conroy works). The preview part
does not wait on it: the 300 ms rule is built as designed.

### A.1 Files to change

| File | Change |
|---|---|
| `js/thinking.js` (new) | `<conroy-thinking>` element, `createThinking()`, `withThinking()`, the built-in 19-language "Loading…" list (used before the language file loads), the ring SVGs built from `brainGraph()` in `js/orb.js`. Attributes and methods exactly as thinking-brain.md 1.1. Sets `--tb-sync` with `root.style.setProperty('--tb-sync', -(performance.now() % 1600) / 1000 + 's')` and `--tb-sync-slow` from `performance.now() % 3200` (1.4, 2). |
| `js/orb.js` | Export `watchVisible()` (the shared IntersectionObserver); put the canvas thinking wave and glow on the 1.6 s beat; draw at 30 frames a second on low-end phones; the CSS light for marks under 100 px in the thinking state (the chat's 40 px brain button). |
| `css/components.css` | The `.tb` block (thinking-brain.md 1.2 to 1.7), `.skel::after` on `var(--tb-beat)`, the reduced-motion exception (section 2), placed **after** the `prefers-reduced-motion` rule in `css/base.css` or more specific (as written). Remove the `.cx-brain.is-busy::after` spinning ring and the `.dl__i-busy` spin; the PIN dots stop pulsing while checking. |
| `css/views/conroy.css` | Remove `.cx-think__net` and its animations. |
| `assets/brand/emblem-96.webp` (new) and `sw.js` | Add the 96 px emblem to the precache list beside emblem-256 and emblem-512. |
| Views | Every spot in thinking-brain.md 5.1 (A1 to A50) gets the size, words and way out in that table. Named by function: `showSkeleton()`, `route()`, `viewCSS()` (js/app.js); `db()` (js/made.js); `fontsReady()` (js/views/card.js); `once()` (js/views/create.js); `thinkHTML()` and `reply()` (js/views/conroy.js: drop `static` on the answer bubble's mark while pending); `moneyReply()`; `renderThinking()` and the plan wait (js/views/welcome.js); the lock screen's PIN, password and face checks (js/lock.js); `showScan()` (js/views/health.js); the Storefront QR panel, "Write it for me" and product ideas (js/views/store.js); the payment-link QR (js/money.js); `setDlState()` and `runDownload()` (js/ui.js); the data ZIP (js/views/my-data.js); the Library ZIP (js/views/library.js); the notes summary (js/views/notes.js); the account read-back (js/views/account.js); the design maker (js/views/create.js); Auto Post (js/views/autopost.js); the QR maker (js/views/qr.js). |
| The four spots where the person is the wait | A14 and A41 (Face ID or fingerprint switches), A19 (face lock), A44 (recording a video): the **calm idle emblem** (`<conroy-mark state="idle">`) with the words, never a pulsing brain (TB-4). |
| `docs/kit.html` | A "Thinking Brain" section: small, medium and large; steps; real progress; the slow message with Try again; a button with a small brain; the idle emblem with "Follow the prompt on your phone". |

Sizes (thinking-brain.md 1.3): **small** 24 px (20 px in a button, 20 to 32 px with the text size); **medium** 64 px
phone, 72 px tablet, 80 px laptop; **large** 132, 152, 160 px, never more than 30% of the screen height. Counts: 18
small, 19 medium, 3 large, 4 idle, 6 kept or none.

### A.2 Exact English strings (new; all through t() and the 19 files)

- "Conroy is thinking…"
- "Getting it ready…"
- "Loading…" (also in js/thinking.js's built-in 19-language list)
- "Checking…"
- "Saving…"
- "Sending…"
- "This is taking longer than usual."
- "Try again"
- "You're offline. I'll try again when you're back online."
- "I could not finish this right now. Please try again in a minute."
- "Follow the prompt on your phone"
- "Show what you have so far"
- "Recording… {n} seconds"
- "Taking you to Whop's secure checkout…"
- "Checking your payment…"
- "Getting your balance…"
- "Sending your refund…"
- "Loading your customers…"
- "Making your report…"
- "Making your QR code…"
- "Building your website…"
- "Researching…"
- "You can leave this screen. I'll tell you when it's ready." (only where the build keeps running, A49)
- "done" (screen readers only, on a finished step)
- Welcome read steps: "Reading what you wrote", "Finding what kind of business it is", "Writing it back to you"
- Welcome plan steps: "Reading your answers", "Choosing your five things", "Putting them in order"
- Website steps: "Writing your pages", "Choosing pictures", "Checking it on a phone"
- Research steps (the one list, also used by parts B and D): "Understanding your question", "Finding sources",
  "Checking the facts", "Writing your answer"
- "Conroy is writing…" (already in the preview for Storefront and Auto Post: check it exists in all 19 languages)

Existing words that stay: "Reading what you wrote…", "Making your plan…", "Use my quick read instead", "Use the quick
design instead", "Conroy is thinking about what you could sell…", "On it. Writing your post…", "Conroy is reading
it…", "Getting a secure link…", "Checking it scans…".

### A.3 Reviewer checks

1. **tools/qa.js gains:**
   - every `aria-busy` area has a brain, or a busy control with words;
   - no brain animation repeats faster than once a second (fail under 0.34 s);
   - under `reducedMotion: 'reduce'`, `getAnimations()` shows the 3.2 s fade running on `.tb__glow` and `.tb__halo`,
     no transform, no rings, and the chat's large mark fades in its thinking state;
   - two brains on one screen report the same `currentTime` modulo 1.6 s, and ring 2 and ring 3 lag ring 1 by
     0.2 s and 0.4 s (TB-1);
   - the Face ID, fingerprint, face lock and recording spots show no pulsing brain (TB-4);
   - every string in A.2 exists in all 19 languages; none contains "AI", "free", "no cost" or an emoji.
2. **Frames.** Freeze with `document.getAnimations().forEach(a => { a.pause(); a.currentTime = T })` at T = 0, 0.48,
   0.68, 0.8, 0.88 and 1.6 s: glow smallest at 0 and largest at 0.8; rings brightest in turn at about 0.48, 0.68 and
   0.88; frames 0 and 1.6 identical.
3. **Screenshots**: `node tools/shot.js docs/kit.html 390,1440` in Night, Day and Arabic; then each changed screen
   (conroy, welcome, store, money, create, autopost, health, account, my-data, library) at 390 and 1440 in Night, Day
   and Arabic. In Arabic the small brain sits to the right of its words and progress fills from the right.
4. **Reduced motion**: frames at 0, 0.8, 1.6, 2.4, 3.2 s; only the opacity changes; the words show on every size.
5. **Time-out**: stub `ai.ask()` to wait 24 s; "This is taking longer than usual." and Try again at 20 s (15 s for the
   Welcome read and plan, 17 s for the design maker); Try again starts one new attempt.
6. **Cheap phone**: Chrome DevTools, 6x CPU slowdown, 10 s of chat thinking: no frame over 50 ms; Layers panel shows
   at most 6 layers per brain. The 4 MB layer rule is decided on the test phone before release (TB-6); one build.
7. **Screen readers**: the words are read once; "Conroy is thinking" is heard once in the chat, not twice.

---

## Part B. Asking before guessing, in Conroy

Design: `ask-first.md` sections 1 to 6 (rule, card, question bank, research, prompt text, tests). Owner questions
first: ask-first.md section 7 (the "just do it" preference and how long it lasts; the research limits).

### B.1 Files to change

| File | Change |
|---|---|
| `js/ask.js` (new) | The offline brain: `BANK` (question bank, keys as ask-first.md 5.1, dotted job keys such as `sales.message`, `mkt.post`, `store.product`, `fin.payment_link`, `research.market`, `plan.five_things`), `needed(job, { profile, text, ctx })`, `card(el, plan)`, `save(profile, answers)`, `basedOn(used)`. Reads `profile.facts`, Conroy's Brain, js/crm.js, js/data.js, `priceIn()` from js/conroy-money.js, `productOf()` and `countryOf()` from js/advice.js. |
| `css/components.css` | The question card (`.ask`), its tap answers (at least 44 px tall), the "Then I'll" line, the main button, the "Based on" line with tappable facts. |
| `js/advice.js` | Add the `ask` part to `RULE_PARTS` after `sales`, and replace the `honesty` part: exact text in ask-first.md 5.2. |
| `js/views/conroy.js` | In `instructions()`: replace "if something is unknown, say so plainly, ask, or write [Owner to fill in: …]." with "if something you need is unknown, ask first (ASK); write [Owner to fill in: …] only where they skipped it." `reply()` and the `ask()` callers parse `[[ASK]] … [[/ASK]]` and `[[WILL]] … [[/WILL]]` like `[[CAPTION]]` today, keep only keys allowed for the job and not already known, show the card, and send the answers back as "ANSWERS: key = value (or SKIPPED)". Every quick answer that writes for a customer calls `ask.needed()` first: every place in ask-first.md 5.3 (B1 to B18, B21, B22, B49, B50), named there by function and string. |
| `js/conroy-money.js` | Money cards: `priceIn()` no longer assumes US$; no made-up `SAVE` code; no assumed one-time payment; no guessed refund sale or amount; no assumed receipt date or currency (B30 to B35). The Confirm card shows the facts Conroy chose (below). |
| `js/views/welcome.js` | The five-things card before `runPlan()` (B25 to B29); confirm the industry read (`localRead()`); no made-up name (`workingName()`); remove "with little or no money up front" unless they chose it. In the setup prompt, before "Never invent facts they did not give.", add: "The goal for the next 30 days, where customers find them, and what they can put in are given below when they answered; where it says SKIPPED, choose low-cost steps." |
| `js/views/store.js` | Storefront: ask what they are selling (`openEditor()`), no "[Say what the buyer gets in one line.]" gap, ideas card before `askIdeas()` drafts the best one (B36 to B39). |
| `js/views/autopost.js` | Open days, where they post and when, the price (B40 to B42). In the caption prompt replace "If you need a price, write [YOUR PRICE]." with "The price is given below when known. If it says SKIPPED, write [YOUR PRICE]." |
| `js/views/create.js` | Ask what people should do after seeing it (`ctaFor()`); drop "Made with care, every day." unless they said it (B43). |
| `js/brain.js` | A price in chat is not saved silently as "Price mentioned": one-tap chip instead (B21). |
| `js/views/crm.js`, `js/crm.js` | The first person is not made manager without asking (B46). |
| `js/data.js` | The sample salon asks "Which day?" where it now assumes Sunday (B13), so the card shows in the sample. |

**Sales** (ask-first.md 3.1): sales message, follow-up, objection, pricing, quote, the seven-day plan. The card
always ends in a finished message, ready to send. The B8 offer "Want me to write the WhatsApp message?" is removed:
Conroy asks the facts, then writes the message.

**Research** (ask-first.md 3.2 and section 4): the preview shows the card and a **sample result** in the section 4.3
order (Your question; Where and when; The answer; What I found; Sources; How sure I am; Next step), labelled
"Sample". The brain (part A, medium, research steps) shows while it "runs". One main button **[Start research]**;
under a quick result, **[Look deeper]**. For laws, tax and registration: "General guidance, not legal advice. For
legal decisions, speak to a lawyer."

**Offline brain:** with no Smart assistant, `ask.needed()` still shows the same card from the bank, then runs the
existing local answer with the real facts in place of [YOUR PRICE].

### B.2 Exact English strings (the card's frame; all through t() and the 19 files)

- "A few quick questions, so I get this right."
- "Type my own"
- "Skip, use your best judgement"
- "Then I'll {result}." (the result sentence comes from the job's "Then I'll" line in ask-first.md section 3, for
  example "Then I'll write your sales message for WhatsApp, ready to send, and a follow-up for Thursday.")
- Main buttons: "Write it", "Make the quote", "Start research", "Look deeper", "Build my website", "Make the link",
  "Make my plan"
- "I'll remember your answers about the business, so I don't ask again."
- "This uses about {amount} of your plan. Nothing is used until you tap {button}."
- "Based on:", "(you said)", "(your usual)", "(my choice)"
- "Same as last time: {value}"
- "Remember {price} as your price for {product}?" with [Yes] [No]
- "Saved to Conroy's Brain" (existing)
- "Working out what I need to ask…" (only when working this out takes longer than 300 ms)
- Money and legal jobs after "just do it": "I used: {facts}. Change any of these before you confirm." (for example
  "I used: US$40 · one payment · for Rum cake. Change any of these before you confirm.")
- While the card waits, the chat status line reads "I'm here for you" and the emblem is idle.
- Research result headings: "Your question", "Where and when", "The answer", "What I found", "Sources", "How sure I
  am", "Next step"; "I looked into: {what}"; "For {place}. Checked on {date}."; "Sure", "Fairly sure", "Not sure";
  "no date shown"; "General guidance, not legal advice. For legal decisions, speak to a lawyer."

**The questions themselves** are the exact English in ask-first.md section 3 (the bank, about 140 strings) and the
"Question asked (exact)" column of ask-first.md 5.3. Examples that must match word for word: "What's the price?",
"Who are you sending it to?", "Is there a real offer right now?", "Do customers book a time with you, or order
something?", "What do happy customers say they love about it?", "Where do customers find you now?", "About how many
people could you message today?", "How much can you put in to start? You can skip this.", "How many hours a week can
you give it?", "What do you want most in the next 30 days?", "Which currency do your customers pay in?", "Which
country is the business in, or will it be?", "In a few words, what do you sell?", "Is this right: {industry}?", "Do
you have a name yet?", "How much, and in which currency?", "What should people type at checkout?", "One payment, or
every month?", "Which sale, and how much back?", "When did they pay, and in which currency?", "What are you
selling?", "What will they be able to do after?", "What do people often ask you for help with?", "Which days are you
open?", "Where do you post?", "When do your customers look at their phones most?", "After people see your post, what
should they do?", "Who leads this department?", "What should they be able to do?", "Which day?", "Which times are
still open?", "What will this help you decide?", "Which country or area?".

### B.3 Reviewer checks

1. **tools/qa.js gains:**
   - a card never has more than 3 questions;
   - at most 6 taps on a pick-one question and 8 on a pick-all question;
   - every question has "Type my own" and "Skip, use your best judgement";
   - the main button works with nothing answered and gives a result;
   - a saved business fact is never asked twice (answer once, ask the same job again: no card);
   - a money or legal job shows "I used: …" on its Confirm card after "just do it";
   - no bank string contains "free", "no cost", "AI" or an emoji;
   - "Want me to" and "Would you like me to" never appear in Conroy's own replies;
   - the sample salon asks "Which day?" for the Sunday message (B13).
2. **Test cases** from ask-first.md section 6 run by hand in the preview, both with the Smart assistant and offline.
3. **Screenshots**: the card in chat (`conroy`), the five-things card (`welcome`), the Storefront card (`store`), a
   money card with Confirm, and the sample research result, each at 390 and 1440, Night, Day and Arabic. In Arabic the
   taps wrap right to left and the "Based on" line reads right to left.
4. **Reduced motion**: the card appears with no sliding; the research brain fades slowly.
5. **Screen readers**: each question is a labelled group; the main button says what it does.

---

## Part C (decided 23 December 2026). The CRM price, everywhere the price shows

Design: `docs/design-2026-12-23/pricing-crm-enterprise.md`, section **"Owner's decision (23 December 2026)"** (the
decided prices, their margins and the example bills), with sections 1.1 to 1.3 (what each price includes, the shared
pool, the add-ons), 1.8 (the price before the cloud computer opens), 3.2 to 3.4 (Judy Enterprise) and the appendix (the
customer text, whose figures are replaced by the decided ones). The rest of that paper keeps its recommended figures
for reference only: **never build US$29, US$10 an extra person, US$15 a client block, US$12 an hour pack, US$300,
US$20 a person or US$225**. `crm-seats.md`'s US$25 a department is replaced (a dated note at its top); its other rules
stay. This replaces the 22 December Part C (the department price), which was never built.

**The owner's answer**, word for word: "Yes to all with the highest margin. Then start on the 6 step". Every decision in
the paper's section 8 is yes, at the top of its range. No owner question blocks this part; the few things the paper
leaves open are marked "[Owner to confirm: …]" below and stay in English, as today.

**The rule to build.**

- **The business:** **US$35 a month** while the cloud computer is not open (the preview: `CLOUD_COMPUTER_OPEN =
  false`), **US$39 a month** once it opens. The owner is the first person and is included. Any number of departments.
  It brings 250 Smart assistant questions and 5 GB a month (and 3 cloud computer hours once it opens), shared by the
  whole business.
- **Each extra person with a name: US$14 a month** (+70 questions, +1 GB). Places waiting for a name are not billed.
- **Client companies (accountants and bookkeepers): US$20 a month for each 10**, counted in tens and rounded up: 0 → 0,
  1 to 10 → 1, 11 to 20 → 2, 25 → 3, 60 → 6 (+50 questions and +5 GB each ten; +5 cloud computer hours once it opens).
- **Departments share one pool.** The owner can give a department its own share in the real app; the preview says so in
  one line and has no control for it.
- **Add-ons (shown, never sold in the preview):** 200 more questions US$16 until the next bill; 10 GB more storage US$5
  a month; 10 more cloud computer hours US$15 until the next bill, only once the cloud computer opens. A monthly limit
  for extras, US$50 unless the owner changes it; nothing is bought past it.
- **Monthly only, in US dollars, through Whop.** Nothing is charged in the preview.
- **The CRM is no longer called "Enterprise".** Judy Enterprise is a different product (US$400 a month for the
  organisation + US$25 a person, 10 to 300 people). The preview has no Enterprise screen: Enterprise lives only in
  Conroy's facts and `content/plans.json` (C.5, C.6).
- **Prices are in US dollars.** The preview shows no local estimate beside a plan price today, so none is added. If one
  is added later, it reuses `t('about {amount} (estimate)')` with J$ at US$1 = J$159.28, to the nearest J$10.

### C.1 Every place the price shows today, and what it becomes

Found by grep on 23 December 2026 (`25`, `seat`, `Enterprise`, `per person`, `a month`) in `js/`, `content/`, `docs/`,
`README.md` and `tools/qa*.js`. Find each place by its function and its words, not by line number.

| File | Function or place | Today | Becomes |
|---|---|---|---|
| `js/crm.js` | header comment; `SEAT_PRICE_USD`; `seats(org)`; `monthlyUSD(org)`; `create()`; `normalise()` | `SEAT_PRICE_USD = 25`; seats = the owner + every place, open ones included; monthly = seats × 25 | the model in C.2 (`seats` and `SEAT_PRICE_USD` removed; every caller below moves to `peopleCount`, `monthlyUSD`, `plannedUSD`, `bill`) |
| `js/views/welcome.js` | header comment (line about "the Enterprise plan"); people step `data-panel="seats"` (`renderSeats()`, `paintSum()`); plan step `data-panel="enterprise"` (static note and `renderEnterprise()`); `finishCRM()` (`crm.create`) | "Enterprise", "US$25 per person a month", "As many seats as you need.", "{n} seats × {price}", "Owner to confirm: billed monthly, and the owner counts as a seat." | C.3 and C.4 (the panel keeps its internal name `enterprise` and its classes `.wl-ent__*`, so existing selectors keep working; only the words and the sums change). `finishCRM()` passes `clientCompanies` |
| `js/views/crm.js` | header comment; `mountSetup()` (the "Your plan" section and `paint()`); `renderHero()`; `nodeHTML()` / `nameHTML` / `nameText`; `deptHTMLFull()`; `renderCloud()`; `renderPlan()`; `openMenu()`; `openViewAs()` (the people list pill); `openOwner()`; `openPerson()`; `openDept()` | "Enterprise · US$25 per person a month · as many seats as you need", "{n} seats", "Open seat", "Seats paid for, waiting for a name.", "Seats & plan", "Add seats", "Adds a seat · US$25 a month", "counts as a seat", "[Owner to confirm: billed monthly; the owner counts as a seat]" | C.4 |
| `js/views/tools.js` | `crmTile()` | eyebrow "Enterprise"; "{n} seats"; "US$25 per person a month · as many seats as you need" | C.4 |
| `js/views/home.js` | `crmCardHTML()` | "{n} seats" | C.4 |
| `js/views/account.js` | header comment (lines about "Plan: Enterprise"); `renderProfile()` | "Enterprise · US$25 per person a month, unlimited seats"; "Seats"; "{n} seats · {total} a month" | C.4 |
| `js/views/my-data.js` | `buildTextFiles()` (`crm/team.csv`) | `Name: 'Open seat'` | `'Waiting for a name'` |
| `js/advice.js` | header comment; `ENTERPRISE_SEAT_USD`; `ENTERPRISE_FACT`; `RULE_PARTS.plans`; `planPriceAnswer()` | "Enterprise is US$25 per person a month, as many seats as needed"; seats × US$25 | C.5 |
| `js/views/conroy.js` | the `advice.js` import; `adviceIntent()`; `feeAsk`; `sampleReply()` (the plan answer and its sample suffix); `instructions()` (the `FACTS:` sentence); `starterReply()` (the plan answer for a real business) | the Enterprise fact only; `{ seats: crm.seats(org) }` | C.5 |
| `content/plans.json` | `about`, `howToFill`, `status`, `updated`; features `seats`, `cloud-computer`; plans `plan-browser`, `enterprise` | "Known: Enterprise (US$25 per person a month)"; `enterprise` US$25 a person with `crm` | C.6 (new rows `crm` and `judy-team`, `enterprise` rewritten, new feature `client-companies`) |
| `content/app.json` | `enterprise_plan`; the `#tools` and `#crm` route lines; two owner-to-fill lines | "US$25 per person a month, as many seats as needed (teams and the CRM)" | C.6 |
| CSS | `css/views/welcome.css` (`.wl-ent…`, `.wl-seats…`), `css/views/crm.css` (`.crm-plan…`, `.crm-cc…`) | | rows for the bill lines, the client-company stepper (C.3), the add-on list; layout only, no new colours |
| Docs | `README.md` (the CRM paragraph and the `js/advice.js` row), `docs/SECURITY.md` 2.5, `docs/ROUND-4-PLAN.md` R4.2 ("Known only", `priceText`, the `plansIssues` check, owner question 1), `docs/VIEW-CONTRACT.md` §15 intro, §15.2 and §15.4 | "US$25 per person a month", "seats × 25" | C.7 |
| `tools/qa.js` | the CRM sign-up flows (two), the round 3 org check, the Seats & plan check, the "Viewing as" owner-controls check, the Enterprise answer check | expects "4 seats × US$25", "7 seats × US$25", "US$175", "per person a month" | C.8 (each replaced by an equal or stronger check) |

`js/i18n/*.js`: the old strings leave `content/strings.en.json` and all 19 files when the code stops using them (the
usual `tools/extract_strings.js` then `tools/build_dict.js` run).

### C.2 The pricing model in `js/crm.js`

```js
// The CRM price, decided by the owner on 23 December 2026 (docs/design-2026-12-23/pricing-crm-enterprise.md,
// "Owner's decision"). US$ a month, billed monthly through Whop. Nothing is charged in the preview.
export const BUSINESS_USD = 39;               // the business, once the cloud computer opens
export const BUSINESS_BEFORE_CLOUD_USD = 35;  // until then (no cloud computer hours)
export const CLOUD_COMPUTER_OPEN = false;     // the preview: "The cloud computer runs in the real app."
export const EXTRA_PERSON_USD = 14;           // each extra person with a name
export const CLIENT_BLOCK_USD = 20;           // each 10 active client companies, rounded up to tens
export const CLIENT_BLOCK_SIZE = 10;
export const QUESTIONS_PACK_USD = 16;         // 200 more Smart assistant questions, until the next bill
export const STORAGE_PACK_USD = 5;            // 10 GB more storage, a month
export const HOURS_PACK_USD = 15;             // 10 more cloud computer hours, until the next bill (only once it opens)
export const EXTRAS_LIMIT_USD = 50;           // the default monthly limit for extras (the owner can change it)
export const ALLOWANCE = Object.freeze({      // shared by the whole business
  business: { questions: 250, gb: 5, hours: 3 },
  person:   { questions: 70,  gb: 1, hours: 0 },
  block:    { questions: 50,  gb: 5, hours: 5 },
});
```

| Function | Returns |
|---|---|
| `cloudOpen(opts?)` | `opts.cloudOpen ?? CLOUD_COMPUTER_OPEN` (tests pass `{ cloudOpen: true }` to check the later price) |
| `businessUSD(opts?)` | 39 when the cloud computer is open, else 35 |
| `peopleCount(org)` | 1 (the owner) + every person with a name. Replaces `seats(org)` everywhere a count is shown or billed |
| `openPlaces(org)` | places waiting for a name (not billed) |
| `clientCompanies(org)` | `org.clientCompanies`, a whole number from 0 to 5,000 (default 0) |
| `clientBlocks(n)` | `Math.ceil(n / 10)` for n ≥ 0 (0 → 0, 1 → 1, 10 → 1, 11 → 2, 25 → 3, 60 → 6) |
| `priceFor({ people, clientCompanies }, opts?)` | `businessUSD + 14 × max(0, people − 1) + 20 × clientBlocks(clientCompanies)`. Welcome uses it before an org exists |
| `monthlyUSD(org, opts?)` | `priceFor({ people: peopleCount(org), clientCompanies })`: what the business pays today |
| `plannedUSD(org, opts?)` | the same with places waiting for a name counted as people ("when everyone has joined") |
| `allowance(org, opts?)` | `{ questions, gb, hours }` for the billed count: 250 + 70 × extra people + 50 × blocks; 5 + 1 × extra people + 5 × blocks; hours 3 + 5 × blocks once the cloud computer opens, else 0 |
| `bill(org, opts?)` | `{ cloudOpen, business, people, extra, open, clientCompanies, blocks, lines: [{ key: 'business' \| 'people' \| 'clients', n, unit, usd }], total, planned, allowance }`: one source for every screen and for Conroy's answer |

- `create({ …, clientCompanies })` stores it; `normalise()` keeps `clientCompanies` (a whole number, 0 to 5,000,
  default 0). `create()` keeps its internal `departments: [{ name, seats }]` parameter (never shown to anyone), so the
  existing checks that create orgs keep working.
- The sample salon's org has the owner and 4 named people and no client companies: **US$91 a month** (US$95 once the
  cloud computer opens).
- Header comment rewritten to this list. `seats(org)` and `SEAT_PRICE_USD` are removed, not kept as aliases, so a stale
  caller fails loudly in `node --check`-plus-QA rather than showing a wrong count.

### C.3 The CRM-only sign-up price step (`js/views/welcome.js`)

- **People step** (`data-panel="seats"`, eyebrow and title unchanged). The steppers still count the other people in each
  department; the owner is added once, as the first person. Under the existing sum line, a new live line
  (`.wl-seats__price`, in the same `aria-live="polite"` region): "{total} a month when everyone has joined", from
  `crm.priceFor({ people: 1 + people(), clientCompanies: C.clients })`. It changes as each stepper changes.
- **Plan step** (`data-panel="enterprise"`, title "YOUR PLAN." unchanged). The card (`[data-ent]`) shows, top to
  bottom: the eyebrow "CRM & Accounting" and the company; the three price lines; "Your team" (you, then each department
  with its number of people); the **client-company question with a stepper** (−, a number box, +; 0 to 5,000; the same
  `.wl-step` pattern and 44 px buttons as the people step); the bill lines; the calculation (`.wl-ent__calc`); the
  total (`.wl-ent__sum`); "Today that is …" when places are waiting; then the notes. **The total, the calculation and
  the bill lines change live** as the client-company number changes, and a "Change" link (`data-back="seats"`) goes
  back to the people step, whose own total is live (above).
- `C.clients` is saved with the rest of the draft (`save()`), restored on Back, and passed to `crm.create()` by
  `finishCRM()` as `clientCompanies`.
- `.wl-ent__calc` is built from parts joined with " + ": the business price, then `t('{n} × {price}')` for extra people
  (only when there are any), then `t('{n} × {price}')` for client tens (only when there are any). For example "US$35 +
  3 × US$14 + 3 × US$20". It is wrapped in `<bdi dir="ltr" translate="no">` so it reads left to right in Arabic; every
  money amount keeps `translate="no"` and `<bdi>`, as the money does today.

### C.4 Exact English strings (all through `t()` and the 19 language files)

Money is always a placeholder (`{price}`, `{business}`, `{extra}`, `{block}`, `{amount}`, `{total}`, `{after}`) filled
from the constants with `data.usd()` / `money(…, 'USD')`, never typed into a sentence, so one constant changes every
screen. Values while the cloud computer is not open: `{business}` US$35, `{after}` US$39, `{extra}` US$14, `{block}`
US$20.

**Shared lines** (used on Welcome, the CRM set-up, the Plan and people card and the cloud computer tab):

- S1, allowance (cloud computer not open): "You, as many departments as you need, and 250 Smart assistant questions and
  5 GB a month, shared by your team."
- S1b, allowance (once it opens): "You, as many departments as you need, and 250 Smart assistant questions, 5 GB and 3
  hours of the cloud computer a month, shared by your team."
- S2: "Each person signs in as themselves and adds 70 questions and 1 GB."
- S3 (not open): "For accountants and bookkeepers. Each 10 add 50 questions and 5 GB."
- S3b (once it opens): "For accountants and bookkeepers. Each 10 add 50 questions, 5 GB and 5 hours of the cloud
  computer."
- S4, the note before the cloud computer opens (shown only while `CLOUD_COMPUTER_OPEN` is false): "The cloud computer
  for tax websites is coming. When it opens, your business price becomes {after} a month, with 3 hours of it each
  month. We tell you 30 days before, and the new price starts at your first renewal after it opens."
- S5, replacing every "[Owner to confirm: billed monthly; the owner counts as a seat]" and "Owner to confirm: billed
  monthly, and the owner counts as a seat.": "Billed monthly in US dollars. You are the first person, included in your
  business price."
- S6: "Everyone signs in as themselves. Your departments share the questions and storage, and you can give a department
  its own share."
- S7: "Client company folders come with the real app."
- S8: "Client companies are counted in tens: 1 to 10 is one ten, 11 to 20 is two."

**Welcome, people step** (`data-panel="seats"`):
- Kept: the lede "For each department, how many people need the CRM? Count the head of the department too.", "{n}
  people with access, plus you." / "1 person with access, plus you.", "One less person in {name}", "One more person
  in {name}", "People in {name}".
- New live line: "{total} a month when everyone has joined"

**Welcome, plan step** (`data-panel="enterprise"`; "YOUR PLAN." stays):
- Eyebrow, replacing "Enterprise": "CRM & Accounting"
- Price line 1, replacing "{price} per person a month" and "As many seats as you need.": "{business}" + "a month for
  your business", sub-line S1
- Price line 2: "{extra}" + "a month for each extra person", sub-line S2
- Price line 3: "{block}" + "a month for each 10 client companies", sub-line S3
- Rows heading: "Your team". Rows: "You (owner)" · "Included"; each department "{name}" · "{n} people" / "1 person" /
  "No one yet"; link "Change"
- Client companies: label "Do you keep books or file taxes for other companies?"; stepper labels "One less client
  company", "One more client company", "Client companies"; unit after the box "client companies" / "client company";
  hints S8 and S7
- Bill lines: "Your business" · "{business}"; "{n} extra people × {extra}" / "1 extra person × {extra}" · "{amount}";
  "{n} client companies: {tens} × {block}" when n is a whole number of tens (for example "60 client companies: 6 ×
  US$20"), otherwise "{n} client companies, counted as {rounded}: {tens} × {block}" (for example "25 client companies,
  counted as 30: 3 × US$20"), and "1 client company, counted as 10: 1 × {block}" · "{amount}"
- Calculation (`.wl-ent__calc`): parts as in C.3, with the new string "{n} × {price}"
- Total (`.wl-ent__sum`): "{amount} a month when everyone has joined"
- When places are waiting: "You pay only for people who have joined. Today that is {amount} a month."
- Notes, in order: S6, S4, S5, then the kept "Nothing is charged in this preview. In the real app each person signs in
  with their own email and password, and the server decides what they can see.", then "Not sure what to choose? Ask
  me. I'm here for you."
- Removed: "1 seat × {price}", "{n} seats × {price}", "per person a month", "As many seats as you need.", "Owner to
  confirm: billed monthly, and the owner counts as a seat."

**CRM screen, set-up form inside the app** (`mountSetup()`):
- Plan line, replacing "Enterprise · US$25 per person a month · as many seats as you need": "{business} a month for your
  business · {extra} for each extra person"
- Sum (`paint()`), replacing "1 seat (you)" and "{n} seats, you included": "1 person (you) · {total} a month" and "{n}
  people, you included · {total} a month when everyone has joined"
- Replacing the owner line: S5; then S4. (Client companies are set later in Plan and people.)

**CRM screen, hero** (`renderHero()`): eyebrow "Enterprise" → "Your CRM" ("CRM & Accounting" under the company name
stays); facts "1 seat" / "{n} seats" → "1 person" / "{n} people" (`peopleCount`).

**CRM screen, organisation chart** (`nodeHTML()`, `deptHTMLFull()`, `openViewAs()`):
- "Open seat" → "Waiting for a name"; "1 open seat" → "1 place waiting for a name"; "{n} open seats" → "{n} places
  waiting for a name" (also the pill in View as)
- "Seats paid for, waiting for a name." → "Not billed until it has a name."
- Department count "1 seat" / "{n} seats" → "1 person" / "{n} people" (named people only; places waiting show on their
  own row); the folded line "{n} people · {m} open seats" → "{n} people · {m} waiting for a name"

**CRM screen, Plan and people card** (`renderPlan()`, owner and people with "Team & settings" only, as today):
- Heading "Seats & plan" → "Plan and people" (eyebrow "Your plan" stays)
- Plan line, replacing "Enterprise · US$25 per person a month · as many seats as you need": "CRM & Accounting ·
  {business} a month for your business · {extra} for each extra person · {block} for each 10 client companies"
- Numbers: "{n}" with "person" / "people" (replacing "seat used" / "seats used"); "{total}" with "a month" (kept)
- Rows: "{name} (owner)" or "You (owner)" · "Included"; each department "{dept}" · "1 person" / "{n} people";
  "{n} extra people × {extra}" / "1 extra person × {extra}" · "{amount}"; "Client companies" with the same stepper as
  Welcome (labels as above) · "{amount}", then S8 and S7
- When places are waiting: "1 place waiting for a name is not billed. When everyone has joined: {total} a month." /
  "{n} places waiting for a name are not billed. When everyone has joined: {total} a month."
- Extras: heading "Need more before your next bill?"; "200 more Smart assistant questions: {price}"; "10 GB more
  storage: {price} a month"; "10 more cloud computer hours: {price}, once the cloud computer opens" (once it opens:
  "10 more cloud computer hours: {price}"); "Your monthly limit for extras is {amount}. Nothing is added past it. You
  can change it in the real app."
- Button "Add seats" → "Add a person"; its note "Adding a seat is adding a person to your team." → "Each extra person is
  {extra} a month. Places waiting for a name are not billed."
- Replacing the owner line: S5; then S6 and S4
- Kept: "Prototype: nothing is charged here. Billing runs in the real app."

**CRM screen, sheets and menu:**
- Menu row (`openMenu()`): "Seats & plan" → "Plan and people"; "Enterprise · US$25 per person a month" → "{business} for
  your business, {extra} for each extra person"
- Owner sheet (`openOwner()`): "The owner sees everything and counts as a seat." → "The owner sees everything. You are
  included in your business price."
- Person sheet (`openPerson()`): title "Open seat" → "Waiting for a name"; eyebrow "Adds a seat · US$25 a month" →
  "Adds {extra} a month once they have a name"; hint "Leave it empty to keep an open seat for someone you'll add
  later." → "Leave it empty to keep a place for someone you'll add later. It is not billed until it has a name."
- Toasts: "Added {name}. One more seat." → "Added {name}. Your plan is now {total} a month."; "Added an open seat" →
  "Added a place waiting for a name"; "Removed an open seat" → "Removed a place waiting for a name"
- Remove department (`openDept()`): "Remove {dept} and its 1 seat? That person loses access." → "Remove {dept} and its
  1 person? That person loses access."; "Remove {dept} and its {n} seats? Its people lose access." → "Remove {dept} and
  its {n} people? They lose access."
- In the real app, adding a person needs Confirm with the new total and a fresh two-step code. The preview's add-person
  sheet shows, above its buttons: "This adds {extra} a month once they have a name. Your new total would be {total} a
  month." with "In the real app this needs your two-step code."

**CRM screen, cloud computer tab** (`renderCloud()`):
- New line under the three promises (while not open): "When the cloud computer opens, your plan includes 3 hours a
  month, shared by your team, and each 10 client companies add 5 more. 10 more hours: {price}." Kept: "The cloud
  computer runs in the real app."
- "[Owner to confirm the provider]" → "[Owner to approve the provider before anything is opened or bought: Browserbase
  first, Anchor second]"

**Tools tile** (`crmTile()`): eyebrow "Enterprise" → "Your team"; "1 seat" / "{n} seats" → "1 person" / "{n} people";
"US$25 per person a month · as many seats as you need" → "{business} a month for your business · {extra} for each extra
person".

**Home CRM card** (`crmCardHTML()`): "1 seat" / "{n} seats" → "1 person" / "{n} people".

**Account** (`renderProfile()`, a CRM business): "Enterprise · US$25 per person a month, unlimited seats" → "CRM &
Accounting · {business} a month for your business, {extra} for each extra person"; label "Seats" → "People"; "{n} seats
· {total} a month" → "{n} people · {total} a month".

### C.5 Conroy: the facts and the answers (`js/advice.js`, `js/views/conroy.js`)

Conroy may quote only prices written in `content/plans.json` and these facts. He never makes up a price or a usage
number, never offers the cloud computer, its hours, the hour pack or single sign-on as usable today, and never says
"Want me to" or "Would you like me to".

**`js/advice.js`** (English; these go to the Smart model and are never shown as they are). Build both facts from the
constants (import the CRM ones from `js/crm.js`; advice.js keeps the Enterprise ones), so there is one source:

```js
export const ENTERPRISE_ORG_USD = 400, ENTERPRISE_PERSON_USD = 25, ENTERPRISE_MIN_PEOPLE = 10, ENTERPRISE_MAX_SELF_SERVE = 300;
export const ENTERPRISE_SHARED_BASE_USD = 100, ENTERPRISE_SHARED_PER_PERSON_USD = 10;
export const TEAM_SEAT_USD = [50, 110];
export const CRM_FACT = 'The CRM (CRM & Accounting) is US$35 a month for the business until the cloud computer opens: the '
  + 'owner is the first person, any number of departments, and 250 Smart assistant questions and 5 GB a month, shared. When the '
  + 'cloud computer opens it becomes US$39 a month with 3 cloud computer hours, from each customer\'s first renewal after it '
  + 'opens, with 30 days\' notice. Each extra person is US$14 a month (adds 70 questions and 1 GB). Accountants and bookkeepers '
  + 'add US$20 a month for each 10 active client companies, rounded up (adds 50 questions and 5 GB, and 5 cloud computer hours '
  + 'once it opens). Extras: 200 more questions US$16, 10 GB more storage US$5 a month, 10 more cloud computer hours US$15 '
  + 'once it opens, inside a monthly limit for extras of US$50 unless the owner changes it. Billed monthly in US dollars '
  + 'through Whop. The cloud computer and client company folders are not open yet';
export const ENTERPRISE_FACT = 'Judy Enterprise is US$400 a month for the organisation plus US$25 a month for each person, '
  + 'for 10 to 300 people (the smallest bill is US$650 a month for 10 people; above 300 people they talk to us first). It '
  + 'includes all of Meet Conroy and the CRM for everyone, and US$100 of shared use a month plus US$10 for each person, at '
  + 'Enterprise rates. Use beyond that is paid ahead, inside a monthly spend limit the organisation must set. Yearly by '
  + 'invoice at 5% off after three monthly payments. Single sign-on and directory sync are not available yet. Judy Team '
  + 'is unchanged at US$50 or US$110 a seat a month, without the CRM; a Team seat can take the place of a person\'s US$25 '
  + 'on an Enterprise bill';
```
(The text above shows the values; in code each number comes from its constant.)

- `ENTERPRISE_SEAT_USD` is removed.
- `RULE_PARTS.plans` starts: `` `PLANS: ${CRM_FACT}. ${ENTERPRISE_FACT}. Never make up any other Meet Conroy plan price
  or usage number. Never say or suggest that the cloud computer, its hours, client company folders or single sign-on
  can be used today.` `` and keeps the rest of the line (the 3% seller fee, US$9, Whop's processing fee, "before Whop's
  processing fee") exactly as it is.
- `planPriceAnswer(profile, bill, which)`: `bill` is `crm.bill(org)` or null; `which` is `'enterprise'` when the
  message names Enterprise, Judy, an organisation or a team plan; `'crm'` when it names the CRM, or the business has a
  CRM and the message does not name Enterprise; otherwise `'both'`. Its strings (through `t()`):
  - CRM, line 1: "The CRM is {business} a month for your business, and that includes you. Each extra person is {extra} a
    month. Accountants and bookkeepers add {block} a month for each 10 client companies."
  - CRM, line 2, one of: "Your CRM has 1 person (you), so that is {total} a month." · "Your CRM has {n} people, so that
    is {calc} = {total} a month." · "Your CRM has 1 person (you) and {c} client companies, so that is {calc} = {total} a
    month." · "Your CRM has {n} people and {c} client companies, so that is {calc} = {total} a month." (`{calc}` as on
    Welcome, for example "US$35 + 4 × US$14 = US$91 a month")
  - CRM, when places are waiting: "Places waiting for a name are not billed. When everyone has joined, it will be
    {total} a month."
  - CRM: "Your departments share the questions and storage, and everyone signs in as themselves."
  - CRM, while not open: "When the cloud computer opens, your business price becomes {after} a month, with 3 hours of
    it included. You get 30 days' notice first."
  - Enterprise, line 1: "Judy Enterprise is {org} a month for your organisation, plus {person} a month for each person,
    from 10 people. The smallest bill is {smallest} a month." (US$400, US$25, US$650)
  - Enterprise, line 2: "Each month comes with {base} of shared use plus {each} for each person, for all of Meet Conroy
    and the CRM. After that, you pay ahead, inside a monthly limit you set." (US$100, US$10)
  - Enterprise, line 3: "It is for 10 to 300 people. Above 300, talk to us first."
  - Enterprise, line 4: "Judy Team stays at {standard} or {premium} a seat a month, without the CRM." (US$50, US$110)
  - `'both'`: CRM line 1, then Enterprise line 1. (Money review, 23 December: the "When the cloud computer opens…"
    line sits between them while the cloud computer is not open.)
  - Money review, 23 December 2026 (M-1, M-6): a question that names people or client companies gets the sum for them,
    the owner always counted once and said so: "For {n} people (you and {others} more), that is {calc} = {total} a
    month." ("for me and 4 staff", "my 4 employees and me" and "for 5 people" are all 5 people, US$91). A question about
    the price of the cloud computer gets "The cloud computer for tax websites is not open yet. It comes only with the
    CRM.", CRM line 1, the hours it will bring and the US$39 line; single sign-on or directory sync gets "Single sign-on
    and directory sync are not available yet, so you can't buy them today. They are planned for Judy Enterprise." and
    Enterprise line 1. Neither ever gets the sample salon's price list.
  - Kept at the end: "I won't guess the price of any other plan. You can see yours in Account › Plan."
  - Removed: "Enterprise is US$25 per person a month, as many seats as you need.", "Your team has 1 seat (you), so that
    is US$25 a month.", "Your team has {n} seats (you and everyone with access), so that is {n} × US$25 = {total} a
    month.", "Adding a person adds a seat. [Owner to confirm: billed monthly; the owner counts as a seat]".

**`js/views/conroy.js`**:
- Import `CRM_FACT` beside `ENTERPRISE_FACT`.
- `instructions()`, the `FACTS:` sentence: "Never quote Meet Conroy plan prices or usage numbers, except this one:
  ${ENTERPRISE_FACT}." → "Never quote Meet Conroy plan prices or usage numbers, except these: ${CRM_FACT}.
  ${ENTERPRISE_FACT}. The cloud computer, client company folders and single sign-on are not open yet."
- `adviceIntent()`: the plan words gain `crm (?:plan|price|cost)|(?:price|cost) of the crm|the crm cost|crm (?:a|per)
  month|extra person|client compan(?:y|ies)|judy|organi[sz]ation plan`. Do not add a bare `crm` (it would take "How do
  I pay my GCT with the CRM?" away from the tax answer).
- `feeAsk`: the "not a fee question" words gain `crm|extra person|client compan(?:y|ies)|judy`.
- `sampleReply()` and `starterReply()`: pass `crm.bill(org)` and `which`; the sample suffix "(Sample salon: the team and
  its seats are sample.)" → "(Sample salon: the team is sample.)".

### C.6 `content/plans.json` and `content/app.json`

**`content/plans.json`** (still not read by the app at runtime; it is the one list for Conroy's plan knowledge and the
real app):
- `about`: "Only Enterprise and the Storefront rules are known today" → "Known today: the CRM, Judy Team and Judy
  Enterprise (decided by the owner on 23 December 2026) and the Storefront rules". `updated`: "2026-12-23". `status`:
  the same change ("Known: the CRM (US$35 a month until the cloud computer opens, then US$39; US$14 an extra person;
  US$20 for each 10 client companies), Judy Team (unchanged) and Judy Enterprise (US$400 + US$25 a person, 10 to 300
  people), and the Storefront rules …", the Storefront part unchanged).
- `howToFill`: the `price.unit` line ends "(a price for each person, like a Judy Enterprise person or a Judy Team
  seat)"; new line: "The crm row's afterCloud price and its cloud computer hours are the only cloud computer prices in
  this file. Conroy says them only as 'when the cloud computer opens' and never offers the cloud computer as usable
  today."
- Feature `seats`: label "People on your team (each person signs in as themselves)"; `words` add "extra person", "add a
  person". Feature `cloud-computer`: status stays `coming`; `note`: "Decided 23 December 2026 (decision 11 a): it
  belongs to the CRM, with 3 hours a month for the business and 5 more for each 10 client companies once it opens, and
  10 more hours for US$15. The person signs in, uploads and presses Submit; Conroy never signs in, submits or pays.
  Provider: Browserbase first, Anchor second; nothing is opened or bought until the owner approves. Until it opens,
  Conroy says it isn't ready and offers no hours." New feature:
  `{ "id": "client-companies", "label": "Client companies (a folder, filing calendar and checklists for each company you keep books for)", "words": ["client companies", "my clients' books", "keep books for other companies", "bookkeeper", "accounting firm"], "status": "coming", "route": null, "realApp": true, "note": "Priced in the crm row (US$20 a month for each 10 active client companies). Not sold until client companies inside one firm account and filing packs are built (pricing paper 1.4)." }`
- Plan `plan-browser`: `includes` → `["ai-browser"]`; remove "whether the cloud computer is in this same plan or a
  separate add-on" from `ownerToFill`; `notes` add "The cloud computer belongs to the CRM (decided 23 December 2026,
  decision 11 a): an individual plan holder who files for their own business adds the CRM." Its name stays "[Owner to
  confirm: Java plan]".
- New plan rows, after `plan-browser`:

```json
{
  "id": "crm",
  "rank": 4,
  "name": "CRM & Accounting",
  "price": { "amount": 35, "currency": "USD", "per": "month", "unit": "account" },
  "afterCloud": { "amount": 39, "currency": "USD", "per": "month", "unit": "account", "when": "From each customer's first renewal after the cloud computer opens, with 30 days' notice" },
  "extra": { "amount": 14, "currency": "USD", "per": "month", "unit": "extra person" },
  "clientCompanies": { "amount": 20, "currency": "USD", "per": "month", "unit": "10 client companies", "counting": "active client companies, rounded up to tens" },
  "addOns": [
    { "id": "questions-200", "label": "200 more Smart assistant questions", "amount": 16, "currency": "USD", "lasts": "until the next bill" },
    { "id": "storage-10gb", "label": "10 GB more storage", "amount": 5, "currency": "USD", "per": "month" },
    { "id": "cloud-hours-10", "label": "10 more cloud computer hours", "amount": 15, "currency": "USD", "lasts": "until the next bill", "onlyOnceCloudOpens": true }
  ],
  "extrasLimit": { "default": 50, "currency": "USD", "per": "month", "rule": "Nothing is bought past it; the owner can change it" },
  "blurb": "For your whole business: you and as many departments as you need, with each extra person at US$14 a month",
  "includes": ["crm", "seats", "invoices", "client-companies", "cloud-computer", "first-money", "trading-guide"],
  "limits": {
    "questions": "250 Smart assistant questions a month for the business, plus 70 for each extra person and 50 for each 10 client companies, shared",
    "storage": "5 GB for the business, plus 1 GB for each extra person and 5 GB for each 10 client companies, shared",
    "cloudComputer": "None until the cloud computer opens; then 3 hours a month for the business, plus 5 for each 10 client companies, shared",
    "departments": "As many as you need. They share one pool, and the owner can give a department its own share"
  },
  "billing": "Monthly, in US dollars, through Whop. The owner is the first person, included in the business price. Places waiting for a name are not billed.",
  "status": "decided",
  "decided": "2026-12-23",
  "ownerToFill": ["[Owner to confirm: whether a CRM-only business also gets the Storefront (this file asks for it on every plan)]"],
  "notes": "Decided 23 December 2026 (docs/design-2026-12-23/pricing-crm-enterprise.md, Owner's decision). Matches js/crm.js and CRM_FACT in js/advice.js. The cloud computer and client company folders are 'coming'."
},
{
  "id": "judy-team",
  "rank": 5,
  "name": "Judy Team",
  "price": { "amount": 50, "currency": "USD", "per": "month", "unit": "person" },
  "priceOptions": [
    { "label": "Standard", "amount": 50, "currency": "USD", "per": "month", "unit": "person" },
    { "label": "Premium", "amount": 110, "currency": "USD", "per": "month", "unit": "person" }
  ],
  "blurb": "Meet Conroy for 2 to 150 people who each want a full Conroy allowance. The CRM is not included",
  "includes": ["first-money", "trading-guide"],
  "limits": { "seats": "2 to 150" },
  "status": "unchanged",
  "ownerToFill": ["[Owner to confirm: the features of Judy Team, from plan v2's Team list]"],
  "notes": "Unchanged by the 23 December 2026 decision (plan v2 prices). Add the CRM, or move to Judy Enterprise, for the CRM. A Team seat can sit on a Judy Enterprise bill at Team's monthly price in place of that person's US$25, counting toward the 10."
}
```

- Plan `enterprise`, rewritten (rank 6; `includes` = every feature id in `features` except `trade-watch`, which is on no
  plan, plus the new `client-companies`; `coming` features stay `coming`, so Conroy still names no price for them):

```json
{
  "id": "enterprise",
  "rank": 6,
  "name": "Judy Enterprise",
  "price": { "amount": 400, "currency": "USD", "per": "month", "unit": "account" },
  "perPerson": { "amount": 25, "currency": "USD", "per": "month", "unit": "person" },
  "minPeople": 10,
  "maxSelfServe": 300,
  "smallestBill": { "amount": 650, "currency": "USD", "per": "month", "people": 10 },
  "sharedUsage": "US$100 a month with the organisation fee, plus US$10 for each person, spent at Enterprise rates on anything in Meet Conroy",
  "beyondShared": "Enterprise rates, paid ahead, inside a monthly spend limit the organisation must set (the software stops at it)",
  "yearly": "By Whop invoice at 5% off the organisation fee and the person fees, after three monthly payments; shared usage is still given month by month",
  "teamSeats": "On a Judy Enterprise bill, a Judy Team seat (US$50 or US$110 a month, Team's monthly price) can take the place of a person's US$25 and counts toward the 10",
  "singleSignOn": "Inside the organisation fee once an identity provider is chosen and approved; not available yet",
  "addOns": [
    { "id": "directory-sync", "label": "Directory sync (people added and removed from your own staff directory)", "amount": 250, "currency": "USD", "per": "month", "available": false, "rule": "Only once an identity provider is chosen and approved" }
  ],
  "blurb": "All of Meet Conroy and the CRM for organisations of 10 to 300 people, with shared use and spend limits",
  "includes": ["chat", "talk", "hey-conroy", "brain", "build-mode", "studio-images", "studio-video", "studio-3d", "autopost", "invoices", "business-card", "qr", "smart-notes", "health-check", "storefront", "first-money", "website-builder", "app-builder", "trading-guide", "vault", "private-backup", "several-businesses", "crm", "seats", "ai-browser", "cloud-computer", "run-my-business", "week-check", "handoffs-board", "next-week-plan", "show-me-once", "give-to-conroy", "give-to-person", "business-profile", "departments", "weekly-results", "numbers-page", "month-quarter", "calendar_connect", "gmail_inbox", "video_research", "team_checkin", "client-companies"],
  "limits": { "people": "10 to 300 people self-serve; above 300, talk to us first", "storage": "5 GB for each person" },
  "billing": "Monthly in US dollars through Whop (one charge, or one invoice in the organisation's name); yearly by invoice as above",
  "status": "decided",
  "decided": "2026-12-23",
  "notes": "Decided 23 December 2026. Replaces the 12 December 'US$25 per person, as many seats as needed' and plan v2's Core Medium, Core Large and Per User (retired). Matches ENTERPRISE_FACT in js/advice.js."
}
```

**`content/app.json`**: `enterprise_plan` → "Judy Enterprise: US$400 a month for the organisation + US$25 a person, 10 to
300 people, with shared use and a spend limit"; new `crm_plan` → "CRM & Accounting: US$35 a month for the business until
the cloud computer opens, then US$39; + US$14 for each extra person; + US$20 for each 10 client companies; monthly";
`#tools` line: "a CRM & Accounting tile (Enterprise)" → "a CRM & Accounting tile (from US$35 a month)"; `#crm` line:
"Enterprise (US$25 per person a month, as many seats as needed)" → "the CRM (US$35 a month for the business until the
cloud computer opens, then US$39; US$14 for each extra person; US$20 for each 10 client companies)"; owner-to-fill line
"Meet Conroy plan names and prices (other than Enterprise: …)" → "… (other than the CRM, Judy Team and Judy Enterprise,
decided 23 December 2026)"; remove "Enterprise billing: billed monthly, and whether the owner counts as a seat"
(answered: monthly; the owner is the first person).

### C.7 Docs

- `README.md`: the CRM paragraph: "is the Enterprise plan" → "is the CRM"; "Enterprise is US$25 per person a month, as
  many seats as needed." → "The CRM is US$35 a month for the business until the cloud computer opens (then US$39), US$14
  for each extra person and US$20 for each 10 client companies; Judy Enterprise is a separate plan (US$400 a month + US$25
  a person, 10 to 300 people)."; the `js/advice.js` row: "the Enterprise price" → "the CRM and Judy Enterprise prices".
- `docs/SECURITY.md` 2.5: "the Enterprise price (US$25 per person a month, as many seats as needed), seat counts" → "the
  CRM price (US$35, US$39 once the cloud computer opens, + US$14 an extra person + US$20 for each 10 client companies),
  Judy Enterprise (US$400 + US$25 a person), people and client-company counts".
- `docs/ROUND-4-PLAN.md` R4.2: "Known only" → the three plans as in `content/plans.json`; `priceText(plan)` example
  "US$25 per person a month" → "US$35 a month"; the `plansIssues()` rule "Enterprise is US$25 per person a month" → "the
  crm, judy-team and enterprise rows equal the constants in js/crm.js and js/advice.js"; owner question 1: "Is
  Conroy's cloud computer in that same plan?" answered ("No: it belongs to the CRM, decided 23 December 2026").
- `docs/VIEW-CONTRACT.md` §15 intro ("Conroy may state one plan price only (Enterprise …)" → "Conroy may state only the
  CRM and Judy Enterprise facts (`CRM_FACT`, `ENTERPRISE_FACT`) and what `content/plans.json` says"), §15.2 (the new
  exports), §15.4 (the C.2 API instead of `SEAT_PRICE_USD`, `seats(org)` and "= seats × 25"). Point to
  `docs/design-2026-12-23/pricing-crm-enterprise.md`.

### C.8 Checks the reviewers and `tools/qa.js` must run

**Replaced checks in `tools/qa.js`** (each outdated by the decision and replaced by an equal or stronger one; say so in
the release notes):

1. Flow "Add a business → CRM" (Sales and Accounting, one more person in Sales). Was `'4 seats × US$25'` and `'US$100 a
   month'`. Now: before client companies, `.wl-ent__calc` = "US$35 + 3 × US$14" and `.wl-ent__sum` = "US$77 a month
   when everyone has joined"; then type 25 in the client-company box: calc "US$35 + 3 × US$14 + 3 × US$20", sum
   "US$137 a month when everyone has joined", a bill line "25 client companies, counted as 30: 3 × US$20" with
   "US$60", and "Today that is US$95 a month."; press "One less client company" once: the calc keeps "3 × US$20" (24
   still counts as 30). After sign-up the org is `{ kind: 'crm', peopleCount: 1, openPlaces: 3, clientCompanies: 25,
   monthlyUSD: 95, plannedUSD: 137 }` (was `seats 4, usd 100`).
2. Round 3 flow (Sales 3, Accounts and Tax 1, Deliveries 2). Was `'7 seats × US$25'`, `'US$175 a month'` and the
   "per person a month / As many seats / Owner to confirm" text. Now: calc "US$35 + 6 × US$14", sum "US$119 a month when
   everyone has joined", at least 4 rows (you and three departments); the plan text matches `/a month for your
   business/`, `/a month for each extra person/`, `/a month for each 10 client companies/`, `/your business price
   becomes US\$39 a month/`, `/I'm here for you/`, and does **not** match `/per person a month|as many seats|Owner to
   confirm: billed monthly|Enterprise/`. The org: `peopleCount 1`, `openPlaces 6`, `monthlyUSD 35`, `plannedUSD 119`,
   departments still "Sales:3,Accounts and Tax:1,Deliveries:2".
3. Sample salon Plan and people card (was "US$25 per person a month · as many seats as you need"): matches `/US\$35 a
   month for your business/`, `/US\$14 for each extra person/`, `/US\$20 for each 10 client companies/`, shows 5 people
   and "US$91", and does not match `/per person a month|as many seats|Seats & plan/`.
4. "Viewing as" hides the owner controls: `/Add seats|Add a department|Rename company/` → `/Add a person|Add a
   department|Rename company/` (and the client-company stepper is not there either).
5. "How much does the Enterprise plan cost for my team?" (sample). Was `/US\$25 per person a month/`. Now `/US\$400 a
   month for your organisation/`, `/US\$25 a month for each person/`, `/US\$650/`, and not `/per person a month|as many
   seats/`.

**New checks:**

6. "How much is the CRM a month?" (sample): `/US\$35 a month for your business/`, "US$35 + 4 × US$14 = US$91 a month",
   and `/When the cloud computer opens/`. "How do I pay my GCT with the CRM?" still gets the tax answer.
7. **Totals** (page.evaluate on `/js/crm.js`), today / with `{ cloudOpen: true }`: 1 person **35 / 39**; 3 people **63 /
   67**; 14 people (13 named in Sales 5, Customer service 4, Accounts 2, Operations 2, plus the owner) **217 / 221**; 1
   person and 25 client companies **95 / 99**; 3 people and 60 client companies **183 / 187**; 1 person and 60 client
   companies 155 / 159. `clientBlocks`: 0 → 0, 1 → 1, 10 → 1, 11 → 2, 25 → 3, 60 → 6. Places waiting are not billed:
   the owner, 2 named and 3 waiting → `monthlyUSD` 63, `plannedUSD` 105. The sample salon 91 / 95. `allowance` for 3
   people and 60 client companies: `{ questions: 690, gb: 37, hours: 0 }`, and with the cloud computer open `{ 690, 37,
   33 }`. The 56-place big-team org (5 named): `monthlyUSD` 105.
8. **One source:** the numbers in `CRM_FACT` and `ENTERPRISE_FACT` equal the constants; `content/plans.json`'s `crm`,
   `judy-team` and `enterprise` rows equal them too (35, 39, 14, 20, 16, 5, 15, 50; 50, 110; 400, 25, 650, 10, 300,
   250); `RULE_PARTS.plans` and the `FACTS:` sentence contain both facts and "not open yet".
9. **No stale price anywhere a customer or Conroy sees it.** Over the text of every route at 390 and 1440 (the sample
   salon, a new CRM business with places waiting, and a business without a CRM), `content/strings.en.json`, all 19
   language files' values, `content/app.json`, `content/plans.json` and the prompt strings in `js/advice.js` and
   `js/views/conroy.js`:
   - none of: "per person a month", "as many seats", "unlimited seats", "seat used", "seats used", "Seats & plan", "Add
     seats", "open seat", "counts as a seat", "× US$25", "US$25 a month for each department", "US$25 a department",
     "a month for each department";
   - none of the paper's figures that were not decided: "US$29", "US$10 for each extra person", "US$10 a month for each
     extra person", "US$15 for each 10", "US$15 a month for each 10", "10 more cloud computer hours: US$12", "US$300 a
     month for", "US$20 a month for each person", "US$225";
   - every "US$25" that remains sits in a Judy Enterprise sentence (the same string also has "US$400" or "Judy
     Enterprise"), never next to the CRM;
   - no customer string offers the cloud computer, its hours or single sign-on as usable today (every cloud computer
     price line carries "once the cloud computer opens" or "When the cloud computer opens" while
     `CLOUD_COMPUTER_OPEN` is false).
10. **Words** in every new English string: no "free" or "no cost", no emoji, no "AI" as a word (say "Smart"), no "Want
    me to" or "Would you like me to", "I'm here for you" exactly, "included" only for the owner and the 3 hours once the
    cloud computer opens; no coach's name or phrase (the D.6 list).
11. **Money facts unchanged:** seller fee 3% of each sale, Whop's processing fee 2.7% + US$0.30 ("Whop sets this fee and
    can change it."), lowest product price US$9, "before Whop's processing fee" (the existing checks stay as they are).
12. `node tools/build_dict.js --all --check` and `node tools/extract_strings.js --check` pass with the new strings in all
    19 files (real translations, Jamaican Patois for jam, right to left for ar); the old strings are gone from all of
    them.
13. **Screenshots** at 390 and 1440, Night, Day and Arabic: `welcome` on the CRM path (the people step with its live
    total; the plan card with 0 and with 25 client companies), `crm` (hero, chart with places waiting for a name, Plan
    and people card, cloud computer tab, add-person sheet), `tools`, `home` (CRM card), `account`. In Arabic the
    calculation and every amount read left to right inside the right-to-left line. Every tap target, the client-company
    stepper included, is at least 44 px; nothing overflows at 390.
14. **Reduced motion:** the plan card's rows and totals change without sliding.
15. Ask Conroy the price in the sample salon and in a new CRM business with 3 people and 25 client companies: the
    answers match C.5 word for word (the second: "Your CRM has 3 people and 25 client companies, so that is US$35 + 2 ×
    US$14 + 3 × US$20 = US$123 a month.").

---

## Part D. The business operating system screens (sample data)

Design: `business-os.md` (sections 1 to 5, 9) and `os-feature-map.md`. Owner questions first: business-os.md
section 8 (questions 1 to 10), especially 8 (names) and 9 (individual plans with CRM people). Build with the plain
names shown; if the owner picks the alternatives in question 8, change only the strings.

### D.1 What the preview shows

Everything runs on the device with the sample salon, labelled **Sample**, and **Preview** wherever the real app
would connect to something (business-os.md 5.1). Nothing claims a live connection.

| Screen | What it shows |
|---|---|
| `#run` "Run my business" (new) | The owner's desk: this week's one thing at the top ("Three drafts wait for your OK"), the hand-offs board, the nine departments with plan 8.19's names, this week's results. Linked from a "Run my business" card on Home. |
| Week check (OS-01) | Tasha's sample week with the full result page and a PDF; for other businesses, "Tell me your week" (typed or pasted). "Connect your calendar" shows as "Preview: in the real app". |
| Hand-offs board (OS-02) | Sample hand-offs at each stage; move, remove with Undo. |
| Plan my next week (OS-03) | Sample plan with PDF; it feeds Daily Target (no new list); "Book my week" shows as Preview. |
| Show me once (OS-05) | A sample guide from a sample Smart Note ("Monday stock count"). |
| Give it to Conroy (OS-06) | The "When this happens" card and a sample test run; [Turn it on] shows "In the real app". |
| Give it to a person (OS-07) | Assign to people in the preview's CRM as a task with the guide; the [Hide these] check before a guide leaves the app. |
| Business profile (OS-09) | A "Your business" tab inside Conroy's Brain (not a new page). |
| Departments (OS-11 to OS-19) | Each department: Conroy handles · Ready jobs · Guides, with sample results. A ready job opens Conroy's chat with the question card (`#conroy?job=sales.callback`), so part B comes first. |
| Results and numbers (OS-22 to OS-24) | The Friday card (the Friday question as its first line; the 3 most-changed drafts with [Remember this]); the Insights KPI page rebuilt as the numbers page; PDFs. |
| Month and quarter (OS-27, OS-29) | Sample month check and quarter report PDF. |
| Team check-in (OS-30) | Sample themes, labelled Sample and Preview. |

### D.2 Files to change

| File | Change |
|---|---|
| `js/views/run.js`, `css/views/run.css` (new) | The `#run` screen and its sections. |
| `js/app.js` | Route `run: { title: 'Run my business', tab: 'home', nav: 'run', back: 'home' }`. |
| `js/views/home.js` | The "Run my business" card; one rhythm card at a time (Monday "Check my week", Friday "This week's results", month end "Month check", first week of a quarter "Your quarter"). |
| `js/data.js` | `DEMO.week` (Tasha's 52-hour week), `DEMO.handoffs`, `DEMO.guides`, `DEMO.results`, the sample hour value (J$1,500, after costs). |
| `js/views/notes.js` | "Make a guide from this" on a Smart Note (Show me once). |
| `js/brain.js` and the Conroy's Brain screen | The "Your business" tab over `brain.TOPICS` (about, goals, customers, offers, preferences, decisions). |
| The Insights screen | The KPI page rebuilt as the numbers page (not a second page). |
| `js/ask.js` | The ready-job keys from business-os.md 2.5 (one catalogue with part B's jobs). |
| `content/plans.json` | Feature ids for the operating system with status `preview-only` or `coming`; never a plan name or price that is not filled in. |
| `tools/qa.js` | Checks in D.5. |

### D.3 Exact English strings (all through t() and the 19 files)

**Screen and cards:** "Run my business", "Check my week", "This week's results", "Month check", "Your quarter",
"Tell me your week", "Preview: in the real app", "In the real app", "Sample".

**Week check (OS-01):** "Checking your week…"; steps "Reading your week", "Sorting each block", "Finding where your
time slipped away", "Writing your hand-off list"; result headings "Where the most hours went", "Got no time this
week"; the four labels "Stop it", "Give it to Conroy", "Give it to a person", "Keep it"; "Based on: your calendar
{dates} · your hour about {amount} (my estimate, after costs) · main goal: {goal} (you said)".

**Hour value (4.2):** "What's an hour of your time worth?" with [About {estimate}, from your records] [Under {a}]
[{a} to {b}] [More than {b}]; "before costs" when no costs are recorded; the "?" text: "{in} in − {out} out =
{net}, over {hours} hours = about {amount} an hour."

**Hand-offs board (OS-02):** board name "Hand-offs board" (owner question 8; plain alternative "Jobs to pass on").

**Show me once (OS-05):** "Show me once", "Making your guide…", "Listening to your recording", "Writing the steps",
"Making the checklist", "Quick guide".

**Give it to a person (OS-07):** "Someone outside the app"; "This guide mentions {n} customers and {m} phone
number(s)." (written as separate singular and plural strings); [Hide these] [Keep them].

**Departments (plan 8.19's names):** "Communications", "Customer Service", "Sales Team", "Finance", "Marketing",
"Content Creation", "Operations", "Human Resources", "Business Creation"; the three parts "Conroy handles", "Ready
jobs", "Guides"; Communications piles "Needs you", "Give to a person", "Just so you know", "Nothing to answer",
"Receipts and alerts", button [Find a time].

**Ready jobs:** the job names and "What you get" lines in business-os.md 2.5, word for word (for example "Call plan
for a new lead" with "A call plan for your newest lead: …"), [Make another], and a suggestion card named for its
result, for example "Call plan for {name}" [Make it].

**Money today (OS-16):** "Yesterday {in} came in and {out} went out. You have about {total} across Whop, cash and the
bank (as you logged it)." and [See why].

**Friday results (OS-23):** "Getting this week's results…"; first line: plan 8.31.6's Friday progress check, "Did you post it? How did it go?",
with tap answers [Yes, it went well] [Yes, not much happened] [Not yet]; "Hours given back (estimate)"; "What you changed most"; [Remember this]; [Sum it up
for me]; the one-time notice "The app counts how long checking takes, to work out the time Conroy saves you."

**Numbers page (OS-24):** "Behind your goal by {n} {unit}" style sentences, written as whole strings per number, and
"Ask Conroy about this".

**Month and quarter:** "Making your month check…", "Making your quarter report…".

**Team check-in (OS-30):** "What job could Conroy take from you?" (its answer goes to the Ideas box).

**Research for "Your next video idea":** "Researching your field…" with the research steps from part A.

### D.4 Not in the preview

Connected calendars and inboxes, booking, sending, the video platform search and Team answers for real staff stay
"Preview" or are not shown (business-os.md 5.2). The four switched-off flags (`calendar_connect`, `gmail_inbox`,
`video_research`, `team_checkin`) are real-app items.

### D.5 Reviewer checks

1. **tools/qa.js gains:**
   - every sample number on `#run` and its PDFs is labelled "Sample";
   - no string claims a live connection (no "Connected", "Synced", "Live" on preview data);
   - the coach-phrase list (D.6) appears in no customer string or ready-job line;
   - "Want me to" and "Would you like me to" appear in none of Conroy's lines;
   - each ready job opens the chat card with at most 3 questions and gives one result with [Make another] where
     business-os.md 2.5 says so;
   - the Business profile is a tab in Conroy's Brain, and Insights has one numbers page;
   - only one Friday card shows on a Friday, and its first line is the Friday question;
   - the new strings exist in all 19 languages.
2. **Screenshots** at 390 and 1440, Night, Day and Arabic: `home` (Run my business card), `run`, the week check result,
   one department page, the Friday card, the numbers page, the "Your business" tab. Example:
   `node tools/shot.js run 390,1440 --theme=day` and `node tools/shot.js run 390,1440 --lang=ar`.
3. **Reduced motion**: the board moves with no sliding; the waits use the slow fade.
4. **Walkthrough**: one person not comfortable with computers walks the sample week check and the Friday card, and
   the plain-name choices in question 8 are tested with them (business-os.md OS-17).

### D.6 Phrases tools/qa.js rejects in customer text (business-os.md 1.4)

Case-insensitive: "leak", "buyback", "perfect week", "calendar full of green", "no reply needed", "camcorder",
"gatekeeper", "replacement ladder", "energy audit", "open loops", "proof stack", "cold open", "risk radar",
"speed-to-lead", "hook bank", "master prompt". Plus "Want me to" and "Would you like me to" in Conroy's own lines.
Never the coach's name, program, or any named method, loop, ladder, matrix or prompt name of his. Meet Conroy's own
words only.
