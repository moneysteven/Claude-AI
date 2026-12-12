/**
 * The words on the Stage 0 design page: differences from each mockup, the
 * REAL / SIMULATED / NOT AVAILABLE list, state wording and the owner's
 * questions. Kept apart from the page so the report and the page say the same.
 */
import type { ScreenId } from '../screens/registry';

/** Every difference between a rebuilt screen and its approved mockup, measured at 390×844. */
export const DIFFERENCES: Partial<Record<ScreenId, string[]>> = {
  signin: [
    'Your change (11 December 2026): when the app opens, the logo arrives in the middle as an app icon, pauses, then grows into the background like an app opening and fades. The sign-in content then rises into place one piece after another. It takes about 2 seconds, and a tap or key press skips it. Press Play Intro above to watch it in both phones.',
    'Your change (11 December 2026): there is no small logo in the top-left corner any more. After the intro the logo is only the background: the whole logo, as big as fits the screen, faded. Its edges fade into a heavily blurred copy of itself that fills the rest of the screen, so there is no hard edge and nothing important is cut off. The title moves up into the space the small logo used.',
    'Your change (11 December 2026): “Continue with Email” is a third sign-in button, under “Continue with Google”, in the same white style with an envelope icon. It is not in mockup 01, so everything below it sits one button lower.',
    'The motion uses springs, the way Apple animates: the icon arrives with a slight overshoot, and the grow has no bounce. Phones set to reduce motion get a short fade instead.',
    'The background is faint (10% in light mode, 11% in dark) so every line of text stays readable. Every line is measured against the real pixels behind it and reaches at least 4.5:1.',
    'The two small grey lines (“or use your phone number” and the demo note) use the next-darker grey here, because the palest grey would fall below 4.5:1 over the background.',
    'Phones set to reduce transparency or increase contrast get the plain page colour instead.',
    'The logo is a 152-pixel crop of the icon taken from the mockup image, slightly softened so the enlargement does not look blocky. It stays until you send the original high-resolution logo file, which will not be redrawn or recoloured.',
    'Your change (11 December 2026): every button works in the demo. Each opens a list of invented demo accounts (parent, student, teacher, principal, driver); the phone and email forms check what you type first. Nobody is really signed in and no code is sent (SIMULATED). Real sign-in comes in Stage 1.',
    'The status bar (9:41, signal, battery) is drawn by the preview frame for this comparison. It is not part of the app.',
  ],
  'parent-today': [
    'The mockup says “Sign by Friday 12 December”, but 12 December 2026 is a Saturday. The demo form is due Friday 11 December instead.',
    '“Coming up” continues below Aaliyah’s card. The mockup ends there; in the app you scroll to it, and its first row shows above the tab bar.',
    'Cards and text sit within 2 points of the mockup.',
  ],
  'child-detail': [
    'The Average line is drawn from Kemar’s five demo test averages (72, 73, 75, 76, 78), so its shape is flatter than the mockup’s sketch.',
    'The homework chip keeps the mockup’s “Not handed in”. Part 3 of the brief says “Not started”. Please choose one.',
    'Tapping either stat card opens “View as table”.',
    'Cards and text sit within 3 points of the mockup.',
  ],
  'parent-bus': [
    'Your rule (11 December 2026): a parent sees only the bus their child rides, only if it belongs to the child’s school, and only if every stop is in that school’s parish. A Westmoreland child never sees a St. Andrew bus. If a stop is outside the parish, the tab says the school is checking the route instead of showing the bus.',
    'The map is a drawing that stands in for a real map (SIMULATED). Real streets and tiles come in Stage 2, once you choose a free tile provider.',
    'The mockup draws a fourth marker on the route that is not in the stop list. The rebuild draws only the three stops in the list, and keeps the bend in the road.',
    '“Only Kemar’s school” uses the 12-point caption size. The mockup’s text is about 13 points, which is not one of the five type sizes.',
    'The sheet, pills and school pin sit within 1 point of the mockup; the text in the sheet within 3 points.',
  ],
  'teacher-register': [
    'Kemar Campbell is in the list. Mockup 03 puts him in Form 10B but mockup 05 leaves him out, so every row after Ackeem Bailey moves down one.',
    'Each P, L and A button is exactly 44 points wide (the 44-point touch target). The mockup draws about 43, so the control is 3 points wider and “Chevaughn Dixon” wraps onto two lines. Two other names in the class also wrap.',
    'Form 10B has 28 students, so the list scrolls under a sticky “Save Register” footer. The mockup shows the card ending after 8 rows.',
    'The counts (26 present, 1 late, 1 absent) are worked out from the 28 rows.',
  ],
  'admin-today': [
    'The attendance bars start at zero, so Monday to Thursday (92% to 95%) look almost the same height. The mockup exaggerates the differences. Exact values are in the table view.',
    'The Monday to Wednesday bars use the pale accent tint, as in the mockup. That tint is below 3:1 against the card, so every value is also given as text in the table view.',
    'Route 2 is a draft route with no bus yet, so “2 of 2 on time” counts Bus 5 and Bus 12.',
    'Cards and text sit within 2 points of the mockup.',
  ],
};

