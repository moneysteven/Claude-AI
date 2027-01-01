# Happy New Year 2027: Christopher Lewis

Lively greeting poster (the photo is the background, party colours, confetti and fireworks), 1080x1920 (9:16, good for WhatsApp Status and chats), exported at 2x.

- `happy-new-year-2027.jpg`: send this one (smaller file).
- `happy-new-year-2027.png`: full quality (2160x3840).
- `happy-new-year-2027.pdf`: for printing or email.

Edit `poster.html` (the message, name, colours) and re-export from this folder:
`node render.js poster.html happy-new-year-2027`, then make the JPG from the PNG.
Fireworks and confetti are drawn by the script at the bottom of `poster.html` (seeded, so they look the same each export).
`photo.jpg` is the supplied photo, enlarged 2x and lightly sharpened; `logo.png` is the Sealand Foods logo from the flyer.

`poster-v1.html` is the first (midnight and gold) version, kept for reference.

## Realistic version (current): two slides

- `happy-new-year-2027-part1.jpg` / `-part2.jpg` (send both, in order; PNGs are full quality, 2160x3840 each).
- `real.html#1` and `real.html#2` are the two slides; `node render-real.js` exports both.
- The night scene is built from the real photo, with no AI credits:
  `person.png` / `person-mask.png` (cut-out made on this machine with Google's MediaPipe selfie segmenter),
  `make_plates.py` → `city-night.png` (the city behind him, night-graded and out of focus with light bokeh)
  and `person-night.png` (him, with a gentle night grade and a warm rim light).
- Fireworks are rendered in `real.html` with real physics (3D shell bursts, gravity and drag, long-exposure trails,
  white-hot cores, glitter, smoke haze and bloom), so they look photographed rather than drawn.

## Real-photo version (latest): two slides

- `new-year-2027-photo-part1.jpg` / `-part2.jpg` (send both, in order; PNGs are 1620x2880).
- `photo-card.html#1` and `#2`; export both with `node render-card.js`.
- Backgrounds are real fireworks photographs from Unsplash (free to use, see `real-photos/SOURCES.md`);
  his photo is used exactly as supplied (`photo-original.png`), as a framed print. Nothing is cut out or faked.

## Blue-and-gold flyer (after the client's reference flyer)

- `new-year-2027-flyer.jpg`: the flyer (1080x1620, 2:3; PNG 2160x3240). `new-year-2027-full-message.jpg`: the whole message (1080x1920).
- Source `blue-gold.html#1` / `#2`; export with `node render-bluegold.js`.
- Fireworks are real photographs (Unsplash) cut into bursts (`real-photos/burst-*.jpg`) and tinted gold/blue;
  `person-soft.png` is the untouched photo, enlarged without sharpening, cut out with the local mask.

## All-in-one image (latest)

- `new-year-2027-all-in-one.jpg` (1080x2400; PNG 2160x4800): every word of the message on one image.
- Source `one-page.html`; export with `node render-one.js`.
- No cut-out: `photo-fade.png` is his whole photo with the daytime sky dissolved above a smoothed skyline and
  soft fades on every edge (`python3 make_fade.py`), so it melts into the blue.
