# The thinking brain: one design for every wait

Design for item 2 of the owner's message of 22 December 2026 (apps/meet-conroy/docs/CHANGES-2026-12-22.md): "Whenever something is loading have the brain image just keep pulsing pulsing letting persons see that it's thinking". Read with preview-survey.md part A (50 waiting spots). Nothing here is built yet. No file in the preview, the real app or the CRM was changed.

**Revised 22 December 2026 after review:** findings TB-1 to TB-6 and AF-12 are applied; section 10 lists each change
and section 11 holds the owner's question.

**In short.** Every wait in Meet Conroy shows the same gold C emblem with its brain gently pulsing, plus a few plain words that say what is happening. The glow swells and fades once every 1.6 seconds, and light travels outward through the brain's network from the centre spark. It works in Day and Night, in Arabic (right to left), and on phones, tablets and laptops. If someone has asked their phone for less motion, it does a slow fade only and still says what is happening in words. It is built from CSS layers over the existing emblem picture, so a cheap phone has almost nothing to draw. The real app (Expo and the Next.js site) gets the same look from one shared set of numbers.

---

## 1. The component: Thinking Brain

**Name.** *Thinking Brain*. In the preview it is `<conroy-thinking>` (new file js/thinking.js plus a CSS block in css/components.css). In the real app it is `<ThinkingBrain />`, built once for Expo and once for the Next.js site (section 6). People never see the name. To them it is Conroy's emblem showing he is working.

**How it relates to `<conroy-mark>`.** `<conroy-mark>` (js/orb.js) stays as Conroy's presence: idle, listening, speaking, success, and the canvas "thinking" light on the large chat mark. The Thinking Brain is the wait indicator. It shows the same emblem picture (`assets/brand/emblem-*.webp`), uses the same colours (`COLORS` in orb.js) and the same brain network (`brainGraph()`, seed 7). It adds the words, steps, time-out message, live label and pause rules. It never uses a canvas (see section 4).

### 1.1 API (preview)

```html
<conroy-thinking size="medium" label="Making your plan…"></conroy-thinking>
```

| Attribute / property | Values | Default | What it does |
|---|---|---|---|
| `size` | `small`, `medium`, `large` | `medium` | Size class (table 1.3). |
| `px` | 20 to 160 | none | Exact size, only to keep a size a screen already uses (for example 96 and 128 in the design maker). |
| `label` | text | "Conroy is thinking…" | The words shown beside or under the emblem, and read once by screen readers. |
| `label-hidden` | flag | off | Hides the words visually. Allowed only when visible words right next to it already say the same thing (a button reading "Saving…"). |
| `announce` | `polite`, `off` | `polite` | `off` inside a button, pill or switch, or when the screen already announces the wait (the chat does: `V().announce('Conroy is thinking')` in `reply()` in js/views/conroy.js). The control then carries `aria-busy="true"` and its own text. |
| `steps` / `.steps` | list of short phrases | none | Optional progress steps, for example `["Reading your answers", "Choosing your five things", "Putting them in order"]`. |
| `step` / `.step` | 0-based number | 0 | The step in progress. Earlier steps show a tick. |
| `progress` / `.progress` | 0 to 1 | none | A real progress bar. Only when the number is real, never a pretend creep. |
| `slow-after` | seconds, or `off` | 20 | When to show "This is taking longer than usual." (1.5). `off` for a wait whose length nobody can predict, such as a long recording upload that shows real progress. (Waits that are on the person, such as Face ID, show no brain at all: 5.1.) |
| `delay` | ms | 300 | Waits shorter than this show nothing, so a quick load never flickers. `0` when the emblem is already on screen and only its light starts (the lock screen marks). |
| `.actions` | `[{ label, onClick, after }]` | none | Way-out buttons that appear after `after` seconds, for example "Use my quick read instead" after 4 s (the button in `renderThinking()` in js/views/welcome.js). |

JavaScript:

```js
import { createThinking, withThinking } from './thinking.js';
const tb = createThinking({ size: 'medium', label: t('Making your plan…'), steps, slowAfter: 15, onRetry: runPlan,
                            actions: [{ label: t('Use my quick plan instead'), onClick: quickPlan, after: 4 }] });
panel.append(tb);
tb.step = 1;            // moves the tick; resets the slow timer
tb.progress = .4;       // only for real progress; resets the slow timer
tb.done({ glint: true });   // optional gold glint once (orb.js success look), then removes itself
tb.fail(t('I could not finish this right now. Please try again in a minute.'));
await withThinking(promise, { host: button, size: 'small', label: t('Saving…'), announce: 'off' });
// withThinking() shows a brain only if the promise takes longer than 300 ms, keeps it at least 600 ms, then removes it.
```

Events: `retry` (the person pressed Try again) and `slow` (the slow message appeared, for logging).

### 1.2 What it is made of

```html
<div class="tb tb--medium">
  <span class="tb__art" aria-hidden="true">
    <span class="tb__halo"></span>                  soft light round the outside of the disc
    <img class="tb__img" src="…emblem-256.webp" srcset="…" sizes="64px" alt="" decoding="async">
    <span class="tb__glow"></span>                  brain glow, inside the disc, over the brain
    <svg class="tb__ring tb__ring--1">…</svg>        brain network, inner third (medium and large only)
    <svg class="tb__ring tb__ring--2">…</svg>        middle third
    <svg class="tb__ring tb__ring--3">…</svg>        outer third
    <span class="tb__spark"></span>                 the white-gold centre spark
  </span>
  <p class="tb__live" role="status"></p>            the words: filled once (section 3)
  <ol class="tb__steps">…</ol>                      optional, outside the live text
  <div class="tb__slow" hidden>…Try again…</div>
  <div class="tb__actions">…</div>
</div>
```

