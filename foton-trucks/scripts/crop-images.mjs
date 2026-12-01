// Makes clean crops of the official Foton Mexico brochure stills so the site
// can use them as photography without brochure headlines, QR codes or page
// footers. The originals in src/assets/trucks/ are never modified; crops are
// written to src/assets/derived/ and keep the original filename as a prefix
// so their source is obvious. Run with:  node scripts/crop-images.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src/assets/trucks');
const out = path.join(root, 'src/assets/derived');
mkdirSync(out, { recursive: true });

// left/top/width/height are in pixels of the original file.
const crops = [
  // Galaxy with box trailer on the highway: drop the logo (top left),
  // the "GALAXY / FOTON MÉXICO / 2026" caption (bottom left) and the QR code.
  { file: 'auman-galaxy-6x4-highway-trailer.jpg', left: 0, top: 250, width: 2560, height: 1080 },
  // Catalogue cover: drop the Spanish headline, logo and small print.
  { file: 'auman-galaxy-6x4-catalog-hero.jpg', left: 0, top: 1250, width: 2506, height: 2050 },
  // Head-on road shot: drop the "FOTON MÉXICO" text panel, the
  // "PARTNERSHIPS" text and partner logos, and the page footer.
  { file: 'auman-galaxy-6x4-head-on-road.jpg', left: 1160, top: 10, width: 3540, height: 1550 },
  // Studio angles and cab interior spreads: trim the brochure page footer.
  { file: 'auman-galaxy-6x4-studio-angles.jpg', left: 0, top: 0, width: 5867, height: 1580 },
  { file: 'auman-galaxy-cabin-interior.jpg', left: 0, top: 0, width: 5867, height: 1580 },
];

// Transparent studio cut-outs with a lot of empty canvas around the truck:
// trim the transparent margin (keeping a small even border) so the truck
// fills product cards instead of sitting small in the middle.
const trims = [
  'auman-6056-8x4-tolva-e6.webp',
  'auman-c-series.png',
  'auman-c-heavy-duty-truck.webp',
  'auman-d-standard-heavy-cargo.webp',
];

for (const file of trims) {
  const name = file.replace(/\.(jpg|jpeg|png|webp)$/i, '') + '--trim.webp';
  const trimmed = await sharp(path.join(src, file)).trim({ threshold: 4 }).toBuffer();
  const meta = await sharp(trimmed).metadata();
  const pad = Math.round(Math.max(meta.width, meta.height) * 0.04);
  await sharp(trimmed)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(path.join(out, name));
  console.log('wrote', path.relative(root, path.join(out, name)));
}

for (const c of crops) {
  const name = c.file.replace(/\.(jpg|jpeg|png|webp)$/i, '') + '--crop.jpg';
  await sharp(path.join(src, c.file))
    .extract({ left: c.left, top: c.top, width: c.width, height: c.height })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path.join(out, name));
  console.log('wrote', path.relative(root, path.join(out, name)));
}
