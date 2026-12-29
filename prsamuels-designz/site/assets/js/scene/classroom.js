/* The live 3D classroom. createClassroom() resolves once it can draw.
   Tiers: 2 full (depth of field, reflections), 1 lighter, 0 lightest. */
import * as T from '../../vendor/three.js';
import { CAMERA, CHART, FLOAT, LINEUP, PROPS, clamp, ease, settle, track, wallLayout } from './journey.js';
import { makeProps, POSE } from './props.js';

const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const texture = (w, h, draw) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/* A rounded sheet made of a fine grid, so it can bend. `rim` adds the cut
   edge all the way round, `depth` thick. */
function sheet(w, h, r, { nx = 10, ny = 14, rim = 0 } = {}) {
  const rows = [], arc = 6, inner = h / 2 - r;
  for (let i = 0; i <= arc; i++) { const a = Math.PI / 2 * (i / arc); rows.push([-inner - r * Math.cos(a), w / 2 - r + r * Math.sin(a)]); }
  for (let i = 1; i < ny; i++) rows.push([-inner + 2 * inner * i / ny, w / 2]);
  for (let i = arc; i >= 0; i--) { const a = Math.PI / 2 * (i / arc); rows.push([inner + r * Math.cos(a), w / 2 - r + r * Math.sin(a)]); }
  const pos = [], nor = [], uv = [], ix = [], cols = nx + 1;
  for (const [y, hw] of rows) for (let i = 0; i <= nx; i++) { const x = hw * (2 * i / nx - 1); pos.push(x, y, 0); nor.push(0, 0, 1); uv.push(x / w + .5, y / h + .5); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nx; i++) { const a = j * cols + i; ix.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols); }
  if (rim) {
    const loop = [];
    for (let i = 0; i <= nx; i++) loop.push(i);
    for (let j = 1; j < rows.length; j++) loop.push(j * cols + nx);
    for (let i = nx - 1; i >= 0; i--) loop.push((rows.length - 1) * cols + i);
    for (let j = rows.length - 2; j > 0; j--) loop.push(j * cols);
    const base = pos.length / 3, n = loop.length;
    loop.forEach((v, k) => {
      const p = loop[(k + n - 1) % n], q = loop[(k + 1) % n], dx = pos[q * 3] - pos[p * 3], dy = pos[q * 3 + 1] - pos[p * 3 + 1], l = Math.hypot(dx, dy) || 1;
      for (const s of [1, -1]) { pos.push(pos[v * 3], pos[v * 3 + 1], s * rim / 2); nor.push(dy / l, -dx / l, .35 * s); uv.push(0, 0); }
    });
    for (let k = 0; k < n; k++) { const a = base + k * 2, b = base + ((k + 1) % n) * 2; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(ix);
  return g;
}

/* Lets a sheet curve in the graphics card: bend.x curls it left to right,
   bend.y top to bottom, bend.z lifts the lower corners off the wall. */
function flexible(mat, bend) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.bend = bend;
    sh.vertexShader = `uniform vec3 bend;\n${sh.vertexShader}`
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float low = max(0., .5 - uv.y) * 2.;
        objectNormal = normalize(objectNormal - vec3(bend.x * position.x + bend.z * low * position.x * 2., bend.y * position.y, 0.) * objectNormal.z);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float l2 = max(0., .5 - uv.y) * 2.; transformed.z += .5 * bend.x * position.x * position.x + .5 * bend.y * position.y * position.y + bend.z * l2 * position.x * position.x; }`);
  };
  mat.customProgramCacheKey = () => 'flex';
  return mat;
}

/* Flat plate with rounded corners and a fine bevel, face at z = depth. */
function plate(w, h, r, depth, bevel) {
  const s = new T.Shape(), x = w / 2 - bevel, y = h / 2 - bevel;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}
function face(w, h, r) {
  const s = new T.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new T.ShapeGeometry(s, 10), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  return g;
}

/* Critically damped spring: starts and stops softly, same at any frame rate. */
function damper(time) {
  let v = 0;
  return { reset() { v = 0; }, step(now, to, dt) {
    const w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = now - to, k = (v + w * d) * dt;
    v = (v - w * k) * e;
    return to + (d + k) * e;
  } };
}

export async function createClassroom({ canvas, phone, tier, previews, onProgress = () => {}, onSlow = () => {}, fixedTier = false, loop }) {
  const baked = phone; // phones use painted light and shadow instead of a shadow map
  const renderer = new T.WebGLRenderer({ canvas, antialias: tier < 2, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !baked;
  renderer.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene();
  scene.background = new T.Color('#CFE3EE');
  const camera = new T.PerspectiveCamera(phone ? 42 : 36, 1, .1, 60);
  scene.add(camera);

  /* ---------- Reflections: a soft room with a bank of bright windows ---------- */
  const env = new T.RoomEnvironment();
  const glow = (w, h, x, y, z, ry, power, color = '#FFF3DC') => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; env.add(m);
  };
  for (let i = 0; i < 4; i++) glow(1.1, 4.6, -4.4, 2.2, -4 + i * 2.6, Math.PI / 2, 9);
  glow(1.1, 5, 4.6, 2.4, 1.6, -Math.PI / 2, 6, '#E6F4FF');
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, .012).texture;
  scene.environmentIntensity = .3;
  pmrem.dispose();

  /* ---------- Textures ---------- */
  const { charts: slots, strips, width: wallWidth } = wallLayout(phone);
  const loader = new T.TextureLoader();
  let loaded = 0;
  const load = (url) => loader.loadAsync(url).then((t) => {
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    onProgress(++loaded / (slots.length + 1));
    return t;
  });
  const [globeMap, ...chartMaps] = await Promise.all([load('assets/hero/globe.webp'), ...slots.map((s) => load(previews(s.id)))]);

  /* ---------- Room ---------- */
  const room = new T.Group();
  scene.add(room);
  const matt = (color, extra) => new T.MeshStandardMaterial({ color, roughness: .86, envMapIntensity: .7, ...extra });
  const wallMap = texture(512, 512, (x, w, h) => {
    x.fillStyle = '#8CC6E6'; x.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '40,90,130'},${r() * .035})`; x.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 5); }
  });
  wallMap.wrapS = wallMap.wrapT = T.RepeatWrapping; wallMap.repeat.set(5, 3);
  // Painted plaster: soft trowel swells with a fine grain, lit as real relief.
  const plaster = texture(512, 512, (x, w, h) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
    const r = rng(31);
    for (const [cells, a] of [[7, .5], [19, .3], [61, .2], [170, .16]]) {
      const c = Object.assign(document.createElement('canvas'), { width: cells + 1, height: cells + 1 }), k = c.getContext('2d'), d = k.createImageData(cells + 1, cells + 1), v = [];
      for (let i = 0; i < cells * cells; i++) v.push(r() * 255);
      for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) { const o = (j * (cells + 1) + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = v[(j % cells) * cells + i % cells]; d.data[o + 3] = 255; }
      k.putImageData(d, 0, 0);
      const s = w / cells; x.globalAlpha = a; x.imageSmoothingQuality = 'high'; x.drawImage(c, -s / 2, -s / 2, w + s, h + s);
    }
  });
  plaster.colorSpace = ''; plaster.wrapS = plaster.wrapT = T.RepeatWrapping; plaster.repeat.set(5, 3);
  const wall = new T.Mesh(new T.PlaneGeometry(16, 7), matt('#fff', { map: wallMap, bumpMap: plaster, bumpScale: 1.5 }));
  wall.position.set(1.4, 3.5, 0);
  wall.receiveShadow = true;
  const skirt = new T.Mesh(new T.RoundedBoxGeometry(16, .2, .05, 3, .015), matt('#F6F1E4', { roughness: .5 }));
  skirt.position.set(1.4, .1, .025); skirt.receiveShadow = true;
  room.add(wall, skirt);

  const planks = texture(phone ? 1024 : 2048, phone ? 1024 : 2048, (x, W) => {
    const w = 1024, h = 1024, r = rng(21);
    x.scale(W / w, W / w); x.lineCap = 'round';
    for (let row = 0; row < 8; row++) {
      let px = -r() * 300;
      while (px < w) {
        const len = 360 + r() * 260, top = row * 128, base = 26 + r() * 6, light = 51 + r() * 9;
        x.save(); x.beginPath(); x.rect(px, top, len, 128); x.clip();
        x.fillStyle = `hsl(${base} 48% ${light}%)`; x.fillRect(px, top, len, 128);
        for (let i = 0; i < 6; i++) { const y = top + r() * 128, g = x.createLinearGradient(0, y - 24, 0, y + 24); g.addColorStop(0, 'transparent'); g.addColorStop(.5, `hsla(${base - 4} 52% ${light + (r() - .6) * 16}% / .38)`); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(px, y - 24, len, 48); }
        // Grain runs along the board and parts around a knot.
        const kx = px + len * (.2 + r() * .6), ky = top + 30 + r() * 68, knot = r() > .6 ? 5 + r() * 6 : 0, wave = (r() - .5) * 16, ph = r() * 6;
        for (let i = 0; i < 64; i++) {
          const y0 = top + i * 2 + r() * 2;
          x.strokeStyle = `hsla(${base - 6} 50% ${light - 14 - r() * 12}% / ${.05 + r() * r() * .32})`; x.lineWidth = .5 + r() * 1.1; x.beginPath();
          for (let q = px; q <= px + len + 12; q += 12) {
            const d = (q - kx) / 34, near = knot * 2.6 * Math.exp(-d * d) * Math.sign(y0 - ky || 1) * Math.exp(-Math.abs(y0 - ky) / 26);
            const y = y0 + wave * Math.sin(q / 210 + ph) * .5 + near; q === px ? x.moveTo(q, y) : x.lineTo(q, y);
          }
          x.stroke();
        }
        if (knot) for (let i = 4; i > 0; i--) { x.fillStyle = `hsla(${base - 8} 48% ${light - 30 + i * 5}% / .34)`; x.beginPath(); x.ellipse(kx, ky, knot * i * .34, knot * i * .24, 0, 0, 7); x.fill(); }
        x.restore();
        x.fillStyle = 'rgba(52,26,8,.5)'; x.fillRect(px, top, 2, 128); x.fillStyle = 'rgba(255,236,205,.2)'; x.fillRect(px + 2, top, 1.5, 128);
        px += len;
      }
      x.fillStyle = 'rgba(52,26,8,.5)'; x.fillRect(0, row * 128, w, 2); x.fillStyle = 'rgba(255,236,205,.2)'; x.fillRect(0, row * 128 + 2, w, 1.5);
    }
  });
  planks.wrapS = planks.wrapT = T.RepeatWrapping; planks.repeat.set(4, 4);
  const mirrored = tier === 2;
  const floor = new T.Mesh(new T.PlaneGeometry(16, 16), new T.MeshPhysicalMaterial({ map: planks, roughness: .5, clearcoat: .5, clearcoatRoughness: .4, envMapIntensity: .55, transparent: mirrored, opacity: mirrored ? .84 : 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(1.4, 0, 8); floor.receiveShadow = true;
  scene.add(floor);

  /* Left wall: piers, sill and header around tall louvre windows. These cast
     the real light pattern that falls across the floor and the chart wall. */
  const WX = -5.6, cream = matt('#F3EBD9'), white = matt('#FBF8EF', { roughness: .45 });
  const add = (w, h, d, x, y, z, m, cast = true) => { const b = new T.Mesh(new T.RoundedBoxGeometry(w, h, d, 2, .02), m); b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = true; room.add(b); return b; };
  const win = [1.7, 4.5, 7.3, 10.1], ww = 1.9, sill = .85, top = 3.75;
  add(.3, sill, 16, WX - .1, sill / 2, 8, cream);
  add(.3, 9, 18, WX - .1, top + 4.5, 7, cream);
  [0, ...win.map((z) => z + 1.4), 14.5].forEach((z, i) => add(.3, top - sill + .1, i === 0 ? 1.5 : .9, WX - .1, (top + sill) / 2, i === 0 ? 0 : z, cream));
  const slat = new T.RoundedBoxGeometry(.2, .018, ww, 2, .008), rows = 13;
  const louvres = new T.InstancedMesh(slat, white, win.length * rows);
  const m4 = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(0, 0, -.3)), one = new T.Vector3(1, 1, 1);
  win.forEach((z, i) => {
    for (let r = 0; r < rows; r++) louvres.setMatrixAt(i * rows + r, m4.compose(new T.Vector3(WX - .1, sill + .14 + r * (top - sill - .24) / (rows - 1), z), q, one));
    add(.36, .07, ww + .16, WX - .06, sill + .02, z, white);
    add(.12, top - sill, .06, WX - .05, (top + sill) / 2, z, white);
  });
  louvres.castShadow = true; room.add(louvres);
  const outside = new T.Mesh(new T.PlaneGeometry(22, 8), new T.MeshBasicMaterial({ toneMapped: true, map: texture(1024, 384, (x, w, h) => {
    const s = x.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#CFEBFA'); s.addColorStop(.5, '#FFF6DC'); s.addColorStop(1, '#DDE9B4');
    x.fillStyle = s; x.fillRect(0, 0, w, h);
    const r = rng(5); x.filter = 'blur(14px)';
    for (let i = 0; i < 70; i++) { x.fillStyle = `hsla(${78 + r() * 50} ${40 + r() * 25}% ${52 + r() * 24}% / .75)`; x.beginPath(); x.ellipse(r() * w, h * .62 + r() * h * .4, 30 + r() * 70, 20 + r() * 50, r() * 3, 0, 7); x.fill(); }
  }) }));
  outside.material.color.setScalar(2.4);
  outside.position.set(WX - 1.6, 2.4, 7); outside.rotation.y = Math.PI / 2; room.add(outside);

  /* Two desk edges, near the lens and out of focus. */
  const deskWood = new T.MeshPhysicalMaterial({ color: '#D79A5B', roughness: .4, clearcoat: .7, clearcoatRoughness: .2 });
  const steel = new T.MeshStandardMaterial({ color: '#7F8C99', metalness: .8, roughness: .35 });
  const desk = (x, z, ry) => {
    const d = new T.Group();
    const t = new T.Mesh(new T.RoundedBoxGeometry(1.5, .06, .75, 5, .028), deskWood); t.position.y = .72;
    d.add(t);
    for (const [lx, lz] of [[-.66, -.3], [.66, -.3], [-.66, .3], [.66, .3]]) { const l = new T.Mesh(new T.CylinderGeometry(.022, .022, .7, 16), steel); l.position.set(lx, .35, lz); d.add(l); }
    d.position.set(x, 0, z); d.rotation.y = ry;
    d.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    room.add(d);
  };
  if (!phone) { desk(2.5, 5.7, -.1); desk(-2.7, 6.1, .08); } // on phones the caption sits here

  /* ---------- Light ---------- */
  const POWER = baked ? 3.2 : 5.2, sun = new T.DirectionalLight('#FFD596', POWER);
  sun.castShadow = !baked;
  sun.shadow.mapSize.setScalar(tier === 2 ? 2048 : 1024);
  sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 32 });
  const sunHome = new T.Vector3(-9.5, 4.9, 7.6);
  sun.target.position.set(0, 1.4, 2.4);
  const fill = new T.DirectionalLight('#DCEEFF', .62); fill.position.set(5, 5, 9);
  scene.add(sun, sun.target, fill, new T.HemisphereLight('#E9F3FF', '#C98F5C', .72));

  /* ---------- Painted light and shade (cheap on every device) ---------- */
  const soft = (map, color, opacity, glow) => new T.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, ...(glow && { blending: T.AdditiveBlending }) });
  const decal = (w, h, mat, x, y, z, flat, order) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); if (flat) m.rotation.x = -Math.PI / 2; m.renderOrder = order; scene.add(m); return m; };
  const alpha = (w, h, draw) => { const t = texture(w, h, draw); t.wrapS = t.wrapT = 1001; return t; };
  // Ambient occlusion where wall, floor and corner meet
  const fade = alpha(4, 128, (x, w, h) => { const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(.6, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  decal(16, .95, soft(fade, '#24465F', .3), 1.4, .675, .004, false, 1);
  decal(16, 1.5, soft(fade, '#4A2410', .5), 1.4, .004, .8, true, 1).rotation.z = Math.PI;
  const corner = decal(7, 1.1, soft(fade, '#24465F', .26), WX + .6, 3.5, .005, false, 1); corner.rotation.z = -Math.PI / 2;
  // Sunlight through a louvred window, thrown across the wall and the floor
  const pane = alpha(256, 256, (x, w, h) => {
    x.filter = 'blur(5px)'; x.fillStyle = '#fff';
    for (let c = 0; c < 2; c++) for (let i = 0; i < 9; i++) { x.globalAlpha = .62 + .38 * Math.sin((i + .5) / 9 * Math.PI); x.fillRect(26 + c * 106, 24 + i * 23.5, 96, 16.5); }
  });
  const skew = (m, k) => { m.matrixAutoUpdate = false; m.userData.skew = k; return m; };
  const sunny = '#FFD48E', beams = [
    skew(decal(2.1, 2.5, soft(pane, sunny, baked ? .4 : .2, true), baked ? -1.1 : -3.6, 2.15, .0042, false, 1), -.34),
    skew(decal(2.1, 2.5, soft(pane, sunny, baked ? .34 : .3, true), baked ? 1.75 : 3.7, 1.95, .0042, false, 1), -.34),
    skew(decal(2, 2.6, soft(pane, sunny, baked ? .55 : .3, true), baked ? .1 : -.6, .008, baked ? 3.6 : 2.6, true, 3), .5),
    skew(decal(2, 2.6, soft(pane, sunny, baked ? .42 : .24, true), baked ? -1.2 : 2.6, .008, baked ? 6.4 : 4.6, true, 3), .5),
  ].map((m, i) => ({ m, home: m.position.clone(), power: m.material.opacity, i }));
  const lean = new T.Matrix4();
  const moveBeams = (time) => beams.forEach(({ m, home, power, i }) => {
    m.position.x = home.x + Math.sin(time * .045 + i * .4) * .22; if (!m.rotation.x) m.position.y = home.y + Math.sin(time * .037) * .07;
    m.material.opacity = power * (baked || tier === 2 ? 1 : .6) * (.86 + .14 * Math.sin(time * .19 + i * 1.3));
    m.updateMatrix(); m.matrix.multiply(lean.set(1, m.userData.skew, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); m.matrixWorldNeedsUpdate = true;
  });
  // One blurred card and one blurred disc make every soft shadow
  const cardShade = alpha(128, 192, (x) => { x.filter = 'blur(9px)'; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(20, 20, 88, 152, 6); x.fill(); });
  const discShade = alpha(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const shade = (w, h) => decal(w * 128 / 88, h * 192 / 152, soft(cardShade, '#17394F', .5), 0, 0, .0045, false, 1);
  /* A shadow slides away, spreads and fades as its owner leaves the wall. */
  const castOnWall = (m, x, y, z, show = 1) => {
    const far = Math.max(0, z);
    m.position.set(x + .03 + far * .34, y - .045 - far * .3, .0045 + m.id % 7 * .0002);
    m.scale.setScalar(1 + far * .35); m.material.opacity = .52 * show / (1 + far * 3.2); m.visible = m.material.opacity > .015;
  };

  /* Light shafts from each window, drawn as soft moving sheets. */
  const shaftMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, power: { value: 1 } },
    vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float time, power; varying vec2 u; varying vec3 w;
      void main(){ float edge = smoothstep(0.,.32,u.y) * smoothstep(1.,.68,u.y);
        float along = pow(1. - u.x, 1.5) * smoothstep(0.,.06,u.x);
        float drift = .72 + .28 * sin(w.z * 2.1 + time * .32 + w.y * 1.6) * sin(w.x * .8 - time * .21);
        gl_FragColor = vec4(vec3(1.,.86,.6) * edge * along * drift * power, 1.); }`,
  });
  const shafts = new T.Group();
  const reach = 7.2, dir = new T.Vector3().subVectors(sun.target.position, sunHome).normalize();
  win.forEach((z) => {
    for (let k = 0; k < (tier ? 3 : 1); k++) {
      const g = new T.PlaneGeometry(1, 1, 12, 1), pos = g.attributes.position;
      const zz = z + (tier ? (k - 1) * .5 : 0);
      for (let i = 0; i < pos.count; i++) {
        const s = pos.getX(i) + .5, v = pos.getY(i) + .5;
        pos.setXYZ(i, WX + .1 + dir.x * reach * s, sill + .1 + v * (top - sill - .2) + dir.y * reach * s, zz + dir.z * reach * s);
      }
      shafts.add(new T.Mesh(g, shaftMat));
    }
  });
  shaftMat.uniforms.power.value = baked ? .11 : tier === 2 ? .11 : .06;
  shafts.renderOrder = 5;
  scene.add(shafts);

  /* Dust drifting through the light. */
  const motes = phone ? 130 : tier === 2 ? 520 : 260, r = rng(99);
  const seeds = new Float32Array(motes * 4), at = new Float32Array(motes * 3);
  for (let i = 0; i < motes; i++) { at.set([-5.2 + r() * 9.4, .2 + r() * 4, .6 + r() * 9], i * 3); seeds.set([r(), r(), r(), r()], i * 4); }
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', new T.BufferAttribute(at, 3)); dustGeo.setAttribute('seed', new T.BufferAttribute(seeds, 4));
  const dustMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: { value: 0 }, size: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform float time, size; varying float a;
      void main(){ vec3 p = position; float t = time * (.05 + seed.w * .07);
        p.x += sin(t * 3. + seed.x * 40.) * .5; p.z += cos(t * 2.3 + seed.y * 40.) * .5;
        p.y = .1 + mod(p.y + time * (.012 + seed.z * .03), 4.2);
        vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
        gl_PointSize = size * (.010 + seed.x * .016) / max(.6, -v.z);
        float lit = smoothstep(3.6, -5., p.x); float near = smoothstep(.7, 2., -v.z);
        a = lit * near * (.35 + .65 * pow(.5 + .5 * sin(time * (.5 + seed.y) + seed.z * 50.), 2.)); }`,
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1.,.93,.76) * smoothstep(.5, .08, d) * a * .85, 1.); }',
  });
  const dust = new T.Points(dustGeo, dustMat);
  dust.frustumCulled = false; dust.renderOrder = 6;
  scene.add(dust);

  /* ---------- Laminated charts ---------- */
  const LIP = .013, film = sheet(CHART.w, CHART.h, .036, { rim: .008 }), print = sheet(CHART.w - LIP * 2, CHART.h - LIP * 2, .025);
  const vary = rng(77), depth = () => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  const charts = slots.map((slot, i) => {
    const g = new T.Group(), bend = { value: new T.Vector3() };
    const art = new T.Mesh(print, flexible(new T.MeshPhysicalMaterial({ map: chartMaps[i], envMap: scene.environment, roughness: .5, clearcoat: 1, clearcoatRoughness: .045 }), bend));
    // The clear plastic lip: see-through, but it catches the light.
    const rim = new T.Mesh(film, flexible(new T.MeshPhysicalMaterial({ color: '#F2FAFF', envMap: scene.environment, envMapIntensity: .9, roughness: .12, clearcoat: 1, clearcoatRoughness: .04, transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide }), bend));
    art.position.z = .0035; rim.renderOrder = 2;
    art.castShadow = art.receiveShadow = !baked;
    if (!baked) { art.customDepthMaterial = flexible(depth(), bend); art.customDepthMaterial.customProgramCacheKey = () => 'flex-depth'; }
    g.add(art, rim); g.rotation.order = 'YXZ';
    scene.add(g);
    const line = LINEUP.findIndex(([id]) => id === slot.id);
    return { ...slot, g, art, bend: bend.value, shadow: shade(CHART.w, CHART.h), i, line, wall: new T.Vector3(slot.x, slot.y, .014), wing: new T.Vector3(), float: new T.Vector3(), floatQ: new T.Quaternion(), row: new T.Vector3(), rowQ: new T.Quaternion(),
      phase: vary() * 40, pace: .72 + vary() * .56, curl: .1 + vary() * .1, way: vary() > .5 ? 1 : -1 };
  });

  /* Reflection in the polished floor: the same room, upside down below it. */
  let mirror;
  if (mirrored) {
    mirror = new T.Group(); mirror.scale.y = -1;
    const w = new T.Mesh(wall.geometry, new T.MeshBasicMaterial({ color: '#9CC3D8' })); w.position.copy(wall.position);
    mirror.add(w);
    charts.forEach((c) => { c.twin = new T.Mesh(print, new T.MeshBasicMaterial({ map: chartMaps[c.i], color: '#D8D8D8' })); c.twin.matrixAutoUpdate = false; mirror.add(c.twin); });
    scene.add(mirror);
  }

  const stripMat = new T.MeshPhysicalMaterial({ color: '#F4F8FA', roughness: .3, clearcoat: .6, clearcoatRoughness: .1, envMapIntensity: .8 });
  /* Header strips and the grade tags used in the line-up. */
  await Promise.all(['800 60px "Baloo 2"'].map((f) => document.fonts.load(f)));
  const strip = (text, w, h, color) => {
    const g = new T.Group();
    const px = 380;
    const tex = texture(Math.round(w * px), Math.round(h * px), (x, W, H) => {
      x.fillStyle = '#FFFDF4'; x.fillRect(0, 0, W, H);
      x.fillStyle = color; x.fillRect(0, H * .84, W, H * .16);
      x.fillStyle = '#2B2B3A'; x.textAlign = 'center'; x.textBaseline = 'middle';
      let s = H * .72; do { x.font = `800 ${s}px "Baloo 2"`; s -= 1; } while (x.measureText(text).width > W * .88);
      x.fillText(text, W / 2, H * .49);
    });
    const a = new T.Mesh(plate(w, h, .03, .01, .005), stripMat), b = new T.Mesh(face(w - .018, h - .018, .024), new T.MeshPhysicalMaterial({ map: tex, roughness: .6, clearcoat: .3, clearcoatRoughness: .3, envMapIntensity: .4 }));
    b.position.z = .0112; a.castShadow = true;
    g.add(a, b); scene.add(g);
    return g;
  };
  const headers = strips.map((s, i) => ({ ...s, shadow: shade(s.w, phone ? .19 : .23), g: strip(s.name, s.w, phone ? .19 : .23, ['#87B342', '#C8372D', '#3E8FC2'][i % 3]) }));
  const tags = LINEUP.map(([id, name], i) => ({ id, g: strip(name, phone ? .68 : .66, .155, ['#87B342', '#5EAD7D', '#3E9C9C', '#3E8FC2', '#7A4A9A', '#511B57', '#C8372D'][i]) }));

  /* ---------- Floating objects ---------- */
  const props = makeProps(globeMap);
  for (const [name, g] of Object.entries(props)) { g.traverse((o) => { o.castShadow = true; }); g.scale.setScalar(POSE[name].scale * (phone ? .8 : 1)); scene.add(g); }
  const under = Object.fromEntries(['globe', 'book'].map((n) => [n, decal(n === 'book' ? 1.7 : 1.15, n === 'book' ? 1 : .8, soft(discShade, '#3A1C0C', .4), 0, .012, 0, true, 2)]));
  const behind = Object.fromEntries(['globe', 'book', 'pencil'].map((n) => [n, decal(n === 'book' ? 1.5 : 1.2, n === 'pencil' ? .5 : 1.3, soft(discShade, '#17394F', .3), 0, 0, .006, false, 2)]));

  /* ---------- Lens ---------- */
  let composer, bokeh;
  function buildLens() {
    composer?.dispose(); composer = bokeh = null;
    if (tier < 2) return;
    composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
    composer.addPass(new T.RenderPass(scene, camera));
    bokeh = new T.BokehPass(scene, camera, { focus: 10, aperture: .0008, maxblur: .0042 });
    // Light shafts and dust have no real depth: leave them out of the focus map.
    const lens = bokeh.render.bind(bokeh);
    bokeh.render = (...a) => { shafts.visible = dust.visible = false; lens(...a); shafts.visible = dust.visible = true; };
    composer.addPass(bokeh);
    composer.addPass(new T.OutputPass());
  }

  /* ---------- Poses that depend on the frame shape ---------- */
  const mode = phone ? 'phone' : 'desk', probe = new T.PerspectiveCamera(camera.fov, 1, .1, 60);
  const path = track(CAMERA[mode], (k) => [...k[1], ...k[2], k[3]], true), eye = new Float64Array(7), look = new Float64Array(3);
  const lanes = Object.fromEntries(Object.entries(PROPS[mode]).map(([n, keys]) => [n, track(keys, (k) => k.slice(1))]));
  let W = 1, H = 1, back = 1;
  const placeCamera = (c, p) => {
    path(p, eye); look[0] = eye[3]; look[1] = eye[4]; look[2] = eye[5];
    // Step back on narrow frames so the wall always fits.
    c.position.set(eye[0], eye[1], eye[2] * back); c.lookAt(look[0], look[1], look[2]);
    c.updateMatrixWorld();
  };
  const v = new T.Vector3(), e = new T.Euler();
  const inFrame = (c, x, y, d, out) => {
    const hh = Math.tan(c.fov * Math.PI / 360) * d;
    return out.set(x * hh * c.aspect, y * hh, -d).applyMatrix4(c.matrixWorld);
  };
  function arrange() {
    probe.fov = camera.fov; probe.aspect = camera.aspect; probe.updateProjectionMatrix();
    placeCamera(probe, .52);
    charts.forEach((c) => {
      const [x, y, d, ry, rx, rz] = FLOAT[mode][c.i % FLOAT[mode].length];
      inFrame(probe, x, y, d, c.float); c.float.z = Math.max(.55, c.float.z); // never into the wall
      c.floatQ.copy(probe.quaternion).multiply(new T.Quaternion().setFromEuler(e.set(rx, ry, rz)));
    });
    placeCamera(probe, .74);
    // Charts not in the line-up wait in the wings.
    charts.filter((c) => c.line < 0).forEach((c, k) => { const s = k % 2 ? 1 : -1; c.wing.set(s * ((phone ? 2.6 : 5.1) + (k >> 1) * .5), 1 + (k % 3) * .9, .7 + (k % 4) * .4); });
    charts.filter((c) => c.line >= 0).forEach((c) => {
      const i = c.line;
      if (phone) {
        const top = i < 4, n = top ? 4 : 3, k = top ? i : i - 4;
        v.set((k - (n - 1) / 2) * .775, top ? 2.72 : 1.28, .15);
        c.rowQ.identity();
      } else {
        const k = i - 3;
        v.set(k * .815, 1.62, .9 + k * k * .035);
        c.rowQ.setFromEuler(e.set(0, -k * .07, 0));
      }
      c.row.copy(v);
    });
  }

  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    camera.aspect = W / H;
    const ideal = phone ? 390 / 844 : 1.6;
    back = clamp(ideal / camera.aspect, phone ? .93 : .86, 1.7);
    camera.updateProjectionMatrix();
    const ratio = Math.min(devicePixelRatio || 1, [phone ? 1.25 : 1, 1.5, 2][tier]);
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    composer?.setPixelRatio(ratio); composer?.setSize(W, H);
    dustMat.uniforms.size.value = H * ratio / Math.tan(camera.fov * Math.PI / 360) / 2 * 1.5;
    arrange();
  }

  /* ---------- One frame ---------- */
  const pos = new T.Vector3(), rot = new T.Quaternion(), extra = new T.Quaternion(), flat = new T.Quaternion();
  const drift = { x: 0, y: 0 }, pointer = { x: 0, y: 0 }, spot = new Float64Array(3);
  function draw(p, time, dt) {
    placeCamera(camera, p);
    drift.x += (pointer.x - drift.x) * Math.min(1, dt * 2.6); drift.y += (pointer.y - drift.y) * Math.min(1, dt * 2.6);
    // The camera breathes a little and leans toward the pointer.
    v.set(drift.x * .3 + Math.sin(time * .23) * .045, -drift.y * .16 + Math.sin(time * .31) * .028, 0).applyQuaternion(camera.quaternion);
    camera.position.add(v); camera.lookAt(look[0], look[1], look[2]); camera.updateMatrixWorld();

    sun.position.set(sunHome.x, sunHome.y + Math.sin(time * .11) * .28, sunHome.z + Math.sin(time * .083) * .7);
    sun.intensity = POWER + Math.sin(time * .27) * .3;
    moveBeams(time);
    shaftMat.uniforms.time.value = dustMat.uniforms.time.value = time;

    charts.forEach((c, n) => {
      const order = c.line >= 0 ? c.line : n % 7;
      const lift = settle((p - .372 - n * .0088) / .125);
      const line = settle((p - .6 - order * .006) / .095);
      const home = settle((p - .795 - order * .008) / .13);
      // Wall to floating, then into line, then home again.
      pos.copy(c.wall).lerp(c.float, lift);
      pos.y += Math.sin(lift * Math.PI) * .22; pos.z += Math.sin(lift * Math.PI) * .35;
      rot.copy(flat).slerp(c.floatQ, lift);
      if (line) { pos.lerp(c.line >= 0 ? c.row : c.wing, line); rot.slerp(c.rowQ, line); }
      if (home) { pos.lerp(c.wall, home); pos.z += Math.sin(home * Math.PI) * .4; rot.slerp(flat, home); }
      const air = clamp(lift * (1 - Math.max(line, home))), held = clamp(line * (1 - home)), hung = clamp(1 - air - held);
      const t = time * c.pace + c.phase;
      pos.y += (Math.sin(t * .8) * .045 * air) + Math.sin(t * .9) * .012 * held;
      pos.x += Math.sin(t * .53) * .03 * air;
      // Tilting is what makes the lamination catch the light.
      const swing = Math.sin((p - .5) * 26 + c.phase) * .16;
      extra.setFromEuler(e.set(
        Math.sin(t * .62) * .1 * air + Math.sin(t * .7) * .03 * held - (.004 + Math.sin(t * .85) * .007) * hung,
        (Math.sin(t * .5) * .24 + swing) * air + (Math.sin(time * .75 - c.line * .55) * .13) * held + Math.sin(t * .43) * .009 * hung,
        Math.sin(t * .47) * .035 * air + Math.sin(t * .67) * .0055 * hung));
      // Paper flexes with the move, breathes in the air, and rests slightly curled.
      const go = Math.sin(Math.PI * clamp(lift)) + Math.sin(Math.PI * clamp(line)) - Math.sin(Math.PI * clamp(home));
      c.bend.set(c.curl * hung + (Math.sin(t * .71) * .2 + .12) * air + .12 * held + go * .55 * c.way, .035 * hung + (Math.sin(t * .57 + 1) * .16) * air + .05 * held + go * .42, (.09 + c.curl * .3) * hung);
      c.art.material.envMapIntensity = .17 + .28 * (1 - hung);
      c.g.position.copy(pos); c.g.quaternion.copy(rot).multiply(extra);
      castOnWall(c.shadow, pos.x, pos.y, pos.z - .014);
      if (c.twin) { c.g.updateMatrix(); c.twin.matrix.copy(c.g.matrix); }
    });

    headers.forEach((h, i) => {
      const t = settle((p - .165 - i * .022) / .085);
      const leave = 1.9 * (ease((p - .37 - i * .012) / .07) - ease((p - .83 - i * .012) / .08));
      h.g.visible = t > 0;
      h.g.position.set(h.x - (1 - t) * 1.1, h.y + (1 - t) * .75 + leave, .03 + (1 - Math.min(1, t)) * .7);
      castOnWall(h.shadow, h.g.position.x, h.g.position.y, h.g.position.z - .03, clamp(t));
      h.g.rotation.set(Math.sin(time * .8 + i) * .006, (1 - t) * -.5, (1 - t) * .22 + Math.sin(time * .6 + i * 2) * .004);
    });
    tags.forEach((tag, i) => {
      const c = charts.find((x) => x.id === tag.id);
      const t = settle((p - .65 - i * .006) / .05) * (1 - ease((p - .8 - i * .004) / .03));
      tag.g.visible = t > .01;
      if (!tag.g.visible) return;
      tag.g.position.set(0, -CHART.h / 2 - .13 - (1 - t) * .25, .02).applyQuaternion(c.g.quaternion).add(c.g.position);
      tag.g.quaternion.copy(c.g.quaternion); tag.g.scale.setScalar(Math.max(.01, t));
    });

    for (const [name, g] of Object.entries(props)) {
      const { turn, spin } = (phone && POSE[`${name}Phone`]) || POSE[name], ph = name.length * 1.3;
      lanes[name](p, spot);
      if (phone && name === 'pencil' && camera.aspect > .6) spot[1] += .045 * ease((p - .85) / .07); // tablets hang the strips higher
      g.visible = Math.abs(spot[0]) < 1.5 && Math.abs(spot[1]) < 1.6;
      if (under[name]) under[name].visible = g.visible;
      if (behind[name]) behind[name].visible = g.visible;
      if (!g.visible) continue;
      inFrame(camera, spot[0], spot[1] + Math.sin(time * .55 + ph) * .028, spot[2] * Math.min(1, back), g.position);
      g.quaternion.copy(camera.quaternion).multiply(extra.setFromEuler(e.set(
        turn[0] + Math.sin(time * .4 + ph) * spin[0] + drift.y * .12, turn[1] + Math.sin(time * .33 + ph) * spin[1] + drift.x * .2 + p * .9 * spin[1], turn[2] + Math.sin(time * .47 + ph) * spin[2])));
      // Soft shadow on the floor behind it, and on the wall when it is close.
      const q = g.position;
      if (under[name]) { under[name].position.set(q.x + q.y * .3, .012, Math.max(.35, q.z - q.y * 1.1)); under[name].material.opacity = .5 / (1 + q.y * .75); under[name].scale.setScalar(1 + q.y * .25); }
      if (behind[name]) { behind[name].position.set(q.x + q.z * .3, q.y - q.z * .22, .006); behind[name].material.opacity = clamp(.42 - q.z * .13); behind[name].scale.setScalar(.8 + q.z * .22); if (name === 'pencil') behind[name].rotation.z = Math.PI / 2 + turn[2]; }
    }
    props.globe.userData.ball.rotation.y = -.35 + time * .11;
    props.book.userData.turn(time);

    if (bokeh) {
      // On the wall: focus where the camera looks. In the air: on the charts.
      const air = ease((p - .38) / .08) - ease((p - .82) / .08);
      const far = camera.position.distanceTo(v.set(look[0], look[1], look[2]));
      bokeh.uniforms.focus.value = far + (eye[6] - far) * air;
      bokeh.uniforms.aperture.value = .00025 + air * .0005;
      composer.render(dt);
    } else renderer.render(scene, camera);
  }

  /* ---------- Loop: runs while the scene can be seen, steps down if slow ---------- */
  const glide = damper(phone ? .2 : .26);
  let target = 0, now = 0, running = false, visible = true, on = false, last = 0, clock = 0, slow = 0, frames = 0;
  const tick = () => {
    const ms = performance.now(), gap = Math.min(1000, ms - last); last = ms;
    const dt = Math.min(.05, gap / 1000);
    clock += dt;
    now = clamp(glide.step(now, target, dt));
    draw(now, clock, dt);
    api.onFrame?.(now);
    // Count late frames in batches of 50 (skipping the first few): too many
    // and the picture steps down one level.
    if (!fixedTier && ++frames > 12) {
      slow += gap > 21 ? (gap > 80 ? 100 : 1) : 0;
      if (frames === 62) {
        const late = slow; frames = slow = 0;
        if (late % 100 + Math.floor(late / 100) > 20 && tier > 0) { tier--; buildLens(); resize(); } else if (late > 3000 && tier === 0) onSlow();
      }
    }
  };
  // One loop for the whole page: the scene draws from the same ticker that moves the scroll.
  const sync = () => {
    const go = running && visible && !document.hidden;
    if (go && !on) { last = performance.now(); frames = slow = 0; loop.add(tick); }
    if (!go && on) loop.remove(tick);
    on = go;
  };
  const watch = new IntersectionObserver(([x]) => { visible = x.isIntersecting; sync(); });
  const sized = new ResizeObserver(resize);
  document.addEventListener('visibilitychange', sync);

  const api = {
    onFrame: null, wallWidth,
    setProgress(p, jump) { target = clamp(p); if (jump) { now = target; glide.reset(); } },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    start() { running = true; sync(); },
    stop() { running = false; sync(); },
    still(p, time = 2.4) { now = target = p; draw(p, time, .016); },
    dispose() {
      api.stop(); watch.disconnect(); sized.disconnect(); document.removeEventListener('visibilitychange', sync);
      scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => { m?.map?.dispose(); m?.dispose(); }); });
      composer?.dispose(); renderer.dispose();
    },
  };
  buildLens(); resize();
  /* Send every texture and shader to the graphics card now, so nothing has to
     be prepared in the middle of a scroll. */
  scene.traverse((o) => { o.userData.shown = o.visible; o.visible = true; [o.material].flat().forEach((m) => { if (m?.map) renderer.initTexture(m.map); if (m?.bumpMap) renderer.initTexture(m.bumpMap); }); });
  if (renderer.getContext().getExtension('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
  scene.traverse((o) => { o.visible = o.userData.shown; });
  draw(.7, 0, .016); draw(0, 0, .016);
  watch.observe(canvas); sized.observe(canvas);
  return api;
}
