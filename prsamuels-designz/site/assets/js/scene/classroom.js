/* The live 3D classroom: a quiet wall, a few laminated charts, soft daylight.
   createClassroom() resolves once it can draw. The tier only sets sharpness. */
import * as T from '../../vendor/three.js';
import { CAMERA, CHART, FLOAT, HANG, ROW, clamp, ease, track } from './journey.js';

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
  const mode = phone ? 'phone' : 'desk';
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace; // no film look: charts keep their true colours
  const scene = new T.Scene();
  scene.background = new T.Color('#E6DFD4');
  const camera = new T.PerspectiveCamera(30, 1, .1, 40);

  /* ---------- Reflections: a plain, softly lit room for the satin finish ---------- */
  const pmrem = new T.PMREMGenerator(renderer);
  const gloss = pmrem.fromScene(new T.RoomEnvironment(), .08).texture;
  pmrem.dispose();

  /* ---------- Textures ---------- */
  const slots = HANG[mode].map(([id, x, y, size]) => ({ id, x, y, size }));
  const loader = new T.TextureLoader();
  let loaded = 0;
  const load = (url) => loader.loadAsync(url).then((t) => {
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    onProgress(++loaded / slots.length);
    return t;
  });
  const maps = await Promise.all(slots.map((s) => load(previews(s.id))));

  /* ---------- Room: stone wall, ivory skirting, pale oak floor ---------- */
  const matt = (color, extra) => new T.MeshStandardMaterial({ color, roughness: .95, ...extra });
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
  plaster.colorSpace = ''; plaster.wrapS = plaster.wrapT = T.RepeatWrapping; plaster.repeat.set(6, 4);
  const wall = new T.Mesh(new T.PlaneGeometry(18, 8), matt('#E6DFD4', { bumpMap: plaster, bumpScale: .55 }));
  wall.position.set(0, 4, 0);
  const skirt = new T.Mesh(new T.RoundedBoxGeometry(18, .16, .03, 2, .006), matt('#EFE9DF'));
  skirt.position.set(0, .08, .015);
  const oak = texture(1024, 1024, (x, w, h) => {
    const r = rng(21);
    for (let row = 0; row < 6; row++) {
      const y = row * h / 6;
      for (let px = -r() * 500; px < w;) {
        const len = 480 + r() * 380, light = 82 + r() * 4;
        x.save(); x.beginPath(); x.rect(px, y, len, h / 6); x.clip();
        x.fillStyle = `hsl(35 42% ${light}%)`; x.fillRect(px, y, len, h / 6);
        for (let i = 0; i < 40; i++) { x.strokeStyle = `hsl(32 26% ${light - 9}% / ${.06 + r() * .16})`; x.lineWidth = .6 + r(); const g = y + r() * h / 6, b = (r() - .5) * 8; x.beginPath(); x.moveTo(px, g); x.quadraticCurveTo(px + len / 2, g + b, px + len, g); x.stroke(); }
        x.restore(); x.fillStyle = 'rgb(130 106 78 / .2)'; x.fillRect(px, y, 1.5, h / 6);
        px += len;
      }
      x.fillStyle = 'rgb(130 106 78 / .2)'; x.fillRect(0, y, w, 1.5);
    }
  });
  oak.wrapS = oak.wrapT = T.RepeatWrapping; oak.repeat.set(5, 3);
  const floor = new T.Mesh(new T.PlaneGeometry(18, 12), matt('#fff', { map: oak, roughness: .7 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 6);
  scene.add(wall, skirt, floor);

  /* ---------- Light: soft, diffused daylight from the left ---------- */
  const day = new T.DirectionalLight('#FFFDFA', .95); day.position.set(-4, 5.5, 7);
  scene.add(day, new T.HemisphereLight('#FFFFFF', '#F6F1EA', 2.15));

  /* ---------- Painted light and shade ---------- */
  const alpha = (w, h, draw) => { const t = texture(w, h, draw); t.wrapS = t.wrapT = 1001; return t; };
  const decal = (w, h, map, color, opacity, order = 1) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false })); m.renderOrder = order; scene.add(m); return m; };
  const disc = alpha(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgb(255 255 255 / ${(Math.cos(i / 10 * Math.PI) + 1) / 2})`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
  const daylight = decal(9, 7, disc, '#FFFDF8', .38); daylight.position.set(-2.4, 3.4, .002);
  const dusk = decal(9, 7, disc, '#B9AC9A', .15); dusk.position.set(5.2, .9, .003);
  const foot = alpha(4, 128, (x, w, h) => { const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgb(255 255 255 / 1)'); g.addColorStop(.3, 'rgb(255 255 255 / .4)'); g.addColorStop(1, 'rgb(255 255 255 / 0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  decal(18, .5, foot, '#6B5B49', .16).position.set(0, .41, .004);
  const under = decal(18, .8, foot, '#5E4E3C', .13); under.rotation.set(-Math.PI / 2, 0, Math.PI); under.position.set(0, .004, .43);
  // One blurred card, used twice per chart: close contact shade and a wide soft one
  const cardShade = (blur) => alpha(192, 270, (x) => { x.filter = `blur(${blur}px)`; x.fillStyle = '#fff'; x.fillRect(38, 38, 116, 194); });
  const near = cardShade(5), wide = cardShade(17);

  /* ---------- Laminated charts, satin rather than glossy ---------- */
  const LIP = .006, film = sheet(CHART.w, CHART.h, .012, { rim: .005 }), print = sheet(CHART.w - LIP * 2, CHART.h - LIP * 2, .008);
  const shadeW = CHART.w * 192 / 116, shadeH = CHART.h * 270 / 194;
  const vary = rng(77);
  const charts = slots.map((slot, i) => {
    const g = new T.Group(), bend = { value: new T.Vector3() };
    const art = new T.Mesh(print, flexible(new T.MeshPhysicalMaterial({ map: maps[i], envMap: gloss, envMapIntensity: .06, roughness: .8, clearcoat: .22, clearcoatRoughness: .42, transparent: true }), bend));
    const rim = new T.Mesh(film, flexible(new T.MeshStandardMaterial({ color: '#FFFFFF', roughness: .5, transparent: true, opacity: .4, depthWrite: false }), bend));
    art.position.z = .003; art.renderOrder = 3; rim.renderOrder = 2;
    g.add(art, rim); scene.add(g);
    return { ...slot, g, art, rim, bend: bend.value, touch: decal(shadeW, shadeH, near, '#4A3B2B', 0), soft: decal(shadeW, shadeH, wide, '#4A3B2B', 0),
      flies: !!FLOAT[mode][slot.id], order: ROW[mode].order.indexOf(slot.id),
      wall: new T.Vector3(slot.x, slot.y, .012), float: new T.Vector3(), floatQ: new T.Quaternion(), row: new T.Vector3(), phase: vary() * 40, pace: .8 + vary() * .4 };
  });

  /* ---------- Poses that depend on the frame shape ---------- */
  const probe = new T.PerspectiveCamera(30, 1, .1, 40);
  const path = track(CAMERA[mode], (k) => [...k[1], ...k[2]]), eye = new Float64Array(6);
  let W = 1, H = 1, back = 1;
  const placeCamera = (c, p) => {
    path(p, eye);
    c.position.set(eye[0], eye[1], eye[2] * back); // step back on narrow frames so the wall always fits
    c.lookAt(eye[3], eye[4], eye[5]); c.updateMatrixWorld();
  };
  const v = new T.Vector3(), e = new T.Euler();
  function arrange() {
    probe.aspect = camera.aspect; probe.updateProjectionMatrix();
    placeCamera(probe, .5);
    const half = Math.tan(probe.fov * Math.PI / 360), row = ROW[mode], n = row.order.length, step = CHART.w * row.size + row.gap;
    charts.forEach((c) => {
      const f = FLOAT[mode][c.id];
      if (f) {
        const d = f[2] * back;
        c.float.set(f[0] * half * d * probe.aspect, f[1] * half * d, -d).applyMatrix4(probe.matrixWorld);
        c.float.z = Math.max(.2, c.float.z); // always in front of the wall
        c.floatQ.copy(probe.quaternion).multiply(new T.Quaternion().setFromEuler(e.set(f[4], f[3], 0)));
      } else c.float.copy(c.wall);
      c.row.set((c.order - (n - 1) / 2) * step, row.y, row.z);
    });
  }
  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    camera.aspect = W / H; camera.updateProjectionMatrix();
    back = clamp((phone ? 390 / 844 : 1.6) / camera.aspect, phone ? .9 : .94, 1.7);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][tier])); renderer.setSize(W, H, false);
    arrange();
  }

  /* ---------- One frame ---------- */
  const pos = new T.Vector3(), rot = new T.Quaternion(), extra = new T.Quaternion(), flat = new T.Quaternion();
  const drift = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };
  function draw(p, time, dt) {
    placeCamera(camera, p);
    const follow = Math.min(1, dt * 1.6);
    drift.x += (pointer.x - drift.x) * follow; drift.y += (pointer.y - drift.y) * follow;
    camera.position.add(v.set(drift.x * .1 + Math.sin(time * .16) * .02, -drift.y * .05 + Math.sin(time * .21) * .012, 0));
    camera.lookAt(eye[3], eye[4], eye[5]); camera.updateMatrixWorld();
    daylight.position.x = -2.4 + Math.sin(time * .04) * .35;

    charts.forEach((c, i) => {
      const lift = ease((p - .36 - i * .012) / .14), line = ease((p - .6 - c.order * .008) / .12), home = ease((p - .79 - c.order * .006) / .13);
      const air = lift * (1 - line), held = line * (1 - home), hung = 1 - air - held, t = time * c.pace + c.phase;
      // Wall to floating, then one even row, then home again.
      pos.copy(c.wall).lerp(c.float, lift).lerp(c.row, line).lerp(c.wall, home);
      pos.z += Math.sin(home * Math.PI) * .18;
      pos.y += Math.sin(t * .5) * (c.flies ? .014 : 0) * air;
      rot.copy(flat).slerp(c.floatQ, lift).slerp(flat, line);
      extra.setFromEuler(e.set(Math.sin(t * .42) * .014 * air, Math.sin(t * .36) * .03 * air + Math.sin(t * .4) * .012 * held, 0));
      c.g.position.copy(pos); c.g.quaternion.copy(rot).multiply(extra);
      c.g.scale.setScalar(c.size + (ROW[mode].size - c.size) * held);
      // Charts that stay behind fade out, so the ones in the air have the wall to themselves.
      const show = c.flies ? 1 : 1 - ease(clamp(air * 2.4)); // gone early, back late
      c.g.visible = show > .004; c.art.material.opacity = show; c.rim.material.opacity = .4 * show;
      // Paper rests with a slight curl and flexes a little as it moves.
      c.bend.set(.05 + .1 * Math.sin(Math.PI * lift) + .06 * air, .02 + .05 * air, .035 * hung);
      const far = Math.max(0, pos.z), s = c.g.scale.x;
      c.touch.position.set(pos.x + .008 + far * .2, pos.y - .012 - far * .25, .005 + i * .0002); c.touch.scale.setScalar(s); c.touch.material.opacity = .34 * show / (1 + far * 14);
      c.soft.position.set(pos.x + .035 + far * .2, pos.y - .055 - far * .25, .0045 + i * .0002); c.soft.scale.setScalar(s * (1.03 + far * .22)); c.soft.material.opacity = .2 * show / (1 + far * .9);
      c.touch.visible = c.soft.visible = c.g.visible;
    });
    renderer.render(scene, camera);
  }

  /* ---------- Loop: runs while the scene can be seen, steps down if slow ---------- */
  const glide = damper(phone ? .26 : .36);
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
        if (late % 100 + Math.floor(late / 100) > 20 && tier > 0) { tier--; resize(); } else if (late > 3000 && tier === 0) onSlow();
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
    onFrame: null,
    setProgress(p, jump) { target = clamp(p); if (jump) { now = target; glide.reset(); } },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    start() { running = true; sync(); },
    stop() { running = false; sync(); },
    still(p, time = 2.4) { now = target = p; draw(p, time, .016); },
    dispose() {
      api.stop(); watch.disconnect(); sized.disconnect(); document.removeEventListener('visibilitychange', sync);
      scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => { m?.map?.dispose(); m?.dispose(); }); });
      gloss.dispose(); renderer.dispose();
    },
  };
  resize();
  /* Send every texture and shader to the graphics card now, so nothing has to
     be prepared in the middle of a scroll. */
  scene.traverse((o) => { o.userData.shown = o.visible; o.visible = true; [o.material].flat().forEach((m) => { if (m?.map) renderer.initTexture(m.map); if (m?.bumpMap) renderer.initTexture(m.bumpMap); }); });
  if (renderer.getContext().getExtension('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
  scene.traverse((o) => { o.visible = o.userData.shown; });
  draw(.7, 0, .016); draw(0, 0, .016);
  watch.observe(canvas); sized.observe(canvas);
  return api;
}