/** For every protection or effect: REAL, SIMULATED or NOT AVAILABLE in this build. */
export const HONESTY: Array<{ what: string; status: 'REAL' | 'SIMULATED' | 'NOT AVAILABLE'; note: string }> = [
  { what: 'Data', status: 'SIMULATED', note: 'Invented demo people at invented schools only. No real data anywhere.' },
  { what: 'Sign-in', status: 'SIMULATED', note: 'Every button opens a list of invented demo accounts. No code is sent and nobody is really signed in. Closing or reloading the app signs you out and starts the demo again. Real sign-in (Apple, Google, email and phone codes) needs the server in Stage 1.' },
  { what: 'Every action in the role apps', status: 'SIMULATED', note: 'Forms, messages, registers, marks, notices, payments and the driver’s run all work, and are kept on the phone until the app closes. Nothing is sent to anyone and no money moves; each confirmation says so.' },
  { what: 'Notifications between roles', status: 'SIMULATED', note: 'What one demo account does reaches the others in the app, on this phone: a late mark reaches the parent, homework reaches the student, a hand-in reaches the teacher. Nothing goes out by push, email or text. Real push and email come with the server.' },
  { what: 'Picked up and dropped off', status: 'SIMULATED', note: 'The driver’s own tick, not a verified scan. Which verification system is approved: [Owner to fill in].' },
  { what: 'Roles and permissions', status: 'SIMULATED', note: 'Shown in the admin’s Roles and permissions, not enforced in the demo. From Stage 1 the database enforces them on every request.' },
  { what: 'Bus map', status: 'SIMULATED', note: 'A drawing in the approved map colours. Real tiles in Stage 2.' },
  { what: 'Live bus position', status: 'SIMULATED', note: 'A fixed demo position at 7:08 am.' },
  { what: 'Buses only in your child’s school and parish', status: 'SIMULATED', note: 'Applied to the demo data and tested. From Stage 1 the database enforces it, so other buses never reach the phone.' },
  { what: 'Logo background on Sign In', status: 'REAL', note: 'Text contrast measured against the real pixels behind it. Plain page when the phone asks for less transparency or more contrast.' },
  { what: 'Intro animation when the app opens', status: 'REAL', note: 'Runs in the browser with springs. Plays once each time the app opens; a tap skips it; a short fade when the phone asks for less motion.' },
  { what: 'Contrast ratios on this page', status: 'REAL', note: 'Worked out from the tokens when the page loads, and checked by a unit test.' },
  { what: 'Dark mode', status: 'REAL', note: 'Follows the phone’s setting. Each colour is chosen for dark, not inverted.' },
  { what: 'Reduced motion', status: 'REAL', note: 'Movement becomes short fades when the phone asks for less motion.' },
  { what: 'Glass tab bar and map pills', status: 'REAL', note: 'Blurred where the browser supports it; solid where it does not, or when the phone asks for less transparency.' },
  { what: 'Haptics', status: 'REAL', note: 'Android browsers only (vibration). iPhone Safari has none. Native haptics come with the Android and iPhone apps.' },
  { what: 'Text size', status: 'REAL', note: 'Sizes are in rem, so the browser’s text size and pinch-zoom work.' },
  { what: 'Fonts', status: 'REAL', note: 'System fonts only, none downloaded. Screenshots on the build machine use Inter as a stand-in for the iPhone font, as the mockups did.' },
  { what: 'Offline, push, gate, real payments, file downloads', status: 'NOT AVAILABLE', note: 'Later stages. The hosted demo page blocks downloads, so reports and dates have a Copy button instead.' },
];

