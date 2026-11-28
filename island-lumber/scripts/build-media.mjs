// Image + video build step.
// Reads the real media in src/media-source/, writes processed files to src/media/ and a
// manifest the templates use to write <picture> elements with explicit width/height.
//
//   AVIF + WebP + JPEG (PNG for the transparent memorial roundel)
//   widths 480 / 768 / 1080, never upscaled; 1600 / 2400 only for the 4928 px yard photo
//   metadata (EXIF, GPS, ICC) stripped; colour converted to sRGB; no filters or grading
//   file names carry a content hash, so they can be cached forever
//
// Usage: node scripts/build-media.mjs        (skips files that are already up to date)
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(ROOT, 'src/media-source');
const OUT = path.join(ROOT, 'src/media');
const URL_BASE = '/media';

const STANDARD = [480, 768, 1080];
const WIDE = [480, 768, 1080, 1600, 2400];

/** Every image the site uses. `extract` trims a source; nothing else alters the photo. */
const IMAGES = [
  { src: 'photos/ilco-delivery-truck.jpg' },
  { src: 'photos/ilco-store-aisle-pine-ceiling.jpg' },
  { src: 'photos/ilco-store-aisle-diablo.jpg' },
  { src: 'photos/ilco-store-diablo-wall.jpg' },
  { src: 'photos/ilco-oak-barrels.jpg' },
  { src: 'photos/ilco-christmas-trees-shingled-cottage.jpg' },
  { src: 'photos/ilco-christmas-tree-blue-sky.jpg' },
  { src: 'photos/ilco-christmas-trees-lot.jpg' },
  { src: 'photos/ilco-christmas-trees-fence-row.jpg' },
  { src: 'photos/ilco-christmas-tree-in-pickup.jpg' },
  { src: 'people/ilco-kevin-helping-customer.jpg' },
  { src: 'people/ilco-leroy-coleman-27-years.jpg' },
  { src: 'people/ilco-forklift-yard-crew.jpg' },
  // Phone screenshot with black rounded corners: trim 20 px on every side to remove them.
  { src: 'people/ilco-staff-light-blue-hoodie-tree-lot.jpg', extract: { inset: 20 } },
  { src: 'people/ilco-yard-crew-forklift-site.jpg', widths: WIDE },
  // 300 x 282 transparent PNG: trim to the roundel, keep alpha, small sizes only.
  { src: 'people/founder-charles-warren-fisher-memorial.png', widths: [160, 320], alpha: true, trim: true },
  // Poster frames: frame 0 of each loop, extracted with ffmpeg (see README).
  { src: 'video/ilco-store-aisle-loop-720-poster.jpg', widths: [480, 720] },
  { src: 'video/ilco-christmas-trees-loop-720-poster.jpg', widths: [480, 720] },
];

const VIDEOS = ['video/ilco-store-aisle-loop-720.mp4', 'video/ilco-christmas-trees-loop-720.mp4'];

const FORMATS = {
  avif: (img) => img.avif({ quality: 52, effort: 5 }),
  webp: (img) => img.webp({ quality: 76, effort: 5 }),
  jpeg: (img) => img.jpeg({ quality: 78, mozjpeg: true, progressive: true }),
  png: (img) => img.png({ compressionLevel: 9, palette: false }),
};

const hash = (...parts) => createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 8);
const exists = (p) => fs.access(p).then(() => true, () => false);

async function prepared(job) {
  let img = sharp(path.join(SRC, job.src)).rotate(); // apply EXIF orientation, then drop EXIF
  const meta = await img.metadata();
  let { width, height } = meta;
  if (job.extract) {
    const i = job.extract.inset;
    img = sharp(await img.extract({ left: i, top: i, width: width - 2 * i, height: height - 2 * i }).toBuffer());
    width -= 2 * i; height -= 2 * i;
  }
  if (job.trim) {
    const { data, info } = await img.trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    const side = Math.max(info.width, info.height);
    img = sharp(data).resize(side, side, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } });
    width = height = side;
  }
  return { img, width, height };
}

async function processImage(job, written) {
  const srcBuf = await fs.readFile(path.join(SRC, job.src));
  const { img, width, height } = await prepared(job);
  const formats = job.alpha ? ['avif', 'webp', 'png'] : ['avif', 'webp', 'jpeg'];
  const wanted = (job.widths || STANDARD).map((w) => Math.min(w, width));
  const widths = [...new Set(wanted)];
  const dir = path.dirname(job.src);
  const base = path.basename(job.src).replace(/\.(jpe?g|png)$/i, '');
  const entry = { width, height, alpha: !!job.alpha, sources: {} };
  const pending = [];
  for (const fmt of formats) {
    entry.sources[fmt] = [];
    for (const w of widths) {
      const h = hash(srcBuf.toString('base64'), JSON.stringify(job), fmt, w, 'v3');
      const ext = fmt === 'jpeg' ? 'jpg' : fmt;
      const rel = `${dir}/${base}-${w}.${h}.${ext}`;
      const file = path.join(OUT, rel);
      written.add(file);
      entry.sources[fmt].push([w, `${URL_BASE}/${rel}`]);
      if (await exists(file)) continue;
      pending.push(
        FORMATS[fmt](img.clone().resize({ width: w, withoutEnlargement: true }))
          .toBuffer()
          .then(async (buf) => {
            await fs.mkdir(path.dirname(file), { recursive: true });
            await fs.writeFile(file, buf);
          }),
      );
    }
  }
  await Promise.all(pending);
  const fallbackFmt = job.alpha ? 'png' : 'jpeg';
  entry.fallback = entry.sources[fallbackFmt].at(-1)[1];
  return [job.src, entry, pending.length];
}

async function processVideo(src, written) {
  const buf = await fs.readFile(path.join(SRC, src));
  const rel = src.replace(/\.mp4$/, `.${hash(buf.toString('base64'))}.mp4`);
  const file = path.join(OUT, rel);
  written.add(file);
  if (!(await exists(file))) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.copyFile(path.join(SRC, src), file); // already H.264, silent, moov at the front
  }
  return [src, { url: `${URL_BASE}/${rel}`, width: 720, height: 1280, bytes: buf.length }];
}

async function walk(dir) {
  const out = [];
  for (const d of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const t0 = Date.now();
const written = new Set();
const manifest = { images: {}, videos: {} };
let made = 0;
for (const job of IMAGES) {
  const [key, entry, n] = await processImage(job, written);
  manifest.images[key] = entry;
  made += n;
}
for (const v of VIDEOS) {
  const [key, entry] = await processVideo(v, written);
  manifest.videos[key] = entry;
}
// Remove stale outputs from earlier runs.
for (const f of await walk(OUT)) {
  if (!written.has(f) && !f.endsWith('manifest.json')) await fs.unlink(f);
}
await fs.writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`media: ${IMAGES.length} images, ${VIDEOS.length} videos, ${made} new files, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
