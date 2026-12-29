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
    export { BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, Euler, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, Scene, TextureLoader, Vector3, WebGLRenderer } from 'three';
    export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
    export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';`, 'three.js r188, MIT License, https://threejs.org'),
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
