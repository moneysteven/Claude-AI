# V12 makeover: calm, modern, uncluttered

Written 14 December 2026 from the owner's feedback: "still AI looking… everything is clustered… the timetable is not it… emojis are old fashioned… make it feel free and calm… look at popular apps and use their examples."

## References (patterns, not copies)
- **Apple Calendar / Reminders / Settings:** inset grouped lists, one row per thing, quiet chevrons, generous spacing, a day strip above an agenda.
- **Things 3:** one clear "Today" list, lots of white space, small grey meta text.
- **Revolut / Monzo:** one hero number per screen, everything else in plain rows.
- **X / Threads:** black and white, hairline separators, no tinted boxes.
- **Google Calendar (schedule view):** time on the left, title and room on the right, a thin colour bar for the subject.

## Rules
1. **One idea per screen.** Each screen opens with one clear thing (next lesson, today's to-dos, the map), then a plain list.
2. **No noise on open.** No toast stack, no "new sign-in" card, no search bar on Home, no "?" help bubbles, no "Act now" badges. Search moves to an icon in the top bar.
3. **Rows, not boxes.** Lists are plain rows in one white group with hairline separators. No tinted row backgrounds, no coloured number squares.
4. **Colour means status only.** Ink black for text and buttons, grey for secondary text. Red = overdue or absent, orange = due soon, green = done or present. Subjects get one small dot, never a filled tile.
5. **Space.** 20 px side gutters, 32 px between sections, 56 px minimum row height, section titles in small grey caps-free text above each group.
6. **Type.** System font (SF Pro on iPhone, Roboto on Android). Large title 30/700, section header 13/600 grey, row title 16/500, meta 14/400 grey.
7. **No emoji in the interface.** Line icons only (one stroke weight, 1.75).
8. **Timetable = day strip + agenda.** Mon–Fri strip at the top (today selected), then that day's lessons as rows: time on the left, subject with a small dot, teacher and room underneath, the current lesson marked "Now". Breaks are a thin grey line. A week grid is still available but neutral (no colour tiles).
9. **Bus = map only for now.** No live bus until the schools fit GPS trackers. The tab opens the map of Jamaica centred on the user's parish, shows their school and the other schools, and one calm line: "Live bus tracking will appear here once your school's buses have GPS trackers."
10. **Dark mode.** True black background, #16181c groups, #2f3336 separators, #e7e9ea text, #71767b secondary text. Follows the phone setting.
11. **Motion.** Short and calm: 200–280 ms ease-out, no bounces on lists.

## Decisions from the owner (14 Dec)
- Six merit reasons as drafted: keep.
- School admin sees early warning for the whole school: keep.
- "Marks down" = a drop of **5 percentage points or more** between a student's two most recent marks in the same subject (smaller changes are normal test-to-test variation).
- Bus driver role: hidden until GPS trackers exist.
- Dark mode: add.
