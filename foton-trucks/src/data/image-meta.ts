/**
 * Alt text, captions and display settings for every official image.
 *
 * Keys are the ORIGINAL filenames in src/assets/trucks/ (the names used in
 * trucks.json and docs/credits.md). Where a cleaner crop was made by
 * scripts/crop-images.mjs, `display` names the derived file in
 * src/assets/derived/; the photo is the same, only trimmed.
 *
 * kind:
 *   "cutout": studio photo on white or transparent; shown whole ("contain")
 *             on a white panel.
 *   "photo":  scene photography; may fill a frame ("cover"), with `position`
 *             keeping the truck in view.
 *
 * Image rules from the brief are enforced in src/lib/images.ts. Captions
 * describe what each photo shows honestly (for example badges that differ
 * from the model name, or trailers that are not part of the listing).
 */

export type ImageKind = 'cutout' | 'photo';

export interface ImageMeta {
  alt: string;
  caption?: string;
  kind: ImageKind;
  display?: string;
  position?: string;
}

export const imageMeta: Record<string, ImageMeta> = {
  // ── Tippers ────────────────────────────────────────────────────────────────
  'auman-gtl-8x4-dump-truck-green-front.webp': {
    alt: 'Green Foton GTL 8×4 dump truck with tipper body, front three-quarter studio view',
    caption: 'Official product photo, Foton International GTL 8×4 Dump Truck page. The cab in the photo is badged AUMAN C.',
    kind: 'cutout',
  },
  'auman-gtl-8x4-dump-truck-green-angle.webp': {
    alt: 'Green Foton GTL 8×4 dump truck, straight-on front studio view',
    caption: 'Official product photo, Foton International GTL 8×4 Dump Truck page. The cab in the photo is badged AUMAN C.',
    kind: 'cutout',
  },
  'auman-6056-8x4-tolva-e6.webp': {
    alt: 'Foton Auman 8×4 tipper with orange cab and grey dump body, side three-quarter studio view',
    caption: 'Official Foton Chile photo used on the Auman 6056 page. The bumper plate in the photo reads 5056.',
    kind: 'cutout',
    display: 'auman-6056-8x4-tolva-e6--trim.webp',
  },

  // ── Cargo ──────────────────────────────────────────────────────────────────
  'auman-c-series.png': {
    alt: 'Orange Foton Auman C 6×4 truck fitted with a dump body, front three-quarter studio view',
    caption: 'Official Auman C product photography (dump-body example), Foton International.',
    kind: 'cutout',
    display: 'auman-c-series--trim.webp',
  },
  'auman-c-heavy-duty-truck.webp': {
    alt: 'Orange Foton Auman C 6×4 truck with a dump body, alternative front three-quarter studio view',
    caption: 'Official Auman C product photography (dump-body example), Foton International.',
    kind: 'cutout',
    display: 'auman-c-heavy-duty-truck--trim.webp',
  },

  // ── Tractor heads ──────────────────────────────────────────────────────────
  'auman-r-bj4269.webp': {
    alt: 'Silver Foton Auman R BJ4269 6×4 tractor head with high-roof sleeper cab, front three-quarter studio view',
    caption: 'Official Foton New Zealand product photo.',
    kind: 'cutout',
  },
  'auman-r-bj4269-hero.webp': {
    alt: 'Silver Foton Auman R BJ4269 tractor head on wet salt flats under a stormy sky',
    caption: 'Official Foton New Zealand BJ4269 banner image.',
    kind: 'photo',
    position: '82% 50%',
  },
  'auman-r-460-amt-6x4-tractor-hero.jpg': {
    alt: 'White Foton Auman 460 6×4 AMT tractor head driving on a mountain road',
    caption: 'Cover of the official Foton South Africa Auman 460 6×4 AMT Tractor brochure.',
    kind: 'photo',
    position: '50% 58%',
  },
  'auman-galaxy-6x4-catalog-hero.jpg': {
    alt: 'White Foton Auman Galaxy 6×4 tractor with a low flatbed trailer on an open road at dusk',
    caption: 'From the official Foton Mexico Galaxy Euro VI catalogue (cropped). The trailer is for illustration and is not part of this listing.',
    kind: 'photo',
    display: 'auman-galaxy-6x4-catalog-hero--crop.jpg',
    position: '50% 40%',
  },
  'auman-galaxy-6x4-highway-trailer.jpg': {
    alt: 'White Foton Auman Galaxy 6×4 tractor pulling a box trailer along a highway at sunrise',
    caption: 'From the official Foton Mexico Galaxy presentation (cropped). The trailer is for illustration and is not part of this listing.',
    kind: 'photo',
    display: 'auman-galaxy-6x4-highway-trailer--crop.jpg',
    position: '78% 50%',
  },
  'auman-galaxy-6x4-head-on-road.jpg': {
    alt: 'Foton Auman Galaxy tractor head-on with headlights on, on a rural road at sunset',
    caption: 'From the official Foton Mexico Galaxy presentation (cropped).',
    kind: 'photo',
    display: 'auman-galaxy-6x4-head-on-road--crop.jpg',
    position: '50% 50%',
  },
  'auman-galaxy-6x4-studio-angles.jpg': {
    alt: 'Foton Auman Galaxy tractor from four studio angles, with close-ups of the headlamp, wheels, fuel tank and grille',
    caption: 'Studio views and details, official Foton Mexico Galaxy presentation.',
    kind: 'photo',
    display: 'auman-galaxy-6x4-studio-angles--crop.jpg',
  },
  'auman-galaxy-cabin-interior.jpg': {
    alt: 'Foton Auman Galaxy cab interior: sleeper bunk, seats, steering wheel, digital instrument cluster and storage',
    caption: 'Cab interior, official Foton Mexico Galaxy presentation.',
    kind: 'photo',
    display: 'auman-galaxy-cabin-interior--crop.jpg',
  },

  // ── Refrigerated ───────────────────────────────────────────────────────────
  'auman-d-bj1186.webp': {
    alt: 'White Foton Auman D BJ1186 4×2 cab-chassis without a body, front three-quarter studio view',
    caption: 'Official Foton New Zealand cab-chassis photo, shown without the refrigerated body. No official photo of a BJ1186 with the refrigerated body fitted was available.',
    kind: 'cutout',
  },
  'auman-d-bj1186-hero.webp': {
    alt: 'White Foton Auman D BJ1186 cab-chassis on open ground under a dark sky',
    caption: 'Official Foton New Zealand BJ1186 banner image (cab-chassis, no body fitted).',
    kind: 'photo',
    position: '80% 50%',
  },
  'auman-job-ready-refrigerated-chiller.webp': {
    alt: 'White Foton Aumark S light truck with a Thermo King refrigerated body, side door open and step lowered',
    caption: 'Official Foton New Zealand Job Ready refrigerated photo: Aumark S with Thermo King SV-400 unit.',
    kind: 'cutout',
  },
  'auman-job-ready-refrigerated-fridgeT.webp': {
    alt: 'White Foton Aumark S light truck with a Thermo King refrigerated box body, front three-quarter view',
    caption: 'Official Foton New Zealand Job Ready refrigerated photo: Aumark S with Thermo King SV-400 unit.',
    kind: 'cutout',
  },

  // ── Range / lifestyle art (not tied to one model card) ─────────────────────
  'auman-d-standard-heavy-cargo.webp': {
    alt: 'Foton Auman D box-body cargo truck, range photography',
    kind: 'cutout',
    display: 'auman-d-standard-heavy-cargo--trim.webp',
  },
  'auman-d-series.png': {
    alt: 'Foton Auman D box-body cargo truck, range photography',
    kind: 'cutout',
  },
  'auman-r-fotonintl-main.png': {
    alt: 'Silver Foton Auman tractor head, range photography',
    kind: 'cutout',
  },
  'auman-galaxus-6x4-brochure-cover.jpg': {
    alt: 'Grey Foton Auman Galaxus tractor on a country road, brochure cover',
    kind: 'photo',
  },
  'auman-galaxy-fotonintl-gallery.jpg': {
    alt: 'Foton vehicle range of vans, pickups, trucks and buses lined up in front of a curved modern building',
    kind: 'photo',
  },

  // ── Not used on heavy-truck pages (see brief) ──────────────────────────────
  'foton-job-ready-tipper.webp': {
    alt: 'White Foton Aumark S light tipper truck',
    kind: 'cutout',
  },
  'auman-job-ready-box-body.webp': {
    alt: 'White Foton Aumark S light truck with a box body',
    kind: 'cutout',
  },
  'foton-logo.webp': {
    alt: 'Foton',
    kind: 'cutout',
  },
};
