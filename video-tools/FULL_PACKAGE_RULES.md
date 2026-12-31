# Full Package rules (StevenScale Solutions videos)

A "Full package" is what Steven gets for each Google Drive video link he sends. This file is the
spec. It lives in the repo because the editing toolkit itself was kept in a temporary folder and was
lost when the work machine was replaced (December 2026). Rebuild the toolkit from this spec, and keep
the toolkit's code in this repo from now on (code only: never commit videos).

## New rules (Steven, 31 December 2026)

1. **No background noise.** Roosters, dogs, traffic, wind, fans and room hum must not be heard.
   - Clean the voice at full strength: an AI speech-enhancement model at 100 % (e.g. DeepFilterNet,
     or ffmpeg `arnndn` with `mix=1.0`; the old chain used `mix=0.8`, which let a rooster through in
     "Do These 2 Things First").
   - For loud sounds under the speech, isolate the voice first (a vocal-separation model such as
     MDX / Kim Vocal), then enhance it.
   - Gate between words: anything that is not speech sits at -60 dBFS or lower.
   - Check before delivering: measure every gap between words (must be silent) and scan for loud
     events outside the word timings (crows, barks, horns). Fix them; never deliver with them.
2. **Music plays at one steady level.** No ducking, no sidechain, no swelling between sentences, no
   dips: the bed must not "chip in and out".
   - One fixed gain for the whole video, about 18-20 dB under the voice (voice -16 LUFS, music about
     -35 LUFS on its own), with only a short fade-in at the start and a fade-out at the very end.
   - If the track is shorter than the video, loop it seamlessly (crossfade on the beat) so it never
     stops or restarts audibly. The logo ending keeps the same music running.
3. **Cut the pauses.** Tight, fast pacing.
   - Gaps between words at most about 0.15 s inside a sentence and 0.25 s between sentences.
   - Remove breaths, "um"/"uh" fillers and false starts too.
   - Cut only inside silence, with 10 ms fades, never clipping a word (check the cut points against
     the speech-recognition word timings). Lip sync must stay frame-exact.

## Standing rules (from earlier sessions)

- Free tools only for full packages. No Higgsfield credits.
- Output: vertical 9:16 video (720x1280, 30 fps for the page copy), loudness about -14.5 LUFS.
- Deliverables: the edited video, a cover JPG, a caption with exactly 5 hashtags (the last one is
  #stevenscalesolutions, and the caption ends with "Visit stevenscalesolutions.com"), sent in copy
  boxes, plus a save page with download buttons. Page video file under 15 MB.
- WhatsApp Status copies: split anything over 59.5 s into Part 1 / Part 2 at a sentence end.
- Cover: always Steven's usual cover photo, three rows of title text (white / gold with emoji /
  white).
- Endings alternate between "Start Now" and "3 Steps". The last full package (p93) used Start Now,
  so the next one gets **3 Steps**.
- Captions: gold-highlighted word captions with emoji; glass banner with "VISIT
  stevenscalesolutions.com" at the top; glass info cards on the right side.
- Never put words, cards or captions over anyone's face (run a face check on every render).
- B-roll: Black people only, or object-only shots. Exclude light-skinned or ambiguous hands, and
  anything that looks like cannabis (Mixkit clip 14879 is banned). Avoid notes with faces on them
  ($100 bills).
- Cut only real mistakes from what Steven says (stumbles, repeats, false starts): never cut words
  that make sense. (Pauses are now cut too, see rule 3.)
- Check for replicas: if two links are the same talk, edit only the better take and say so.
- Lip sync: read the real frame rate of every source (some are 30 fps, most 24 or 25), and verify
  it is frame-exact before delivering.
- December only: the Christmas hat sits on the gold VISIT badge (drops in, catches, sways). It comes
  off automatically in January.
- Songs: when Steven sings, his own song plays under him, level with his voice while he sings and
  lower while he talks. Swap any explicit word for the instrumental.
