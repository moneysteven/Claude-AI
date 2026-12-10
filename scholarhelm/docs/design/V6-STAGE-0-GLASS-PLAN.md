# v6 Stage 0: Glass tab bar and glass controls (audit and plan only)

Date: Thursday 10 December 2026. Status: **plan for the owner to approve. Nothing new is built in this stage.**

Key: **REAL** = true refraction or a real effect, **SIMULATED** = made to look like it with another technique, **NOT AVAILABLE**, **GUESS** = my default, not decided by you.

---

## 0. Two products, two sets of tabs

There are two versions of the app, and their tabs are different today. **Each keeps its own tabs, icons, labels and order exactly.**

| Role | Demo file (`docs/design/ScholarHelm-JA-demo.html`, your design; the tabs in your v6 prompt) | Real app (`app/`, the one that goes live) |
|---|---|---|
| Parent | Home, Bus, Calendar, Grades, School | Today, Attendance, Bus, Messages, More (primary schools: see v5 question 1) |
| Student | Home, Bus, Timetable, Grades, School | Today, Timetable, Homework, Notices, Me |
| Teacher (dean, guidance) | Register, Timetable, Grades, Messages, Students | Today, Register, Classes, Messages, More |
| Driver | My Run | Route, Roster, Help |
| Admin | Overview, People, Transport, Notices, Billing | Today, Attendance, People, Alerts, More |
| Gate | Gate, Log | (no gate role yet; v5 question 4) |
| Ministry | (none) | Overview, Attendance, Schools, Help |

The glass work is done in both, starting with the demo file (where you look at it). Question 1 asks whether you want the real app's tabs to match the demo's. That would be a move, so I won't do it unless you say so.

---

## 1. Audit: every bar and control today

### 1a. Real app

| Element | Where | Looks now |
|---|---|---|
| Tab bar | Every role, bottom of the phone screen (hidden on wide screens, where a side list is used) | Floating white glass capsule with blur. You can already drag it: a clear lens follows your finger and enlarges the icons under it. Real bending only on Chrome. Built last round as `GlassTabBar` |
| Top bar | Every screen | Glass strip (blur), logo on the left, bell on the right. The page title is below it, in the page, and does not collapse |
| Sheets and dialogs | Confirmations, timetable lesson details, bus zone, "Yes, send" and others (one shared `Dialog`) | Glass panel, springs open and slides away |
| Buttons | Everywhere (one shared `Button`) | Primary is solid blue; secondary is light grey or white. Press scale 0.97 |
| Segmented controls | Grades (child switcher), Bus (child switcher), Progress (child switcher) | Grey track with a white pill that slides |
| Toggles | Settings, Security, School settings, Privacy | A rounded pill with the word "On" (green) or "Off" (grey). Not an iOS switch |
| Chips | Filters (Homework, Notices, People) | Rounded pills |
| Menus and popovers | None as such. The role picker on Sign In is a sheet. Drop-down lists use the phone's own list | |
| Floating buttons | Bus map zoom and follow buttons; driver "Start route"; driver SOS (red, its own "Emergency only" section) | Glass circles on the map; driver buttons are large solid buttons |
| Content cards | Everywhere | **Currently glass (see-through white) since your "glass across the entire app" request.** v6 says cards should be readable white, not glass. Question 2 |

### 1b. Demo file

| Element | Where | Looks now |
|---|---|---|
| Tab bar (`#tabbar`) | Every role | Floating glass capsule; drag lens with enlarged icons (built last round) |
| Top bar | Every screen | School name on the left (round photo removed last round), role switch |
| Sheets | Demo accounts, Face ID check, drop-down pickers (the new glass picker), tools panels (`openPanel`, 16 places), `openSheet` (8 places) | White or glass panels, slide up |
| Segmented controls | About 16 (Homework / Documents / Messages, Mark / Tests / Report, and so on) | Grey track, white pill |
| Toggles | About 43 `.toggle` and 8 `.switch` (settings, consents, driver) | Mixed: some iOS-like switches, some pills |
| Floating buttons | Driver Start Run, Emergency / SOS (red), bus map controls | Solid buttons, red SOS |
| Sign-in | Black Apple, white Google and Email, blue "Text Me a Code" | Unchanged; only the button finish may change |

