import type { ImageMetadata } from 'astro';
import { imageMeta, type ImageMeta } from '../data/image-meta';
import type { Truck } from './catalog';

// The full official pack stays in src/assets/trucks/. Files the site shows
// through a cleaner crop (src/assets/derived/), and files it does not use at
// all, are excluded here so they are not copied into the build. To start
// using one of the excluded files, remove its line below.
const originals = import.meta.glob<{ default: ImageMetadata }>(
  [
    '../assets/trucks/*.{webp,jpg,jpeg,png}',
    // shown via a crop or trim in src/assets/derived/
    '!../assets/trucks/auman-galaxy-6x4-*.jpg',
    '!../assets/trucks/auman-galaxy-cabin-interior.jpg',
    '!../assets/trucks/auman-c-series.png',
    '!../assets/trucks/auman-c-heavy-duty-truck.webp',
    '!../assets/trucks/auman-6056-8x4-tolva-e6.webp',
    '!../assets/trucks/auman-d-standard-heavy-cargo.webp',
    // not used on the site
    '!../assets/trucks/auman-galaxus-6x4-brochure-cover.jpg',
    '!../assets/trucks/auman-galaxy-fotonintl-gallery.jpg',
    '!../assets/trucks/auman-d-series.png',
    '!../assets/trucks/auman-r-fotonintl-main.png',
    '!../assets/trucks/auman-job-ready-box-body.webp',
    '!../assets/trucks/foton-job-ready-tipper.webp',
    '!../assets/trucks/foton-logo.webp',
  ],
  { eager: true },
);
const derived = import.meta.glob<{ default: ImageMetadata }>('../assets/derived/*.{webp,jpg,jpeg,png}', { eager: true });

function byName(map: Record<string, { default: ImageMetadata }>, name: string): ImageMetadata | undefined {
  const hit = Object.entries(map).find(([p]) => p.endsWith('/' + name));
  return hit?.[1].default;
}

export interface SiteImage extends ImageMeta {
  /** Original filename, as listed in trucks.json / credits.md. */
  file: string;
  src: ImageMetadata;
}

export function siteImage(file: string): SiteImage {
  const meta = imageMeta[file];
  if (!meta) throw new Error(`No alt text / metadata for image "${file}" in src/data/image-meta.ts`);
  const src = meta.display ? byName(derived, meta.display) : byName(originals, file);
  if (!src) {
    throw new Error(
      `Image file not found for "${file}"` +
        (meta.display ? ` (display: ${meta.display}; run node scripts/crop-images.mjs)` : ' (is it in the exclusion list at the top of src/lib/images.ts?)'),
    );
  }
  return { ...meta, file, src };
}

/**
 * Photos that must never appear on a given model's page, from the brief and
 * credits. trucks.json already respects these; this guard stops a future edit
 * from breaking them by accident.
 */
const forbidden: Record<string, (file: string) => boolean> = {
  'auman-gtl-8x4-dump': (f) => f === 'foton-job-ready-tipper.webp',
  'auman-6056-8x4-tolva': (f) => f === 'foton-job-ready-tipper.webp',
  'auman-3546-6x4-tolva-16': (f) => f.startsWith('auman-6056') || f === 'foton-job-ready-tipper.webp',
  'auman-3640-8x4-mixer-8': (f) => f.startsWith('auman-6056') || /tipper|dump|tolva/.test(f),
  'auman-d-bj1186-refrigerated': (f) => f.startsWith('auman-job-ready-'),
  'auman-est-a-6x4': (f) => /galaxy|galaxus/.test(f),
};
/** Photos that may only represent one specific model. */
const onlyOn: Record<string, string> = {
  'auman-job-ready-refrigerated-chiller.webp': 'aumark-s-job-ready-refrigerated',
  'auman-job-ready-refrigerated-fridgeT.webp': 'aumark-s-job-ready-refrigerated',
  'auman-gtl-8x4-dump-truck-green-front.webp': 'auman-gtl-8x4-dump',
  'auman-gtl-8x4-dump-truck-green-angle.webp': 'auman-gtl-8x4-dump',
  'auman-6056-8x4-tolva-e6.webp': 'auman-6056-8x4-tolva',
};
const neverAsModelPhoto = new Set([
  'auman-galaxy-fotonintl-gallery.jpg',
  'auman-galaxus-6x4-brochure-cover.jpg',
  'foton-logo.webp',
]);

/** The gallery for a model: only the filenames listed for it in trucks.json. */
export function truckImages(truck: Truck): SiteImage[] {
  for (const f of truck.images) {
    if (forbidden[truck.id]?.(f) || neverAsModelPhoto.has(f) || (onlyOn[f] && onlyOn[f] !== truck.id)) {
      throw new Error(`Image rule broken: "${f}" must not be used on ${truck.id} (see docs/credits.md).`);
    }
  }
  return truck.images.map(siteImage);
}

export function primaryImage(truck: Truck): SiteImage | undefined {
  return truckImages(truck)[0];
}
