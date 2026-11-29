// Static end-grain image for MODE.lite and MODE.reduced (3.2): the live rings shader rendered once
// in headless Chrome, 2048 px on the long side, landscape (pith at 0.68, 0.58) and portrait
// (0.5, 0.70). scripts/grade.mjs then grades and encodes them like the photos. The PNGs are kept in
// media-source/rings/, so a build needs no browser; run this again only after changing the shader.
//   npm run rings
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FULLSCREEN_VERT, RINGS_FRAG } from '../src/js/gl/shaders.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'media-source/rings');
fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }

const VIEWS = [
  { key: 'rings-desktop', w: 2048, h: 1280, pith: [0.68, 0.58] },
  { key: 'rings-mobile', w: 1152, h: 2048, pith: [0.5, 0.7] },
];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setContent('<canvas id="c"></canvas>');
for (const v of VIEWS) {
  const data = await page.evaluate(({ v, vs, fs }) => {
    const c = document.getElementById('c');
    c.width = v.w;
    c.height = v.h;
    const gl = c.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
    if (!gl) throw new Error('no webgl2');
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    gl.useProgram(p);
    const u = (n) => gl.getUniformLocation(p, n);
    gl.viewport(0, 0, v.w, v.h);
    gl.uniform2f(u('uRes'), v.w, v.h);
    gl.uniform1f(u('uTime'), 12);
    gl.uniform2f(u('uPith'), v.pith[0], v.pith[1]);
    gl.uniform1f(u('uZoom'), 1);
    gl.uniform1f(u('uScroll'), 0);
    gl.uniform1f(u('uVel'), 0);
    gl.uniform4fv(u('uRipple'), new Float32Array(32));
    gl.uniform1f(u('uNow'), 0);
    gl.uniform1f(u('uHoverRing'), -1);
    gl.uniform1f(u('uTimeOfDay'), 0.5);
    gl.uniform1f(u('uAlpha'), 1);
    gl.bindVertexArray(gl.createVertexArray());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
    return c.toDataURL('image/png');
  }, { v, vs: FULLSCREEN_VERT, fs: RINGS_FRAG });
  fs.writeFileSync(path.join(OUT, `${v.key}.png`), Buffer.from(data.split(',')[1], 'base64'));
  console.log(`rings  ${v.key}.png  ${v.w}x${v.h}`);
}
await browser.close();
