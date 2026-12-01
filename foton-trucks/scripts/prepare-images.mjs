// Prepares the official photos for the site.
//
// Reads every file in /images (the originals, untouched), applies the crop in
// src/data/images.json (used to cut brochure text, logos and QR codes out of
// brochure stills), caps the size, and writes the result to
// src/assets/trucks/<same filename>. Astro then builds responsive sizes from it.
//
// Runs automatically before `npm run dev` and `npm run build`.

import { readdir, readFile, writeFile, mkdir, stat, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'images');
const outDir = path.join(root, 'src', 'assets', 'trucks');
const metaFile = path.join(root, 'src', 'data', 'images.json');
const manifestFile = path.join(outDir, '.manifest.json');
const MAX_WIDTH = 2400;
const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

const { images: meta, siteArt = [] } = JSON.parse(await readFile(metaFile, 'utf8'));
const { trucks } = JSON.parse(await readFile(path.join(root, 'src', 'data', 'trucks.json'), 'utf8'));
await mkdir(outDir, { recursive: true });

// Only publish photos that a page actually uses: each model's own photos
// (skipping exact duplicates of another listed photo) plus the site art.
const used = new Set(siteArt);
for (const t of trucks) {
  for (const name of t.images) {
    const dup = meta[name]?.duplicateOf;
    if (!(dup && t.images.includes(dup))) used.add(name);
  }
}

let manifest = {};
try {
  manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
} catch {
  /* first run */
}

const files = (await readdir(srcDir)).filter((f) => IMAGE_EXT.test(f) && used.has(f));
for (const name of used) {
  if (!files.includes(name)) console.warn(`[images] ${name} is used by the site but missing from /images.`);
}
// Remove prepared files that are no longer used.
for (const stale of (await readdir(outDir)).filter((f) => IMAGE_EXT.test(f) && !used.has(f))) {
  await unlink(path.join(outDir, stale));
  delete manifest[stale];
}
let processed = 0;

for (const file of files) {
  const input = path.join(srcDir, file);
  const output = path.join(outDir, file);
  const info = meta[file];
  if (!info) {
    console.warn(`[images] ${file} has no entry in src/data/images.json — add alt text before using it.`);
  }
  const { mtimeMs, size } = await stat(input);
  const key = createHash('sha1')
    .update(JSON.stringify({ size, mtimeMs, crop: info?.crop ?? null, MAX_WIDTH }))
    .digest('hex');
  try {
    await stat(output);
    if (manifest[file] === key) continue;
  } catch {
    /* output missing */
  }

  let img = sharp(input, { animated: false }).rotate();
  const { width, height } = await img.metadata();
  if (info?.crop) {
    const c = info.crop;
    const left = Math.round(c.left * width);
    const top = Math.round(c.top * height);
    img = img.extract({
      left,
      top,
      width: Math.min(Math.round(c.width * width), width - left),
      height: Math.min(Math.round(c.height * height), height - top),
    });
  }
  img = img.resize({ width: MAX_WIDTH, withoutEnlargement: true });

  const ext = path.extname(file).toLowerCase();
  if (ext === '.webp') img = img.webp({ quality: 90 });
  else if (ext === '.png') img = img.png({ compressionLevel: 9 });
  else img = img.jpeg({ quality: 90, mozjpeg: true });

  await writeFile(output, await img.toBuffer());
  manifest[file] = key;
  processed++;
}

await writeFile(manifestFile, JSON.stringify(manifest, null, 2));
console.log(`[images] ${processed} prepared, ${files.length - processed} up to date → src/assets/trucks/ (${files.length} in use)`);
