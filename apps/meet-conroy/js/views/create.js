// #create · Create: the showpiece. Owned by the Create builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/create.css (.v-create).
//   Prompt recap ("You asked Conroy" + Change) → spotlight tabs IMAGE · VIDEO · 3D · EDIT CLIP (ARIA tabs, arrow keys,
//   each with its own accent, crossfading result, a light beam that follows the tab) → the result stage:
//     IMAGE      the real promo poster, tilt + parallax depth (pointer on computers, gentle idle drift on phones)
//     VIDEO      the real promo clip (MP4, muted, playsinline, loop) with play/pause and progress
//     3D         a CSS 3D turntable: a product box with the poster as its front texture (drag to spin, pause, turn)
//     EDIT CLIP  a timeline of real frames from the clip with trim handles (pointer + keyboard sliders)
//   "Make another" runs the 2-second generation sequence (the brain thinking, then a light sweep reveal). That sweep is
//   the view's one orchestrated moment; it also plays once as the entrance, after the launch.
//   Download opens the shared Download sheet with REAL files:
//     IMAGE  PNG (original file) · JPG (canvas, from the poster) · Story 9:16 PNG (canvas)
//     VIDEO  MP4 (the clip file) · cover JPG
//     3D     ZIP (glTF 2.0 model + textures + preview + read-me) · preview PNG (canvas)
//     CLIP   your trim (recorded on the device with MediaRecorder: MP4 or WebM) · the full MP4
// Everything shown is SAMPLE output for the demo salon (labelled Sample). Auto Post imports MEDIA, mediaInfo and
// renderBoxPreview from here so a "Send to Auto Post" hand-off shows the same media there.
import { canvasToBlob, fetchBlob, makeZip, slug, fmtBytes } from '../downloads.js';

export const meta = { title: 'Create' };

/* ------------------------------------------------------------------ media + constants (sample files, real) */
export const MEDIA = {
  'promo-silk-press': { kind: 'image', title: 'Silk Press Sunday promo', short: 'Promo, tall', w: 1080, h: 1350, ratio: '4:5', best: 'Instagram post (4:5)',
    thumb: 'assets/img/promo-silk-press-480.webp', w960: 'assets/img/promo-silk-press-960.webp', jpg: 'assets/img/promo-silk-press.jpg',
    file: { url: 'assets/img/promo-silk-press.png', ext: 'png', mime: 'image/png' } },
  'promo-silk-press-square': { kind: 'image', title: 'Silk Press Sunday, square', short: 'Promo, square', w: 1080, h: 1080, ratio: '1:1', best: 'Facebook and WhatsApp (1:1)',
    thumb: 'assets/img/promo-silk-press-square-480.webp', w960: 'assets/img/promo-silk-press-square-960.webp', jpg: 'assets/img/promo-silk-press-square.jpg',
    file: { url: 'assets/img/promo-silk-press-square.png', ext: 'png', mime: 'image/png' } },
  'promo-clip': { kind: 'video', title: 'Silk Press Sunday clip', short: 'Promo clip', w: 1080, h: 1350, secs: 9,
    thumb: 'assets/img/promo-clip-poster.jpg', poster: 'assets/img/promo-clip-poster.jpg',
    file: { url: 'assets/video/promo-clip.mp4', ext: 'mp4', mime: 'video/mp4' } },
};
export const FINISH = {
  gold: { name: 'Gold', side: ['#F6DE9C', '#E2B85E', '#A8783C', '#E9C677'], ink: '#3A2408', rule: 'rgba(58,36,8,.42)' },
  midnight: { name: 'Midnight', side: ['#3A2F6B', '#1E2136', '#10111A', '#2C2358'], ink: '#F3D58C', rule: 'rgba(243,213,140,.5)' },
};
/** Media for a key ('promo-silk-press' | 'promo-silk-press-square' | 'promo-clip' | 'box3d:gold' | 'box3d:midnight'). */
export function mediaInfo(key) {
  if (MEDIA[key]) return { key, ...MEDIA[key] };
  const m = /^box3d:(gold|midnight)$/.exec(key || '');
  if (m) return { key, kind: 'image', title: `Silk Press box, 3D (${FINISH[m[1]].name})`, short: '3D box', w: 1080, h: 1350, finish: m[1], thumb: null,
    file: { ext: 'png', mime: 'image/png' }, render: async () => canvasToBlob(await renderBoxPreview({ finish: m[1] }), 'image/png') };
  return { key: 'promo-silk-press', ...MEDIA['promo-silk-press'] };
}

const TABS = [
  { id: 'image', label: 'Image', icon: 'image' },
  { id: 'video', label: 'Video', icon: 'video' },
  { id: '3d', label: '3D', icon: 'cube' },
  { id: 'clip', label: 'Edit clip', icon: 'clip' },
];
const POSTERS = ['promo-silk-press', 'promo-silk-press-square'];
const CLIP = MEDIA['promo-clip'];
const SECS = CLIP.secs;
const TRIMS = [[1, 7.5], [0.5, 5.5], [3, 9]];
const MIN_TRIM = 1;
const STEPS = {
  image: ['Reading what you asked…', 'Picking the gold and the light…', 'Setting the words just right…'],
  video: ['Reading what you asked…', 'Lining up the shots…', 'Smoothing the motion…'],
  '3d': ['Reading what you asked…', 'Shaping the box…', 'Polishing the finish…'],
  clip: ['Watching your clip…', 'Finding the best part…', 'Setting the trim…'],
};
const TWEAKS = ['Add my price', 'More gold', 'Brighter', 'Add WhatsApp'];
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtT = s => `0:${clamp(s, 0, 59.9).toFixed(1).padStart(4, '0')}`;
const fmtS = s => `${Number.isInteger(s) ? s : s.toFixed(1)} s`;

/* ------------------------------------------------------------------ canvas helpers (shared with Auto Post) */
const imgCache = new Map();
function loadImg(src, { cache = true } = {}) {
  if (!cache) imgCache.delete(src);
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => {
    const i = new Image(); i.decoding = 'async';
    i.onload = () => res(i); i.onerror = () => { imgCache.delete(src); rej(new Error('Could not load ' + src)); };
    i.src = src;
  }));
  const p = imgCache.get(src);
  if (!cache) imgCache.delete(src);
  return p;
}
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
async function fontsReady() {
  try { await Promise.all([document.fonts.load('700 40px Cinzel'), document.fonts.load('800 30px Manrope')]); } catch (e) { /* fall back to serif/sans */ }
}
function drawCover(g, img, w, h) {
  const nw = img.videoWidth || img.naturalWidth || img.width, nh = img.videoHeight || img.naturalHeight || img.height;
  const s = Math.max(w / nw, h / nh), iw = nw * s, ih = nh * s;
  g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}
function once(el, ev, ms = 6000) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => { el.removeEventListener(ev, ok); rej(new Error(ev + ' timeout')); }, ms);
    function ok() { clearTimeout(t); res(); }
    el.addEventListener(ev, ok, { once: true });
  });
}

/** Box geometry: the four corners of each face [TL, TR, BR, BL] as seen from outside, plus its normal. */
function boxFaces(hw, hh, hd) {
  return [
    { id: 'front', n: [0, 0, 1], p: [[-hw, hh, hd], [hw, hh, hd], [hw, -hh, hd], [-hw, -hh, hd]] },
    { id: 'right', n: [1, 0, 0], p: [[hw, hh, hd], [hw, hh, -hd], [hw, -hh, -hd], [hw, -hh, hd]] },
    { id: 'back', n: [0, 0, -1], p: [[hw, hh, -hd], [-hw, hh, -hd], [-hw, -hh, -hd], [hw, -hh, -hd]] },
    { id: 'left', n: [-1, 0, 0], p: [[-hw, hh, -hd], [-hw, hh, hd], [-hw, -hh, hd], [-hw, -hh, -hd]] },
    { id: 'top', n: [0, 1, 0], p: [[-hw, hh, -hd], [hw, hh, -hd], [hw, hh, hd], [-hw, hh, hd]] },
    { id: 'bottom', n: [0, -1, 0], p: [[-hw, -hh, hd], [hw, -hh, hd], [hw, -hh, -hd], [-hw, -hh, -hd]] },
  ];
}
function rot([x, y, z], ry, rx) {
  const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
  const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
  return [x1, y * cx - z1 * sx, y * sx + z1 * cx];
}
/** Draw (part of) an image onto a parallelogram (orthographic projection is affine, so this is exact). */
function texQuad(g, img, [sx, sy, sw, sh], [TL, TR, BR, BL]) {
  g.save();
  g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(TR[0], TR[1]); g.lineTo(BR[0], BR[1]); g.lineTo(BL[0], BL[1]); g.closePath(); g.clip();
  g.transform((TR[0] - TL[0]) / sw, (TR[1] - TL[1]) / sw, (BL[0] - TL[0]) / sh, (BL[1] - TL[1]) / sh, TL[0], TL[1]);
  g.drawImage(img, sx, sy, sw, sh, -0.5, -0.5, sw + 1, sh + 1);
  g.restore();
}
function quadPath(g, [TL, TR, BR, BL]) { g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(TR[0], TR[1]); g.lineTo(BR[0], BR[1]); g.lineTo(BL[0], BL[1]); g.closePath(); }

