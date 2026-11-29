// One shared full-screen WebGL2 canvas behind the DOM (3.3): the hero rings (3.2) and a textured
// plane for every <img data-gl>. Each DOM image keeps its box (opacity 0 while GL is on).
//
// Raw WebGL2 rather than three.js: three's renderer alone is 114 KB gzipped, which with GSAP's
// plugins would break the 160 KB budget before any site code; every effect here is a custom shader.
//
// Positions: a ResizeObserver/ScrollTrigger-refresh cache of each plane's page position, offset by
// the scroll value every frame (no layout reads in the loop). Planes inside moving containers
// (the yard track, the merch rail, the delivery frame) are marked live and read their box.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FULLSCREEN_VERT, RINGS_FRAG, PLANE_VERT, PLANE_FRAG } from './shaders.js';
import { probeGL } from './probe.js';

const SEG = 32;

function compile(gl, vsSrc, fsSrc) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fsSrc));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const cache = new Map();
  const u = (name) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
    return cache.get(name);
  };
  return { p, u };
}

/**
 * @param {{ touch: boolean, hover: boolean, forced: boolean, probe?: { canvas: HTMLCanvasElement, gl: WebGL2RenderingContext } | null,
 *   state: () => { y:number, velocity:number, timeOfDay:number } }} o
 */
