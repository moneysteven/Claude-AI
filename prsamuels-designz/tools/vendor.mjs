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
    export { ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Euler, ExtrudeGeometry, Group, HalfFloatType, HemisphereLight, InstancedMesh, LatheGeometry, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, RGBADepthPacking, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Points, Quaternion, RepeatWrapping, SRGBColorSpace, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, TextureLoader, TorusGeometry, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer } from 'three';
    export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
    export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
    export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
    export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
    export { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
    export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';`, 'three.js r188, MIT License, https://threejs.org'),
  bundle('motion', `
    import { gsap } from 'gsap'; import { ScrollTrigger } from 'gsap/ScrollTrigger'; import Lenis from 'lenis';
    gsap.registerPlugin(ScrollTrigger); export { gsap, ScrollTrigger, Lenis };`, 'GSAP 3.15 (standard no charge license, https://gsap.com/standard-license) and Lenis 1.3 (MIT License)'),
]);
const nm = new URL('../node_modules/', import.meta.url), fonts = new URL('../site/assets/fonts/', import.meta.url);
for (const [from, to] of [
  ['@fontsource-variable/baloo-2/files/baloo-2-latin-wght-normal.woff2', 'baloo-2-latin-wght-normal.woff2'], ['@fontsource-variable/baloo-2/LICENSE', 'baloo-2-LICENSE.txt'],
  ['@fontsource/dm-mono/files/dm-mono-latin-500-normal.woff2', 'dm-mono-latin-500-normal.woff2'], ['@fontsource/dm-mono/LICENSE', 'dm-mono-LICENSE.txt'],
]) copyFileSync(new URL(from, nm), new URL(to, fonts));
writeFileSync(`${out}README.txt`, 'Local copies of free libraries, built by tools/vendor.mjs. Do not edit.\n');