---

## 2. Browser capability table (plan)

What I can test here: **only Chromium (the engine of Android Chrome and Edge), in a desktop emulator with phone sizes.** No Safari or WebKit engine is installed in this workspace, and I have no real iPhone or Android phone. Every iPhone Safari cell below is therefore **planned, not tested**. Real phones need you or a tester: [Owner to fill in: who tests on a real iPhone and a real Android phone].

| Effect | Android Chrome | iPhone Safari (all iPhone browsers) | Fallback (old or low-end) |
|---|---|---|---|
| Blur and saturate | REAL | REAL (`-webkit-backdrop-filter`), not tested here | NOT AVAILABLE: near-opaque fill |
| Tint | REAL | REAL, not tested here | REAL (solid tint) |
| Rim light (bright edge, dark hairline) | REAL (CSS shadows and gradient border) | REAL, not tested here | REAL |
| Droplet stretch and spring | REAL (transform) | REAL, not tested here | REAL; off with reduced motion |
| Magnified copy of the icons inside the droplet | REAL (works in every browser) | REAL, not tested here | REAL |
| Real refraction of the page behind the glass | REAL (SVG lens in `backdrop-filter`), small surfaces only | **NOT AVAILABLE** (WebKit doesn't support it). The magnified copy stands in for it on the tab bar and segmented controls: SIMULATED | NOT AVAILABLE |
| Chromatic edge (tiny red/blue split) | REAL, very light, optional | NOT AVAILABLE | NOT AVAILABLE |
| Sheen that moves with scroll | SIMULATED (gradient moved by scroll) | SIMULATED, not tested here | Off |
| Sheen that moves with device tilt | SIMULATED, after a tap only | SIMULATED, after a tap and the iPhone permission prompt only; never asked on load | Off |
| Haptic tap on tab change | REAL (`navigator.vibrate(8)`) | NOT AVAILABLE (Safari has no vibration; silent, no error) | NOT AVAILABLE |

### Detection

- **Last round's tab bar picks the Chrome lens by reading the browser name.** v6 forbids that, so it will be replaced with feature checks:
  - `CSS.supports('backdrop-filter', 'url(#x) blur(1px)')`
  - plus a check that the SVG filter element exists.
- **Safari may report "supported" for `url()` without drawing it.** This is a GUESS; I can't test Safari here. To be safe, Auto gives WebKit the frosted glass and magnified copy, never the lens. WebKit is detected by a feature only Safari has (`-webkit-touch-callout` support), not by the browser name. That isn't perfect.
- **Glass quality setting:** v6 also asks for this (Auto, Full, Simple). It's added in Settings, so a person can always override what Auto chose.

---

## 3. Components to build

| Component | Replaces | Notes |
|---|---|---|
| Tokens (CSS variables) | Scattered glass values in `styles.css` and the demo parts | Fill, blur, saturate, rim, sheen, four shadow levels, spring and timing; light and dark |
| `GlassSurface` | `.sh-glass` and the demo's glass classes | `intensity` 0 to 1 and `tint` from your palette; three quality levels: lens, frosted, simple |
| `GlassTabBar` | Last round's `GlassTabBar` (rebuilt to section 5 of v6) | Droplet: press lift 1.08; drag with rubber-band 0.3; stretch with speed (max 1.35, height 1/√); spring 400/30/1 with one small overshoot; magnified copy (aria-hidden); rim brighter on the leading edge; shrink to a pill after 24 px of scrolling down, with hysteresis; hidden while the keyboard is open; `role="tablist"`, arrow, Home, End keys |
| `GlassButton` | Secondary and floating buttons | Press highlight follows the finger; primary stays solid blue; SOS stays solid red |
| `GlassSheet` | `Dialog` and the demo's sheets | Glass grabber and header, drag down to close with speed, rubber band, backdrop dims as you drag; content stays a readable surface |
| `GlassSegmented` | The grey segmented controls | Same droplet, smaller |
| `GlassToggle` | `Toggle` and the demo's toggles | iOS-style switch, glass thumb that stretches slightly. Question 3 (the "On"/"Off" words) |
| `GlassMenu` | Drop-down pickers (demo), future menus | Spring open and close |
| Top bar | The existing header | Turns to glass when content scrolls under it. The large title collapses into a small centred title (same words) |

- **Spring helper:** hand-written, about 1 KB, no library.
- **Settings:** "Glass quality" (Auto, Full, Simple) and "Reduce glass" (also turns on automatically with the phone's "Reduce transparency").

---

## 4. Performance plan

- **Measuring frame times:** Chrome's performance trace with a 4x CPU slowdown, during a tab drag and a long scroll. I'll report the real frame times. This is Chromium on a server, not a real mid-range phone: that is a GUESS stand-in.
- **Glass layers:** at most 3 blurred layers on screen at once: the top bar, the tab bar, and one sheet. Anything more drops to the simple fill.
- **SVG lens:** only on the droplet and small controls, never on large bars or the map.
- **Low-end devices:** Auto uses Simple when the phone has 4 or fewer processor cores or 4 GB or less of memory (where the browser reports it), or when measured frames run slow.
- **Animation loop:** one `requestAnimationFrame` loop for the bar, stopped when idle, paused when the page is hidden.
  - Only `transform` and `opacity` change, so nothing is re-laid out during a drag.
  - Tab positions are measured once and re-measured on resize.
  - `will-change` is set only while moving.
- **Bundle:** I'll report the added gzipped size. Target: under 6 KB for the whole glass system (GUESS).

---

## 5. Accessibility plan

- **Focus:** a 2 px blue ring with a white outer edge on every glass control.
- **Reduced motion:** no stretch, bounce or sheen movement. The droplet slides in under 150 ms.
- **Reduced transparency and "Reduce glass":** a near-opaque fill, no lens, almost no blur.
- **Contrast:** a table measured over the lightest (white card), darkest (dark mode) and busiest (bus map) backgrounds, for each label on glass. A fixed minimum scrim keeps labels at 4.5:1 or better, plus a light extra scrim over the map.
- **Touch and zoom:** touch targets 44 × 44 or larger; pinch-zoom stays allowed.

---

## 6. In writing

No layout, tab, tab order, label, screen, role, feature, logo, colour or sign-in step will move, be removed or be reordered. Only the material (how things look) and the motion (how they move) change.

These two items change how something looks or behaves, so they wait for your answer:
- glass cards going back to white (question 2);
- the toggle words (question 3).

---

## 7. Questions for you

1. **Tabs:** keep the real app's tabs as they are, different from the demo file's (my default)? Or make the real app match the demo? That would be a move, shown with a before and after first.
2. **Cards:** last round you asked for glass "across the entire app", so content cards became see-through glass. v6 says cards stay readable white and glass is only for bars and controls. Go back to white cards (v6, my recommendation)?
3. **Toggles:** the real app's switches show the words "On" and "Off". An iOS switch has no words. Drop the words? The screen reader still says on or off either way.
4. **Testing on real phones:** who can open the demo on a real iPhone and a real Android phone? Nothing in this workspace can run Safari. [Owner to fill in: tester and phones]

---

## 8. End of Stage 0

- **What changed:** this plan only.
- **Still open:** Stages 1 to 5.
- **For you to decide:** questions 1 to 4.

Say "go" for Stage 1: tokens, `GlassSurface` at three quality levels, and a demo page inside the demo file.
