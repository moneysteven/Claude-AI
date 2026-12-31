/* The slow silk behind everything. Drawn small, because silk is soft, then
   stretched over the screen with a touch of grain so the shades stay smooth. */
import * as T from '../../vendor/three.js';

const quad = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1., 1.); }';

const cloth = `
precision highp float;
varying vec2 at; uniform float time, aspect, scroll; uniform vec2 hand;
float fold(vec2 p) {
  float t = time;
  p += .42 * vec2(sin(p.y * 1.5 + t * .11), cos(p.x * 1.2 - t * .09));
  p += .2 * vec2(sin(p.y * 2.9 - t * .08 + 1.3), sin(p.x * 2.4 + t * .1 + .4));
  float a = sin(p.x * 2.1 + p.y * 1.5 + 1.1 * sin(p.y * 1.1 + t * .05));
  float b = sin(p.x * 3.7 - p.y * 1.3 + 1.6 * sin(p.x * .8 - t * .06) + 2.);
  float c = sin(p.x * 1.2 + p.y * 4.6 + 1.4 * sin(p.x * 1.7 + .6));
  return .5 * (1. - a * a) + .3 * (1. - b * b) + .13 * c + .16 * sin(p.x * 1.1 - p.y * .8 + t * .04);
}
void main() {
  vec2 p = (at - .5) * vec2(aspect, 1.) * 1.75;
  p = mat2(.86, .5, -.5, .86) * p + vec2(.35, .1 - scroll * 1.15);
  vec2 h = mat2(.86, .5, -.5, .86) * (hand * vec2(aspect, 1.) * .875) + vec2(.35, .1 - scroll * 1.15);
  vec2 away = p - h; p -= away * .2 * exp(-dot(away, away) * 2.6);
  float e = .012, z = fold(p);
  vec3 n = normalize(vec3((z - fold(p + vec2(e, 0.))) / e, (z - fold(p + vec2(0., e))) / e, 1.5));
  float day = dot(n, normalize(vec3(-.5, .62, .75)));
  float shine = pow(max(0., dot(n, normalize(vec3(-.28, .4, .92)))), 26.);
  float back = pow(max(0., dot(n, normalize(vec3(.75, -.35, .62)))), 9.);
  vec3 ivory = vec3(.972, .953, .922), sand = vec3(.862, .806, .727), deep = vec3(.735, .655, .553), gold = vec3(.86, .765, .612), sage = vec3(.795, .815, .752);
  vec3 c = mix(deep, sand, smoothstep(-.35, .32, day));
  c = mix(c, ivory, smoothstep(.24, .98, day));
  c = mix(c, sage, .34 * smoothstep(.25, 1., sin(p.x * .9 + p.y * .7 + time * .03 + 2.2)) * smoothstep(.95, .2, day));
  c = mix(c, gold, .3 * back);
  c += vec3(1., .985, .95) * shine * .13;
  gl_FragColor = vec4(min(c, 1.), 1.);
}`;

const finish = `
precision highp float;
varying vec2 at; uniform sampler2D map; uniform float aspect, low; uniform vec3 paper, hush; uniform vec4 calm; uniform float night;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 c = texture2D(map, at).rgb;
  // After sunset: the same folds in warm charcoal, lit softly along the tops.
  float lit = smoothstep(.62, 1., dot(c, vec3(.3, .55, .15)));
  c = mix(c, mix(vec3(.105, .088, .074), vec3(.335, .29, .24), lit * lit) * mix(vec3(1.), c / max(c.r, .01), .5), night);
  vec2 q = (at - vec2(.5, calm.x)) * vec2(aspect, 1.) / vec2(calm.y, calm.z);
  c = mix(c, hush, calm.w * exp(-dot(q, q)));
  c = mix(c, paper, low * smoothstep(.2, 0., at.y));
  gl_FragColor = vec4(c + (grain(gl_FragCoord.xy) - .5) / 160., 1.);
}`;

export function createSilk(renderer) {
  const target = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const eye = new T.Camera(), shape = new T.PlaneGeometry(2, 2);
  const make = (fragmentShader, uniforms) => {
    const scene = new T.Scene(), mesh = new T.Mesh(shape, new T.ShaderMaterial({ vertexShader: quad, fragmentShader, uniforms, depthTest: false, depthWrite: false }));
    mesh.frustumCulled = false; scene.add(mesh);
    return { scene, u: uniforms, mesh };
  };
  const a = make(cloth, { time: { value: 0 }, aspect: { value: 1 }, scroll: { value: 0 }, hand: { value: new T.Vector2() } });
  const b = make(finish, { map: { value: target.texture }, aspect: { value: 1 }, low: { value: 0 }, paper: { value: new T.Vector3() }, hush: { value: new T.Vector3() }, night: { value: 0 }, calm: { value: new T.Vector4(.75, .6, .2, .5) } });
  const dusk = (dark) => { b.u.night.value = dark ? 1 : 0; b.u.paper.value.set(...(dark ? [.1333, .1137, .098] : [.9686, .9569, .9333])); b.u.hush.value.set(...(dark ? [.15, .128, .108] : [.965, .945, .912])); };
  dusk(false);
  return {
    dusk,
    cloth: a.u, finish: b.u, scenes: [a.scene, b.scene], eye,
    size(aspect, px) { target.setSize(Math.round(px * Math.max(1, aspect)), Math.round(px / Math.min(1, aspect))); a.u.aspect.value = b.u.aspect.value = aspect; },
    draw() { renderer.setRenderTarget(target); renderer.render(a.scene, eye); renderer.setRenderTarget(null); renderer.render(b.scene, eye); },
    dispose() { target.dispose(); shape.dispose(); a.mesh.material.dispose(); b.mesh.material.dispose(); },
  };
}
