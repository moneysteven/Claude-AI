// Build-time media (brief 2.4): one colour grade for every photo, so the site reads as one shoot.
//   node scripts/grade.mjs
//
// Photos, people and the two video posters: sharp normalises them (sRGB, EXIF orientation, the
// trims in grade.config.json), ffmpeg applies the per-photo tweak and the house LUT
// (media-source/grade/ilco-polpis-light.cube), then sharp writes AVIF, WebP and JPEG (PNG for
// transparent files) at 480/768/1080 px (+1600/2400 for the 4928 px photo), never upscaled,
// metadata stripped. The two loops are re-encoded through the same LUT as H.264 and VP9.
// Sequence frames come already graded and are copied as they are. Everything lands in src/media
// with a content hash in the name, plus src/media/manifest.json (sizes for the templates: no CLS).
// Work is cached by content hash in .cache/grade, so a rerun only redoes what changed.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import ffmpegStatic from 'ffmpeg-static';

const run = promisify(execFile);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(ROOT, 'media-source');
const OUT = path.join(ROOT, 'src/media');
const CACHE = path.join(ROOT, '.cache/grade');
const RINGS = path.join(ROOT, 'media-source/rings');
const VERSION = 'grade-v3.2'; // bump to force a full rebuild
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/grade.config.json'), 'utf8'));
const FFMPEG = process.env.FFMPEG_PATH || (ffmpegStatic && fs.existsSync(ffmpegStatic) ? ffmpegStatic : 'ffmpeg');
const LUT = path.join(ROOT, config.lut);
const LUT_FILTER = `lut3d=file='${LUT.replace(/'/g, "\\'")}'`;
const lutBytes = fs.readFileSync(LUT);

await fsp.mkdir(CACHE, { recursive: true });
const written = new Set(); // every file the manifest points at; anything else in src/media is stale
const rel = (abs) => path.relative(OUT, abs).split(path.sep).join('/');
const url = (abs) => `/media/${rel(abs)}`;
const short = (buf) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
const exists = (p) => fs.existsSync(p);
const ffmpeg = (args) => run(FFMPEG, ['-y', '-hide_banner', '-v', 'error', ...args], { maxBuffer: 1 << 26 });

/* ----------------------------------------------------------------- images */
function widthsFor(relPath, width, list = null) {
  let std = list || [...config.widths];
  if (!list && config.largeWidthsFor.includes(relPath)) std = [...std, ...config.largeWidths];
  const out = std.filter((w) => w < width);
  if (width <= Math.max(...std) && !out.includes(width)) out.push(width); // smaller file: its own width, never upscaled
  return out.sort((a, b) => a - b);
}

/** Normalise + grade one still. Returns the path of the graded PNG (cached). */
async function gradeStill(input, { key, tweak = {}, hash }) {
  const graded = path.join(CACHE, `${key}-${hash}.png`);
  if (exists(graded)) return graded;
  const meta = await sharp(input).metadata();
  let img = sharp(input).rotate().toColourspace('srgb');
  if (meta.hasAlpha && (await sharp(input).stats()).isOpaque) { img = img.removeAlpha(); meta.hasAlpha = false; }
  if (tweak.trim) {
    const t = tweak.trim;
    img = img.extract({ left: t, top: t, width: meta.width - 2 * t, height: meta.height - 2 * t });
  }
  const norm = path.join(CACHE, `${key}-${hash}-norm.png`);
  await img.png().toFile(norm);
  const filters = [tweak.pre, LUT_FILTER].filter(Boolean).join(',');
  await ffmpeg(['-i', norm, '-vf', filters, '-q:v', '1', '-frames:v', '1', '-pix_fmt', meta.hasAlpha ? 'rgba' : 'rgb24', graded]);
  await fsp.rm(norm);
  return graded;
}

/** Encode a graded PNG to AVIF/WebP/JPEG (or PNG) at each width. */
async function encode(graded, { key, group, hash, relPath, widths: widthList }) {
  const meta = await sharp(graded).metadata();
  const alpha = Boolean(meta.hasAlpha);
  const widths = widthsFor(relPath, meta.width, widthList);
  const dir = path.join(OUT, 'img', group);
  await fsp.mkdir(dir, { recursive: true });
  const fmts = ['avif', 'webp', alpha ? 'png' : 'jpeg'];
  const sources = Object.fromEntries(fmts.map((f) => [f, []]));
  await Promise.all(widths.flatMap((w) => fmts.map(async (fmt) => {
    const ext = fmt === 'jpeg' ? 'jpg' : fmt;
    const file = path.join(dir, `${key}-${w}-${hash}.${ext}`);
    if (!exists(file)) {
      await sharp(graded).resize({ width: w, withoutEnlargement: true })[fmt](config.formats[fmt]).toFile(file);
    }
    written.add(file);
    sources[fmt].push([w, url(file)]);
  })));
  for (const f of fmts) sources[f].sort((a, b) => a[0] - b[0]);
  const fb = alpha ? 'png' : 'jpeg';
  const fallback = sources[fb].find(([w]) => w >= 1080)?.[1] || sources[fb].at(-1)[1];
  return { width: meta.width, height: meta.height, alpha, group, sources, fallback };
}