export function createGL(o) {
  const ctx = o.probe || probeGL(o.forced);
  if (!ctx || ctx.gl.isContextLost()) return null;
  const { canvas, gl } = ctx;
  canvas.className = 'gl-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let rings;
  let plane;
  try {
    rings = compile(gl, FULLSCREEN_VERT, RINGS_FRAG);
    plane = compile(gl, PLANE_VERT, PLANE_FRAG);
  } catch (error) {
    console.warn('[gl] shaders', error);
    return null;
  }
  document.body.prepend(canvas);
  const dprCap = o.touch ? 1.25 : 1.75;
  let dpr = 1;
  let W = 0;
  let H = 0;
  const emptyVao = gl.createVertexArray();
  const stripVao = gl.createVertexArray();
  gl.bindVertexArray(stripVao);
  const verts = new Float32Array((SEG + 1) * 4);
  for (let i = 0; i <= SEG; i++) verts.set([i / SEG, 0, i / SEG, 1], i * 4);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);
    for (const pl of planes) measure(pl);
    dirty = true;
  }

  /* ------------------------------------------------------------ rings */
  const ringState = {
    on: false, alpha: 1, zoom: 1.12, scroll: 0, time: 0, pith: [0.68, 0.58], hoverRing: -1,
    ripples: Array.from({ length: 8 }, () => [0, 0, -10, 0]), rippleIndex: 0, speed: 1,
  };
  function addRipple(x, y, now) {
    const r = ringState.ripples[ringState.rippleIndex++ % 8];
    r[0] = x / W; r[1] = y / H; r[2] = now; r[3] = 1;
    dirty = true;
  }
  function drawRings(now) {
    const s = ringState;
    gl.useProgram(rings.p);
    gl.bindVertexArray(emptyVao);
    gl.uniform2f(rings.u('uRes'), canvas.width, canvas.height);
    gl.uniform1f(rings.u('uTime'), s.time);
    gl.uniform2f(rings.u('uPith'), s.pith[0], s.pith[1]);
    gl.uniform1f(rings.u('uZoom'), s.zoom);
    gl.uniform1f(rings.u('uScroll'), s.scroll);
    gl.uniform1f(rings.u('uVel'), Math.max(-30, Math.min(30, o.state().velocity)));
    gl.uniform4fv(rings.u('uRipple'), s.ripples.flat());
    gl.uniform1f(rings.u('uNow'), now);
    gl.uniform1f(rings.u('uHoverRing'), s.hoverRing);
    gl.uniform1f(rings.u('uTimeOfDay'), o.state().timeOfDay);
    gl.uniform1f(rings.u('uAlpha'), s.alpha);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ----------------------------------------------------------- planes */
  const planes = [];
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const pl = planes.find((p) => p.frame === e.target);
      if (!pl) continue;
      pl.visible = e.isIntersecting;
      if (e.isIntersecting && !pl.revealed && e.intersectionRatio > 0.12) {
        pl.revealed = true;
        gsap.to(pl, { reveal: 1, duration: 1.4, ease: 'power2.out', onUpdate: () => { dirty = true; } });
      }
      dirty = true;
    }
  }, { rootMargin: '15% 15% 15% 15%', threshold: [0, 0.12, 0.3] });
  const ro = new ResizeObserver(() => { for (const pl of planes) measure(pl); dirty = true; });

  function seedFor(i) { const a = Math.sin(i * 12.9898 + 4.1414) * 43758.5453; const b = Math.sin(i * 78.233 + 1.7) * 12543.1; return [a - Math.floor(a), b - Math.floor(b)]; }
  function add(img, i) {
    const frame = img.closest('.frame') || img.parentElement;
    const focal = (img.style.objectPosition || '50% 50%').split(/\s+/).map((v) => parseFloat(v) / 100);
    const pl = {
      img, frame, tex: null, texW: 1, texH: 1, focal: [focal[0] ?? 0.5, focal[1] ?? 0.5],
      live: Boolean(frame.closest('[data-gl-live]')), host: frame.closest('[data-gl-transform]'),
      doc: { x: 0, y: 0, w: 0, h: 0 }, visible: false, revealed: false, reveal: 0, hover: 0, seed: seedFor(i + 1),
    };
    planes.push(pl);
    io.observe(frame);
    ro.observe(frame);
    const upload = () => {
      if (!img.naturalWidth) return;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      pl.tex = tex;
      pl.texW = img.naturalWidth;
      pl.texH = img.naturalHeight;
      dirty = true;
    };
    if (img.complete && img.naturalWidth) img.decode().then(upload, upload);
    else img.addEventListener('load', () => img.decode().then(upload, upload), { once: true });
    if (o.hover) {
      frame.addEventListener('pointerenter', () => gsap.to(pl, { hover: 1, duration: 0.6, ease: 'power2.out', onUpdate: () => { dirty = true; } }));
      frame.addEventListener('pointerleave', () => gsap.to(pl, { hover: 0, duration: 0.6, ease: 'power2.out', onUpdate: () => { dirty = true; } }));
    }
    measure(pl);
  }
  function measure(pl) {
    const r = pl.frame.getBoundingClientRect();
    const sy = window.scrollY;
    const sx = window.scrollX;
    pl.doc = { x: r.left + sx + r.width / 2, y: r.top + sy + r.height / 2, w: pl.frame.offsetWidth, h: pl.frame.offsetHeight };
  }
  function rectOf(pl, scrollY) {
    if (pl.host) {
      const r = pl.frame.getBoundingClientRect();
      const scale = Number(gsap.getProperty(pl.host, 'scale')) || 1;
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: pl.frame.offsetWidth * scale, h: pl.frame.offsetHeight * scale, rot: (Number(gsap.getProperty(pl.host, 'rotation')) || 0) * Math.PI / 180 };
    }
    if (pl.live) {
      const r = pl.frame.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height, rot: 0 };
    }
    return { cx: pl.doc.x - window.scrollX, cy: pl.doc.y - scrollY, w: pl.doc.w, h: pl.doc.h, rot: 0 };
  }
  const mouse = { x: -9999, y: -9999 };
  if (o.hover) addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; if (planes.some((p) => p.hover > 0)) dirty = true; }, { passive: true });

  function drawPlanes(scrollY, grain, velocity, tod) {
    gl.useProgram(plane.p);
    gl.bindVertexArray(stripVao);
    gl.uniform2f(plane.u('uRes'), W, H);
    gl.uniform1f(plane.u('uTimeOfDay'), tod);
    gl.uniform1f(plane.u('uGrain'), grain);
    gl.uniform1f(plane.u('uDpr'), dpr);
    gl.uniform2f(plane.u('uMouse'), mouse.x, mouse.y);
    gl.uniform1i(plane.u('uTex'), 0);
    gl.activeTexture(gl.TEXTURE0);
    for (const pl of planes) {
      if (!pl.visible || !pl.tex || pl.reveal <= 0.001) continue;
      const r = rectOf(pl, scrollY);
      if (r.cy + r.h < -100 || r.cy - r.h > H + 100) continue;
      const bend = Math.max(-1, Math.min(1, velocity / 40)) * 0.12 * Math.min(r.h, 640) * 0.45;
      gl.bindTexture(gl.TEXTURE_2D, pl.tex);
      gl.uniform4f(plane.u('uRect'), r.cx, r.cy, r.w, r.h);
      gl.uniform1f(plane.u('uRot'), r.rot);
      gl.uniform1f(plane.u('uBend'), bend);
      gl.uniform2f(plane.u('uTexSize'), pl.texW, pl.texH);
      gl.uniform2f(plane.u('uFocal'), pl.focal[0], pl.focal[1]);
      gl.uniform1f(plane.u('uHover'), pl.hover);
      gl.uniform1f(plane.u('uReveal'), pl.reveal);
      gl.uniform2f(plane.u('uSeed'), pl.seed[0], pl.seed[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2);
    }
  }

  /* ------------------------------------------------------------- loop */
  let dirty = true;
  let lastDraw = 0;
  let lastGrain = -1;
  let running = true;
  let lastY = -1;
  function frame(time) {
    if (!running) return;
    const st = o.state();
    const moving = Math.abs(st.velocity) > 0.02 || st.y !== lastY;
    lastY = st.y;
    const anyPlane = planes.some((p) => p.visible && p.tex && p.reveal > 0.001);
    const grain = Math.floor(time * 24);
    // Nothing on screen changes: skip. Only the grain or the slow ring drift: 24 fps.
    if (!ringState.on && !anyPlane) {
      if (lastDraw !== -1) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); lastDraw = -1; }
      return;
    }
    const busy = dirty || moving || planes.some((p) => p.hover > 0.001 && p.visible);
    if (!busy && grain === lastGrain) return;
    lastGrain = grain;
    dirty = false;
    lastDraw = time;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (ringState.on && ringState.alpha > 0.001) drawRings(time);
    if (anyPlane) drawPlanes(st.y, grain, st.velocity, st.timeOfDay);
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); api.onLost?.(); });
  addEventListener('resize', resize);
  ScrollTrigger.addEventListener('refresh', () => { for (const pl of planes) measure(pl); dirty = true; });
  resize();

  const api = {
    canvas, rings: ringState, addRipple, planes,
    add,
    frame,
    invalidate() { dirty = true; },
    size: () => ({ W, H }),
    destroy() {
      running = false;
      io.disconnect();
      ro.disconnect();
      removeEventListener('resize', resize);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
  return api;
}
