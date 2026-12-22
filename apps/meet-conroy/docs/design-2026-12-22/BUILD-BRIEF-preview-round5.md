# Build brief: preview round 5 (22 December 2026 requests)

For the builder of the Meet Conroy preview at `/home/user/Claude-AI/apps/meet-conroy` (phone-first web app, plain
JavaScript, 19 languages). Build in the order of the parts below: **A** the thinking brain, **B** asking before
guessing, **C** the CRM price by department, **D** the business operating system screens. Each part lists the files to
change, the exact English words, and what the reviewer checks.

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

## Part C. The CRM price by department, everywhere the price shows

Design: `crm-seats.md` (recommended structure, section 3 Structure 3 and section 4). **Owner questions first**
(crm-seats.md section 4, questions 1 to 8): extras US$10 or US$12; the owner in a department; monthly only; Whop
mechanics; mid-month default; merging departments; two-step for 2 or more; counting by cost. Build with the
recommended answers below; change only the two constants if the owner picks US$12.

**The rule to build.** US$25 a month for each department with at least one named person (it covers the first person),
plus US$10 a month for each extra named person in that department. The owner is a person in the department they pick
(first department by default). Places "waiting for a name" are not billed. Each person signs in as themselves.

### C.1 Files to change

| File | Change |
|---|---|
| `js/crm.js` | Replace `SEAT_PRICE_USD` with `export const DEPT_PRICE_USD = 25;` and `export const EXTRA_PERSON_USD = 10;`. Org gains `owner.departmentId` (set in set-up; defaults to the first department; `normalise()` fills it). `seats(org)` → named people only (the owner counted once, in their department; open places and paused people not counted). `monthlyUSD(org)` → `25 × departments with a named person + 10 × Σ(named people in each department − 1)`. New `plannedUSD(org)` → the same formula with open places counted as people ("when everyone has joined"). New `bill(org)` → `[{ departmentId, name, people, open, usd }]` for the rows. Header comment rewritten to match. The sample org: `owner.departmentId = 'd-sample-cs'` (Customer service). |
| `js/advice.js` | **Keep** `ENTERPRISE_SEAT_USD` and `ENTERPRISE_FACT` (they describe Judy Enterprise teams, still open in CONFLICTS K-01). Add `export const CRM_DEPT_USD = 25;`, `export const CRM_EXTRA_USD = 10;`, `export const CRM_FACT = 'The CRM is US$25 a month for each department, plus US$10 for each extra person in that department';`. `RULE_PARTS.plans` starts: `` `PLANS: ${ENTERPRISE_FACT} (Judy Enterprise teams). ${CRM_FACT} (CRM & Accounting). Never make up any other Meet Conroy plan price or usage number.` `` and keeps the rest of the line as it is. `planPriceAnswer()` answers with the CRM wording (C.2) for a business that has a CRM org, and with the Enterprise line for a team question. |
| `js/views/conroy.js` | In `instructions()`, the `FACTS:` sentence: replace "except this one: ${ENTERPRISE_FACT}." with "except these two: ${ENTERPRISE_FACT} (Judy Enterprise teams); ${CRM_FACT} (CRM & Accounting)." Import `CRM_FACT` beside `ENTERPRISE_FACT`. The sample answer and the real-business answer to "How much will my team plan cost a month?" use `planPriceAnswer()` (no own sums). The words that spot the question ("seats", "per person", "enterprise") also spot "department" and "extra person". |
| `js/views/welcome.js` | CRM-only sign-up. People step (`data-panel="seats"`): new question line and an owner's-department picker. Plan step (`data-panel="enterprise"`): the new plan card (C.2). Header comment updated. `crm.create()` gets `ownerDepartment` (the picked department's index). |
| `js/views/crm.js` | Set-up form inside the app (for a business with no CRM yet), the header counts, the org chart's open places, the "Seats & plan" card (renamed "Plan and people"), its menu row, the add-person sheet, the remove-department question, and the owner line (C.2). |
| `js/views/tools.js` | The CRM tile's count and price line. |
| `js/views/home.js` | The CRM card's count. |
| `js/views/account.js` | The plan line and the count link for a CRM business. |
| `content/plans.json` | New row `crm` (C.3). The `enterprise` row stays, with its blurb changed from "Teams and the CRM, as many seats as needed" to "Teams in Meet Conroy, as many seats as needed", and `crm` removed from its `includes`. `howToFill` names the new units `department` and `extra person`. |
| `content/app.json` | "US$25 per person a month, as many seats as needed" for the CRM → "US$25 a month for each department, plus US$10 for each extra person"; "seats x US$25" → "departments x US$25 + extra people x US$10". |
| CSS | `css/views/crm.css` (`.crm-plan…`), `css/views/welcome.css` (`.wl-seats`, `.wl-ent`): one row per department with its sum; layout only. |
| Docs | `README.md`, `docs/SECURITY.md`, `docs/ROUND-4-PLAN.md` (the constants section), `docs/VIEW-CONTRACT.md` (the seat and plan sections): replace "US$25 per person" and "seats × 25" for the CRM with the department rule; point to `docs/design/2026-12-22/crm-seats.md`. |

