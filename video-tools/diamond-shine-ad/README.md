# Diamond Shine Auto Parts advert (vertical, ~2:00)

Code for the billboard advert made for a client of StevenScale Solutions (31 December 2026).
Only code and the script are here; the videos, music, models and AI clips are not committed.

Pipeline (all free except two Higgsfield clips, 3 credits each):
- `tools/tts.py`: voiceover with the free Kokoro model (voice `am_michael`, speed 1.0); phone digits are spoken one by one.
- `build_timeline.py`: places each voice line, builds the scene list (`tl.json`) from `script.json`.
- `render.py`: draws every frame (1080x1920, 30 fps): billboard close-ups, stock B-roll (Mixkit, free licence, Black people or object-only), the two AI clips, title/phone/end cards, the always-on phone strip.
- The AI billboard clip has the original billboard panel laid over it (homography), so the text stays sharp.
- `hubfix2.py`: paints a plain silver cap over the logo the AI put on the wheel hub (no house-brand suggestion).
- `mix.py`: voice at -16 LUFS, music bed at one steady level (no ducking), whooshes, final -14 LUFS with a lookahead limiter.
- `split.py`: WhatsApp Status parts under 60 s.

Content rules used: no facts beyond the billboard (no address, hours, prices, brands, guarantees, installation or repairs),
no stock mechanics presented as staff, no readable car-maker badges.

## One-take version: the advert plays ON the billboard (client's request)
- `SCREEN=1 python3 build_timeline.py` then `mix.py tl_screen.json vo/vo_placed_screen.wav ...` and `render_screen.py tl_screen.json OUT.mp4`.
- The billboard photo (upscaled 2x) is the whole shot; the advert is drawn at the screen's shape (900x1016) and warped onto the
  screen's four inner corners every frame. The sign shows its printed design first, the screen switches on, and it ends on the
  printed design with CALL TODAY. The camera slowly pushes in and pulls back out. One continuous video, no parts.
