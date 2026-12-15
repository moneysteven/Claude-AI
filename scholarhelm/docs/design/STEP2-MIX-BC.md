# Step 2b: the chosen look, "B and C mixed"

Owner's choice, Tuesday 15 December 2026: "mix B And C and continue" (Q28), after seeing `docs/design/mockups/step2a-*.png`.
School colour (Q29) and time-of-day tint (Q30) were not asked for, so they stay off: neutral palette, one green accent.

Reference pictures: `mockups/step2a-B-bold-summary.png` and `mockups/step2a-C-friendly-learning.png`. Tokens and markup to copy from: `mockups/build-step2a.mjs` (Day and Night token blocks at `.day` / `.night`, Night grey text `#8b98a5` so it reaches 4.5:1).

## What comes from B (bold, like Revolut and Monzo)
- **Hero card at the top of Home and Timetable:** ink card in Day (`#0f1419` on the grey page), white card in Night. One big number (48 px, the only size outside the scale) or the current lesson, one line of status, a thin progress bar, and the screen's single green button.
- **Child switcher** as a pill in the centre of the top bar, like an account switcher (parents with more than one child). Avatar initials on the left, bell or search on the right. The school crest and name stay visible (step 2b rule "school name shown on phones"): crest chip next to the avatar, school name under the greeting.
- **Round quick actions** under the hero: four 56 px circles with a label (for example Message, Timetable, Fees, Report).
- **Timetable hero:** "Now" pill, time range, subject in 28 px, room and teacher, progress bar, "Next at 10:15 am · Spanish · Room 8".

## What comes from C (friendly, like Duolingo and Headspace)
- **Rounded type for headings** (`ui-rounded, "SF Pro Rounded"`, then the system font), semibold. Body text stays the system font, 17 px.
- **Friendly greeting** centred: "Good morning, Marcia" in 28 px rounded, the date underneath.
- **Chunky cards:** 20 px radius, a 1.5 px outline and a 3 px darker bottom edge (`box-shadow: 0 3px 0 var(--line)`), white on the grey page. Used for to-do items and lesson rows.
- **Status pills** on the right of each to-do card: Waiting (orange), Tomorrow (orange), date (grey), Overdue (red), Done (green).
- **Attendance rings** around each child's initial where children are listed (Home "Your children", admin and teacher class lists).
- **Rounded day chips** for the Mon to Fri strip (today filled ink).
- **Lesson cards:** finished lessons fade to grey with a tick; the current one is larger with a green outline and "Now · 10 minutes left".
- **Hand-drawn line illustrations** (inline SVG, neutral strokes, one green detail at most) for empty states: "All caught up", "No homework", "No messages", "No lessons today".

## Kept from the rules in PHASES step 2b
Type scale 34/28/22/17/15/13 (plus the 48 px hero number); 8 px grid; 20 px phone gutters; at most one green button per screen; at most one hero and four groups above the fold on Home; one icon set (line icons, no emoji); no gradients, no glass blur; motion short and calm (cards press in, numbers count up, rings and bars draw in, sheets spring), all off under reduce motion; "Demo data – not real" label on every screen of the demo.

## Per role
- **Parent:** hero = selected child's attendance + "Send an absence note"; quick actions Message, Timetable, Fees, Report; "Things to do" cards; "Your children" with rings; "From the school".
- **Student:** hero = current or next lesson with progress; quick actions Homework, Grades, SBA, Study; "Things to do" (homework, SBA stages, study topics); merit points total as a small card.
- **Teacher:** hero = form class register ("Take the register", green), or the current lesson once the register is done; quick actions Homework, Marks, Merit, Message; "Today" lesson cards; early warning count.
- **School admin:** hero = "Here today" percentage for the school; quick actions Invite, Classes, Notices, Fees; "Needs doing" cards; early warning list.
