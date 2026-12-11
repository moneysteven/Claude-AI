# Owner decisions that change the brief

The v11 brief is the plan. Where you have changed it, the change is recorded here, dated, so later stages follow it.

## Friday 11 December 2026

### 1. The logo is the Sign In background, with an intro

**What you asked, in order:**

- On Sign In only, the background should not be plain white or black. Use the ScholarHelm logo as the background, softened so it blends in.
- When the app opens, the intro should be the logo becoming the background, faded, and fitting perfectly.
- The animation should feel the way Apple would do it.
- After the intro, the logo should not be in the top-left corner.
- The background looked cropped: smooth it out and make it fill without looking odd.

**What was built:**

- **The intro.** When the app opens, the logo arrives in the middle of the screen as an app icon (120 points), a little small and soft, and springs to size with a slight overshoot. After a short pause it grows into the background like an app opening: the corners square off, its edges soften into the blurred fill, and it fades to its background strength. The sign-in content then rises, sharpens and fades in, one piece after another. It takes about 2 seconds. A tap or key press skips to the end. The content cannot be tapped until it has appeared.
- **Apple-style motion.** Springs instead of fixed curves, described as Apple describes them (response and damping). They are worked out in `src/lib/spring.ts` and given to the browser as CSS `linear()` easing. Browsers without `linear()` get a close fixed curve.
- **Plays once each time the app opens.** Phones set to reduce motion get a short fade instead.
- **The final background.** The whole logo, as big as fits the screen (the shorter side), centred and faded, so nothing important is cut off. Its edges fade out over the outer 20%, into a heavily blurred copy of the same logo that covers the whole screen. Above the logo that copy carries on the sky colours, and below it the green banner, so the background reads as one smooth image with no hard edge. The image file is unchanged.
- **Light and dark.** In light mode the blurred copy adds only the logo's colours and keeps the page's brightness, so it never darkens the text. In dark mode it shows normally at 12%.
- **No small logo above the title.** After the intro the logo is only the background. The title moves up into the space the small logo used.
- **Faint enough to read over.** 10% in light mode and 11% in dark. The two small grey lines use the next-darker grey.
- **Plain page when the phone asks for it.** Phones set to reduce transparency or increase contrast get the plain page colour.
- **Settings.** Every value lives in `src/design/tokens.ts` (`backdrop`, including `backdrop.intro`).
- **Watch it.** The design page has a Play Intro button that replays it in both phones.

**How it is checked:**

- `npm run a11y` hides the text, photographs the real background behind every line, and checks the text colour against every pixel there. The lowest result is 4.52:1 (4.5:1 is the minimum).
- `tests/unit/spring.test.ts` checks that the springs start and settle correctly, that the grow never overshoots, and that the whole intro stays under 2.5 seconds.

**Brief affected:**

- Part 0, rule 1 (don't recolour or crop the logo). The image file is used as it is; the scaling and fading happen on screen.
- Mockup 01 showed a small logo above the title. It has been removed at your request.

### 2. Parents see only their child's bus, in their school's parish

**What you asked:** a parent should only see buses in the one parish where their child goes to school, for that school. A child in Westmoreland should never see a bus in St. Andrew.

**The rule:** a parent sees only the bus their child rides, and only when:

- the bus belongs to the child's school; and
- every stop on its route is in that school's parish.

Nothing else is shown: no other school's buses and no other parish's buses. If one of the stops is outside the parish, the Bus tab says the school is checking the route, instead of showing the bus.

**Where it lives:** `busesForChild` in `src/lib/views.ts`, used by the Bus tab and by Parent Today ("on Bus 12", "Bus home leaves at …"). The tests in `tests/unit/views.test.ts` prove that a St. Andrew child never sees a Westmoreland bus, and the other way round.

**Status:** SIMULATED in Stage 0 (the rule runs on the demo data). In Stage 1 the database enforces it with Row Level Security, so other buses are never sent to the phone at all.

**For Stage 1:** when a parent links a child, they choose the parish first, then the school from that parish's list. The Bus tab then shows only that school's bus in that parish.

**Brief affected:** R3 lets an admin approve a route that crosses a parish line (for example Kingston and St. Andrew). Under this rule, parents never see those buses. [Owner to fill in: keep it that strict, or show admin-approved cross-parish routes?]

### 3. "Continue with Email" is on Sign In

**What you asked:** add an email option to sign in. This answers the open question from Stage 0 ("show Continue with Email, yes or no"): yes.

**What was built:** Sign In always shows "Continue with Email" as a third button, under "Continue with Google", in the same white style with an envelope icon. You moved it there; the brief and the Stage 0 proposal had it as a text option under the phone field. The separate proposal screen is gone. In Stage 0 it says "Email sign-in is not built yet", like the other buttons.

**For Stage 1:** "Continue with Email" opens an email address field and sends a one-time code, as the brief already plans for staff and admin.

**Brief affected:** Part 3 puts parents and drivers on phone codes, and staff and admin on email or phone codes. [Owner to fill in: may parents and drivers also sign in with email, or only staff and admin?]
