// The only videos this site may use: the owner's own clips. Shared by the video step, the build and the audit.
//
// Put each original (straight off the phone, .mov or .mp4) in video/source with exactly these names (or the
// name given as "source"), then run "npm run video". The originals stay out of git (they are large); the web
// copies in video/opt are committed.
//
// source      the original's file name in video/source, when it is not the clip's own name
// fps         frames a second of the web copy (30 unless given)
// from / to   the part of the original that is used, in seconds (to: null = the end)
// turn        for a clip filmed sideways that the phone did not mark as turned: 90 turns it a quarter clockwise,
//             -90 a quarter anticlockwise, 180 upside down
// speed       1 = real time, 0.5 = half speed (the phone films at 60 frames a second, so this stays smooth)
// loop        "forward" plays and starts again; "boomerang" plays forward then backward, so the loop has no seam
// look        "warm" = the same warm grade as the photos; "duo" = the crimson two-tone used behind the bar type;
//             "fill" = the warm grade, darkened, for a soft backdrop
// shapes      the frame(s) it is cut for: aspect ratio, width in pixels, and (for more than one) when each is used;
//             soften: [top, bottom] blurs and darkens a band right across the frame (fractions of its height);
//             blur: blurs the whole frame by this many pixels

export const CLIPS = [
  {
    // The owner's whole walk-through, from the path out front into the bar and lounge, with nobody in it (see "The
    // opening video" in the README). The walk up to the front door is one smooth gimbal-style glide and the door
    // opens on its own; inside, it is the walk as filmed. It is the first thing a visitor sees, full screen, and
    // then stays at the top of the page.
    name: 'intro-walk',
    what: 'the walk-through, from the path out front into the bar, with nobody in it (the opening video)',
    source: 'intro-walk-smooth', fps: 24,
    from: 0, to: null, speed: 1, loop: 'forward', look: 'warm',
    shapes: [{ key: 'tall', aspect: [9, 16], width: 702, focus: 0.5 }],      // the edit's own frame: no resizing
  },
  {
    // The same walk, wide, blurred and darkened: it fills the sides of a wide screen behind the tall video.
    name: 'intro-fill',
    what: 'the walk-through again, blurred and darkened, filling the sides of a wide screen behind it',
    source: 'intro-walk-smooth', fps: 24,
    from: 0, to: null, speed: 1, loop: 'forward', look: 'fill',
    shapes: [{ key: 'wide', aspect: [16, 9], width: 480, focus: 0.5, blur: 9 }],
  },
  {
    name: 'bar-pan',
    what: 'the back-bar shelves (behind the big type in the bar section); cut before the bartender steps in',
    from: 0, to: 2.3, speed: 1, loop: 'boomerang', look: 'duo',
    shapes: [
      { key: 'wide', aspect: [16, 9], width: 1280, focus: 0.2, media: '(min-aspect-ratio: 1/1)' },      // the top shelves: above the mirror, which reflects guests
      { key: 'tall', aspect: [9, 16], width: 720, focus: 0.5, soften: [0.43, 0.63] },      // the mirror shelf, softened and darkened so no reflected face can be made out
    ],
  },
  {
    name: 'sign-out-front',
    what: 'the Money Muss sign on the front wall (in the Visit section)',
    from: 0, to: 1.2, speed: 0.5, loop: 'boomerang', look: 'warm',
    shapes: [{ key: 'square', aspect: [1, 1], width: 600, focus: 0.46 }],
  },
  {
    // The conference room, walked round from its door. It was filmed sideways, so it is turned upright here; the
    // first moments (the door going by) are left out, so its first frame, the picture shown before it plays, is the room.
    name: 'conference-walk',
    what: 'a walk round the conference room: the tables, the chairs and the air conditioning (in the conference room section)',
    fps: 24, from: 3.2, to: 15.5, speed: 1, loop: 'forward', look: 'warm', turn: 90,
    shapes: [{ key: 'tall', aspect: [9, 16], width: 540, focus: 0.5 }],
  },
  {
    // Out on the patio: the red umbrellas, then the gazebo. It ends before the phone turns down to the steps.
    name: 'patio-walk',
    what: 'the patio under the red umbrellas, then the gazebo (in the inside-or-out section)',
    fps: 24, from: 0, to: 13, speed: 1, loop: 'forward', look: 'warm',
    shapes: [{ key: 'tall', aspect: [9, 16], width: 540, focus: 0.5 }],
  },
  {
    // From the patio along the covered walkway to the row of gaming machines. It ends before the picture washes
    // out in the sun.
    name: 'games-walk',
    what: 'from the patio along the covered walkway to the gaming machines (in the inside-or-out section)',
    fps: 24, from: 0, to: 9.3, speed: 1, loop: 'forward', look: 'warm',
    shapes: [{ key: 'tall', aspect: [9, 16], width: 540, focus: 0.5 }],
  },
];

export const CLIP_NAMES = CLIPS.map((c) => c.name);
export const SOURCE_EXTENSIONS = ['mov', 'mp4', 'm4v'];
