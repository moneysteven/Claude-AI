/* The live hero: thick laminated charts floating in an arc in front of slow silk,
   with a few pearls and champagne rings. createGallery() resolves once it can
   draw. The tier only sets sharpness. */
import * as T from '../../vendor/three.js';
import { createSilk } from './silk.js';
import { BEATS, CAMERA, CHART, POSES, clamp, ease, track } from './journey.js';

const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* A thick, softly rounded board on a fine grid, so it can curve: front, back
   and a round edge. */
function board(w, h, r, depth, nx = 14, ny = 18) {
  const arc = 8, inner = h / 2 - r, rows = [], cols = nx + 1, z = depth / 2;
  for (let i = 0; i <= arc; i++) { const a = Math.PI / 2 * i / arc; rows.push([-inner - r * Math.cos(a), w / 2 - r + r * Math.sin(a)]); }
  for (let i = 1; i < ny; i++) rows.push([-inner + 2 * inner * i / ny, w / 2]);
  for (let i = arc; i >= 0; i--) { const a = Math.PI / 2 * i / arc; rows.push([inner + r * Math.cos(a), w / 2 - r + r * Math.sin(a)]); }
  const make = (pos, nor, uv, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); return g; };
  const face = (side) => {
    const pos = [], nor = [], uv = [], ix = [];
    for (const [y, hw] of rows) for (let i = 0; i <= nx; i++) { const x = hw * (2 * i / nx - 1); pos.push(x, y, z * side); nor.push(0, 0, side); uv.push(side * x / w + .5, y / h + .5); }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nx; i++) { const a = j * cols + i, q = [a, a + 1, a + cols, a + 1, a + cols + 1, a + cols]; ix.push(...(side > 0 ? q : q.reverse())); }
    return make(pos, nor, uv, ix);
  };
  // Edge: walk round the outline and give it a half-round profile.
  const line = [], pos = [], nor = [], uv = [], ix = [], bulge = 6;
  const corner = (cx, cy, from) => { for (let i = 0; i <= arc; i++) { const a = from + Math.PI / 2 * i / arc; line.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } };
  const side = (n) => { const [x, y, a, b] = line.at(-1); return (x2, y2) => { for (let i = 1; i < n; i++) line.push([x + (x2 - x) * i / n, y + (y2 - y) * i / n, a, b]); }; };
  const X = w / 2 - r, Y = h / 2 - r;
  corner(X, Y, 0); side(nx)(-X, h / 2); corner(-X, Y, Math.PI / 2); side(ny)(-w / 2, -Y); corner(-X, -Y, Math.PI); side(nx)(X, -h / 2); corner(X, -Y, Math.PI * 1.5); side(ny)(w / 2, Y); line.push(line[0]);
  for (const [x, y, a, b] of line) for (let k = 0; k <= bulge; k++) { const f = Math.PI * (k / bulge - .5), c = Math.cos(f), s = Math.sin(f); pos.push(x + a * c * z * .8, y + b * c * z * .8, z * s); nor.push(a * c, b * c, s); uv.push(0, 0); }
  for (let j = 0; j < line.length - 1; j++) for (let k = 0; k < bulge; k++) { const a = j * (bulge + 1) + k, b = a + bulge + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  return { front: face(1), back: face(-1), edge: make(pos, nor, uv, ix) };
}

/* Lets a board curve in the graphics card, left to right and top to bottom. */
function flexible(mat, bend) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.bend = bend;
    sh.vertexShader = `uniform vec2 bend;\n${sh.vertexShader}`
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(objectNormal - vec3(bend * position.xy, 0.) * objectNormal.z);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += .5 * dot(bend, position.xy * position.xy);');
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