### C.2 Exact English strings

**Welcome, people step** (`data-panel="seats"`; eyebrow "WHO NEEDS ACCESS?" stays):
- Question line, replacing "For each department, how many people need the CRM? Count the head of the department
  too.": "For each department, how many people need the CRM, not counting you? Count the head of the department too."
- New picker label: "Which department are you in?" (one choice per department; the first is chosen). The steppers
  count the other people; the owner is added to the picked department in every sum and row.
- Sum, replacing "{n} people with access, plus you." and "1 person with access, plus you.": "{n} people with access,
  you included." and "1 person with access: you."
- Kept: "One less person in {name}", "One more person in {name}", "People in {name}".

**Welcome, plan card** (`data-panel="enterprise"`; heading "YOUR PLAN." stays):
- Price line 1: "{price} a month for each department" with the sub-line "This covers its first person."
- Price line 2: "{price} a month for each extra person in a department"
- Replaces "per person a month" and "As many seats as you need.": "Add as many departments and people as you need."
- One row per department: "{name}" with "{n} people" (or "1 person") and its amount, for example "Sales · 3 people ·
  US$45".
- Sum line (`.wl-ent__calc`): "{d} departments × {dept} + {x} extra people × {extra}", with the singular forms "1
  department × {dept}" and "1 extra person × {extra}"; when there are no extra people, only the department part.
- Total (`.wl-ent__sum`): "{amount} a month when everyone has joined"
- "You pay only for people who have joined. Today that is you: {amount} a month."
- "Everyone signs in as themselves. Each department shares its Smart assistant questions and storage."
- "Not sure how to set up your departments? Ask me. I'm here for you."
- Replaces "Owner to confirm: billed monthly, and the owner counts as a seat.": "[Owner to confirm: billed monthly;
  the owner sits in a department and counts as its first person]"
- Kept: "Nothing is charged in this preview…" (the existing line).

**CRM screen** (js/views/crm.js):
- Set-up plan line, replacing "Enterprise · US$25 per person a month · as many seats as you need": "US$25 a month for
  each department · US$10 for each extra person"
- Set-up sum, replacing "{n} seats, you included · {total} a month" and "1 seat (you)": "{n} people, you included ·
  {total} a month when everyone has joined" and "1 person (you) · {total} a month"
- Header count, replacing "{n} seats" and "1 seat": "{n} people" and "1 person"
- Org chart: "Open seat" → "Waiting for a name"; "{n} open seats" → "{n} places waiting for a name"; "1 open seat" →
  "1 place waiting for a name"; "Seats paid for, waiting for a name." → "Not billed until someone is added."; per
  department "{n} seats" → "{n} people"
- Card heading "Seats & plan" → "Plan and people"
- Card line, replacing "Enterprise · US$25 per person a month · as many seats as you need": "CRM & Accounting ·
  US$25 a month for each department · US$10 for each extra person"
- "seats used" / "seat used" → "people" / "person"
- Rows: one per department, "{name} · {n} people · {amount}"; the owner's department row adds "(you)" after the name.
- Total: "{total} a month"
- Button "Add seats" → "Add a person"; note "Adding a seat is adding a person to your team." → "The first person in a
  department is US$25 a month. Each extra person is US$10."
- Owner line, replacing "[Owner to confirm: billed monthly; the owner counts as a seat]": "[Owner to confirm: billed
  monthly; the owner sits in a department and counts as its first person]"
- "Prototype: nothing is charged here." stays.
- Menu row, replacing "Seats & plan · Enterprise · US$25 per person a month": "Plan and people · US$25 a department,
  US$10 an extra person"
- Add-person sheet heading, replacing "Adds a seat · US$25 a month": "Adds US$10 a month to {dept}" (or, for a
  department with no one in it yet, "Adds US$25 a month for {dept}")
- Toasts: "Added {name}. One more seat." → "Added {name} to {dept}."; "Added an open seat" → "Added a place waiting
  for a name"; "Removed an open seat" → "Removed a place waiting for a name"
- Remove department, replacing "Remove {dept} and its {n} seats?": "Remove {dept} and its {n} people?"
- "The owner sees everything and counts as a seat." → "The owner sees everything and counts as a person in their
  department."