/** The box's side texture (finish + the salon's name, engraved). Portrait. */
function sideTexture(finish, w = 260, h = 1000, text = "TASHA'S BEAUTY SALON") {
  const F = FINISH[finish] || FINISH.gold, c = mkCanvas(w, h), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, w, h);
  F.side.forEach((col, i) => gr.addColorStop(i / (F.side.length - 1), col));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = .07;
  for (let y = 0; y < h; y += 3) { g.fillStyle = (y / 3) % 2 ? '#ffffff' : '#000000'; g.fillRect(0, y, w, 1); }
  g.globalAlpha = 1;
  const m = Math.round(Math.min(w, h) * .07);
  g.strokeStyle = F.rule; g.lineWidth = Math.max(2, m * .16); g.strokeRect(m, m, w - m * 2, h - m * 2);
  if (text) {
    g.save(); g.translate(w / 2, h / 2); if (h > w) g.rotate(-Math.PI / 2);
    const fs = Math.round(Math.min(w, h) * .2);
    g.fillStyle = F.ink; g.font = `700 ${fs}px Cinzel, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    try { g.letterSpacing = `${Math.round(fs * .12)}px`; } catch (e) {}
    g.fillText(text, 0, fs * .04, Math.max(w, h) - m * 4);
    g.restore();
  }
  return c;
}

/**
 * A rendered still of the 3D box (orthographic, lit, with a floor reflection) as a canvas. Used for the 3D preview PNG,
 * the Download-sheet thumb and Auto Post's thumbnail of a 3D draft.
 */
export async function renderBoxPreview({ finish = 'gold', width = 1080, height = Math.round(width * 1.25), angle = -0.6, tilt = 0.3 } = {}) {
  const [front, back] = await Promise.all([loadImg(MEDIA['promo-silk-press'].jpg), loadImg(MEDIA['promo-silk-press-square'].jpg)]);
  await fontsReady();
  const W = width, H = height, c = mkCanvas(W, H), g = c.getContext('2d');
  // ground: the logo's navy-charcoal with electric + violet light
  let gr = g.createRadialGradient(W * .5, H * .4, 0, W * .5, H * .4, H * .85);
  gr.addColorStop(0, '#1C2033'); gr.addColorStop(1, '#0C0D13'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  [[.32, .3, 'rgba(79,180,255,.20)'], [.72, .42, 'rgba(185,140,255,.18)'], [.5, .82, 'rgba(226,184,94,.14)']].forEach(([x, y, col]) => {
    const r = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * .55); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
  });
  const hw = .4, hh = .5, hd = .13, S = H * .5, cx = W / 2, cy = H * .45;
  const P = v => { const r = rot(v, angle, tilt); return [cx + r[0] * S, cy - r[1] * S, r[2]]; };
  const faces = boxFaces(hw, hh, hd);
  const side = sideTexture(finish, 260, 1000), cap = sideTexture(finish, 800, 260, '');
  const L = (() => { const v = [-.45, .55, .7], n = Math.hypot(...v); return v.map(x => x / n); })();
  const visible = f => rot(f.n, angle, tilt)[2] > 0.001;
  const texFor = f => f.id === 'front' ? [front, [0, 0, front.width, front.height]]
    : f.id === 'back' ? [back, [back.width * .1, 0, back.width * .8, back.height]]
    : f.id === 'top' || f.id === 'bottom' ? [cap, [0, 0, cap.width, cap.height]] : [side, [0, 0, side.width, side.height]];
  const drawBox = (gg, pts) => {
    faces.filter(visible).forEach(f => {
      const q = f.p.map(pts); const [img, src] = texFor(f);
      texQuad(gg, img, src, q);
      const n = rot(f.n, angle, tilt), lit = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
      gg.fillStyle = `rgba(6,7,12,${(0.52 * (1 - lit)).toFixed(3)})`; quadPath(gg, q); gg.fill();
      gg.strokeStyle = f.id === 'front' ? 'rgba(255,240,205,.35)' : 'rgba(255,240,205,.18)'; gg.lineWidth = Math.max(1, W / 700); quadPath(gg, q); gg.stroke();
    });
  };
  // floor: turntable ring + soft shadow
  const fy = P([0, -hh, 0])[1];
  g.save(); g.translate(cx, fy); g.scale(1, .2);
  gr = g.createRadialGradient(0, 0, 0, 0, 0, W * .42); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, W * .42, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(226,184,94,.55)'; g.lineWidth = W / 220; g.beginPath(); g.arc(0, 0, W * .36, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(226,184,94,.2)'; g.lineWidth = W / 540; g.beginPath(); g.arc(0, 0, W * .41, 0, Math.PI * 2); g.stroke();
  g.restore();
  // reflection: the box mirrored in the floor plane, faded
  const rc = mkCanvas(W, H), rg = rc.getContext('2d');
  drawBox(rg, v => P([v[0], -2 * hh - v[1], v[2]]));
  rg.globalCompositeOperation = 'destination-in';
  const fade = rg.createLinearGradient(0, fy, 0, fy + H * .3); fade.addColorStop(0, 'rgba(0,0,0,.28)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  rg.fillStyle = fade; rg.fillRect(0, 0, W, H);
  g.drawImage(rc, 0, 0);
  drawBox(g, P);
  // caption, like the poster's footer
  g.fillStyle = 'rgba(245,243,238,.62)'; g.font = `700 ${Math.round(W * .026)}px Manrope, system-ui, sans-serif`; g.textBaseline = 'alphabetic';
  try { g.letterSpacing = `${Math.round(W * .008)}px`; } catch (e) {}
  g.textAlign = 'left'; g.fillText('SILK PRESS SUNDAY · 3D', W * .07, H * .94);
  g.textAlign = 'right'; g.fillText('SAMPLE', W * .93, H * .94);
  return c;
}

/* ------------------------------------------------------------------ real files */
async function posterJPG(m) {
  const img = await loadImg(m.file.url, { cache: false });
  const c = mkCanvas(img.naturalWidth, img.naturalHeight), g = c.getContext('2d');
  g.fillStyle = '#0C0D13'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  return canvasToBlob(c, 'image/jpeg', .92);
}
async function storyPNG(m) {
  const img = await loadImg(m.file.url, { cache: false });
  const W = 1080, H = 1920, c = mkCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#0C0D13'; g.fillRect(0, 0, W, H);
  try { g.filter = 'blur(54px) saturate(1.2)'; } catch (e) {}
  drawCover(g, img, W, H); try { g.filter = 'none'; } catch (e) {}
  g.fillStyle = 'rgba(12,13,19,.55)'; g.fillRect(0, 0, W, H);
  const pw = 960, ph = Math.round(pw * img.naturalHeight / img.naturalWidth), x = (W - pw) / 2, y = Math.round((H - ph) / 2 - 20);
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 70; g.shadowOffsetY = 34; g.fillStyle = '#000'; g.fillRect(x, y, pw, ph); g.restore();
  g.drawImage(img, x, y, pw, ph);
  return canvasToBlob(c, 'image/png');
}
function toBase64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
/** A real glTF 2.0 model of the box (32 × 40 × 10 cm), its textures, a preview and a read-me, as one ZIP. */
async function box3DZip(finish, onProgress) {
  const hw = .16, hh = .2, hd = .05;
  const F = Object.fromEntries(boxFaces(hw, hh, hd).map(f => [f.id, f]));
  const groups = [
    { name: 'Front', faces: ['front'], uv: [0, 0, 1, 1], tex: 0, metal: 0, rough: .55 },
    { name: 'Back', faces: ['back'], uv: [.1, 0, .9, 1], tex: 1, metal: 0, rough: .55 },
    { name: 'Sides', faces: ['right', 'left'], uv: [0, 0, 1, 1], tex: 2, metal: finish === 'gold' ? .85 : .4, rough: .35 },
    { name: 'Top and bottom', faces: ['top', 'bottom'], uv: [0, 0, 1, 1], tex: 3, metal: finish === 'gold' ? .85 : .4, rough: .35 },
  ];
  const chunks = [], bufferViews = [], accessors = [], primitives = [];
  let offset = 0;
  const push = (arr, target, comp, type, count, extra = {}) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
    chunks.push(bytes); if (pad) chunks.push(new Uint8Array(pad));
    offset += bytes.length + pad;
    accessors.push({ bufferView: bufferViews.length - 1, componentType: comp, count, type, ...extra });
    return accessors.length - 1;
  };
  groups.forEach((G, gi) => {
    const n = G.faces.length * 4, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint16Array(G.faces.length * 6);
    const [u0, v0, u1, v1] = G.uv, UV = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    G.faces.forEach((id, k) => {
      F[id].p.forEach((p, j) => { pos.set(p, (k * 4 + j) * 3); nor.set(F[id].n, (k * 4 + j) * 3); uv.set(UV[j], (k * 4 + j) * 2); });
      idx.set([0, 3, 2, 0, 2, 1].map(x => x + k * 4), k * 6);
    });
    const min = [0, 1, 2].map(a => Math.min(...Array.from({ length: n }, (_, i) => pos[i * 3 + a])));
    const max = [0, 1, 2].map(a => Math.max(...Array.from({ length: n }, (_, i) => pos[i * 3 + a])));
    const aP = push(pos, 34962, 5126, 'VEC3', n, { min, max });
    const aN = push(nor, 34962, 5126, 'VEC3', n);
    const aU = push(uv, 34962, 5126, 'VEC2', n);
    const aI = push(idx, 34963, 5123, 'SCALAR', idx.length);
    primitives.push({ attributes: { POSITION: aP, NORMAL: aN, TEXCOORD_0: aU }, indices: aI, material: gi });
  });
  const bin = new Uint8Array(offset); let o = 0; chunks.forEach(c => { bin.set(c, o); o += c.length; });
  onProgress?.(.25);
  const gltf = {
    asset: { version: '2.0', generator: 'Meet Conroy (sample, demo)', copyright: "Sample for Tasha's Beauty Salon (demo)" },
    scene: 0, scenes: [{ name: 'Silk Press box', nodes: [0] }],
    nodes: [{ name: 'Silk Press box', mesh: 0 }],
    meshes: [{ name: 'Box', primitives }],
    materials: groups.map(G => ({ name: G.name, pbrMetallicRoughness: { baseColorTexture: { index: G.tex }, metallicFactor: G.metal, roughnessFactor: G.rough } })),
    textures: [0, 1, 2, 3].map(i => ({ source: i, sampler: 0 })),
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images: ['front', 'back', 'side', 'top'].map(n => ({ uri: `textures/${n}.jpg`, mimeType: 'image/jpeg' })),
    buffers: [{ uri: 'silk-press-box.bin', byteLength: bin.length }],
    bufferViews, accessors,
  };
  await fontsReady();
  const [frontJ, backJ, sideJ, topJ, preview] = await Promise.all([
    fetchBlob(MEDIA['promo-silk-press'].jpg), fetchBlob(MEDIA['promo-silk-press-square'].jpg),
    canvasToBlob(sideTexture(finish, 260, 1000), 'image/jpeg', .9), canvasToBlob(sideTexture(finish, 800, 260, ''), 'image/jpeg', .9),
    renderBoxPreview({ finish }).then(c => canvasToBlob(c, 'image/png')),
  ]);
  onProgress?.(.6);
  const readme = [
    'Silk Press box, 3D model (sample)',
    "Made with Meet Conroy for Tasha's Beauty Salon. This is demo content.",
    '',
    `Finish: ${FINISH[finish].name}. Size: 32 x 40 x 10 cm.`,
    '',
    'Files',
    '- silk-press-box.gltf  the 3D model (glTF 2.0). Open it in any app that reads glTF files.',
    '- silk-press-box.bin   the model\'s shape data (keep it next to the .gltf file).',
    '- textures/            the pictures on each side of the box.',
    '- preview.png          a still picture of the box, ready to post.',
    '',
    'Downloading is free and does not use your plan.',
  ].join('\r\n');
  return makeZip([
    { name: 'silk-press-box/silk-press-box.gltf', data: JSON.stringify(gltf, null, 2) },
    { name: 'silk-press-box/silk-press-box.bin', data: bin },
    { name: 'silk-press-box/textures/front.jpg', data: frontJ },
    { name: 'silk-press-box/textures/back.jpg', data: backJ },
    { name: 'silk-press-box/textures/side.jpg', data: sideJ },
    { name: 'silk-press-box/textures/top.jpg', data: topJ },
    { name: 'silk-press-box/preview.png', data: preview },
    { name: 'silk-press-box/README.txt', data: readme },
  ], { onProgress: p => onProgress?.(.6 + p * .4) });
}
/** Best recorder type this browser has for a trimmed clip (MP4 first), or null. */
function recorderType() {
  try {
    if (!window.MediaRecorder || !(HTMLMediaElement.prototype.captureStream || HTMLMediaElement.prototype.mozCaptureStream)) return null;
    const t = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x));
    return t ? { mime: t, base: t.split(';')[0], ext: t.startsWith('video/mp4') ? 'mp4' : 'webm' } : null;
  } catch (e) { return null; }
}

/* ================================================================== the view */
export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const reduce = ctx.reduceMotion;
  const fine = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  const sun = (DEMO.hours.sun || [])[0];
  const defaultPrompt = `Make a Silk Press Sunday promo for Instagram. Classy and gold${sun ? `, Sundays ${data.fmtTime(sun[0])} to ${data.fmtTime(sun[1])}` : ''}.`;
  const made = id => { const it = data.findLibrary(id); return it ? data.relDay(it.made) : 'Recently'; };
  const bytesOf = id => (data.findLibrary(id) || {}).bytes;
  const rec = recorderType();

  const want = String(ctx.params.get('tab') || 'image').toLowerCase();
  const S = {
    tab: Math.max(0, TABS.findIndex(t => t.id === want)), poster: 0, finish: 'gold', trim: [...TRIMS[0]], trimN: 0,
    versions: { image: 1, video: 1, '3d': 1, clip: 1 },
    saved: new Set((ui.store.get('create-saved', []) || []).filter(x => typeof x === 'string')),
    prompt: String(ui.store.get('create-prompt', '') || defaultPrompt).slice(0, 400),
    making: false, recording: false,
  };
  const tabId = () => TABS[S.tab].id;
  const poster = () => MEDIA[POSTERS[S.poster]];

  /* ---------------------------------------------------------------- markup */
  root.innerHTML = `
  <header class="cr-head" aria-labelledby="cr-title">
    <div class="ambient ambient--gold" aria-hidden="true"></div>
    <div class="cr-head__copy">
      <p class="eyebrow eyebrow--gold eyebrow--diamond">Create · Sample</p>
      <h1 class="display cr-title" id="cr-title"><span class="mask"><span>Your promo</span></span><span class="mask"><span class="gold">is ready.</span></span></h1>
    </div>
    <div class="cr-ask">
      <conroy-mark size="44" static></conroy-mark>
      <div class="cr-ask__text">
        <p class="cr-ask__k">You asked Conroy</p>
        <p class="cr-ask__q" data-prompt>“${esc(S.prompt)}”</p>
      </div>
      <button class="btn btn--quiet btn--sm cr-ask__edit" type="button" data-change aria-label="Change what you asked">${icon('edit', { size: 18 })}<span>Change</span></button>
    </div>
  </header>

  <div class="cr-grid">
    <section class="cr-studio" aria-label="Your result" style="--cr-i:${S.tab}">
      <div class="cr-tabs" role="tablist" aria-label="What to make">
        <span class="cr-tabs__spot" aria-hidden="true"></span>
        ${TABS.map((t, i) => `<button class="cr-tab" type="button" role="tab" id="cr-t-${t.id}" aria-controls="cr-p-${t.id}" aria-selected="${i === S.tab}" tabindex="${i === S.tab ? 0 : -1}" style="--tab-accent:var(--tab-${t.id === 'clip' ? 'clip' : t.id})">${icon(t.icon, { size: 22 })}<span>${t.label}</span></button>`).join('')}
      </div>

      <div class="cr-stage is-pre" data-stage>
        <div class="cr-stage__light" aria-hidden="true"><span class="cr-stage__grid"></span><span class="cr-stage__beam"></span><span class="cr-stage__floor"></span><span class="cr-stage__motes">${[[18,64,9,0],[30,38,11,2.5],[72,30,10,1.2],[84,58,12,4],[58,74,9,6],[12,26,13,3.4]].map(([x,y,d,dl]) => `<i style="--x:${x}%;--y:${y}%;--d:${d}s;--dl:${dl}s"></i>`).join('')}</span></div>

        <div class="cr-panel" role="tabpanel" id="cr-p-image" aria-labelledby="cr-t-image" tabindex="0" ${S.tab !== 0 ? 'hidden' : ''}>
          <div class="cr-art" data-art style="--ar:4/5">
            <div class="cr-art__glow" aria-hidden="true"><img src="${MEDIA['promo-silk-press'].thumb}" alt="" width="480" height="600" data-art-glow></div>
            <div class="cr-art__card">
              <img src="${MEDIA['promo-silk-press'].w960}" srcset="${MEDIA['promo-silk-press'].thumb} 480w, ${MEDIA['promo-silk-press'].w960} 960w" sizes="(min-width: 1024px) 420px, 62vw" width="960" height="1200" alt="Silk Press Sunday promo poster for Tasha's Beauty Salon, sample" data-art-img>
              <span class="cr-art__glare" aria-hidden="true"></span>
            </div>
            <span class="cr-chip cr-chip--l"><span class="pill pill--caps">Sample</span></span>
            <span class="cr-chip cr-chip--r"><span class="type-badge">${icon('image')}<span data-art-fmt>PNG · 4:5</span></span></span>
          </div>
        </div>

        <div class="cr-panel" role="tabpanel" id="cr-p-video" aria-labelledby="cr-t-video" tabindex="0" ${S.tab !== 1 ? 'hidden' : ''}>
          <div class="cr-vid">
            <div class="cr-vid__glow" aria-hidden="true"><img src="${CLIP.poster}" alt="" width="1080" height="1350" loading="lazy"></div>
            <div class="cr-vid__frame">
              <video class="cr-vid__v" muted playsinline loop preload="none" poster="${CLIP.poster}" width="1080" height="1350" aria-label="Silk Press Sunday promo clip, 9 seconds, no sound, sample" data-vid></video>
              <span class="cr-chip cr-chip--l"><span class="pill pill--caps">Sample</span></span>
              <span class="cr-chip cr-chip--r"><span class="type-badge">${icon('video')}MP4 · 0:09</span></span>
              <div class="cr-vid__hud">
                <button class="btn btn--icon cr-vid__play" type="button" data-vid-play aria-label="Play the clip">${icon('play', { cls: 'i-play' })}${icon('pause', { cls: 'i-pause' })}</button>
                <span class="cr-vid__bar" aria-hidden="true"><span data-vid-bar></span></span>
                <span class="cr-vid__time tnum" data-vid-time aria-hidden="true">0:00 / 0:09</span>
              </div>
            </div>
          </div>
        </div>

        <div class="cr-panel" role="tabpanel" id="cr-p-3d" aria-labelledby="cr-t-3d" tabindex="0" ${S.tab !== 2 ? 'hidden' : ''}>
          <div class="cr-3d" data-3d data-finish="gold">
            <div class="cr-3d__scene" data-3d-scene role="img" aria-label="A 3D box with the Silk Press Sunday promo on the front, turning on a stand. Sample.">
              <div class="cr-3d__shadow" aria-hidden="true"></div>
              <div class="cr-3d__cam" aria-hidden="true">
                <div class="cr-3d__spin" data-3d-spin>
                  <div class="cr-3d__plinth"></div>
                  <div class="cr-3d__face cr-3d__face--front" data-face="0"><img src="${MEDIA['promo-silk-press'].thumb}" alt="" width="480" height="600" loading="lazy"><span class="cr-3d__gloss"></span></div>
                  <div class="cr-3d__face cr-3d__face--right" data-face="90"><span>Tasha’s Beauty Salon</span></div>
                  <div class="cr-3d__face cr-3d__face--back" data-face="180"><img src="${MEDIA['promo-silk-press-square'].thumb}" alt="" width="480" height="480" loading="lazy"></div>
                  <div class="cr-3d__face cr-3d__face--left" data-face="270"><span>Silk Press Sunday</span></div>
                  <div class="cr-3d__face cr-3d__face--top"></div>
                  <div class="cr-3d__face cr-3d__face--bottom"></div>
                </div>
              </div>
            </div>
            <span class="cr-chip cr-chip--l cr-chip--flat"><span class="pill pill--caps">Sample</span></span>
            <span class="cr-chip cr-chip--r cr-chip--flat"><span class="type-badge">${icon('cube')}<span data-3d-fin>Gold</span></span></span>
            <div class="cr-3d__ctrl">
              <button class="btn btn--icon" type="button" data-3d-turn="-1" aria-label="Turn left">${icon('chevron-left')}</button>
              <button class="btn btn--icon" type="button" data-3d-pause aria-pressed="false" aria-label="Pause turning">${icon('pause', { cls: 'i-pause' })}${icon('play', { cls: 'i-play' })}</button>
              <span class="cr-3d__hint">Drag to spin</span>
              <button class="btn btn--icon" type="button" data-3d-turn="1" aria-label="Turn right">${icon('chevron-right')}</button>
            </div>
          </div>
        </div>

        <div class="cr-panel" role="tabpanel" id="cr-p-clip" aria-labelledby="cr-t-clip" tabindex="0" ${S.tab !== 3 ? 'hidden' : ''}>
          <div class="cr-edit">
            <div class="cr-edit__view">
              <video class="cr-edit__v" muted playsinline preload="none" poster="${CLIP.poster}" width="1080" height="1350" aria-label="Preview of your trim, no sound" data-ev></video>
              <span class="cr-chip cr-chip--l"><span class="pill pill--caps">Sample</span></span>
              <span class="cr-edit__tc tnum" data-ev-tc aria-hidden="true">${fmtT(S.trim[0])}</span>
            </div>
            <div class="cr-tl" data-tl style="--in:${S.trim[0] / SECS};--out:${S.trim[1] / SECS};--t:${S.trim[0] / SECS}">
              <div class="cr-tl__ruler" aria-hidden="true">${Array.from({ length: SECS + 1 }, (_, i) => `<span style="--x:${i / SECS}">${i % 3 === 0 ? `${i}s` : ''}</span>`).join('')}</div>
              <div class="cr-tl__track" data-tl-track>
                <div class="cr-tl__strip" aria-hidden="true">${Array.from({ length: SECS }, () => '<canvas width="96" height="120"></canvas>').join('')}</div>
                <span class="cr-tl__dim cr-tl__dim--l" aria-hidden="true"></span><span class="cr-tl__dim cr-tl__dim--r" aria-hidden="true"></span>
                <span class="cr-tl__sel" aria-hidden="true"></span>
                <span class="cr-tl__head" aria-hidden="true"></span>
                <span class="cr-tl__h cr-tl__h--in" role="slider" tabindex="0" data-h="0" aria-label="Trim start" aria-valuemin="0" aria-valuemax="${SECS}"></span>
                <span class="cr-tl__h cr-tl__h--out" role="slider" tabindex="0" data-h="1" aria-label="Trim end" aria-valuemin="0" aria-valuemax="${SECS}"></span>
              </div>
            </div>
            <div class="cr-edit__bar">
              <button class="btn btn--icon cr-edit__play" type="button" data-ev-play aria-label="Play your trim">${icon('play', { cls: 'i-play' })}${icon('pause', { cls: 'i-pause' })}</button>
              <p class="cr-edit__sum tnum" data-ev-sum></p>
              <button class="btn btn--quiet btn--sm" type="button" data-ev-reset>Reset</button>
            </div>
          </div>
        </div>

        <div class="cr-make" data-make aria-hidden="true"></div>
        <span class="cr-sweep" aria-hidden="true"></span>
      </div>
    </section>

    <aside class="cr-side" aria-label="Your result: details and actions">
      <div class="card card--raised cr-info" data-info>
        <div class="cr-info__top"><p class="eyebrow eyebrow--gold" data-i-kind></p><span class="pill pill--caps pill--gold">Sample</span></div>
        <h2 class="cr-info__title" data-i-title></h2>
        <p class="cr-info__meta tnum" data-i-meta></p>
        <button class="btn btn--gold btn--lg btn--block cr-dl" type="button" data-dl>${icon('download')}<span>Download</span><span class="tag" data-dl-tag>PNG</span></button>
        <div class="cr-tiles">
          <button class="cr-tile cr-tile--neural" type="button" data-again><span class="cr-tile__ic">${icon('sparkle')}</span><span class="cr-tile__l">Make another</span></button>
          <button class="cr-tile" type="button" data-save aria-pressed="false"><span class="cr-tile__ic">${icon('library', { cls: 'i-off' })}${icon('check', { cls: 'i-on', stroke: 2.6 })}</span><span class="cr-tile__l" data-save-l>Save</span></button>
          <button class="cr-tile" type="button" data-send><span class="cr-tile__ic">${icon('autopost')}</span><span class="cr-tile__l">Send to Auto Post</span></button>
        </div>
        <p class="trust">${icon('shield')}<span>Original quality · No watermark on paid plans · Downloading is free</span></p>
      </div>

      <section class="cr-next" aria-labelledby="cr-next-h">
        <h2 class="eyebrow eyebrow--neural" id="cr-next-h">Conroy suggests</h2>
        <div class="chips" data-next></div>
      </section>

      <section class="card card--flat cr-details" aria-labelledby="cr-det-h">
        <h2 class="eyebrow" id="cr-det-h">Details</h2>
        <dl class="kv cr-kv" data-kv></dl>
      </section>
    </aside>
  </div>`;

  const $ = s => root.querySelector(s);
  const studio = $('.cr-studio'), stage = $('[data-stage]'), tablist = $('[role=tablist]');
  const panels = TABS.map(t => $(`#cr-p-${t.id}`));
  const sig = { signal: ctx.signal };

  /* ---------------------------------------------------------------- info, actions, suggestions */
  const keyNow = () => {
    const t = tabId();
    if (t === 'image') return POSTERS[S.poster];
    if (t === 'video') return 'promo-clip';
    if (t === '3d') return `box3d:${S.finish}`;
    return `trim:${S.trim[0]}-${S.trim[1]}`;
  };
  function info() {
    const t = tabId(), v = S.versions[t];
    if (t === 'image') {
      const m = poster(), id = POSTERS[S.poster];
      return { kind: `Image · version ${v}`, title: m.title, meta: `PNG · ${m.w} × ${m.h}${bytesOf(id) ? ' · ' + fmtBytes(bytesOf(id)) : ''}`, tag: 'PNG',
        kv: [['Made', `${made(id)} (sample)`], ['Size', `${m.w} × ${m.h} px`], ['Best for', m.best], ['Save as', 'PNG, JPG or a 9:16 Story']],
        next: [S.poster === 0 ? ['Make a square one', 'square'] : ['Make a tall one', 'square'], ['Turn it into a video', 'tab:1'], ['Schedule it', 'send']] };
    }
    if (t === 'video') return { kind: `Video · version ${v}`, title: CLIP.title, meta: `MP4 · ${CLIP.w} × ${CLIP.h} · 9 s${bytesOf('promo-clip') ? ' · ' + fmtBytes(bytesOf('promo-clip')) : ''}`, tag: 'MP4',
      kv: [['Made', `${made('promo-clip')} (sample)`], ['Length', '9 seconds, no sound'], ['Size', `${CLIP.w} × ${CLIP.h} px`], ['Save as', 'MP4 or a cover JPG']],
      next: [['Trim the clip', 'tab:3'], ['Make it a 3D box', 'tab:2'], ['Schedule it', 'send']] };
    if (t === '3d') return { kind: `3D · version ${v}`, title: 'Silk Press box, 3D', meta: `glTF model · ${FINISH[S.finish].name} finish · 32 × 40 × 10 cm`, tag: 'ZIP',
      kv: [['Made', 'Just now (sample)'], ['Finish', FINISH[S.finish].name], ['Front', 'Your Silk Press promo'], ['Save as', 'ZIP with the 3D model, or a PNG']],
      next: [[S.finish === 'gold' ? 'Try a midnight finish' : 'Try a gold finish', 'again'], ['Back to the image', 'tab:0'], ['Schedule it', 'send']] };
    const len = +(S.trim[1] - S.trim[0]).toFixed(1);
    return { kind: `Edit clip · version ${v}`, title: 'Silk Press Sunday clip, trimmed', meta: `${fmtS(len)} of 9 s · ${fmtT(S.trim[0])} to ${fmtT(S.trim[1])}`, tag: rec ? rec.ext.toUpperCase() : 'MP4',
      kv: [['Trim', `${fmtT(S.trim[0])} to ${fmtT(S.trim[1])}`], ['Length', `${fmtS(len)} of 9 s`], ['Made', `${made('promo-clip')} (sample)`], ['Save as', rec ? `Your trim (${rec.ext.toUpperCase()}) or the full MP4` : 'The full MP4']],
      next: [['Use the best 5 seconds', 'best5'], ['Watch the full clip', 'tab:1'], ['Schedule it', 'send']] };
  }
  function renderInfo() {
    const I = info();
    $('[data-i-kind]').textContent = I.kind;
    $('[data-i-title]').textContent = I.title;
    $('[data-i-meta]').textContent = I.meta;
    $('[data-dl-tag]').textContent = I.tag;
    $('[data-dl]').setAttribute('aria-label', `Download ${I.title}, ${I.tag}`);
    $('[data-kv]').innerHTML = I.kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    $('[data-next]').innerHTML = I.next.map(([l, go]) => `<button class="chip chip--neural" type="button" data-go="${go}">${icon(go === 'send' ? 'calendar' : go.startsWith('tab') ? 'arrow-right' : 'sparkle')}${esc(l)}</button>`).join('');
    const on = S.saved.has(keyNow());
    const sv = $('[data-save]'); sv.setAttribute('aria-pressed', on); $('[data-save-l]').textContent = on ? 'Saved' : 'Save';
  }
  function renderTrim() {
    const [a, b] = S.trim, tl = $('[data-tl]');
    tl.style.setProperty('--in', a / SECS); tl.style.setProperty('--out', b / SECS);
    root.querySelectorAll('.cr-tl__h').forEach((h, i) => {
      const v = S.trim[i]; h.setAttribute('aria-valuenow', v.toFixed(1)); h.setAttribute('aria-valuetext', `${fmtT(v)}, ${v.toFixed(1)} seconds`);
      h.setAttribute('aria-valuemin', i ? (a + MIN_TRIM).toFixed(1) : '0'); h.setAttribute('aria-valuemax', i ? String(SECS) : (b - MIN_TRIM).toFixed(1));
    });
    $('[data-ev-sum]').innerHTML = `<strong>${esc(fmtS(+(b - a).toFixed(1)))}</strong><span> · ${fmtT(a)} to ${fmtT(b)}</span>`;
    if (tabId() === 'clip') renderInfo();
  }

  /* ---------------------------------------------------------------- the animation loop (one rAF, only the live tab) */
  let raf = 0, onScreen = true;
  const frames = {};
  const loop = t => { raf = 0; if (!onScreen || document.hidden) return; const f = frames[tabId()]; if (f && f(t)) raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(loop); };
  ctx.onCleanup(() => cancelAnimationFrame(raf));

  /* ---------------------------------------------------------------- IMAGE: tilt + parallax */
  const art = $('[data-art]');
  const T = { x: 0, y: 0, tx: 0, ty: 0 };
  frames.image = t => {
    if (reduce) return false;
    if (!fine) { T.tx = Math.sin(t / 2700) * .5; T.ty = Math.sin(t / 3500 + 1.3) * .45; }
    T.x += (T.tx - T.x) * .085; T.y += (T.ty - T.y) * .085;
    art.style.setProperty('--px', T.x.toFixed(3)); art.style.setProperty('--py', T.y.toFixed(3));
    return !fine || Math.abs(T.tx - T.x) + Math.abs(T.ty - T.y) > .002;
  };
  if (fine && !reduce) {
    stage.addEventListener('pointermove', e => {
      if (tabId() !== 'image' || S.making) return;
      const r = art.getBoundingClientRect();
      T.tx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * .75), -1, 1);
      T.ty = clamp((e.clientY - (r.top + r.height / 2)) / (r.height * .75), -1, 1);
      kick();
    }, sig);
    stage.addEventListener('pointerleave', () => { T.tx = 0; T.ty = 0; kick(); }, sig);
  }
  function showPoster() {
    const m = poster(), img = $('[data-art-img]');
    img.srcset = `${m.thumb} 480w, ${m.w960} 960w`; img.src = m.w960; img.width = 960; img.height = Math.round(960 * m.h / m.w);
    img.alt = `${m.title} poster for Tasha's Beauty Salon, sample`;
    $('[data-art-glow]').src = m.thumb;
    art.style.setProperty('--ar', `${m.w}/${m.h}`); art.dataset.shape = m.w === m.h ? 'square' : 'tall';
    $('[data-art-fmt]').textContent = `PNG · ${m.ratio}`;
  }

  /* ---------------------------------------------------------------- VIDEO: the real clip */
  const vv = $('[data-vid]'), vPlay = $('[data-vid-play]'), vBar = $('[data-vid-bar]'), vTime = $('[data-vid-time]');
  const loadSrc = v => { if (!v.getAttribute('src')) { v.preload = 'auto'; v.src = CLIP.file.url; } };
  const syncPlayBtn = (btn, v, what) => { const p = !v.paused; btn.classList.toggle('is-playing', p); btn.setAttribute('aria-label', `${p ? 'Pause' : 'Play'} ${what}`); };
  frames.video = () => {
    const d = vv.duration || SECS, t = vv.currentTime || 0;
    vBar.style.transform = `scaleX(${(t / d).toFixed(4)})`;
    vTime.textContent = `0:${String(Math.floor(t)).padStart(2, '0')} / 0:${String(Math.round(d)).padStart(2, '0')}`;
    return !vv.paused;
  };
  ['play', 'pause'].forEach(ev => vv.addEventListener(ev, () => { syncPlayBtn(vPlay, vv, 'the clip'); kick(); }, sig));
  vv.addEventListener('seeked', () => frames.video(), sig);
  const toggleVideo = () => { loadSrc(vv); if (vv.paused) vv.play().catch(() => {}); else vv.pause(); };
  vPlay.addEventListener('click', toggleVideo, sig);
  vv.addEventListener('click', toggleVideo, sig);

  /* ---------------------------------------------------------------- 3D: the turntable */
  const box = $('[data-3d]'), spin = $('[data-3d-spin]'), scene = $('[data-3d-scene]');
  const faceEls = [...root.querySelectorAll('[data-face]')];
  const B = { a: -32, v: 0, paused: false, drag: null, last: 0 };
  const paintBox = () => {
    spin.style.transform = `rotateY(${B.a.toFixed(2)}deg)`;
    faceEls.forEach(f => {
      const ang = (Number(f.dataset.face) + B.a - 4) * Math.PI / 180, lit = Math.max(0, Math.cos(ang));
      f.style.setProperty('--sh', (0.5 * (1 - lit)).toFixed(3));
    });
    box.style.setProperty('--gloss', (((B.a % 360) + 360) % 360 / 360).toFixed(3));
  };
  frames['3d'] = t => {
    const dt = B.last ? Math.min(50, t - B.last) : 16; B.last = t;
    if (!B.drag) {
      if (Math.abs(B.v) > .02) { B.a += B.v; B.v *= .93; }
      else if (!B.paused && !reduce) B.a += dt * .024;
    }
    paintBox();
    return !!B.drag || Math.abs(B.v) > .02 || (!B.paused && !reduce);
  };
  scene.addEventListener('pointerdown', e => {
    if (S.making) return;
    B.drag = { x: e.clientX, a0: B.a, lx: e.clientX }; B.v = 0; scene.setPointerCapture?.(e.pointerId); box.classList.add('is-dragging'); B.last = 0; kick();
  }, sig);
  scene.addEventListener('pointermove', e => {
    if (!B.drag) return;
    B.a = B.drag.a0 + (e.clientX - B.drag.x) * .5; B.v = (e.clientX - B.drag.lx) * .5; B.drag.lx = e.clientX;
    if (reduce) paintBox();
  }, sig);
  const endDrag = () => { if (!B.drag) return; B.drag = null; box.classList.remove('is-dragging'); if (reduce) { B.v = 0; paintBox(); } kick(); };
  scene.addEventListener('pointerup', endDrag, sig); scene.addEventListener('pointercancel', endDrag, sig);
  root.querySelectorAll('[data-3d-turn]').forEach(b => b.addEventListener('click', () => {
    const d = Number(b.dataset['3dTurn']);
    if (reduce) { B.a += d * 45; paintBox(); } else { B.v = d * 3.2; B.last = 0; kick(); }
  }, sig));
  const pauseBtn = $('[data-3d-pause]');
  pauseBtn.addEventListener('click', () => {
    B.paused = !B.paused; pauseBtn.setAttribute('aria-pressed', B.paused); pauseBtn.setAttribute('aria-label', B.paused ? 'Start turning' : 'Pause turning');
    pauseBtn.classList.toggle('is-playing', !B.paused); B.last = 0; kick();
  }, sig);
  pauseBtn.classList.toggle('is-playing', !reduce);
  if (reduce) { B.paused = true; pauseBtn.setAttribute('aria-pressed', 'true'); pauseBtn.setAttribute('aria-label', 'Start turning'); }
  paintBox();
  const setFinish = f => { S.finish = f; box.dataset.finish = f; $('[data-3d-fin]').textContent = FINISH[f].name; };

  /* ---------------------------------------------------------------- EDIT CLIP: timeline + trim handles */
  const ev = $('[data-ev]'), evPlay = $('[data-ev-play]'), evTc = $('[data-ev-tc]'), tl = $('[data-tl]'), track = $('[data-tl-track]');
  frames.clip = () => {
    const t = ev.currentTime || 0;
    if (!S.recording && !ev.paused && t >= S.trim[1] - .02) { ev.currentTime = S.trim[0]; }
    tl.style.setProperty('--t', (clamp(t, 0, SECS) / SECS).toFixed(4));
    evTc.textContent = fmtT(t);
    return !ev.paused;
  };
  ['play', 'pause'].forEach(e => ev.addEventListener(e, () => { syncPlayBtn(evPlay, ev, 'your trim'); kick(); }, sig));
  ev.addEventListener('seeked', () => frames.clip(), sig);
  evPlay.addEventListener('click', () => {
    if (S.recording) return;
    loadSrc(ev);
    if (ev.paused) { if (ev.currentTime < S.trim[0] || ev.currentTime >= S.trim[1] - .05) ev.currentTime = S.trim[0]; ev.play().catch(() => {}); } else ev.pause();
  }, sig);
  const seekPreview = t => { loadSrc(ev); try { if (ev.readyState >= 1) ev.currentTime = clamp(t, 0, SECS - .05); } catch (e) {} tl.style.setProperty('--t', t / SECS); evTc.textContent = fmtT(t); };
  const setTrim = (i, v) => {
    const r = Math.round(v * 10) / 10;
    if (i === 0) S.trim[0] = clamp(r, 0, S.trim[1] - MIN_TRIM); else S.trim[1] = clamp(r, S.trim[0] + MIN_TRIM, SECS);
    renderTrim();
  };
  const tAt = x => { const r = track.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1) * SECS; };
  root.querySelectorAll('.cr-tl__h').forEach(h => {
    const i = Number(h.dataset.h);
    h.addEventListener('pointerdown', e => {
      if (S.making || S.recording) return;
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture?.(e.pointerId); tl.classList.add('is-dragging'); ev.pause();
      const move = m => { setTrim(i, tAt(m.clientX)); seekPreview(S.trim[i]); };
      const up = () => { tl.classList.remove('is-dragging'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    }, sig);
    h.addEventListener('keydown', e => {
      if (S.recording) return;
      const step = { ArrowLeft: -.1, ArrowDown: -.1, ArrowRight: .1, ArrowUp: .1, PageDown: -1, PageUp: 1 }[e.key];
      let v = null;
      if (step != null) v = S.trim[i] + (e.shiftKey ? step * 10 : step);
      else if (e.key === 'Home') v = i ? S.trim[0] + MIN_TRIM : 0;
      else if (e.key === 'End') v = i ? SECS : S.trim[1] - MIN_TRIM;
      if (v == null) return;
      e.preventDefault(); setTrim(i, v); seekPreview(S.trim[i]);
    }, sig);
  });
  track.addEventListener('pointerdown', e => {
    if (e.target.closest('.cr-tl__h') || S.recording) return;
    const t = clamp(tAt(e.clientX), S.trim[0], S.trim[1] - .05); seekPreview(t);
  }, sig);
  $('[data-ev-reset]').addEventListener('click', () => { glideTrim([0, SECS]); ui.announce('Trim reset to the full 9 seconds'); }, sig);
  function glideTrim([a, b]) {
    if (!reduce) { tl.classList.add('is-gliding'); setTimeout(() => tl.classList.remove('is-gliding'), 750); }
    S.trim = [a, b]; renderTrim(); seekPreview(a);
  }
  let stripDone = false;
  async function buildStrip() {
    if (stripDone) return; stripDone = true;
    const cells = [...root.querySelectorAll('.cr-tl__strip canvas')];
    const paint = (cv, img) => { const g = cv.getContext('2d'); drawCover(g, img, cv.width, cv.height); cv.classList.add('is-ready'); };
    try {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = CLIP.file.url;
      await once(v, 'loadeddata');
      for (let i = 0; i < cells.length; i++) {
        if (ctx.signal.aborted) return;
        v.currentTime = (i + .5) * SECS / cells.length; await once(v, 'seeked', 4000);
        paint(cells[i], v);
      }
      v.removeAttribute('src'); v.load();
    } catch (e) {
      try { const [a, b] = await Promise.all([loadImg(MEDIA['promo-silk-press'].thumb), loadImg(MEDIA['promo-silk-press-square'].thumb)]); cells.forEach((cv, i) => paint(cv, i < cells.length / 2 ? a : b)); } catch (e2) { /* the strip stays as a shimmer */ }
    }
  }

  /* ---------------------------------------------------------------- tabs: ARIA (shared wireTabs) + crossfade + accent */
  const leaveTimers = new Map();
  function activate(i) {
    const t = TABS[i].id;
    panels.forEach((p, j) => p.classList.toggle('is-current', j === i));
    studio.style.setProperty('--cr-i', i); studio.dataset.tab = t;
    if (t === 'video') { loadSrc(vv); if (!reduce && onScreen) vv.play().catch(() => {}); }
    if (t === 'clip') { loadSrc(ev); buildStrip(); if (ev.readyState >= 1) seekPreview(S.trim[0]); else ev.addEventListener('loadedmetadata', () => seekPreview(S.trim[0]), { once: true }); }
    if (t === '3d') B.last = 0;
    kick();
  }
  function deactivate(i) {
    const t = TABS[i].id;
    if (t === 'video') vv.pause();
    if (t === 'clip' && !S.recording) ev.pause();
  }
  const selectTab = ui.wireTabs(tablist, {
    onChange(tab, panel, i) {
      const prev = S.tab;
      if (prev === i) return;
      S.tab = i;
      const old = panels[prev];
      if (old && !reduce) {
        clearTimeout(leaveTimers.get(old));
        old.hidden = false; old.inert = true; old.setAttribute('aria-hidden', 'true'); old.classList.add('is-leaving');
        leaveTimers.set(old, setTimeout(() => { if (panels[S.tab] !== old) old.hidden = true; old.inert = false; old.removeAttribute('aria-hidden'); old.classList.remove('is-leaving'); }, 480));
      }
      clearTimeout(leaveTimers.get(panel)); panel.inert = false; panel.removeAttribute('aria-hidden'); panel.classList.remove('is-leaving');
      deactivate(prev); activate(i); renderInfo();
    },
  });
  ctx.onCleanup(() => leaveTimers.forEach(t => clearTimeout(t)));

  /* ---------------------------------------------------------------- "Make another": the 2-second generation sequence */
  const makeEl = $('[data-make]');
  const sweep = () => {
    stage.classList.remove('is-pre');
    if (reduce) return;
    stage.classList.remove('is-revealing'); void stage.offsetWidth; stage.classList.add('is-revealing');
    setTimeout(() => stage.classList.remove('is-revealing'), 1100);
  };
  function nextVersion() {
    const t = tabId();
    S.versions[t]++;
    if (t === 'image') { S.poster = (S.poster + 1) % POSTERS.length; showPoster(); return S.poster ? 'Square, for Facebook and WhatsApp.' : 'Tall, for Instagram.'; }
    if (t === 'video') { try { vv.currentTime = 0; } catch (e) {} if (!reduce) vv.play().catch(() => {}); return 'Fresh take of the sample clip.'; }
    if (t === '3d') { setFinish(S.finish === 'gold' ? 'midnight' : 'gold'); return `${FINISH[S.finish].name} finish.`; }
    S.trimN = (S.trimN + 1) % TRIMS.length; glideTrim([...TRIMS[S.trimN]]); return `New trim: ${fmtT(S.trim[0])} to ${fmtT(S.trim[1])}.`;
  }
  /** Bring the stage fully into view (phones: the actions sit below it) so the moment is seen. Resolves when settled. */
  async function showStage() {
    const r = stage.getBoundingClientRect(), top = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 76);
    if (r.top >= top - 4 && r.bottom <= innerHeight - 8) return;
    const y = window.scrollY + r.top - Math.max(top, (innerHeight - r.height) / 2);
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
    if (!reduce) await wait(380);
  }
  async function makeAnother() {
    if (S.making) return;
    S.making = true;
    await showStage();
    if (ctx.signal.aborted) return;
    const t = tabId(), btn = $('[data-again]');
    btn.setAttribute('aria-disabled', 'true'); studio.setAttribute('aria-busy', 'true');
    ui.announce('Conroy is making another version');
    vv.pause(); ev.pause();
    const big = ui.isDesktop();
    makeEl.innerHTML = `<conroy-mark size="${big ? 132 : 104}" state="thinking"></conroy-mark><p class="cr-make__step"></p><span class="cr-make__bar"><span></span></span>`;
    const stepEl = makeEl.querySelector('.cr-make__step');
    stage.classList.add('is-making'); root.querySelector('[data-info]').classList.add('is-busy');
    if (!reduce) {
      for (const s of STEPS[t]) {
        if (ctx.signal.aborted) return;
        stepEl.textContent = s; stepEl.classList.remove('is-in'); void stepEl.offsetWidth; stepEl.classList.add('is-in');
        await wait(620);
      }
    } else { stepEl.textContent = STEPS[t][2]; await wait(400); }
    if (ctx.signal.aborted) return;
    const mark = makeEl.querySelector('conroy-mark');
    try { mark?.success?.(); } catch (e) {}
    const what = nextVersion();
    renderInfo();
    stage.classList.remove('is-making'); root.querySelector('[data-info]').classList.remove('is-busy');
    sweep();
    await wait(reduce ? 0 : 420);
    makeEl.innerHTML = '';
    S.making = false; btn.removeAttribute('aria-disabled'); studio.removeAttribute('aria-busy');
    if (t === 'video' && reduce) vv.pause();
    ui.toast(`New version ready. ${what}`, { tone: 'neural', icon: 'sparkle' });
    ui.haptic([8, 30, 12]);
  }
  $('[data-again]').addEventListener('click', makeAnother, sig);

  /* ---------------------------------------------------------------- Download: the shared sheet, real files */
  async function openDownload() {
    const t = tabId();
    if (t === 'image') {
      const m = poster(), base = slug(m.title);
      return ui.openDownloadSheet({
        title: m.title, subtitle: `Sample · made ${made(POSTERS[S.poster]).toLowerCase()}`, thumb: { src: m.thumb, alt: '' },
        formats: [
          { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', url: m.file.url, filename: `${base}.png` },
          { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', sizeHint: 'made on this device', make: () => posterJPG(m), filename: `${base}.jpg` },
          { id: 'story', label: 'Story 9:16', ext: 'png', mime: 'image/png', sizeHint: '1080 × 1920, made on this device', make: () => storyPNG(m), filename: `${base}-story.png` },
        ], defaultFormat: 'png',
      });
    }
    if (t === 'video') {
      return ui.openDownloadSheet({
        title: CLIP.title, subtitle: `Sample · 9 seconds · made ${made('promo-clip').toLowerCase()}`, thumb: { src: CLIP.poster, alt: '' },
        formats: [
          { id: 'mp4', label: 'MP4', ext: 'mp4', mime: 'video/mp4', url: CLIP.file.url, filename: 'silk-press-sunday-clip.mp4' },
          { id: 'cover', label: 'Cover JPG', ext: 'jpg', mime: 'image/jpeg', url: CLIP.poster, filename: 'silk-press-sunday-clip-cover.jpg' },
        ], defaultFormat: 'mp4',
      });
    }
    if (t === '3d') {
      let thumb = { icon: 'cube' };
      try { thumb = { src: (await renderBoxPreview({ finish: S.finish, width: 240 })).toDataURL('image/jpeg', .85), alt: '' }; } catch (e) {}
      const fin = S.finish;
      return ui.openDownloadSheet({
        title: 'Silk Press box, 3D', subtitle: `Sample · ${FINISH[fin].name} finish`, thumb,
        formats: [
          { id: 'zip', label: '3D model · ZIP', ext: 'zip', mime: 'application/zip', sizeHint: 'glTF + textures + preview', make: () => box3DZip(fin), filename: `silk-press-box-3d-${fin}.zip` },
          { id: 'png', label: 'Preview PNG', ext: 'png', mime: 'image/png', sizeHint: '1080 × 1350', make: async () => canvasToBlob(await renderBoxPreview({ finish: fin }), 'image/png'), filename: `silk-press-box-3d-${fin}.png` },
        ], defaultFormat: 'zip', note: 'The model is glTF 2.0, so it opens in most 3D apps. The ZIP also holds a picture of the box.',
      });
    }
    const [a, b] = S.trim, len = +(b - a).toFixed(1);
    const formats = [];
    if (rec) formats.push({ id: 'trim', label: `Your trim · ${rec.ext.toUpperCase()}`, ext: rec.ext, mime: rec.base, sizeHint: `${fmtS(len)}, made on this device`, make: () => recordTrim([a, b]), filename: `silk-press-sunday-trim-${String(a).replace('.', '_')}s-${String(b).replace('.', '_')}s.${rec.ext}` });
    formats.push({ id: 'mp4', label: 'Full clip · MP4', ext: 'mp4', mime: 'video/mp4', url: CLIP.file.url, filename: 'silk-press-sunday-clip.mp4' });
    return ui.openDownloadSheet({
      title: 'Silk Press Sunday clip, trimmed', subtitle: `Sample · ${fmtT(a)} to ${fmtT(b)}`, thumb: { src: CLIP.poster, alt: '' }, formats, defaultFormat: formats[0].id,
      note: rec ? `Your trim is cut on this device while it plays, so it takes about ${Math.ceil(len)} seconds.` : "This browser can't cut clips yet, so this saves the full 9-second clip.",
    });
  }
  async function recordTrim([a, b]) {
    if (!rec) throw new Error('No recorder');
    S.recording = true; tl.classList.add('is-recording');
    loadSrc(ev);
    try {
      if (ev.readyState < 2) await once(ev, 'loadeddata', 8000);
      ev.pause(); ev.currentTime = a; await once(ev, 'seeked', 4000);
      const stream = (ev.captureStream || ev.mozCaptureStream).call(ev);
      const r = new MediaRecorder(stream, { mimeType: rec.mime, videoBitsPerSecond: 6_000_000 });
      const parts = []; r.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      const stopped = new Promise(res => { r.onstop = res; });
      r.start(200);
      await ev.play();
      await new Promise(res => {
        const end = Date.now() + (b - a + 4) * 1000;
        const tick = () => { tl.style.setProperty('--t', (ev.currentTime / SECS).toFixed(4)); evTc.textContent = fmtT(ev.currentTime); if (ev.currentTime >= b - .03 || ev.ended || Date.now() > end || ctx.signal.aborted) res(); else requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      r.stop(); ev.pause(); await stopped;
      stream.getTracks().forEach(tk => tk.stop());
      return new Blob(parts, { type: rec.base });
    } finally { S.recording = false; tl.classList.remove('is-recording'); }
  }
  $('[data-dl]').addEventListener('click', () => { openDownload().catch(e => { console.error(e); ui.toast("Couldn't open that. Try again.", { tone: 'warn', icon: 'alert' }); }); }, sig);

  /* ---------------------------------------------------------------- Save · Send to Auto Post · suggestions · Change */
  $('[data-save]').addEventListener('click', () => {
    const k = keyNow(), on = !S.saved.has(k);
    if (on) S.saved.add(k); else S.saved.delete(k);
    ui.store.set('create-saved', [...S.saved].slice(-40));
    renderInfo();
    if (!on) { ui.toast('Removed from saved.', { icon: 'info' }); return; }
    const inLib = MEDIA[k] && data.findLibrary(k);
    ui.toast(inLib ? "Saved. It's in your Library." : 'Saved on this device for now (demo). Use Download to keep a copy.', { tone: 'success', icon: 'check', action: inLib ? { label: 'Open', onClick: () => ctx.navigate('#library') } : undefined });
  }, sig);
  const sendToAutoPost = () => {
    const t = tabId(), k = t === 'image' ? POSTERS[S.poster] : t === '3d' ? `box3d:${S.finish}` : 'promo-clip';
    ui.session.set('autopost-handoff', { media: k, from: 'create', trim: t === 'clip' ? [...S.trim] : null, at: Date.now() });
    ctx.navigate('#autopost?from=create');
  };
  $('[data-send]').addEventListener('click', sendToAutoPost, sig);
  $('[data-next]').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    const go = b.dataset.go;
    if (go === 'send') return sendToAutoPost();
    if (go.startsWith('tab:')) { selectTab(Number(go.slice(4)), true); showStage(); return; }
    if (go === 'square' || go === 'again') return makeAnother();
    if (go === 'best5') { showStage(); glideTrim([2, 7]); ui.toast('Conroy picked the best 5 seconds: 0:02.0 to 0:07.0.', { tone: 'neural', icon: 'sparkle' }); }
  }, sig);
  $('[data-change]').addEventListener('click', () => {
    const body = document.createElement('div'); body.className = 'stack'; body.style.gap = '22px';
    body.innerHTML = `
      <div class="field"><label class="label" for="cr-prompt">What should Conroy make?</label>
        <textarea class="textarea" id="cr-prompt" rows="4" maxlength="400">${esc(S.prompt)}</textarea>
        <span class="hint" id="cr-prompt-h">Plain words or Patois. Conroy understands both.</span></div>
      <div class="field"><p class="label" id="cr-tw-l">Quick tweaks</p>
        <div class="chips" role="group" aria-labelledby="cr-tw-l">${TWEAKS.map(t => `<button type="button" class="chip chip--neural" data-tw="${esc(t)}">${icon('plus')}${esc(t)}</button>`).join('')}</div></div>
      <p class="small muted">Demo: Conroy shows sample results here.</p>`;
    const s = ui.openSheet({ title: 'Change what you asked', eyebrow: 'Create', body, size: 'md',
      foot: `<button class="btn btn--gold btn--lg btn--block" type="button" data-make-it>${icon('sparkle')}<span>Make it</span></button>` });
    const ta = body.querySelector('textarea');
    body.querySelectorAll('[data-tw]').forEach(b => b.addEventListener('click', () => { ta.value = `${ta.value.trim().replace(/[.!]?$/, '.')} ${b.dataset.tw}.`.trim(); b.setAttribute('aria-pressed', 'true'); }));
    s.foot.querySelector('[data-make-it]').addEventListener('click', () => {
      const v = ta.value.trim();
      if (!v) { ta.setAttribute('aria-invalid', 'true'); body.querySelector('#cr-prompt-h').textContent = 'Tell Conroy what to make first.'; ta.focus(); return; }
      S.prompt = v.slice(0, 400); ui.store.set('create-prompt', S.prompt);
      $('[data-prompt]').textContent = `“${S.prompt}”`;
      s.close(); s.closed.then(() => { if (ctx.root.isConnected) makeAnother(); });
    });
  }, sig);

  /* ---------------------------------------------------------------- visibility: pause everything off-screen / hidden */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => {
      onScreen = es[0].isIntersecting;
      if (onScreen) { kick(); if (tabId() === 'video' && vv.dataset.wasPlaying) { delete vv.dataset.wasPlaying; vv.play().catch(() => {}); } }
      else if (!vv.paused) { vv.dataset.wasPlaying = '1'; vv.pause(); }
    }, { threshold: .05 });
    io.observe(stage); ctx.onCleanup(() => io.disconnect());
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!S.recording) { vv.pause(); ev.pause(); } } else kick(); }, sig);
  ctx.onCleanup(() => { vv.pause(); ev.pause(); vv.removeAttribute('src'); ev.removeAttribute('src'); try { vv.load(); ev.load(); } catch (e) {} });

  /* ---------------------------------------------------------------- first paint + the entrance (after the launch) */
  showPoster(); renderTrim(); renderInfo(); activate(S.tab);
  const preTimer = setTimeout(() => stage.classList.remove('is-pre'), 2600);
  ctx.onCleanup(() => clearTimeout(preTimer));
  if (reduce) stage.classList.remove('is-pre');
  ctx.launch.then(() => requestAnimationFrame(() => {
    if (ctx.signal.aborted) return;
    root.querySelector('.cr-title')?.classList.add('is-in');
    root.classList.add('is-live');
    setTimeout(() => { if (!ctx.signal.aborted && !S.making) sweep(); }, 260);
  }));
}