/* A warm photo studio, seen only as reflections: soft boxes on a sand room. */
function studio(renderer) {
  const s = new T.Scene(), box = new T.PlaneGeometry(1, 1), bits = [];
  const add = (geo, color, power, x, y, z, w, h) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, w); m.lookAt(0, 0, 0); s.add(m); bits.push(m.material); };
  const room = new T.SphereGeometry(1, 24, 16);
  add(room, '#CDBDA6', .62, 0, 0, 0, 20, 20);
  add(box, '#FFF9EF', 7, -7, 6, 6, 5, 8); add(box, '#FFF4E2', 4, 8, 3, 4, 2, 9); add(box, '#FFFFFF', 3, 0, 9, -2, 10, 3); add(box, '#7A6248', .5, 0, -8, 2, 14, 8);
  const pm = new T.PMREMGenerator(renderer), map = pm.fromScene(s, .02).texture;
  pm.dispose(); box.dispose(); room.dispose(); bits.forEach((m) => m.dispose());
  return map;
}

/* space(): room taken by the words, measured from the page. */
export async function createGallery({ canvas, phone, tier, pictures, space, onProgress = () => {}, onSlow = () => {}, fixedTier = false, dark = false, loop, backdrop = false }) {
  const mode = phone ? 'phone' : 'desk', ids = pictures, middle = (ids.length - 1) / 2, pose = POSES[mode];
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace; // no film look: charts keep their true colours
  renderer.autoClear = false;
  const silk = createSilk(renderer); silk.dusk(dark);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 60);
  scene.add(camera);
  const gloss = studio(renderer);

  const loader = new T.TextureLoader();
  let loaded = 0;
  const maps = await Promise.all(ids.map((src) => loader.loadAsync(src).then((t) => {
    // A photo of another shape fills the board without being stretched.
    const fit = t.image.width / t.image.height / (CHART.w / CHART.h);
    if (fit > 1) { t.repeat.x = 1 / fit; t.offset.x = (1 - 1 / fit) / 2; } else { t.repeat.y = fit; t.offset.y = (1 - fit) / 2; }
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    onProgress(++loaded / ids.length);
    return t;
  })));
  const draw2d = (w, h, paint) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); paint(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

  /* The back of a chart: plain card with the brand name, so turning it is worthwhile. */
  await document.fonts.load('600 60px Caveat').catch(() => {});
  const reverse = draw2d(550, 850, (x, w, h) => {
    x.fillStyle = '#F1EADF'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#C8B08A'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(30, 30, w - 60, h - 60, 24); x.stroke();
    x.fillStyle = '#2F2A25'; x.textAlign = 'center'; x.font = '600 62px Caveat, cursive'; x.fillText('PRSamuels Designz', w / 2, h / 2 + 14);
  });

  /* ---------- Light travels with the camera, so the charts always look the same ---------- */
  const day = new T.DirectionalLight('#FFFFFF', 1.05); day.position.set(-3.5, 4.5, 4); day.target.position.set(0, 0, -6);
  camera.add(day, day.target, new T.HemisphereLight('#FFFFFF', '#FBF7F0', 1.95));

  /* ---------- Charts ---------- */
  const shape = board(CHART.w, CHART.h, CHART.r, CHART.depth);
  const shade = draw2d(256, 336, (x) => { x.filter = 'blur(24px)'; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(62, 62, 132, 212, 16); x.fill(); });
  const cast = new T.PlaneGeometry(CHART.w * 256 / 132, CHART.h * 336 / 212);
  const vary = rng(77);
  const charts = ids.map((id, i) => {
    const g = new T.Group(), body = new T.Group(), bend = { value: new T.Vector2(.1, .03) };
    const coat = { envMap: gloss, roughness: .62, clearcoat: .7, clearcoatRoughness: .3, envMapIntensity: .2 };
    const parts = [
      new T.Mesh(shape.front, flexible(new T.MeshPhysicalMaterial({ map: maps[i], ...coat }), bend)),
      new T.Mesh(shape.back, flexible(new T.MeshPhysicalMaterial({ map: reverse, ...coat }), bend)),
      new T.Mesh(shape.edge, flexible(new T.MeshPhysicalMaterial({ color: '#F2E9DB', ...coat, roughness: .35, envMapIntensity: .55 }), bend)),
    ];
    body.add(...parts); g.add(body);
    const shadow = new T.Mesh(cast, new T.MeshBasicMaterial({ map: shade, color: '#5C4630', transparent: true, opacity: .4, depthWrite: false }));
    shadow.position.set(.07, -.11, -.16); shadow.renderOrder = -1; g.add(shadow);
    camera.add(g);
    return { id, s: i - middle, g, body, parts, shadow, bend: bend.value, phase: vary() * 40, pace: .8 + vary() * .4, near: 0, held: 1 };
  });
  const focus = charts[middle];

  /* ---------- Pearls and champagne rings, few and far between ---------- */
  const ball = new T.SphereGeometry(1, 40, 28), hoop = new T.TorusGeometry(1, .017, 14, 110);
  const pearl = new T.MeshPhysicalMaterial({ color: '#EFE5D6', roughness: .22, clearcoat: 1, clearcoatRoughness: .12, sheen: .5, sheenColor: new T.Color('#F3DCC8'), envMap: gloss, envMapIntensity: .75 });
  const metal = new T.MeshStandardMaterial({ color: '#D9BE92', roughness: .2, metalness: 1, envMap: gloss, envMapIntensity: 1.25 });
  const DRIFT = innerWidth < 768
    ? [[ball, 1.32, -1.92, -12, .1], [hoop, -1.7, -2.6, -19, .8]]
    : phone
    ? [[ball, -1.2, -2.45, -11, .15], [ball, 1.5, -2.35, -12, .12], [ball, 1.75, .75, -17, .2], [ball, -1.5, -1.5, -20, .26], [hoop, 1.75, -1.2, -14, .6], [hoop, -1.7, -2.6, -19, .8]]
    : [[ball, -2.75, .62, -10.5, .15], [ball, 2.55, 1.0, -12.5, .22], [ball, 3.35, -1.72, -10, .12], [ball, -3.9, -2.3, -14, .3], [ball, 3.9, 1.9, -19, .24], [ball, -2.6, 1.5, -22, .34], [hoop, -4.35, -.5, -13, .78], [hoop, 4.9, .4, -15.5, 1.05], [hoop, -6.2, -2.2, -23, 1.2]];
  const drifts = DRIFT.map(([geo, x, y, z, r], i) => { const m = new T.Mesh(geo, geo === ball ? pearl : metal); m.position.set(x, y, z); m.scale.setScalar(r); scene.add(m); return { m, x, y, i, ring: geo === hoop }; });

  /* ---------- Fit every arrangement to this screen ---------- */
  let W = 1, H = 1, wide = 1, room = { arc: .42, ring: .3, rest: .62, foot: 0 };
  const half = Math.tan(camera.fov * Math.PI / 360);
  const place = (raw, side, out) => {
    const d = raw.d, u = 2 * half * d; // one frame height, at that distance
    out[0] = raw.x * wide * side * u; out[1] = raw.y * u; out[2] = -d; out[3] = raw.h * Math.min(1, wide * 1.06) * u / CHART.h;
    out[4] = (raw.turn || 0) * side; out[5] = raw.tip || 0; out[6] = -(raw.roll || 0) * side; out[7] = raw.show ?? 1;
    return out;
  };
  const slot = () => new Float64Array(8);
  charts.forEach((c) => { c.arc = slot(); c.ring = slot(); c.hall = slot(); c.rest = slot(); c.now = slot(); });
  function arrange() {
    room = space?.() || room;
    for (const c of charts) for (const k of ['arc', 'hall', 'rest']) place(pose[k](c.s, room), Math.sign(c.s) || 1, c[k]);
    if (!phone) charts.forEach((c) => { c.rest[0] = Math.abs(c.rest[0]) * Math.sign(c.s); });
  }
  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    camera.aspect = W / H; camera.updateProjectionMatrix();
    wide = clamp(camera.aspect / (phone ? 390 / 844 : 1.6), phone ? .82 : .74, phone ? 1.5 : 1.22);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][tier])); renderer.setSize(W, H, false);
    silk.size(camera.aspect, [200, 300, 420][tier]);
    arrange();
  }

  /* ---------- Turning the middle chart by hand ---------- */
  let spin = 0, spinSpeed = 0, held = null;
  const rest = damper(.55), ray = new T.Raycaster(), spot = new T.Vector2();
  const over = (e) => {
    const b = canvas.getBoundingClientRect();
    spot.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(spot, camera);
    return focus.g.visible && focus.now[7] > .5 && ray.intersectObjects([focus.parts[0], focus.parts[1]], false).length > 0;
  };
  const down = (e) => { if (e.button || !over(e)) return; held = { x: e.clientX, at: e.timeStamp }; spinSpeed = 0; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; };
  const move = (e) => {
    if (!held) { if (e.pointerType === 'mouse') canvas.style.cursor = over(e) ? 'grab' : ''; return; }
    const step = (e.clientX - held.x) / Math.max(180, H * .3) * 1.9;
    spin += step; spinSpeed = spinSpeed * .6 + step / Math.max(4, e.timeStamp - held.at) * 1000 * .4;
    held = { x: e.clientX, at: e.timeStamp };
  };
  const up = () => { held = null; canvas.style.cursor = ''; rest.reset(); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const turnBy = (dt) => {
    if (held) return;
    spin += spinSpeed * dt; spinSpeed *= Math.exp(-dt * 2.4);
    // As it slows, it settles facing forwards again.
    if (Math.abs(spinSpeed) < 2.2) spin = rest.step(spin, Math.round((spin + spinSpeed * .3) / (Math.PI * 2)) * Math.PI * 2, dt);
  };

  /* ---------- One frame ---------- */
  const path = track(CAMERA, (k) => [...k[1], ...k[2]]), eye = new Float64Array(6), tmp = slot();
  const drift = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };
  const between = ([a, b], p, late = 0) => ease((p - a - late) / (b - a - .05));
  let entered = 9;
  function draw(p, time, dt) {
    const follow = 1 - Math.exp(-dt * 2.2);
    drift.x += (pointer.x - drift.x) * follow; drift.y += (pointer.y - drift.y) * follow;
    path(p, eye);
    camera.position.set(eye[0] + drift.x * .22, eye[1] - drift.y * .14, eye[2]);
    camera.lookAt(eye[3], eye[4], eye[5]); camera.updateMatrixWorld();
    turnBy(dt);

    // Charts keep passing for as long as the second line is on screen.
    const pass = (ease((p - .16) / .42) - .5) * (phone ? 2.4 : 3);
    for (const c of charts) {
      const late = (c.s + middle) * .006, a = between(BEATS.ring, p, late), b = between(BEATS.hall, p, late), e = between(BEATS.rest, p, late), t = time * c.pace + c.phase, n = c.now;
      const s = c.s - pass;
      place(pose.ring(s, room), Math.sign(s) || 1, tmp);
      if (pose.ring.length) { tmp[0] = Math.abs(tmp[0]) * Math.sign(s); }
      for (let i = 0; i < 8; i++) { let v = c.arc[i] + (tmp[i] - c.arc[i]) * a; v += (c.hall[i] - v) * b; n[i] = v + (c.rest[i] - v) * e; }
      // Between arrangements the charts swing towards the camera and past it.
      const swing = Math.sin(Math.PI * a) * .8 + Math.sin(Math.PI * b) * 1.1 + Math.sin(Math.PI * e) * .7;
      n[2] += swing * (c === focus ? .35 : 1);
      // Opening: in from the distance, the middle one first.
      const inn = clamp((entered - Math.abs(c.s) * .13) / 1.9), come = 1 - (1 - inn) ** 4, away = 1 - come;
      const deep = 6.6 / -n[2]; // near charts answer the pointer more
      c.g.position.set(n[0] * (1 + away * .5) - drift.x * .075 * deep + Math.sin(t * .31) * .012, n[1] - away * 1.1 + drift.y * .05 * deep + Math.sin(t * .47) * .022, n[2] - away * 15);
      c.g.rotation.set(n[5] + Math.sin(t * .39) * .022 + drift.y * .05, n[4] + Math.sin(t * .33) * .045 + drift.x * .085 + away * 1.5 * (Math.sign(c.s) || .4), n[6] + Math.sin(t * .27) * .009);
      c.g.scale.setScalar(n[3]);
      c.body.rotation.y = c === focus ? spin : 0;
      c.bend.set(.1 + .1 * Math.min(1, swing), .03 + .04 * Math.min(1, swing));
      // The middle chart comes back fully solid while it is still clear of the others.
      const show = (e > 0 ? n[7] + (c.rest[7] - n[7]) * clamp(e * 5) : n[7]) * clamp(inn * 5);
      c.g.visible = show > .01;
      // Charts that fade together are drawn nearest first, so the ones behind never show through.
      for (const m of c.parts) { m.material.transparent = show < .995; m.material.opacity = show; m.renderOrder = show < .995 ? -n[2] : 0; }
      c.shadow.material.opacity = .42 * show * (c === focus ? .35 + .65 * Math.abs(Math.cos(spin)) : 1);
    }
    for (const o of drifts) {
      o.m.position.set(o.x + Math.sin(time * .13 + o.i * 2.1) * .14, o.y + Math.sin(time * .17 + o.i * 1.7) * .16, o.m.position.z);
      if (o.ring) o.m.rotation.set(1.05 + Math.sin(time * .1 + o.i) * .3, time * .07 + o.i, 0);
    }
    silk.cloth.time.value = time + 40; silk.cloth.scroll.value = p;
    silk.cloth.hand.value.set(drift.x, -drift.y);
    // The silk is calmest behind the words.
    const mid = between(BEATS.hall, p) * (1 - between(BEATS.rest, p)), last = between(BEATS.rest, p);
    silk.finish.calm.value.set(.77 - mid * .27 - last * .5, (phone ? .3 : .62) - mid * (phone ? 0 : .22), .2, .62);
    silk.finish.low.value = ease((p - .8) / .2);
    renderer.clear(); silk.draw();
    if (!backdrop) renderer.render(scene, camera);
  }

  /* ---------- Loop: runs while the scene can be seen, steps down if slow ---------- */
  const glide = damper(phone ? .26 : .36);
  let target = 0, now = 0, running = false, visible = true, on = false, last = 0, clock = 0, slow = 0, frames = 0;
  const tick = () => {
    const ms = performance.now(), gap = Math.min(1000, ms - last); last = ms;
    const dt = Math.min(.05, gap / 1000);
    clock += dt; entered += dt;
    now = clamp(glide.step(now, target, dt));
    draw(now, clock, dt);
    api.onFrame?.(now);
    // Count late frames in batches of 50 (skipping the first few): too many
    // and the picture steps down one level. If the lightest level still falls
    // under 24 frames a second, the still picture takes over.
    if (!fixedTier && ++frames > 12) {
      slow += gap > 21 ? (gap > 42 ? 100 : 1) : 0;
      if (frames === 62) {
        const late = slow; frames = slow = 0;
        if (late % 100 + Math.floor(late / 100) > 20 && tier > 0) { tier--; if (!tier) document.documentElement.classList.add('lite'); resize(); } else if (late > 2000 && tier === 0) onSlow();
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
    enter() { entered = 0; },
    turn() { spinSpeed = 7.4; },
    dusk(dark) { silk.dusk(dark); draw(now, clock, 0); },
    refit: arrange,
    stop() { running = false; sync(); },
    still(p, time = 2.4) { now = target = p; draw(p, time, .016); },
    dispose() {
      api.stop(); watch.disconnect(); sized.disconnect(); document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      silk.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => { m?.map?.dispose(); m?.dispose(); }); });
      gloss.dispose(); renderer.dispose();
    },
  };
  resize();
  /* Prepare every texture and shader now, so nothing is left for mid-scroll. */
  scene.traverse((o) => { if (o.material?.map) renderer.initTexture(o.material.map); });
  if (renderer.getContext().getExtension('KHR_parallel_shader_compile')) await Promise.all([renderer.compileAsync(scene, camera), ...silk.scenes.map((s) => renderer.compileAsync(s, silk.eye))]);
  draw(.55, 0, .016); draw(0, 0, .016);
  watch.observe(canvas); sized.observe(canvas);
  return api;
}
