# Project notes

## FiWi Place website (`fiwi-place/`)

- Every form on the site (booking, quote, and any form added later) must send
  completed submissions to **fiwiplacejaofficial@gmail.com**. Use the shared
  `FORM_ENDPOINT` in `fiwi-place/js/main.js`
  (`https://formsubmit.co/ajax/fiwiplacejaofficial@gmail.com`) and the
  `.form-page` setup there, rather than adding a new email service.
- The owner asked (December 2026) for a copy of every form submission to go to
  **roanthephotographer@gmail.com** as well: `FORM_CC` in `fiwi-place/js/main.js`,
  sent as FormSubmit's `_cc` field by the shared send code. New forms get it
  automatically through `.form-page`.
- The site is live at https://fiwiplacejamaica.com. Hostinger deploys branch
  `claude/pensive-clarke-yb1106` (root `./fiwi-place`, Express preset, entry
  file `fiwi-place/server.js`), so every push to that branch goes live.
- Go-live checks (still to confirm with the owner):
  - The live domain uses the same endpoint.
  - One test submission is sent from the live site.
  - The owner clicks FormSubmit's one-time activation email in that inbox.
  Forms only deliver after activation.

## Opening video, holiday snow and the old bonfire opening

- The owner asked (December 2026) for falling snowflakes on the page:
  `fiwi-place/js/snow.js`, loaded by the last script line in `index.html`.
  The owner asked for it to stop on 1 January 2027: it switches itself off at
  midnight Jamaica time (`SNOW_ENDS`), so that script line can be deleted any
  time after that. Don't bring the snow back unless asked.
- The opening bonfire and the Bonfire upcoming event were taken down at the
  owner's request (December 2026). Don't bring them back unless asked.
- The owner then asked (December 2026) for a new intro video: the opening film
  in `assets/video/intro-{wide,tall}.{mp4,webm,jpg}`, played by
  `fiwi-place/js/intro.js` from the `#intro` block at the top of `index.html`.
  It was made from the venue's own photos; keep it free of the bonfire.