const manifest = { images: {}, videos: {}, sequences: {}, audio: {}, fx: {} };
const t0 = Date.now();

for (const group of ['photos', 'people']) {
  for (const file of fs.readdirSync(path.join(SRC, group)).sort()) {
    if (!/\.(jpe?g|png)$/i.test(file)) continue;
    const relPath = `${group}/${file}`;
    const key = file.replace(/\.[^.]+$/, '');
    const tweak = config.photos[relPath] || {};
    const input = path.join(SRC, relPath);
    const hash = short(Buffer.concat([fs.readFileSync(input), Buffer.from(JSON.stringify(tweak) + VERSION), lutBytes]));
    const graded = await gradeStill(input, { key, tweak, hash });
    manifest.images[key] = { ...(await encode(graded, { key, group, hash, relPath })), graded: path.relative(ROOT, graded) };
    process.stdout.write(`image  ${relPath}${tweak.pre || tweak.trim ? `  (${[tweak.pre, tweak.trim && `trim ${tweak.trim}`].filter(Boolean).join(', ')})` : ''}\n`);
  }
}

// Merch concept renderings (brief part 3), once they are added to media-source/merch/mockups/:
// graded like the photos; their presence switches the rail from typographic faces to the images.
const MOCKUPS = path.join(SRC, 'merch/mockups');
if (exists(MOCKUPS)) {
  for (const file of fs.readdirSync(MOCKUPS).sort()) {
    if (!/\.(jpe?g|png)$/i.test(file)) continue;
    const relPath = `merch/mockups/${file}`;
    const key = file.replace(/\.[^.]+$/, '');
    const input = path.join(MOCKUPS, file);
    const hash = short(Buffer.concat([fs.readFileSync(input), Buffer.from(VERSION), lutBytes]));
    const graded = await gradeStill(input, { key, hash });
    manifest.images[key] = await encode(graded, { key, group: 'merch', hash, relPath });
    process.stdout.write(`image  ${relPath}\n`);
  }
}

/* ----------------------------------------------------------------- videos */
await fsp.mkdir(path.join(OUT, 'video'), { recursive: true });
for (const file of fs.readdirSync(path.join(SRC, 'video')).sort()) {
  if (!file.endsWith('.mp4')) continue;
  const key = file.replace(/\.mp4$/, '');
  const input = path.join(SRC, 'video', file);
  const hash = short(Buffer.concat([fs.readFileSync(input), Buffer.from(JSON.stringify(config.video) + VERSION), lutBytes]));
  const vf = `${LUT_FILTER},${config.video.scale}`;
  const mp4 = path.join(OUT, 'video', `${key}-${hash}.mp4`);
  const webm = path.join(OUT, 'video', `${key}-${hash}.webm`);
  if (!exists(mp4)) await ffmpeg(['-i', input, '-vf', vf, ...config.video.mp4, mp4]);
  if (!exists(webm)) await ffmpeg(['-i', input, '-vf', vf, ...config.video.webm, webm]);
  written.add(mp4); written.add(webm);
  // Poster: frame 0 of the source, graded like the photos.
  const frame0 = path.join(CACHE, `${key}-${hash}-frame0.png`);
  if (!exists(frame0)) await ffmpeg(['-i', input, '-frames:v', '1', frame0]);
  const posterKey = `${key}-poster`;
  const graded = await gradeStill(frame0, { key: posterKey, hash });
  manifest.images[posterKey] = await encode(graded, { key: posterKey, group: 'posters', hash, relPath: `video/${posterKey}`, widths: [480, 720] });
  const probe = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', mp4]).catch(() => null);
  const info = probe ? JSON.parse(probe.stdout) : null;
  manifest.videos[key] = {
    mp4: url(mp4), webm: url(webm), poster: posterKey,
    width: info?.streams?.[0]?.width ?? 720, height: info?.streams?.[0]?.height ?? 1280,
    duration: Number(info?.format?.duration ?? 0),
  };
  process.stdout.write(`video  ${file}  -> mp4 ${(fs.statSync(mp4).size / 1024).toFixed(0)} KB, webm ${(fs.statSync(webm).size / 1024).toFixed(0)} KB\n`);
}

