/* Copies the free libraries into site/assets/vendor as small local modules.
   Run  npm install && npm run vendor  only when updating a library. */
import { build } from 'esbuild';
import { copyFileSync, writeFileSync } from 'node:fs';
const out = new URL('../site/assets/vendor/', import.meta.url).pathname;
const bundle = (name, contents, banner) => build({
  stdin: { contents, resolveDir: new URL('..', import.meta.url).pathname }, bundle: true, minify: true, format: 'esm',
  target: 'es2022', outfile: `${out}${name}.js`, legalComments: 'none', banner: { js: `/* ${banner} */` },
});
await Promise.all([
  bundle('three', `
    export { BufferAttribute, BufferGeometry, Camera, CanvasTexture, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Raycaster, SRGBColorSpace, Scene, ShaderMaterial, SphereGeometry, TextureLoader, TorusGeometry, Vector2, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer } from 'three';`, 'three.js r188, MIT License, https://threejs.org'),
  bundle('supabase', `export { createClient } from '@supabase/supabase-js';`, 'supabase-js 2, MIT License, https://github.com/supabase/supabase-js'),
  bundle('motion', `
    import { gsap } from 'gsap'; import { ScrollTrigger } from 'gsap/ScrollTrigger'; import Lenis from 'lenis';
    gsap.registerPlugin(ScrollTrigger); export { gsap, ScrollTrigger, Lenis };`, 'GSAP 3.15 (standard no charge license, https://gsap.com/standard-license) and Lenis 1.3 (MIT License)'),
]);
const nm = new URL('../node_modules/', import.meta.url), fonts = new URL('../site/assets/fonts/', import.meta.url);
for (const [from, to] of [
  ['fraunces/files/fraunces-latin-opsz-normal.woff2', 'fraunces-latin-opsz-normal.woff2'], ['fraunces/LICENSE', 'fraunces-LICENSE.txt'],
  ['hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', 'hanken-grotesk-latin-wght-normal.woff2'], ['hanken-grotesk/LICENSE', 'hanken-grotesk-LICENSE.txt'],
]) copyFileSync(new URL(`@fontsource-variable/${from}`, nm), new URL(to, fonts));
writeFileSync(`${out}README.txt`, 'Local copies of free libraries, built by tools/vendor.mjs. Do not edit.\n');
