/* =====================================================================================
   AURÉVIA HAIR GROWTH — 3D scenes (three.js r128)
   Hero satin + chrome wordmark + bottle, Club pearl ring, About pearls, Footer liquid chrome.
   Every scene pauses off-screen and when the tab is hidden. Reduced motion / no WebGL → still images.
   ===================================================================================== */
(function () {
  'use strict';
  const doc = document, root = doc.documentElement, $ = s => doc.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  const T = window.THREE, AB = window.AureviaBottle;
  function webglOK() { try { const c = doc.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
  const still = $('#heroStill');
  if (reduced || !T || !AB || !webglOK()) { root.classList.add('no-webgl'); if (still) still.hidden = false; return; }
  root.classList.add('webgl'); window.__ag3d = true;
  // While the intro video is starting, hold the heavy 3D setup so the video gets the device first.
  const gate = root.classList.contains('intro-on') ? new Promise(res => {
    let t = setTimeout(res, 7000);
    doc.addEventListener('ag:intro-playing', () => { clearTimeout(t); t = setTimeout(res, 900); }, { once: true });
    doc.addEventListener('ag:intro-done', () => { clearTimeout(t); res(); }, { once: true });
  }) : null;
  const whenReady = fn => (gate ? gate.then(fn) : fn());
  const DPR = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
  const C = hex => new T.Color(hex).convertSRGBToLinear();

  /* ---------------------------------------------------------------- shared loop with visibility */
  const scenes = [];
  let rafId = 0, lastT = performance.now();
  function loop(now) {
    rafId = 0; const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    let any = false; const hold = root.classList.contains('intro-on'); // during the intro: draw each scene once, then wait
    for (const s of scenes) if (s.active) { any = true; if (hold && s.drawn) continue; s.tick(now / 1000, dt); s.drawn = true; }
    if (any && !doc.hidden) rafId = requestAnimationFrame(loop);
  }
  const kick = () => { if (!rafId && !doc.hidden) { lastT = performance.now(); rafId = requestAnimationFrame(loop); } };
  function register(el, s) {
    s.active = false; scenes.push(s);
    new IntersectionObserver(es => es.forEach(en => { s.active = en.isIntersecting; if (s.active) kick(); }), { rootMargin: '120px 0px' }).observe(el);
  }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) kick(); });
  function renderer(canvas, opts) {
    const r = new T.WebGLRenderer(Object.assign({ canvas, antialias: !phone, alpha: true, powerPreference: 'high-performance' }, opts || {}));
    r.setPixelRatio(DPR); r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.physicallyCorrectLights = true;
    r.setClearColor(0, 0); return r;
  }
  function sizeTo(r, cam, el) {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    r.setSize(w, h, false); if (cam && cam.isPerspectiveCamera) { cam.aspect = w / h; cam.updateProjectionMatrix(); } return [w, h];
  }
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });
  window.addEventListener('deviceorientation', e => { if (e.gamma == null) return; pointer.x = Math.max(-1, Math.min(1, e.gamma / 30)); pointer.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); }, { passive: true });

  const pearlMat = (tint) => new T.MeshPhysicalMaterial({ color: C(tint), roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.1 });
  const goldMat = () => new T.MeshPhysicalMaterial({ color: C('#C8B08A'), metalness: 1, roughness: .2, clearcoat: .6, envMapIntensity: 1.3 });
  const fontP = fetch('assets/js/cinzel700.typeface.json').then(r => r.json()).then(j => new T.Font(j)).catch(() => null);
  const fontsReady = (doc.fonts && doc.fonts.load) ? Promise.all([doc.fonts.load('700 40px "Cinzel"'), doc.fonts.load('600 40px "Hanken Grotesk"'), doc.fonts.load('italic 40px "Bodoni Moda"')]).catch(() => {}) : Promise.resolve();

  /* ================================================================ HERO SATIN (background shader) */
  whenReady(function satin() {
    const canvas = $('#satin'); if (!canvas) return;
    const r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(DPR, 1.25));
    const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const u = { uT: { value: 0 }, uP: { value: new T.Vector2() }, uR: { value: new T.Vector2(1, 1) } };
    const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; varying vec2 vUv; uniform float uT; uniform vec2 uP; uniform vec2 uR;
      float h(vec2 p){ float t = uT*.08; vec2 q = p; q += .18*vec2(sin(p.y*2.1+t*1.3), cos(p.x*1.7-t));
        float f = sin(q.x*3.1 + q.y*1.4 + t*2.) * .55 + sin(q.x*1.3 - q.y*2.6 - t*1.4) * .35 + sin((q.x+q.y)*5.2 + t*1.7) * .1;
        float d = length(p - uP); f += .35*exp(-d*d*2.2)*sin(d*7. - uT*.9); return f; }
      void main(){ vec2 p = (vUv-.5)*vec2(uR.x/uR.y,1.)*2.2; float e = .004; float c = h(p);
        vec3 n = normalize(vec3(h(p-vec2(e,0.))-h(p+vec2(e,0.)), h(p-vec2(0.,e))-h(p+vec2(0.,e)), e*7.));
        vec3 L = normalize(vec3(-.45+uP.x*.25, .55+uP.y*.2, .8)); float dif = clamp(dot(n,L),0.,1.);
        vec3 H = normalize(L+vec3(0.,0.,1.)); float spec = pow(clamp(dot(n,H),0.,1.), 38.);
        vec3 ivory = vec3(.969,.949,.925), cream = vec3(.937,.902,.855), sand = vec3(.851,.784,.706), champ = vec3(.784,.69,.541);
        vec3 col = mix(sand, cream, smoothstep(.15,.85,dif)); col = mix(col, ivory, smoothstep(.75,1.,dif));
        col += champ*spec*.35 + vec3(1.)*spec*.18; col = mix(col, ivory, .18 + .12*vUv.y);
        gl_FragColor = vec4(col, 1.); }` });
    scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));
    const resize = () => { const [w, h] = sizeTo(r, null, canvas); u.uR.value.set(w, h); };
    resize(); window.addEventListener('resize', resize, { passive: true });
    register(canvas, { tick(t) { pointer.sx += (pointer.x - pointer.sx) * .04; pointer.sy += (pointer.y - pointer.sy) * .04;
      u.uT.value = t; u.uP.value.set(pointer.sx * 1.2, pointer.sy * .8); r.render(scene, cam); } });
  });

  /* ================================================================ HERO 3D (wordmark, bottle, ring text, pearls) */
  whenReady(function hero3d() {
    const canvas = $('#hero3d'), heroEl = $('#hero'), word = $('#hmWord'), chip = $('#dragChip'); if (!canvas) return;
    const r = renderer(canvas);
    const scene = new T.Scene(); scene.environment = AB.studioEnv(T, r);
    const cam = new T.PerspectiveCamera(30, 1, .1, 100); cam.position.set(0, 0, 20);
    scene.add(new T.HemisphereLight(0xfff6ea, 0x6e5646, .7));
    const key = new T.DirectionalLight(0xfff1e0, 2.2); key.position.set(-4, 6, 8); scene.add(key);
    const rim = new T.DirectionalLight(0xffffff, 1.3); rim.position.set(6, 2, -5); scene.add(rim);
    const sweep = { value: -3 };

    // bottle
    const productRig = new T.Group(); scene.add(productRig);
    const darkEnv = AB.studioEnv(T, r, { dark: true });
    const bottle = AB.createBottle(T, { lite: phone, labelUrl: phone ? 'assets/img/label-wrap-1024.jpg' : 'assets/img/label-wrap-2048.jpg', metalEnv: darkEnv }); const bh = bottle.userData.height; bottle.position.y = -bh / 2; bottle.rotation.x = .04;
    const spin = new T.Group(); spin.add(bottle); productRig.add(spin);
    // ring text + wordmark need the font
    let wordMesh = null, wordW = 1, ringGroup = null;
    const floaters = new T.Group(); scene.add(floaters);
    const pearls = [];
    const pearlSpecs = phone ? [[-3.6, 2.6, -2, .32], [3.4, -2.2, 1.2, .22], [2.6, 3.1, -3, .4], [-2.2, -3.2, 2, .18]]
      : [[-5.6, 2.8, -2, .34], [5.2, -2.6, 1.4, .24], [3.8, 3.4, -3.5, .46], [-3.4, -3.4, 2.4, .2], [6.8, 1.2, -1, .16], [-7.2, -1.4, -4, .5], [1.6, -4, 3, .14]];
    const sphere = new T.SphereGeometry(1, phone ? 24 : 40, phone ? 16 : 28);
    pearlSpecs.forEach((p, i) => { const m = new T.Mesh(sphere, pearlMat(i % 2 ? '#E9DCC8' : '#F8F1E6')); m.position.set(p[0], p[1], p[2]); m.scale.setScalar(p[3]); m.userData.base = m.position.clone(); m.userData.ph = i * 1.7; floaters.add(m); pearls.push(m); });
    const rings = [];
    [[-4.2, -1.6, -1.5, 1.1, .5], [4.6, 2.4, -2.6, .8, -.7]].forEach(s => { const m = new T.Mesh(new T.TorusGeometry(s[3], .022, 12, phone ? 64 : 120), goldMat()); m.position.set(s[0], s[1], s[2]); m.rotation.set(s[4], .3, 0); m.userData.base = m.position.clone(); floaters.add(m); rings.push(m); });
    // shimmer
    const N = phone ? 60 : 140, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 18; pos[i * 3 + 1] = (Math.random() - .5) * 11; pos[i * 3 + 2] = (Math.random() - .5) * 6; seed[i] = Math.random(); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3)); sg.setAttribute('seed', new T.BufferAttribute(seed, 1));
    const su = { uT: { value: 0 }, uS: { value: DPR } };
    const shimmer = new T.Points(sg, new T.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute float seed; uniform float uT; uniform float uS; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y + uT*(.12+seed*.2) + 5.5, 11.) - 5.5; p.x += sin(uT*.3+seed*20.)*.2; vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = (2.+seed*3.)*uS*(14./-mv.z); vA = .35+.65*abs(sin(uT*(.6+seed)+seed*30.)); }',
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d)*vA*.55; gl_FragColor = vec4(vec3(.86,.76,.58)*a, a); }' }));
    scene.add(shimmer);

    function chromeMat() {
      const m = new T.MeshPhysicalMaterial({ color: C('#C8B08A'), metalness: 1, roughness: .18, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.5, transparent: true, opacity: 0 });
      m.onBeforeCompile = sh => { sh.uniforms.uSweep = sweep;
        sh.fragmentShader = 'uniform float uSweep;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float sb = (-vViewPosition.x * .16 + vViewPosition.y * .07) - uSweep; totalEmissiveRadiance += vec3(1.,.93,.8) * exp(-sb*sb*22.) * .5;'); };
      return m;
    }
    const wordMat = chromeMat(); wordMat.envMap = darkEnv; wordMat.envMapIntensity = 1.35;
    fontP.then(font => {
      if (!font) { root.classList.remove('webgl'); return; }
      const g = new T.TextGeometry('AURÉVIA', { font, size: 1, height: .2, curveSegments: phone ? 5 : 10, bevelEnabled: true, bevelThickness: .05, bevelSize: .03, bevelSegments: phone ? 2 : 4 });
      g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-bb.min.x, -bb.min.y, -.13); wordW = bb.max.x - bb.min.x;
      wordMesh = new T.Mesh(g, wordMat); scene.add(wordMesh); wordMesh.userData.capH = bb.max.y - bb.min.y;
      // ring of small 3D caps around the product
      const text = 'AURÉVIA · HAIR GROWTH OIL · NOURISH · STRENGTHEN · GROW · ';
      ringGroup = new T.Group(); const rm = goldMat(); rm.roughness = .28; rm.transparent = true; rm.depthWrite = false;
      // letters on the back of the ring face away from the camera: fade them out so they don't read mirrored
      rm.onBeforeCompile = sh => {
        sh.vertexShader = 'varying float vFacing;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFacing = normalize((modelViewMatrix * vec4(0., 0., 1., 0.)).xyz).z;');
        sh.fragmentShader = 'varying float vFacing;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', ' gl_FragColor.a *= smoothstep(0.3, 0.75, vFacing);\n#include <tonemapping_fragment>'); };
      const R = 1.42, n = text.length; const cache = {};
      for (let i = 0; i < n; i++) { const ch = text[i]; if (ch === ' ') continue;
        if (!cache[ch]) { const lg = new T.TextGeometry(ch, { font, size: .17, height: .025, curveSegments: 3, bevelEnabled: false }); lg.computeBoundingBox(); lg.translate(-(lg.boundingBox.max.x + lg.boundingBox.min.x) / 2, -.085, 0); cache[ch] = lg; }
        const m = new T.Mesh(cache[ch], rm); const a = -i / n * Math.PI * 2; m.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); m.rotation.y = a; ringGroup.add(m); }
      ringGroup.rotation.x = .2; ringGroup.position.y = -bh / 2 + .1; productRig.add(ringGroup); // circles the base, clear of the label
      layout();
    });

    // layout follows the HTML wordmark box and the free space in the hero
    let vis = { w: 1, h: 1 }, W = 1, H = 1;
    function worldAt(px, py) { return [(px / W - .5) * vis.w, (.5 - py / H) * vis.h]; }
    // box of an element inside the hero, ignoring entrance transforms
    function box(el) { let x = 0, y = 0, n = el; while (n && n !== heroEl) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { left: x, top: y, width: el.offsetWidth, height: el.offsetHeight, bottom: y + el.offsetHeight }; }
    function layout() {
      [W, H] = sizeTo(r, cam, canvas);
      vis.h = 2 * cam.position.z * Math.tan(T.MathUtils.degToRad(cam.fov / 2)); vis.w = vis.h * cam.aspect;
      if (wordMesh) {
        const wr = box(word); const s = (wr.width / W * vis.w) / wordW;
        const [x, yMid] = worldAt(wr.left, wr.top + wr.height * .56);
        wordMesh.scale.set(s, s, s * 1.4); wordMesh.position.set(x, yMid - wordMesh.userData.capH * s / 2, 0);
        wordMesh.userData.baseY = wordMesh.position.y;
      }
      // product: centre of the hero on laptops; between the wordmark and the tagline on phones
      let cx = worldAt(W * .6, 0)[0], cy = .05, ph = vis.h * .56;
      if (W < 900) { const tail = box($('#hmTail')), bottom = box($('.hero-tag'));
        const top = tail.bottom + 8, bot = bottom.top - 8; const free = Math.max(120, bot - top - 44);
        ph = Math.min(free * .9, H * .42) / H * vis.h; cy = worldAt(0, top + free / 2)[1]; cx = 0; layout.chipMax = bot - 34;
      }
      const sc = ph / bh; productRig.position.set(cx, cy, 2); productRig.scale.setScalar(sc);
      // drag chip just under the bottle's base (projected, so perspective is included)
      if (chip) { cam.updateMatrixWorld(); const v = new T.Vector3(cx, cy - ph / 2, 2).project(cam); chip.style.top = Math.min(W < 900 && layout.chipMax ? layout.chipMax : H - 60, (1 - v.y) / 2 * H + 34) + 'px'; chip.style.left = ((v.x + 1) / 2 * W) + 'px'; }
      floaters.scale.setScalar(Math.min(1, vis.w / 18));
    }
    layout(); window.addEventListener('resize', layout, { passive: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(layout);
    // the pills can wrap later (e.g. when the video's Pause button appears): keep the bottle and chip clear of the tagline
    if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => layout()); ['.hero-pills', '.hero-bottom', '.hero-mark'].forEach(q => { const el = $(q); if (el) ro.observe(el); }); }

    // drag to spin (horizontal), with inertia; vertical swipes keep scrolling the page
    let vel = .25, dragging = false, lastX = 0, moved = false;
    canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; moved = false; if (chip && !chip.classList.contains('gone')) chip.classList.add('gone'); });
    window.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; if (Math.abs(dx) > 0) moved = true; spin.rotation.y += dx * .012; vel = dx * .7; }, { passive: true });
    const end = () => { dragging = false; }; window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);

    let t0 = null; const onEnter = () => { if (t0 == null) t0 = performance.now() / 1000; };
    const heroObs = new MutationObserver(() => { if (heroEl.classList.contains('go')) { onEnter(); heroObs.disconnect(); } }); heroObs.observe(heroEl, { attributes: true, attributeFilter: ['class'] });
    if (heroEl.classList.contains('go')) { onEnter(); heroObs.disconnect(); }
    let first = true;
    register(canvas, {
      tick(t, dt) {
        if (first) { first = false; canvas.classList.add('ready'); fontsReady.then(() => { /* label repaint after fonts */ }); setTimeout(() => window.__agEnter && window.__agEnter(), 250); }
        const e = t0 == null ? 0 : Math.min(1, (t - t0) / 1.1), ease = 1 - Math.pow(1 - e, 3);
        const e2 = t0 == null ? 0 : Math.min(1, Math.max(0, (t - t0 - .35) / 1.2)), ease2 = 1 - Math.pow(1 - e2, 3);
        if (wordMesh) { wordMat.opacity = ease; wordMesh.position.y = wordMesh.userData.baseY - (1 - ease) * .9; }
        // a band of light across the wordmark every ~6s
        sweep.value = ((t % 6) / 6) * 7 - 3.5;
        if (!dragging) { vel += (.25 - vel) * Math.min(1, dt * 1.6); spin.rotation.y += vel * dt * (vel === .25 ? 1 : 1.8); }
        productRig.scale.multiplyScalar(1); spin.scale.setScalar(.82 + .18 * ease2); spin.children[0].visible = e2 > 0;
        bottle.userData.materials.label.opacity = 1;
        if (ringGroup) { ringGroup.rotation.y -= dt * .22; ringGroup.visible = e2 > .2; }
        productRig.position.y += (Math.sin(t * .8) * .0015);
        pearls.forEach(p => { p.position.y = p.userData.base.y + Math.sin(t * .5 + p.userData.ph) * .25; p.position.x = p.userData.base.x + Math.cos(t * .3 + p.userData.ph) * .12; });
        rings.forEach((m, i) => { m.rotation.z += dt * (i ? -.12 : .1); m.rotation.y += dt * .05; });
        su.uT.value = t;
        // parallax with pointer and scroll
        const sy = Math.min(1, window.scrollY / innerHeight);
        cam.position.x += ((pointer.sx * .6) - cam.position.x) * .05; cam.position.y += ((pointer.sy * .35 - sy * .8) - cam.position.y) * .08; cam.lookAt(0, -sy * .6, 0);
        floaters.position.y = sy * 2.2;
        r.render(scene, cam);
      }
    });
  });

  /* ================================================================ CLUB pearl ring */
  whenReady(function club() {
    const canvas = $('#clubCanvas'), wrap = $('#clubScene'); if (!canvas) return;
    let built = false, r, scene, cam, grp;
    function build() {
      built = true; r = renderer(canvas); scene = new T.Scene(); scene.environment = AB.studioEnv(T, r);
      cam = new T.PerspectiveCamera(32, 1, .1, 100); cam.position.set(0, 0, 13);
      scene.add(new T.HemisphereLight(0xfff6ea, 0x6e5646, .8)); const k = new T.DirectionalLight(0xfff1e0, 2); k.position.set(-4, 5, 6); scene.add(k);
      grp = new T.Group(); scene.add(grp);
      const sph = new T.SphereGeometry(1, phone ? 24 : 36, phone ? 16 : 24), n = phone ? 18 : 26;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const m = new T.Mesh(sph, pearlMat(i % 3 === 0 ? '#E6D6BF' : '#F8F1E6')); m.position.set(Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0); m.scale.setScalar(.34 + (i % 2) * .06); grp.add(m); }
      const big = new T.Mesh(new T.SphereGeometry(1, 64, 48), pearlMat('#FBF6EE')); big.scale.setScalar(1.45); grp.add(big);
      const orbit = new T.Mesh(new T.TorusGeometry(4.3, .03, 12, 160), goldMat()); orbit.rotation.set(1.15, .4, 0); grp.add(orbit);
      grp.rotation.set(.5, -.35, .2);
      const rs = () => sizeTo(r, cam, canvas); rs(); window.addEventListener('resize', rs, { passive: true });
    }
    register(wrap, { tick(t, dt) { if (!built) build();
      grp.rotation.z += dt * .12; grp.rotation.x += ((.5 + pointer.sy * .25) - grp.rotation.x) * .04; grp.rotation.y += ((-.35 + pointer.sx * .35) - grp.rotation.y) * .04;
      r.render(scene, cam); } });
  });

  /* ================================================================ ABOUT floating pearls */
  whenReady(function about() {
    const canvas = $('#aboutCanvas'); if (!canvas) return;
    let built = false, r, scene, cam, items = [];
    function build() {
      built = true; r = renderer(canvas); scene = new T.Scene(); scene.environment = AB.studioEnv(T, r);
      cam = new T.PerspectiveCamera(30, 1, .1, 100); cam.position.set(0, 0, 14);
      scene.add(new T.HemisphereLight(0xfff6ea, 0x6e5646, .8)); const k = new T.DirectionalLight(0xfff1e0, 2); k.position.set(-4, 5, 6); scene.add(k);
      const sph = new T.SphereGeometry(1, 32, 24);
      [[-3.3, 2.6, 1, .38], [3.2, -3.4, 2, .3], [3.4, 2.9, -1, .2], [-3.1, -2.2, 3, .16], [2.8, .2, 3.4, .12]].forEach((p, i) => { const m = new T.Mesh(sph, pearlMat(i % 2 ? '#E9DCC8' : '#F8F1E6')); m.position.set(p[0], p[1], p[2]); m.scale.setScalar(p[3]); m.userData = { b: m.position.clone(), d: p[2], ph: i * 1.3 }; scene.add(m); items.push(m); });
      const ring = new T.Mesh(new T.TorusGeometry(1.1, .025, 12, 120), goldMat()); ring.position.set(-3.1, -3.6, 1.5); ring.rotation.set(1.1, .4, 0); ring.userData = { b: ring.position.clone(), d: 1.5, ph: 0, ring: true }; scene.add(ring); items.push(ring);
      const rs = () => sizeTo(r, cam, canvas); rs(); window.addEventListener('resize', rs, { passive: true });
    }
    register(canvas.parentElement, { tick(t, dt) { if (!built) build();
      const rect = canvas.getBoundingClientRect(), c = (rect.top + rect.height / 2 - innerHeight / 2) / innerHeight;
      items.forEach(m => { const u = m.userData; m.position.y = u.b.y + Math.sin(t * .6 + u.ph) * .2 - c * u.d * .6; m.position.x = u.b.x + pointer.sx * u.d * .12; if (u.ring) { m.rotation.z += dt * .15; } });
      r.render(scene, cam); } });
  });

  /* ================================================================ FOOTER liquid chrome wordmark */
  whenReady(function chrome() {
    const canvas = $('#chromeCanvas'), wrap = $('#chrome'); if (!canvas) return;
    let built = false, r, scene, cam, u, tex, blurTex;
    function textCanvases(w, h) {
      const s = 2, cw = Math.round(w * s), chh = Math.round(h * s);
      const c = doc.createElement('canvas'); c.width = cw; c.height = chh; const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, cw, chh); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      let fs = chh * 1.0; g.font = `700 ${fs}px "Cinzel", Georgia, serif`;
      const mw = g.measureText('AURÉVIA').width; if (mw > cw * .9) { fs *= cw * .9 / mw; g.font = `700 ${fs}px "Cinzel", Georgia, serif`; }
      const m = g.measureText('AURÉVIA'); const asc = m.actualBoundingBoxAscent || fs * .72; const y = chh / 2 + asc / 2;
      g.fillText('AURÉVIA', cw / 2, y);
      // blurred copy = height map for the bevel
      const b = doc.createElement('canvas'); b.width = cw; b.height = chh; const bg = b.getContext('2d');
      const id = g.getImageData(0, 0, cw, chh); const src = id.data, n = cw * chh; let a = new Float32Array(n), t = new Float32Array(n);
      for (let i = 0; i < n; i++) a[i] = src[i * 4] / 255;
      const rad = Math.max(3, Math.round(fs * .045));
      for (let pass = 0; pass < 3; pass++) {
        for (let yy = 0; yy < chh; yy++) { let acc = 0; const row = yy * cw; for (let x = -rad; x <= rad; x++) acc += a[row + Math.min(cw - 1, Math.max(0, x))];
          for (let x = 0; x < cw; x++) { t[row + x] = acc / (2 * rad + 1); acc += a[row + Math.min(cw - 1, x + rad + 1)] - a[row + Math.max(0, x - rad)]; } }
        for (let x = 0; x < cw; x++) { let acc = 0; for (let yy = -rad; yy <= rad; yy++) acc += t[Math.min(chh - 1, Math.max(0, yy)) * cw + x];
          for (let yy = 0; yy < chh; yy++) { a[yy * cw + x] = acc / (2 * rad + 1); acc += t[Math.min(chh - 1, yy + rad + 1) * cw + x] - t[Math.max(0, yy - rad) * cw + x]; } }
      }
      const out = bg.createImageData(cw, chh); for (let i = 0; i < n; i++) { const v = Math.round(a[i] * 255); out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255; }
      bg.putImageData(out, 0, 0);
      const tail = wrap.querySelector('.tail'); if (tail) { const right = (cw / 2 + m.width / 2) / s; tail.style.right = 'auto'; tail.style.left = Math.max(0, right - tail.offsetWidth) + 'px'; }
      return [c, b];
    }
    function build() {
      built = true; r = new T.WebGLRenderer({ canvas, antialias: false, alpha: true }); r.setPixelRatio(1); r.setClearColor(0, 0);
      scene = new T.Scene(); cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      u = { uT: { value: 0 }, uM: { value: null }, uB: { value: null }, uP: { value: new T.Vector2() }, uPx: { value: new T.Vector2(1, 1) } };
      const mat = new T.ShaderMaterial({ uniforms: u, transparent: true, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }',
        fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D uM; uniform sampler2D uB; uniform float uT; uniform vec2 uP; uniform vec2 uPx;
        float n2(vec2 p){ return sin(p.x)*sin(p.y); }
        void main(){ float m = texture2D(uM, vUv).r; if (m < .01) discard;
          vec2 e = uPx*2.; float hx = texture2D(uB, vUv+vec2(e.x,0.)).r - texture2D(uB, vUv-vec2(e.x,0.)).r; float hy = texture2D(uB, vUv+vec2(0.,e.y)).r - texture2D(uB, vUv-vec2(0.,e.y)).r;
          float t = uT*.35; vec2 w = vUv*vec2(6.,3.); float flow = n2(w + vec2(t, -t*.7)) + .5*n2(w*2.3 + vec2(-t*1.3, t)) ;
          vec3 N = normalize(vec3(-hx*7. + flow*.06, -hy*7. + flow*.04, 1.));
          vec3 R = reflect(vec3(0.,0.,-1.), N); R.xy += uP*.25;
          float b = R.y*2.4 + R.x*.9 + flow*.35 + t*.4;
          vec3 c1 = vec3(.98,.95,.9), c2 = vec3(.78,.69,.54), c3 = vec3(.23,.16,.12), c4 = vec3(.85,.78,.7);
          float f = fract(b*.5); vec3 col = f < .35 ? mix(c3, c2, f/.35) : f < .6 ? mix(c2, c1, (f-.35)/.25) : f < .8 ? mix(c1, c4, (f-.6)/.2) : mix(c4, c3, (f-.8)/.2);
          float rim = pow(1.-N.z, 2.); col += vec3(1.,.95,.85)*rim*.35;
          gl_FragColor = vec4(col*m, m); }` });
      scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));
      const rs = () => { const w = Math.max(1, wrap.clientWidth), h = Math.max(1, wrap.clientHeight); r.setSize(w, h, false);
        const [mc, bc] = textCanvases(w, h); if (tex) tex.dispose(); if (blurTex) blurTex.dispose();
        tex = new T.CanvasTexture(mc); blurTex = new T.CanvasTexture(bc); [tex, blurTex].forEach(x => { x.minFilter = T.LinearFilter; x.generateMipmaps = false; });
        u.uM.value = tex; u.uB.value = blurTex; u.uPx.value.set(1 / mc.width, 1 / mc.height); };
      fontsReady.then(rs); let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(rs, 200); }, { passive: true });
    }
    register(wrap, { tick(t) { if (!built) build(); if (!u.uM.value) return; u.uT.value = t; u.uP.value.set(pointer.sx, pointer.sy); r.render(scene, cam); } });
  });
})();