/* -------------------------------------------------------------- sequences */
for (const [name, range] of Object.entries(config.sequences)) {
  const frames = [];
  for (let i = range.first; i <= range.last; i++) frames.push(String(i).padStart(3, '0'));
  const entry = { first: range.first, last: range.last, count: frames.length, pad: 3 };
  for (const variant of ['desktop', 'mobile']) {
    const srcDir = path.join(SRC, 'sequence', name, variant);
    const bufs = frames.map((f) => fs.readFileSync(path.join(srcDir, `${f}.webp`)));
    const hash = short(Buffer.concat(bufs));
    const dir = path.join(OUT, 'seq', `${name}-${hash}`, variant);
    await fsp.mkdir(dir, { recursive: true });
    let bytes = 0;
    for (let i = 0; i < frames.length; i++) {
      const file = path.join(dir, `${frames[i]}.webp`);
      if (!exists(file)) await fsp.writeFile(file, bufs[i]);
      written.add(file);
      bytes += bufs[i].length;
    }
    const { width, height } = await sharp(bufs[0]).metadata();
    entry[variant] = { base: `${url(dir)}/`, width, height, bytes };
  }
  manifest.sequences[name] = entry;
  process.stdout.write(`frames ${name}  ${entry.count} frames (${range.first}-${range.last}), desktop ${(entry.desktop.bytes / 1e6).toFixed(1)} MB, mobile ${(entry.mobile.bytes / 1e6).toFixed(1)} MB\n`);
}

/* ------------------------------------------------------------ audio + fx */
await fsp.mkdir(path.join(OUT, 'audio'), { recursive: true });
for (const ext of ['webm', 'mp3']) {
  const input = path.join(SRC, 'audio', `ilco-island-air-loop.${ext}`);
  const buf = fs.readFileSync(input);
  const file = path.join(OUT, 'audio', `ilco-island-air-loop-${short(buf)}.${ext}`);
  if (!exists(file)) await fsp.writeFile(file, buf);
  written.add(file);
  manifest.audio[ext] = url(file);
}

// Film grain for the CSS fallback (2.4f): 256 x 256 luminance noise, seeded so builds are stable.
{
  const N = 256;
  const px = Buffer.alloc(N * N);
  let s = 0x1965;
  for (let i = 0; i < px.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    px[i] = s >>> 24;
  }
  const png = await sharp(px, { raw: { width: N, height: N, channels: 1 } }).png({ compressionLevel: 9 }).toBuffer();
  await fsp.mkdir(path.join(OUT, 'fx'), { recursive: true });
  const file = path.join(OUT, 'fx', `grain-${short(png)}.png`);
  if (!exists(file)) await fsp.writeFile(file, png);
  written.add(file);
  manifest.fx.grain = url(file);
}

/* ------------------------------------------------- rings (static fallback) */
for (const key of Object.keys(config.rings.widths)) {
  const input = path.join(RINGS, `${key}.png`);
  if (!exists(input)) {
    process.stdout.write(`rings  ${key}.png missing from media-source/rings (npm run rings)\n`);
    continue;
  }
  const hash = short(Buffer.concat([fs.readFileSync(input), Buffer.from(VERSION), lutBytes]));
  const graded = await gradeStill(input, { key, hash });
  manifest.images[key] = await encode(graded, { key, group: 'rings', hash, relPath: `rings/${key}`, widths: config.rings.widths[key] });
  process.stdout.write(`rings  ${key}\n`);
}

/* ---------------------------------------------------------------- tidy up */
function walk(dir) {
  if (!exists(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
}
let removed = 0;
for (const file of walk(OUT)) {
  if (file.endsWith('manifest.json') || written.has(file)) continue;
  await fsp.rm(file);
  removed++;
}
for (const dir of walk(OUT).length ? [] : []) void dir;
await fsp.writeFile(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
const total = [...written].reduce((n, f) => n + fs.statSync(f).size, 0);
console.log(`\n${Object.keys(manifest.images).length} images, ${Object.keys(manifest.videos).length} videos, ${Object.keys(manifest.sequences).length} sequences; ${(total / 1e6).toFixed(1)} MB in src/media${removed ? `, ${removed} stale files removed` : ''} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