- "Leave it empty to keep an open seat…" → "Leave it empty to keep a place waiting for a name. It is not billed."
- In the real app, adding a person or changing access needs Confirm with the new total and a fresh two-step code. The
  preview's Confirm says: "This adds US$10 a month to {dept}. Your new total is {total} a month." with the note "In the
  real app this needs your two-step code."

**Tools tile** (js/views/tools.js): "{n} seats" → "{n} people"; "US$25 per person a month · as many seats as you need"
→ "US$25 a month for each department · US$10 for each extra person".

**Home CRM card** (js/views/home.js): "{n} seats" → "{n} people".

**Account** (js/views/account.js), for a CRM business: "Enterprise · US$25 per person a month, unlimited seats" →
"CRM & Accounting · US$25 a month for each department, US$10 for each extra person"; "{n} seats · {total} a month" →
"{n} people · {total} a month".

**Conroy's answer** (`planPriceAnswer()` in js/advice.js), for a business with a CRM org:
1. "The CRM is US$25 a month for each department. That covers the department's first person. Each extra person in a
   department is US$10 a month."
2. One of:
   - "Your CRM has 1 department and 1 person (you), so that is US$25 a month."
   - "Your CRM has {d} departments and {n} people, so that is {calc} = {total} a month." (for example "2 departments ×
     US$25 + 2 extra people × US$10 = US$70 a month")
3. "You pay only for people who have joined. Places waiting for a name are not billed."
4. "Each department shares its questions and storage, and everyone signs in as themselves."
5. "[Owner to confirm: billed monthly; the owner sits in a department and counts as its first person]"
6. Kept: "I won't guess the price of any other plan. You can see yours in Account › Plan."
For a team without a CRM, the existing Enterprise lines stay ("Enterprise is US$25 per person a month, as many seats
as you need." and the seat sums), pending K-01.

### C.3 content/plans.json: the new row

```json
{
  "id": "crm",
  "name": "CRM & Accounting",
  "price": { "amount": 25, "currency": "USD", "per": "month", "unit": "department" },
  "extra": { "amount": 10, "currency": "USD", "per": "month", "unit": "extra person" },
  "blurb": "Priced by department: US$25 a month covers the first person, US$10 for each extra person",
  "includes": ["crm", "departments"],
  "limits": {
    "questions": "250 a month for each department, plus 80 for each extra person, shared in the department",
    "storage": "5 GB for each department, plus 1 GB for each extra person"
  },
  "billing": "[Owner to confirm: billed monthly in US dollars through Whop; the owner sits in a department]",
  "status": "proposed"
}
```

### C.4 Reviewer checks

1. **tools/qa.js expectations change** (both CRM sign-up flows and the org checks):
   - Flow "Add a business → CRM" (Sales and Accounting, one more person in Sales, the owner in Sales by default):
     `.wl-ent__calc` = "2 departments × US$25 + 2 extra people × US$10", `.wl-ent__sum` = "US$70 a month when everyone
     has joined"; after sign-up the org has `seats(org) === 1` (the owner, named), `monthlyUSD(org) === 25` and
     `plannedUSD(org) === 70`.
   - Round 3 flow (Sales 3, Accounts and Tax 1, Deliveries 2, the owner in Sales): calc "3 departments × US$25 + 4
     extra people × US$10", sum "US$115 a month when everyone has joined"; the org's `depts` stays
     "Sales:3,Accounts and Tax:1,Deliveries:2" (open places), `monthlyUSD` 25, `plannedUSD` 115.
   - The plan text check: `/a month for each department/` and `/a month for each extra person/` and `/Owner to
     confirm/` (replacing "per person a month" and "As many seats as you need").
   - Sample salon: `monthlyUSD(sampleOrg)` = 95 (3 departments × US$25 + 2 extra people × US$10: Customer service has
     Kadian R., Jhanelle P. and the owner).
   - Unit checks for `monthlyUSD`: 1 department, owner only → 25; one department of 5 named → 65; the crm-seats.md
     example (Sales 5, Customer service 4, Accounts 2, Operations 3 with the owner) → 200.
   - No customer string anywhere says "per person a month" for the CRM, "unlimited seats", "free" or "no cost".
2. `node tools/build_dict.js --all --check` and `node tools/extract_strings.js --check` pass with the new strings in
   all 19 files.
3. **Screenshots** at 390 and 1440, Night, Day and Arabic: `welcome` on the CRM path (people step and plan card),
   `crm` (header, org chart with places waiting for a name, Plan and people card, add-person sheet), `tools`, `home`
   (CRM card), `account`. In Arabic, "US$25" and the sums stay left to right inside the right-to-left line (`<bdi>`
   or `translate="no"`, as the money today).
4. **Reduced motion**: the plan card's rows appear without sliding.
5. Ask Conroy "How much will my team plan cost a month?" in the sample and in a new CRM business: the answers match
   C.2 word for word.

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
