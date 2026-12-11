# Owner decisions that change the brief

The v11 brief is the plan. Where you have changed it, the change is recorded here, dated, so later stages follow it.

## Friday 11 December 2026

### 1. The logo is the Sign In background

**What you asked:** on Sign In only, the background should not be plain white or black. Use the ScholarHelm logo as the background, softened so it blends in.

**What was built:**

- The app icon is unchanged: same file, same size, same place.
- Behind the screen, the same image file, unchanged, fills the top of the screen. It is enlarged, softened and faded into the page colour by the title.
- Below that, the logo's colours show as a light wash across the whole screen. In light mode the wash keeps the page's brightness and adds only colour, so it never darkens the text.
- The two small grey lines on Sign In use the next-darker grey, because the palest grey would fall below 4.5:1 over the background.
- Phones set to reduce transparency or increase contrast get the plain page colour.
- Every value lives in `src/design/tokens.ts` (`backdrop`).

**How it is checked:** `npm run a11y` hides the text, photographs the real background behind every line, and checks the text colour against every pixel there. The lowest result is 5.40:1 (4.5:1 is the minimum).

**Brief affected:** Part 0, rule 1 (don't recolour or crop the logo). The image file is used as it is; the softening and fading happen on screen. On wide screens the background shows a band across the middle of the logo rather than the whole square.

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
