# Owner requests, 9 December 2026 (real app)

Plain notes on what changed in the real app (`app/`) after the owner's
messages of 9 December. The demo file has its own notes in
`DEMO-FILE-NOTES.md` (Round 5).

## Animation everywhere
- Every screen change moves: deeper screens slide in from the right, going
  back slides in from the left, another tab rises and fades in.
- Cards arrive one after another, also when they finish loading.
- Everything you can tap gives a little (scales to 97 %) and springs back.
- Pop-ups spring in and slide away when closed (no snapping shut).
- Loading cards show a slow soft sweep instead of blinking.
- Bars fill in from the left; the marks ring draws itself in; the greeting
  card catches the light once.
- "Reduce motion" on the phone turns all of this into short fades or nothing.

## Liquid glass
- The soft blue and lilac sky from sign-in now sits behind every screen.
- Cards, the top bar, the tab bar, pop-ups and the bus sheet are frosted
  glass over it, with a bright top edge and a thin light rim.
- In Chrome (most Android phones) the top bar, the tab bar and the bus sheet
  also bend what scrolls under them at their edges. Safari (iPhone) cannot
  do the bending yet, so iPhones get the frosted glass without it.
- High contrast mode keeps plain white.

## Tab bar you can drag
- Press the tab bar and drag: a glass lens follows your finger, the icons
  under it grow and lift, and (Chrome) the content under the lens bends.
- Let go and it springs to the nearest tab and opens it. A short buzz marks
  each tab you cross (phones that can vibrate).
- A plain tap still works; keyboard and screen readers get the same links.

## Timetable
- One week grid: days across the top, times down the side. Today's column
  is blue, the lesson happening now has an outline, each subject keeps one
  soft colour. Tap a lesson for the day, time, class and room.

## Marks (grades)
- One average at the top with a ring, then one clean list of subjects: name,
  latest grade, an arrow if it went up or down. Tap a subject and its work
  opens smoothly underneath. Parents with more than one child switch with a
  segmented control at the top.

## Bus
- The Bus tab is now one full-screen map of the child's own bus, behind the
  glass top bar, tab bar and a glass sheet.
- No stop is shown (owner: "the bus section is simple, to see where the bus
  is so you know when to walk out of your house").
- "Set my zone": tap the map where the zone should be, choose its size
  (100 m to 2 km). The sheet then says how far the bus is from the zone.
  When the bus enters the zone the app shows a banner, buzzes, and, if the
  parent allowed it, a phone notification.
- The zone is kept only on that phone; it is never sent to the school.
- The alert works while the app is open. Alerts with the app closed need web
  push. [Owner to fill in: web push provider, if wanted]
- The minutes are a GUESS from the straight-line distance at 25 km/h.
- Drag to move the map, + and - to zoom, the target button to follow the bus.

## Auxiliary fee removed
- The demo data no longer has the auxiliary fee (or its charges and
  payments). Fees still works for any fee a school adds itself.

## Face ID, Touch ID and fingerprint sign-in
- Uses passkeys, a free Supabase feature. The phone checks the face or
  finger; the school never sees it. Supabase keeps only a public key.
- Turn it on in Settings, Security ("Turn on Face ID or Touch ID for this
  phone"). After that, the sign-in screen shows "Sign in with Face ID or
  Touch ID" (iPhone) or "Sign in with fingerprint or face unlock" (Android).
- The button only appears on phones that can do it.
- Teachers and admins still type their authenticator code after it, as now.
- Before going live: [Owner to fill in: the live domain], set in the
  Supabase dashboard, Authentication, Passkeys. Passkeys only work on that
  exact address, over https.

## Still for the owner to decide
- The driver still checks children on and off the bus (Roster). The owner
  said the bus section is only for tracking; say if the driver's checking
  should go too.