/** The wording for each state, screen by screen. The states are drawn on this page; the screens use them from Stage 1. */
export const STATE_COPY: Array<{ screen: string; loading: string; empty: string; error: string; offline: string; success: string }> = [
  {
    screen: 'Sign In',
    loading: 'Signing you in',
    empty: 'Not used',
    error: 'Could not sign you in. Check your connection and try again.',
    offline: 'You’re offline. Signing in needs a connection.',
    success: 'Opens Today',
  },
  {
    screen: 'Parent Today',
    loading: 'Loading today',
    empty: 'No children are linked to your account yet. The school links them after it checks who you are.',
    error: 'Could not load today. Check your connection and try again.',
    offline: 'You’re offline. Showing what was saved at 7:44 am.',
    success: 'Form signed.',
  },
  {
    screen: 'Child detail',
    loading: 'Loading Kemar’s term',
    empty: 'No marks released yet this term.',
    error: 'Could not load Kemar’s marks. Check your connection and try again.',
    offline: 'You’re offline. Showing what was saved at 7:44 am.',
    success: 'Not used',
  },
  {
    screen: 'Bus',
    loading: 'Finding Bus 12',
    empty: 'Kemar is not on a school bus route. Or, if a stop is outside the school’s parish: Kemar’s bus isn’t shown yet. The school is checking that every stop on its route is in St. Andrew.',
    error: 'Could not reach Bus 12. Showing where it was at 7:08 am.',
    offline: 'You’re offline. Showing the bus as it was at 7:08 am.',
    success: 'You’ll get an alert 5 minutes before the bus reaches Palm Avenue.',
  },
  {
    screen: 'Teacher Register',
    loading: 'Loading Form 10B',
    empty: 'No register to take right now.',
    error: 'Could not save the register. Your marks are kept on this phone. Try again.',
    offline: 'You’re offline. The register is kept on this phone and sent when you’re back online.',
    success: 'Register saved. 2 parents will be told.',
  },
  {
    screen: 'Admin Today',
    loading: 'Loading today',
    empty: 'Nothing needs you right now.',
    error: 'Could not load today. Check your connection and try again.',
    offline: 'You’re offline. Showing what was saved at 10:50 am.',
    success: 'Notice sent to 412 families.',
  },
];

/** New and open items for the owner. */
export const OWNER_ITEMS: string[] = [
  '[Owner to fill in: the original high-resolution logo file] The page uses a crop from the mockup until then.',
  '[Owner to fill in: confirm the repository, and whether to keep the old branch claude/kind-pasteur-r8y0c3 untouched] Stage 0 is on the branch claude/nice-newton-clevaj, in a new scholarhelm folder, until you confirm rebuild/v11.',
  '[Owner to fill in: map tile provider, free tier checked] Needed for the real bus map in Stage 2.',
  '[Owner to fill in: homework status wording] “Not handed in” (mockup 03) or “Not started” (Part 3).',
  '[Owner to fill in: confirm the demo field-trip date] The mockup’s “Friday 12 December” is a Saturday in 2026; the demo uses Friday 11 December.',
  '[Owner to fill in: whether to include the Ministry viewer at launch] Its five screens are on this page as a proposal, with demo figures only.',
  '[Owner to fill in: chronic absence threshold] The Ministry Overview uses GUESS 90% until you or the Ministry confirm it.',
  '[Owner to fill in: suppression threshold, attorney to confirm] GUESS 5 children.',
  '[Owner to fill in: confirm the PATH attendance requirement before showing a threshold] The Reports screen shows no PATH counts until then.',
  '[Owner to fill in: cross-parish routes] The brief lets an admin approve a route that crosses a parish line (for example Kingston and St. Andrew). Under your one-parish rule, parents never see those buses. Keep it that strict, or show admin-approved ones?',
  '[Owner to fill in: which verification system, if any, is approved for bus boarding] Your overview says parents are told a child was picked up or dropped off “where supported by an approved verification system”. The demo uses the driver’s tick and says so.',
  'GUESS defaults to confirm (each becomes an admin setting): “Needs attention” below 65% (also on report cards); a bus is “on time” within 5 minutes; deadline reminders 3 days before; dark-mode map colours.',
];

export const STACK_NOTE = {
  choice: 'Preact',
  why: [
    'Preact 11 with TypeScript and Vite.',
    'It uses the same components and hooks as React, at 5.4 KB compressed instead of 67.3 KB for React 19 and React DOM (measured 11 December 2026: Preact 11.3.0 and React 19.3.1, each bundled and minified the same way, then gzipped). That leaves more of the 300 KB app-shell budget for the app itself on cheap phones and slow data.',
    'Capacitor wraps any web build, so Preact does not limit the Android and iPhone apps. If a library ever needs React, Preact’s compatibility layer covers most of them.',
  ],
  platform: 'Web only for now. There are no android or ios folders yet. Capacitor is added in the native stage, after you approve its setup and costs.',
};
