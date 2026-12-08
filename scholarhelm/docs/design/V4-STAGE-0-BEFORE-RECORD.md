# Apple-grade finish (v4), Stage 0: restore and confirm. The "before" record

8 December 2026. This is the "before" record for the whole v4 job. The pictures are `v4-before/sign-in.png` and `v4-before/parent-home.png`, taken at 390 px wide with the invented demo data.

## What was restored

- **Design v2 is gone.** No navy or off-white colours are left in the code. The app was put back to commit `9b19caf` earlier today (see `RESTORED-ORIGINAL-DESIGN.md`). The look of your original single-file demo was then brought across: the soft blue and lilac background, the logo on top, rounded white cards and the floating tab bar.
- **Kept from after `9b19caf`:**
  - The date fixes: Jamaica time, "Tuesday 8 December 2026", no month-first dates, and times like "10:00 am". Date boxes repeat the date in words underneath.
  - The bug fixes: a broken map tile is hidden, the "Find" button is lined up, and fee totals are no longer cut off.
- **Security:** no database rule, server function or security test has changed since `9b19caf`. The database tests (539) and API tests (34) passed today.
- **Restored just now: the Apple and Google buttons.** Under the v3 prompt I had hidden "Continue with Apple" and "Continue with Google". Your v4 sign-in flow keeps them, so they are back exactly as before: black Apple and white Google. Tapping one says it is not set up yet. They can now be switched on for real later without changing the screen.
- **Zoom:** pinch-to-zoom is already allowed. There is no `maximum-scale` or `user-scalable=no`.

## Screens changed under the v3 prompt (please confirm)

Between `9b19caf` and now, the v3 work changed some screens to match your original demo more closely:
- **Home screens:** the compact greeting card, then a "Today" list with status dots.
- **Register:** names above a Present / Absent / Late switch.
- **Driver:** SOS sits apart under "Emergency only".
- **Admin home:** the same greeting card and "Today" list.

Your v4 rule says the layout must not change from here on. I have kept these as the "before" layout. **If you want any of them put back to how they were at `9b19caf`, say which.**

## Sign-in screen, top to bottom

1. A yellow strip across the top: "Demo data - not real".
2. A small crop of the logo with the words "ScholarHelm JA", on the left.
3. The full logo artwork in the middle (96 px, rounded corners, soft shadow), on the pastel blue and lilac background.
4. Large title "Sign In".
5. Grey line: "to ScholarHelm JA for Parents" (the role changes with the remembered role).
6. Small line: "Signing in as **Parent**. This phone remembers." and a blue "Change role" link. The link opens role chips: Parent, Student, Teacher, Admin, Driver, Ministry.
7. Black button: Apple logo, "Continue with Apple".
8. White button: Google "G", "Continue with Google".
9. White button: envelope icon, "Continue with Email". It opens the email and password form.
10. A thin line with "or" in the middle.
11. Label "Or sign in with your phone number", and a field showing "876-555-0000".
12. Blue full-width button "Text Me a Code". Tapping it says text messages are switched off.
13. Small line: "No account? Your school sends you an invitation." and a "Help" link.
14. A white card "Try the demo (DEMO accounts, fake data)": "Fills in a demo login. Password for all: Demo-only-2027.", then six light-blue buttons: DEMO Parent, DEMO Teacher, DEMO Student, DEMO Driver, DEMO Admin, DEMO Ministry.
15. Footer: "Powered by Steven Scale Solutions".

Note on item 14: v4 says demo logins belong on one separate "Demo accounts" sheet and must not be in the real build. This card shows only when the app is connected to the local demo database. Moving it into a sheet is listed under v4 section 3. It would be done in Stage 4 and shown to you first, because it changes what the screen shows.

## Parent home, top to bottom

1. Yellow strip: "Demo data - not real".
2. Top bar: the small logo crop with "ScholarHelm JA" on the left, and a blue bell on the right with a red badge (1).
3. Blue greeting card with green hills along the bottom: "TUESDAY 8 DECEMBER 2026", "Good afternoon, Andrea", "4 things need your attention".
4. Section title "Today", then one white card with these rows:
   - grey dot: "Jaheim: register not taken yet"
   - grey dot: "Kemar: register not taken yet"
   - shield icon: "Consent needed for Jaheim", "The school needs your decision on how Jaheim's information is used." and a light-blue "Review and decide" button
   - down-trend icon: "Jaheim's attendance is 53.3%", "Below the school's target. See the days missed." and a chevron
   - down-trend icon: "Kemar's attendance is 80%", the same line, and a chevron
5. Section title "Your children's day", then one white card per child:
   - "Jaheim Demofamily", class on the right
   - red dot: "Attendance this term", with 53.3% in red
   - bus icon: "Route 1 (morning)", "Stop: Demo Stop B1"
   - red line: "Below the school's 85% target. See the days missed."
6. The same card for "Kemar Demofamily" (7A, 80%).
7. White card "Alerts from the school" with a blue "Mark all read" on the right. Row: "Jaheim was marked absent", "Marked absent at registration. Tap to send an absence note. · Sunday 6 December 2026", a yellow "New" badge and a chevron.
8. A floating white pill tab bar at the bottom: Today (selected, light-blue highlight), Attendance, Bus, Messages, More.

## Still open

- High-resolution logo file (at least 1024 px).
- Whether any of the v3 screen changes listed above should go back to `9b19caf`.
- The final demo file from the v3 round is being finished in the background. It will be rebuilt with the Apple finish in v4 Stage 5.