- **The emblem picture** never changes. It is the same masked circle as `.cm__img`.
- **The network** is the brain graph from orb.js: 45 nodes and 83 lines, measured on the emblem (`GEO.brain`, `GEO.lobe`). The nodes are sorted by distance from the centre spark and split into three equal rings of 15. Each line belongs to the ring of the node it starts from. Each ring is drawn once as a small SVG of dots and thin lines (about 4 KB of markup for all three, built once in JS and cloned). The SVGs are never redrawn. Only their opacity changes.
- **Colours** come from orb.js `COLORS`: electric `#4FB4FF` [79,180,255] to violet `#B98CFF` [185,140,255] across the brain from left to right (each node's colour is `n.c`), spark `#FFF6E0`, gold `#F3D58C` for the glint.

### 1.3 Sizes

Phone below 640 px wide, tablet 640 to 1023 px, laptop 1024 px and up (the preview's own breakpoints).

| Size | Phone | Tablet | Laptop | Layers that move | Words |
|---|---|---|---|---|---|
| **small** | 24 px (20 px inside a button; follows the text size, 1.5em, kept between 20 and 32 px) | same | same | halo, glow, spark (the network would be smaller than a pixel) | beside the emblem, same line |
| **medium** | 64 px | 72 px | 80 px | halo, glow, 3 rings, spark | under the emblem, centred |
| **large** | 132 px | 152 px | 160 px; never more than 30% of the screen height (landscape phones) | halo, glow, 3 rings, spark | under the emblem, larger and bold, with steps under them |

Large is placed inside the screen's content area, centred in the content column, never as a cover over the whole app (section 3).

### 1.4 The pulse (one beat: 1.6 seconds)

One beat of **1.6 s** is used everywhere (inside the 1.4 to 1.8 s asked for). It matches the thinking halo that already breathes every 1.6 s (components.css `conroy-mark[state="thinking"]::before`). All brains on a screen pulse in step.

**How a brain joins the beat (TB-1).** An animation delay is not inherited, and an inline delay on a ring would wipe out its 0.2 s or 0.4 s offset, so the light would stop travelling outward. So one variable is set on the brain's root only, and every layer reads it:

- When a brain starts (and when it comes back from being paused), js/thinking.js runs `root.style.setProperty('--tb-sync', -(performance.now() % 1600) / 1000 + 's')` on the `.tb` element, for example `--tb-sync: -0.37s`.
- Each layer uses `animation-delay: var(--tb-sync)`. Ring 2 uses `calc(var(--tb-sync) + .2s)` and ring 3 uses `calc(var(--tb-sync) + .4s)`, so the outward travel is kept.
- The Next.js site uses the same rule: `--tb-sync` is set from client code with `style.setProperty()` (allowed by its security policy, 6.3), and the module CSS reads it.

```css
:root{--tb-beat:1.6s}
.tb{--tb-sync:0s}
@keyframes tbGlow{0%,100%{opacity:.35;transform:scale(.92)}50%{opacity:.9;transform:scale(1.08)}}
@keyframes tbHalo{0%,100%{opacity:.25;transform:scale(.96)}50%{opacity:.6;transform:scale(1.06)}}
@keyframes tbRing{0%,18%{opacity:0}30%{opacity:1}50%,100%{opacity:0}}
@keyframes tbSpark{0%,100%{opacity:.6}50%{opacity:1}}
.tb__glow{animation:tbGlow var(--tb-beat) cubic-bezier(.37,0,.63,1) infinite;animation-delay:var(--tb-sync)}   /* ease in-out, a breath, not a blink */
.tb__halo{animation:tbHalo var(--tb-beat) cubic-bezier(.37,0,.63,1) infinite;animation-delay:var(--tb-sync)}
.tb__ring{animation:tbRing var(--tb-beat) linear infinite;animation-delay:var(--tb-sync)}
.tb__ring--2{animation-delay:calc(var(--tb-sync) + .2s)} .tb__ring--3{animation-delay:calc(var(--tb-sync) + .4s)}
.tb__spark{animation:tbSpark var(--tb-beat) cubic-bezier(.37,0,.63,1) infinite;animation-delay:var(--tb-sync)}
```

What a person sees in one beat:

- 0.0 s: the glow is at its lowest.
- About 0.48 s: the inner ring lights up near the spark.
- About 0.68 s: the middle ring lights up.
- About 0.8 s: the glow is at its fullest and the spark is brightest.
- About 0.88 s: the outer ring lights up.
- 1.6 s: everything is back to the start, and the beat repeats.

So the light travels outward from the centre spark, which is what the chat mark's canvas does today.

### 1.5 From start to finish

1. **0 to 300 ms:** nothing shows (the `delay`), so the screen does not flicker on a quick load. The button or area that started the wait is already marked busy. This is one of the two exceptions to "whenever something is loading" that the owner is asked about (section 11).
2. **300 ms:** the brain fades in over 0.2 s. The words are written into the live text once.
3. **While waiting:** steps tick as real work finishes. Way-out buttons appear when their `after` time passes.
4. **Slow:** see section 3.4.
5. **Done:** the brain stays at least 600 ms in all (no flash on and off), fades out over 0.2 s, and the result takes its place. `done({ glint: true })` plays the gold glint first, where the screen already uses it (Health check, Auto Post idea card).

### 1.6 Day and Night

- **Night** (default): as today. The emblem's own dark ground sits on `--ink`. The glow and halo add light with `mix-blend-mode: screen`.
- **Day**: a dark disc sits behind the emblem, as `body.day conroy-mark` already does (`#0C0D13`, closest-side). The glow inside the disc keeps the Night colours, because it sits on dark, with `mix-blend-mode: normal`. The outer halo on the light page uses the Day brain colours (`--glow-brain` Day: rgba(28,111,184,.18) and rgba(106,27,154,.12)) at a lower peak, so the light page does not look smudged. A thin `--gold-line` edge round the disc makes it read as a coin, not a hole. The words use `--text` and `--muted`, so they meet AA contrast in both themes and on every ground colour from ground.js.

### 1.7 Right to left (Arabic)

- The emblem and its light are **never mirrored**. It is the logo, and the C opens the same way in every language. The light travels outward from the spark, which has no left or right.
- The layout uses logical properties (`gap`, `margin-inline-start`, `text-align:start`). A small brain sits at the start of the line, so in Arabic it is on the right, with its words to its left. Step ticks sit at the inline start.
- The progress bar fills from the inline start: `[dir=rtl] .tb__bar>i{transform-origin:right}`.
- Numbers inside words ("Packing 3 of 12…") are wrapped in `<bdi>`, as other counts in the app are.

---

## 2. Reduced motion

When the phone or browser asks for less motion (`prefers-reduced-motion: reduce`, which is iOS Reduce Motion and Android Remove animations):

- **A slow fade only.** The glow and halo fade between opacity .45 and .75 over **3.2 s** (half the speed of the beat). There is no scaling: the transform stays at 1. Nothing travels: the three rings are not shown, and the spark is shown still at full brightness.
- **It still says what is happening in words.** The label is always visible. `label-hidden` is only allowed where words right next to it say the same. Steps show as text with ticks. A progress bar jumps to each new value without sliding.
- **Today this cannot happen**, because the `prefers-reduced-motion: reduce` rule in css/base.css cuts every animation to 0.001 ms and one run, and orb.js builds a still emblem. The builder adds one narrow exception after the base.css rule. It wins on specificity, since both rules are `!important`:

```css
@keyframes tbFade{0%,100%{opacity:.45}50%{opacity:.75}}
@media (prefers-reduced-motion:reduce){
  .tb .tb__glow,.tb .tb__halo{animation:tbFade 3.2s ease-in-out infinite!important;animation-delay:var(--tb-sync-slow,0s)!important;transform:none!important}
  .tb .tb__ring{display:none}
  .tb .tb__spark{animation:none!important;opacity:1}
  conroy-mark[state="thinking"]::before{animation:tbFade 3.2s ease-in-out infinite!important;transform:none!important}
}
```

base.css also forces `animation-delay: 0s`, so the slow fade reads its own variable: when js/thinking.js sets `--tb-sync` (1.4) it also sets `--tb-sync-slow` from `performance.now() % 3200`, and slow fades stay in step too. The last line gives `<conroy-mark>` the same calm fade in its thinking state. Today it is a still picture under reduced motion, with nothing to show that Conroy is working apart from the status words (survey, "Reduced motion today").

- The launch film still never runs with reduced motion (launch.js). Nothing changes there.

---

## 3. Accessibility

### 3.1 Live label, read once

- `<p class="tb__live" role="status">` is in the page, empty, from the moment the brain is made. The words are written into it once, when the brain appears after the 300 ms delay. A status region must exist before its text changes, or some screen readers miss the change. Waits shorter than 300 ms say nothing.
- It changes **at most twice more**: once if the slow message appears, and once at the end if the caller gives a `doneLabel` for long waits over 5 s (for example "Your plan is ready."). It is **never** changed by a pulse, a step or a progress value.
- Steps and progress sit **outside** the live text. They are an ordered list with `aria-current="step"` on the current step, and "done" (visually hidden) on finished ones. People can read the list when they choose. For jobs that last minutes (the website builder, research), `announce-steps` may read a step change, at most once every 10 s.
- `announce="off"` stops double reading. Inside a button the button says "Saving…" and has `aria-busy="true"`. In the chat, the page already announces "Conroy is thinking" once (`V().announce('Conroy is thinking')` in `reply()` in js/views/conroy.js).
- The emblem art is `aria-hidden="true"`. The area being filled (the list, the card, the answer) gets `aria-busy="true"` until it is ready.
- A video recording (A44) reads "Recording" once. The seconds count down on screen and are not read out every second.

### 3.2 Focus is never trapped

- The brain is never focusable and never takes focus. Focus stays where it was, usually on the button that started the wait, which often becomes "Stop".
- Buttons inside it (Try again, the quick way out, Stop, "Show what you have so far") are normal buttons, at least 44 px tall, in reading order after the words. Escape is never captured.
- Large brains sit inside the content area, not over the whole app. The top bar, Back and the tab bar stay usable, and nothing is made `inert`. The only full-screen covers are the launch and the lock screen, which already have their own way out ("Skip", "Forgot PIN", "Use password").
- At the end, if the focused control disappears (Try again, Stop), focus moves to the result's heading (`tabindex="-1"`), never to the top of the page.

### 3.3 Words and text size

- Every label is translated into the 19 languages (section 8) and follows the app's `lang`.
- A2 is the very first screen in a language other than English, before that language's file has loaded. For it, `thinking.js` carries the word "Loading…" in all 19 languages (about 600 bytes), so the label is in the person's language straight away.
- Words are in `rem` and wrap. At 200% text size the small brain stops at 32 px and its words wrap onto the next line. Nothing is cut off.

### 3.4 When it takes too long

- After `slow-after` seconds (default **20 s**), the live text changes once to **"This is taking longer than usual."** A **Try again** button appears next to it, along with the screen's own way out if it has one.
- The timer counts from the **last real progress** (a step ticking, progress rising), so a long job that is moving along never says it is slow.
- It is never later than **5 s before the wait's own hard limit**, so people see it before the fallback starts. Examples: 15 s for the 20 s Welcome read and plan, 17 s for the 22 s design maker, and 20 s for ask()'s 25 s limit.
- **Try again** cancels the current attempt (AbortController) and starts it again. Waits that involve money (a Whop payment, a refund, a payout, a purchase check) **re-check the status on the server first and never send a second payment, refund or payout**. The server's idempotency keys back this up.
- If there is no connection: "You're offline. I'll try again when you're back online." It retries on the `online` event.
- If Try again also fails: `fail()` shows "I could not finish this right now. Please try again in a minute."
- It is turned off (`slow-after="off"`) where the person is the wait (Face ID, fingerprint, the phone's own prompt: A14, A19, A41).

### 3.5 No flashing

- One beat is 1.6 s, about 0.6 pulses a second. Each ring lights once per beat, so no point on the screen brightens more than once a second. That is far below the limit of 3 flashes a second (WCAG 2.3.1). The changes are eased over about 0.3 to 0.8 s, never a hard on and off.
- Rule for later edits: no brightness animation on any emblem may repeat faster than once a second. QA fails anything under 0.34 s (3 a second).
- Today's chat dots (`cxNode` 1.35 s, `cxDash` 1.1 s) and the spinning rings (`spin` .9 s on downloads, 1.6 s on the brain button) are under the limit but add other rhythms. They are replaced (section 5), so a screen has one rhythm.

---

## 4. Performance on low-end phones

### 4.1 What the canvas costs today (counted from orb.js `_draw`)

Each `<conroy-mark>` in the thinking state draws, every frame, on the main thread:

- about 55 lines and 55 travelling sparks,
- about 9 lit nodes,
- 3 orbit comets of 17 dots each,
- the centre spark and the glow, which create 4 new gradient objects every frame.

That is about 175 drawing calls and 4 gradients per frame, at up to 60 frames a second, on a canvas 140% of the emblem's width at up to twice the screen's pixel ratio. While the chat is thinking, two canvas marks run (the large mark and the 40 px brain button). It is well made (one shared loop, paused when hidden or off screen), but it is the wrong tool to repeat at 50 waiting spots.

### 4.2 What the Thinking Brain costs

- **CSS only, no canvas, no JavaScript per frame.** Only `opacity` and `transform` are animated, which the browser hands to the graphics chip (the compositor). The main thread does nothing while the brain pulses, so a slow phone can keep parsing the answer or packing the ZIP.
- **Few layers.** Small has 3 moving layers (halo, glow, spark). Medium and large have 6. These are estimates, to be measured in the Layers panel: about 0.1 MB of graphics memory for a small, about 1 MB for a medium, and 3 to 5 MB for a large on a 3x screen.
- **A QA decision, made once before release (TB-6).** A page cannot measure its own graphics memory while it runs, so nothing switches at run time. Before release the reviewer measures a large brain in Chrome DevTools' Layers panel on the low-end test phone (2 to 3 GB of memory, section 7.7). If it is 4 MB or less, ship three ring layers. If it is over 4 MB, ship one build where large uses a single merged ring SVG whose groups fade instead (it redraws a small picture each frame, which is still cheap). Record the measurement and the choice in the release notes.
- `will-change: transform, opacity` only on the glow and halo, and only while showing. `contain: layout style` on `.tb`. Not `paint`, which would clip the halo.
- **Paused when hidden or off screen.** One IntersectionObserver for all brains (the one orb.js already has, exported as `watchVisible()`) sets `data-paused`. `.tb[data-paused] *{animation-play-state:paused}`. `visibilitychange` pauses every brain when the app goes to the background. When a brain comes back it re-joins the beat (1.4).
- **Limits.** At most two medium or large brains on one screen. Never one brain per row in a list: one sits above the list (section 5.2).
- **The one canvas that stays** is the large chat mark (A6) and the launch, both through orb.js's single shared loop. Two changes there:
  - In the thinking state, its wave and glow move to the same 1.6 s beat (today the wave is every 1.5 s and the glow swing is `sin(t*5)`, about 1.26 s).
  - On low-end phones it draws every other frame (30 a second). Low-end means `navigator.deviceMemory <= 2`, `hardwareConcurrency <= 4` or `connection.saveData`. Safari does not report memory, so iPhones keep 60.

### 4.3 Picture sizes

| Size | File | Why |
|---|---|---|
| small (20 to 32 px) | **new `emblem-96.webp`**, about 2.6 KB (a test encode at quality 82 from emblem-1024) | 32 px x 3 = 96 px. The 256 file (16 KB) is wasted at this size. |
| medium (44 to 96 px) | `emblem-256.webp` (16 KB), `emblem-512.webp` (48 KB) through `srcset`, with `sizes` set to the real px | 256 covers up to 85 px on 3x screens; 512 above that. |
| large (120 to 160 px) | `emblem-512.webp` (48 KB) | 160 x 3 = 480. |
| launch only | `emblem-1024.webp` | unchanged |

- Add `emblem-96.webp` to the service worker's precache list in sw.js (which already holds `emblem-256.webp` and `emblem-512.webp`), so the first wait never shows an empty circle, even offline.
- The emblem must paint at once: `decoding="async"`, never `loading="lazy"`.
- The network drawings, glow and halo are inline SVG and CSS gradients, with nothing to download.

---

## 5. Which wait gets which size

"Words" are the visible label. "Slow" is when "This is taking longer than usual." appears. Places are named by screen, file and function, not line number (AF-12): the 17 December work is still moving lines, so preview-survey.md part A's line numbers are only a starting point. Re-check each place once that work is committed.

**Waits that are on the person, not on Conroy (TB-4).** At A14, A19 and A41 (Face ID or fingerprint) and A44 (recording a video), the app is waiting for the person or the phone, not working. A pulsing brain there would wrongly say Conroy is thinking. These spots show the **calm, idle emblem** (`<conroy-mark state="idle">`, no pulse) with the words. The pulse is kept for real loading only.

### 5.1 The 50 waiting spots

| # | Where | Brain | Words | Skeleton | Slow / way out |
|---|---|---|---|---|---|
| A1 | Screen loading (`showSkeleton()` in js/app.js) | **Medium**, centred above the grey blocks | "Getting it ready…" | **Stays** (title, 2 lines, 2 cards) | none (5 s hard limit) |
| A2 | First screen in another language (the first render in `route()` in js/app.js) | **Large**, unless the launch is still showing | "Loading…" from the built-in 19-language list | none | none (1.2 s limit) |
| A3 | Screen styles on a slow line (`viewCSS()` in js/app.js) | **Medium**, as A1 | "Getting it ready…" | **Stays** | none |
| A4 | Launch film | No change: it is the emblem already | none | none | none |
| A5 | Hidden waits (`db()` in js/made.js, `fontsReady()` in js/views/card.js, `once()` in js/views/create.js) | **Small**, through `withThinking()`, so only if over 300 ms | "Getting it ready…" | none | none |
| A6 | Chat status line and brain button | **Keep**: the large mark keeps its canvas (the one canvas on this screen), moved to the 1.6 s beat. The 40 px brain button switches to the CSS light and loses its spinning ring. | the status words stay ("Reading…", "Thinking…") | none | shown in A7 |
| A7 | The answer bubble (`thinkHTML()` in js/views/conroy.js) | **Small** (30 px) in place of the still mark while the answer is pending. The dotted-line drawing goes. `announce="off"`. | the existing word ("Thinking", "Writing") | none | 20 s; ask() falls back at 25 s |
| A8 | Money card while it loads | **Small** in the card | "Getting it ready…" | none | 20 s |
| A9 | Remembering | Covered by A6 | none | none | none |
| A10 | Quick answer typing itself out | None (not a real wait) | none | none | none |
| A11 | Welcome, reading what they wrote | **Medium**, 88 px (up from 44: the whole panel is waiting) | "Reading what you wrote…"; steps: Reading what you wrote, Finding what kind of business it is, Writing it back to you | **Stays** (3 lines under the brain) | 15 s; "Use my quick read instead" after 4 s stays |
| A12 | Welcome, making the plan | **Medium**, 88 px | "Making your plan…"; steps: Reading your answers, Choosing your five things, Putting them in order | **Stays** (5 lines) | 15 s; quick plan after 4 s stays |
| A13 | Account opening button | **Small** in the button, `announce="off"` | button text | none | none |
| A14 | Face ID or fingerprint switch (Welcome) | **Idle emblem** (small, still) beside the switch: the wait is on the person | "Follow the prompt on your phone" | none | none |
| A15 | PIN save | **Small** in the button | "Saving…" | none | none |
| A16 | Password save | **Small** in the button (the welcome mark stays idle, so one thing moves) | "Saving…" | none | none |
| A17 | Lock screen PIN check | **Medium**: the lock's own 72 px mark lights up (`delay="0"`). The PIN dots stop pulsing and stay filled. | "Checking…" (after 120 ms, as today) | none | none |
| A18 | Lock screen password check | **Medium**: the 72 px mark | "Checking…" | none | none |
| A19 | Face lock | **Idle emblem**: the 132 px mark stays calm while the phone's own prompt shows | "Follow the prompt on your phone" | none | none |
| A20 | "Email me a code" | **Small** in the button | "Sending…" | none | 20 s (real app server) |
| A21 | Typing the emailed code | **Small** beside the words | "Checking…" | none | 20 s (real app) |
| A22 | PIN, password or face sheet before guarded steps | **Medium** (56 px) at the top of the sheet while a PIN or password is checked; idle while the face prompt shows | as A17, A18 and A19 | none | as A17 to A19 |
| A23 | Gold glint after the right PIN | None (not a wait) | none | none | none |
| A24 | Health check scan | **Medium** (the 64 px `.hq__mark`) | the existing step words | the area bars stay (real progress) | 15 s; the skip buttons stay |
| A25 | Storefront QR panel | **Medium** inside the empty QR square | pill "Checking it scans…" | **Goes**: the grey square becomes the brain | none |
| A26 | Storefront "Write it for me" | **Small** beside "Conroy is writing…" | as today | none | 20 s; "tap to stop" stays |
| A27 | Saving a product | **Small** in the button, only if over 300 ms (real app: an upload) | "Saving…"; real app "Uploading… 40%" | none | 20 s with no upload progress |
| A28 | Product ideas | **Medium** in the ideas area | "Conroy is thinking about what you could sell…" | **Add** 3 grey idea cards under it | 20 s; "tap to stop" stays |
| A29 | Whop hand-over (real app) | **Large** in the content area | "Taking you to Whop's secure checkout…", then "Checking your payment…" | none | 20 s; Try again re-checks, never pays twice |
| A30 | Payment link QR | **Medium** inside the square | "Making your QR code…" | **Goes** | none |
| A31 | Money asking for the PIN or password | as A22 | as A22 | none | as A22 |
| A32 | Money balance, sales, payouts (real app) | **Medium** on the balance card; **Small** on the Refund and Payout buttons | "Getting your balance…", "Sending your refund…" | **Stays**: sales and payout rows, with one Medium brain above the first row | 20 s; re-checks first, never sends twice |
| A33 | "Getting a secure link…" | **Small** in the button | as today | none | 20 s |
| A34 | "Check again" for a purchase (real app) | **Small** in the button | "Checking…" | none | 20 s |
| A35 | Every Download button (`setDlState()` and `runDownload()` in js/ui.js) | **Small** in place of the spinning ring | "Getting it ready…" | none | the progress fill stays (better tied to real steps) |
| A36 | Download sheet | **Small** in the status line | "Getting it ready…" | none | none |
| A37 | Download all my data (ZIP) | **Medium** in the middle of the progress ring | existing words and step tiles | the step tiles stay | only after 20 s with no new file packed |
| A38 | Library ZIP, "Opening…" | **Small** in the ZIP button (Opening is under 0.3 s, so the delay hides it) | "Packing 1 of n…" | none | 20 s with no new file |
| A39 | Notes summary | **Small** beside "Conroy is reading it…" | as today | the quick summary shows meanwhile | 15 s |
| A40 | Account read-back | **Medium** (the account mark) | "Reading it…" | none | 20 s |
| A41 | Account Face ID and PIN switches | **Idle emblem** (small, still) beside the switch: the wait is on the person | "Follow the prompt on your device…" | none | none |
| A42 | Design maker | **Medium** with `px`: 96 on phone, 128 on laptop (today's sizes) | the existing steps and progress bar | none | 17 s; "Use the quick design instead" stays |
| A43 | "Getting your first idea ready…" | None (under 0.3 s) | none | none | none |
| A44 | Recording a motion video | **Idle emblem** over the stage, with a real progress bar: the phone is recording, Conroy is not working | "Recording… 6 seconds" (read once, the count is not read) | none | none |
| A45 | Auto Post "Write it for me" | **Small** beside "Conroy is writing…" | as today | none | 20 s |
| A46 | Auto Post idea card | **Medium** (the card's mark); the gold glint at the end stays | "On it. Writing your post…" | none | 20 s |
| A47 | QR maker "Checking it scans" | **Small** in the pill, only if over 300 ms | as today | none | none |
| A48 | CRM screens (real app server loads) | **Medium** above the rows of each list; **Small** on report buttons | "Loading your customers…", "Making your report…" | **Stays**: list rows, one brain above them | 20 s |
| A49 | Website builder (not built) | **Large** with steps: Writing your pages, Choosing pictures, Checking it on a phone | "Building your website…" | none | after 90 s with no step moving. "You can leave this screen. I'll tell you when it's ready." only if the build keeps running on the server. |
| A50 | Research (not built) | **Medium** with steps: Understanding your question, Finding sources, Checking the facts, Writing your answer; plus "Show what you have so far" | "Researching…" | none | after 60 s with no step moving |

**Count.**

| Treatment | Number | Spots |
|---|---|---|
| Small | 18 | A5, A7, A8, A13, A15, A16, A20, A21, A26, A27, A33, A34, A35, A36, A38, A39, A45, A47 |
| Medium | 19 | A1, A3, A11, A12, A17, A18, A22, A24, A25, A28, A30, A31, A32, A37, A40, A42, A46, A48, A50 |
| Large | 3 | A2, A29, A49 |
| Idle emblem with words (the wait is on the person) | 4 | A14, A19, A41, A44 |
| Kept or none | 6 | A4, A6, A9, A10, A23, A43 |

A32 and A48 also put Small brains on their buttons.

### 5.2 Skeletons: which stay

Rule: grey blocks stay where they show the **shape of a list or of text** that is coming, because they tell people where things will appear. **One** Medium brain sits above the first block, never one per row. Where the thing coming is **one picture** (a QR code), the grey block goes and the brain takes its place.

- **Stay, with one Medium brain above:** A1 and A3 (screen loading, `.view-loading`), A11 and A12 (Welcome lines), A32 (sales and payout rows), A48 (CRM lists).
- **Added:** A28 (3 idea cards).
- **Go:** A25 and A30 (the QR squares).
- **The shimmer keeps time with the brain.** `.skel::after` moves from 1.4 s to `var(--tb-beat)` (1.6 s), so the screen has one rhythm. Under reduced motion the shimmer is already still (base.css).
- **Other moving pieces that go**, so each wait has one moving thing:
  - the chat's dotted-line drawing (`.cx-think__net`, A7),
  - the conic spinning ring on the brain button (`.cx-brain.is-busy::after`, A6),
  - the spinning ring on Download buttons (`.dl__i-busy`, A35),
  - the pulsing PIN dots while checking (A17).

---

## 6. The same component in the real app

### 6.1 One shared set of numbers

New file `packages/shared/src/brand/thinking-brain.ts` (the real app's shared package). Both the Expo app and the Next.js site read it, so they cannot drift apart:

```ts
export const THINKING = {
  beatMs: 1600, reducedBeatMs: 3200, showDelayMs: 300, minShowMs: 600, fadeMs: 200,
  slowAfterMs: 20000, slowMarginMs: 5000,
  glow:  { low: { opacity: .35, scale: .92 }, high: { opacity: .9, scale: 1.08 } },
  halo:  { low: { opacity: .25, scale: .96 }, high: { opacity: .6, scale: 1.06 } },
  ring:  { delaysMs: [0, 200, 400], riseFrom: .18, peak: .30, goneBy: .50 },
  reduced: { low: .45, high: .75 },
  colours: { electric: '#4FB4FF', violet: '#B98CFF', spark: '#FFF6E0', gold: '#F3D58C', disc: '#0C0D13',
             dayElectric: '#1C6FB8', dayViolet: '#6A1B9A' },
  sizes: { small: 24, smallInButton: 20, medium: { phone: 64, tablet: 72, laptop: 80 },
           large: { phone: 132, tablet: 152, laptop: 160, maxScreenHeight: .30 } },
  breakpoints: { tablet: 640, laptop: 1024 },
  network: { nodes: [/* 45 { x, y, ring, colour } */], lines: [/* 83 { from, to, ring } */] },  // from the preview's brainGraph(), seed 7
} as const;
```

- The network is exported once from the preview (a small script that writes `brainGraph()` to JSON) and pasted in. A test in the real app checks its node count (45), line count (83) and a checksum, so a later edit cannot change the drawing by accident.
- The emblem files (`emblem-96`, `-256`, `-512.webp`) are copied into the app and site bundles. Both stores accept WebP.
- Words come from the real app's translation files, with the same English source strings as section 8.

### 6.2 Expo (iOS, Android): `<ThinkingBrain />`

File: `apps/mobile/src/components/ThinkingBrain.tsx`. The Expo app is "later" in docs/ARCHITECTURE.md. Props mirror the preview:

```tsx
<ThinkingBrain size="medium" label={t('Making your plan…')} steps={steps} step={1} progress={undefined}
               announce slowAfterSeconds={15} onRetry={runPlan} actions={[{ label, onPress, afterSeconds: 4 }]}
               px={undefined} delayMs={300} />
```

- **Libraries:**
  - react-native-reanimated: animations run on the UI thread, not in JavaScript.
  - react-native-svg: draws the three rings once.
  - expo-image: shows the emblem, cached in memory and on disk.
  - No Skia and no canvas.
- **One clock for every brain (TB-2).** `useThinkingClock()` holds one module-level shared value. It is driven **linearly**, from 0 to 1 over 1,600 ms: `withRepeat(withTiming(1, { duration: 1600, easing: Easing.linear }), -1, false)`, started when the first brain mounts and stopped with `cancelAnimation` when the last one unmounts. Each brain works out its layers from that phase with `useAnimatedStyle` and `interpolate`:
  - the glow, halo and spark apply the ease per layer, as the CSS does: `const e = Easing.bezier(.37, 0, .63, 1)`, then the layer's value follows `e` of its position in the 0 to 0.5 rise or the 0.5 to 1 fall;
  - the rings stay linear: ring n uses the phase shifted by `ring.delaysMs[n] / 1600` (wrapped to 0 to 1) and the 0.18 / 0.30 / 0.50 points from `THINKING.ring`.
  So Expo's peaks land at 0.48, 0.68, 0.8 and 0.88 s, the same frames that section 7.2 compares with the preview and the site. All brains stay in step, and there is one driver, the Expo version of "one shared loop".
- **Layers:**
  - halo and glow: `Animated.View`s that change opacity and scale,
  - each ring: an `Animated.View` wrapping a still `<Svg>` (only the View's opacity changes, so the SVG is never redrawn),
  - spark: an `Animated.View`,
  - the emblem: `expo-image` with a round mask (`borderRadius` half the size, `overflow: 'hidden'`).
- **Reduced motion.** `useReducedMotion()` from Reanimated, plus `AccessibilityInfo.addEventListener('reduceMotionChanged')` so a change in Settings applies straight away.
  - Watch out: Reanimated's default is `ReduceMotion.System`, which makes animations jump to their end when the phone asks for less motion. So the slow fade must pass `reduceMotion: ReduceMotion.Never` itself.
  - The scale and ring animations are simply not started, and the rings are not drawn.
- **Pausing:**
  - `useIsFocused()` (expo-router) stops the clock when the screen is not in front.
  - `AppState` 'background' stops it as well.
  - A list shows one brain above the list, never one in each row (`FlatList` rows).
- **Accessibility:**
  - The art has `importantForAccessibility="no-hide-descendants"` and `accessibilityElementsHidden`.
  - The words are read once. On Android: `accessibilityLiveRegion="polite"` on the label `<Text>`. On iOS (no live regions): `AccessibilityInfo.announceForAccessibility(label)` once when shown. Never both on one phone.
  - Steps: `accessibilityState` marks the current one.
  - Buttons: `accessibilityRole="button"`, at least 44 x 44 points.
  - Text follows the phone's text size (`maxFontSizeMultiplier` 2).
  - Nothing takes focus.
- **Right to left.** `I18nManager.isRTL`. Rows use `flexDirection: 'row'` and `marginStart`, which React Native flips by itself. The art is never given `scaleX: -1`.
- **Day and Night.** The app's theme setting (falling back to `useColorScheme()`): the same disc, gold edge and Day halo colours as 1.6.
- **Sizes.** `useWindowDimensions()` with the shared breakpoints. Large is capped at 30% of the screen height.
- **For screenshot tests:** a development-only prop `testPhaseMs` freezes the brain at a point in the beat.

### 6.3 Next.js site (meetconroy.si): `<ThinkingBrain />`

Files: `apps/server/app/(site)/_components/ThinkingBrain.tsx` (renders the markup on the server), `ThinkingBrain.module.css` (the same keyframes and reduced-motion block as the preview), and `useThinking.ts` (`'use client'`: the 300 ms delay, the slow timer, Try again, the live words, and pausing off screen with one IntersectionObserver).

- **The site's security policy matters.** `style-src` allows only the site's own files and the page nonce, with no inline styles (apps/server/lib/csp.ts line 30). A React `style={{…}}` written on the server becomes a `style="…"` attribute, which that policy blocks. So:
  - sizes (`.small`, `.medium`, `.large`) and ring delays (`.r2`, `.r3`) are CSS classes in the module file,
  - the beat sync is the same `--tb-sync` variable as the preview (1.4), set on the root from client code with `element.style.setProperty()`, which the policy allows; the rings read `calc(var(--tb-sync) + .2s)` and `+ .4s`.
- **The network** is drawn on the server from the shared JSON as inline SVG: no download, `aria-hidden`.
- **The emblem** is a plain `<img>` with `srcset` from `/brand/emblem-96.webp`, `-256` and `-512`, served from the site itself (allowed by `img-src 'self'`). No image optimiser is needed on Hostinger.
- **Reduced motion, Day and Night, and right to left** are all CSS: `prefers-reduced-motion`, the site's theme class, and logical properties with `<html dir>`.
- **The live words** are `role="status"`, filled once, as in 3.1.
- **Nothing secret** is in it. It is pure display, and Try again calls the same server routes as the first attempt, which check every rule on the server.

### 6.4 The CRM web app (conroy-crm)

Each business's CRM carries **its own** name, logo and colour (docs/SPEC.md: "keep everything else neutral"). So ordinary CRM loading keeps its neutral grey blocks. The Thinking Brain appears there only where Conroy himself is working, if such a panel is added later. This is the second exception to "whenever something is loading"; both exceptions are written for the owner in section 11 and are to be added to CHANGES-2026-12-22.md item 2 (the builder adds them, because this design may not edit the preview's docs).

---

## 7. Visual checks for the reviewer

Preview: add a "Thinking Brain" section to docs/kit.html with all three sizes, steps, progress, the slow message and a button with a small brain. Then use tools/shot.js. Expo: iOS simulator and Android emulator. Site: Playwright.

1. **Screenshots (36 for the kit).** Small, medium and large, at 375 x 812, 768 x 1024 and 1440 x 900, in Night and Day (`--theme=day`), in English and Arabic (`--lang=ar`).
   - Example: `node tools/shot.js docs/kit.html 375,768,1440 --lang=ar --theme=day`.
   - Check that the C opens the same way in Arabic as in English.
   - Check that a small brain sits on the right of its words in Arabic.
   - Check that the progress bar fills from the right in Arabic.
   - Check that the Day disc has its gold edge and the halo is soft on the light page.
   - Check that the words are readable in both themes.
2. **Frames to compare.**
   - Freeze the CSS animations at set times with `document.getAnimations().forEach(a => { a.pause(); a.currentTime = T })`. In Expo use `testPhaseMs`. For the chat's canvas mark, use Playwright's `page.clock`.
   - Take a medium brain at T = 0, 0.48, 0.68, 0.8, 0.88 and 1.6 s.
   - Expected: the glow is smallest at 0 and largest at 0.8. The inner ring is brightest at about 0.48, the middle at 0.68 and the outer at 0.88, so the light travels outward. Frames 0 and 1.6 are pixel-identical (a seamless loop).
   - Put the preview, Expo iOS, Expo Android and the site side by side at 0 and 0.8 s: the same peak timing, the same emblem file, and the same glow colour where the colour is sampled at the brain's centre.
   - Two brains on one screen: same frame, same phase (in step).
3. **Reduced motion.**
   - How to turn it on: Playwright `reducedMotion: 'reduce'`, Chrome DevTools Rendering "prefers-reduced-motion", iOS Settings > Accessibility > Motion > Reduce Motion, Android Settings > Accessibility > Remove animations.
   - Take frames at 0, 0.8, 1.6, 2.4 and 3.2 s.
   - Expected: only the opacity changes, one slow breath over 3.2 s. The glow's box (`getBoundingClientRect`) is identical in every frame (no scaling). There are no rings, the spark is still, and nothing travels. The words are visible on every size, including small.
   - The chat's large mark in the thinking state also fades slowly instead of standing still.
4. **Flashing.** Record 10 s of a large brain in Night at 60 frames a second. Count changes in brightness of more than 10% over the emblem's area. There must be no more than 3 in any second (expect at most 1). Tool: PEAT, or ffmpeg plus a short luminance script.
5. **Screen readers.**
   - Readers to use: VoiceOver (iPhone Safari and the Expo app), TalkBack (Android Chrome and the Expo app), NVDA (Windows Chrome).
   - The words are read once when the brain appears and not again for 20 s. A step change is not read. The slow message is read once.
   - In the chat, "Conroy is thinking" is heard once, not twice.
   - Tab and swipe move past the brain and are never stuck. Try again can be reached and works.
   - After the result, focus is on the result's heading or still on the starting button.
6. **Time-out.**
   - Stub `ai.ask()` to wait 24 s. The slow message and Try again show at 20 s (15 s for the Welcome read).
   - Try again starts one new attempt, not two.
   - For a payment check, Try again makes a status call only (watch the network panel: no second checkout or refund call).
   - Go offline mid-wait: the offline words appear, and the wait retries when the connection returns.
7. **Speed on a cheap phone.**
   - Chrome DevTools Performance with 6x CPU slowdown, on the chat while thinking for 10 s, and on a real low-end Android (2 to 3 GB of memory).
   - The CSS brains add no main-thread work per frame. No frame is over 50 ms.
   - The Layers panel shows at most 6 brain layers per brain, and a medium uses about 1 MB.
   - Switch tabs: the Animations panel shows the brain paused. Scroll it off screen: paused. Scroll it back: it re-joins the beat.
8. **Big text.** At 200% text size, the words wrap, nothing is cut off, and a small brain inside a button stays no larger than 32 px.
9. **Words.** QA greps the new strings in strings.en.json and all 19 translation files. None says "AI" or "free", and none has an emoji.

---

## 8. New words to translate

These are added to content/strings.en.json and the 19 translation files. They are customer-facing.

- "Conroy is thinking…"
- "Getting it ready…"
- "Loading…" (also in the built-in 19-language list for A2)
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
- "You can leave this screen. I'll tell you when it's ready." (only if exact, A49)
- the step phrases in A11, A12, A49 and A50 (A50 is the one research list, also used by ask-first.md 4.2 and the
  business operating system's "What's working in your field": "Understanding your question", "Finding sources",
  "Checking the facts", "Writing your answer")
- "done" (screen readers only, on finished steps)
- "Conroy is writing…" (Storefront, Auto Post, the Friday results and every ready job; already in the preview for
  Storefront and Auto Post, so check it exists in all 19 languages)
- "Researching your field…" (business-os.md, "What's working in your field")
- Business operating system, the week check (OS-01, after the OS-3 rename): "Checking your week…", "Reading your
  week", "Sorting each block", "Finding where your time slipped away", "Writing your hand-off list"
- Business operating system, "Show me once" (OS-05): "Making your guide…", "Listening to your recording", "Writing the
  steps", "Making the checklist"
- Business operating system, other waits: "Getting this week's results…", "Making your month check…", "Making your
  quarter report…"
- Ask first: "Working out what I need to ask…" (only when working out the questions takes longer than 300 ms)

Rule for every list above: each string goes into content/strings.en.json and all 19 translation files, through
`tools/extract_strings.js --check` and `tools/build_dict.js --all --check`. None may say "AI", "free" or "no cost", or
contain an emoji, and none may use the coach's phrases that tools/qa.js checks (business-os.md OS-3).

---

## 9. For the builder later (preview files that change; none changed now)

- **js/thinking.js (new):** `<conroy-thinking>`, `createThinking()`, `withThinking()`, the 19-language "Loading…" list, and the ring SVGs built from `brainGraph()`.
- **js/orb.js:**
  - export `watchVisible()` (the shared IntersectionObserver),
  - put the canvas thinking wave and glow on the 1.6 s beat,
  - draw at 30 frames a second on low-end phones,
  - use the CSS light for marks under 100 px in the thinking state (the chat's 40 px brain button).
- **css/components.css:** the `.tb` block (1.4, 1.6), `.skel::after` on `var(--tb-beat)`, and the reduced-motion exception (section 2). The exception must come after css/base.css's rule, or be more specific (as written).
- **assets/brand/emblem-96.webp (new) and sw.js:** precache it.
- **Views:** as in the table in 5.1. Remove `static` from the chat bubble mark while pending (the mark inside `thinkHTML()` in js/views/conroy.js), and remove `.cx-think__net`, the `.cx-brain.is-busy::after` spinning ring, `.dl__i-busy` spin, and the PIN dot pulse while checking. At A14, A19, A41 and A44 use the idle `<conroy-mark>` with the words, not a brain.
- **tools/qa.js:** check that every `aria-busy` area has a brain or a busy control with words; that no brain animation is faster than 1 s; that the reduced-motion fade runs, by reading `getAnimations()` under `reducedMotion: 'reduce'`; that two brains on one screen report the same `currentTime` modulo 1.6 s and that ring 2 and ring 3 still lag ring 1 by 0.2 s and 0.4 s (TB-1); that the Face ID, fingerprint and recording spots show no pulsing brain (TB-4); and that the new strings exist in all 19 languages.
- All places above are named by function and string. Re-check them once the 17 December work is committed (AF-12).

---

## 10. Review changes (22 December 2026)

| Finding | What changed |
|---|---|
| TB-1 | One `--tb-sync` variable set on the `.tb` root with `style.setProperty`; every layer reads it, rings 2 and 3 add 0.2 s and 0.4 s with `calc()`; same rule on the Next.js site (1.4, 6.3); qa.js check added. |
| TB-2 | Expo clock driven with `Easing.linear` over 1,600 ms; the ease `bezier(.37,0,.63,1)` applied per layer for glow, halo and spark; rings linear, so peaks match 7.2 (6.2). |
| TB-3 | Both exceptions (no brain under 300 ms; CRM web app keeps grey blocks except where Conroy works) written in 1.5 and 6.4 and as the owner question in section 11, with the text for CHANGES-2026-12-22.md item 2 (to be added by the builder). |
| TB-4 | A14, A19, A41 and A44 show the calm idle emblem with the words; counts in 5.1 updated (18 small, 19 medium, 3 large, 4 idle, 6 kept). |
| TB-5 | One research step list (A50), also used by ask-first.md 4.2; OS-01 steps (renamed), Show me once steps, "Conroy is writing…" and the other new waits added to section 8. |
| TB-6 | The 4 MB rule is now a QA decision measured on the test phone before release; one build ships (4.2). |
| AF-12 | Line numbers in 1.1, 4.3, 5.1 and 9 replaced by function and string names. |

Not applied: none.

---

## 11. Question for the owner, and the text for the changes doc

Add to CHANGES-2026-12-22.md item 2 and ask the owner, word for word:

> "In the CRM web app, which shows each business's own brand, the brain shows only where Conroy is working; other
> loading keeps grey blocks. Waits under a third of a second show nothing, so the screen does not flicker. Agree?"

Also for the owner: Face ID, fingerprint and recording show Conroy's emblem calm, with words such as "Follow the
prompt on your phone", because the phone is waiting for you there, not for Conroy.
