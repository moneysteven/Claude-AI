// GLSL for the one shared canvas (3.2, 3.3). Also used by scripts/render-rings.mjs, so the static
// fallback image is the same picture as the live hero.

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
  return v;
}`;

/** Full-screen triangle, no buffers. */
export const FULLSCREEN_VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * Sixty-one rings (3.2). One ring for every year since 1965, from the pith to the farthest corner.
 * r = length((uv - pith) * aspect); warp = fbm(uv*2.2 + t*0.01, 4 oct) * 0.045 + 0.012*sin(7*angle);
 * ring = (r + warp) * 61 / maxR; latewood = smoothstep(.78,.93,f) * (1 - smoothstep(.93,1,f)).
 */
export const RINGS_FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPith;
uniform float uZoom;
uniform float uScroll;
uniform float uVel;
uniform vec4 uRipple[8];
uniform float uNow;
uniform float uHoverRing;
uniform float uTimeOfDay;
uniform float uAlpha;
out vec4 outColor;
${NOISE}
void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 uv = frag / uRes;
  vec2 aspect = vec2(uRes.x / uRes.y, 1.0);
  vec2 uvz = uPith + (uv - uPith) / uZoom;
  vec2 d = (uvz - uPith) * aspect;
  float r = length(d);
  float ang = atan(d.y, d.x);
  float maxR = max(max(length((vec2(0.0) - uPith) * aspect), length((vec2(1.0, 0.0) - uPith) * aspect)),
                   max(length((vec2(0.0, 1.0) - uPith) * aspect), length((vec2(1.0) - uPith) * aspect)));
  float warp = fbm(uvz * 2.2 + uTime * 0.01) * 0.045 + 0.012 * sin(ang * 7.0);
  float rip = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 R = uRipple[i];
    float t = uNow - R.z;
    if (R.w > 0.5 && t >= 0.0 && t < 1.2) {
      float dd = length((uv - R.xy) * aspect);
      rip += 0.006 * sin(30.0 * dd - 9.0 * t) * exp(-3.0 * t) * exp(-12.0 * dd);
    }
  }
  float rr = r + warp + rip + 0.002 * uVel * sin(r * 40.0);
  float ring = rr * 61.0 / maxR;
  float f = fract(ring);
  float latewood = smoothstep(0.78, 0.93, f) * (1.0 - smoothstep(0.93, 1.0, f));
  float early = fbm(uvz * vec2(3.0, 9.0) + 4.0);
  vec3 col = mix(vec3(0.937, 0.902, 0.824), vec3(0.902, 0.839, 0.722), early);   // #EFE6D2 -> #E6D6B8
  col = mix(col, vec3(0.788, 0.655, 0.486), latewood * 0.55);                       // latewood toward #C9A77C
  float ray = step(0.997, noise(vec2(ang * 180.0, 0.5)));                           // medullary rays
  col *= 1.0 - ray * 0.06;
  col *= 1.0 + (hash(floor(uvz * uRes * 0.75)) - 0.5) * 0.04;                       // fine grain, +-2 %
  if (uHoverRing >= 0.0 && floor(rr * 61.0 / maxR) == uHoverRing) col *= 1.06;     // ring under the pointer
  col = mix(col, vec3(0.184, 0.271, 0.216), smoothstep(0.3, 1.0, r / maxR) * uScroll); // toward --forest
  float warm = clamp((uTimeOfDay - 0.5) * 2.0, -1.0, 1.0);
  col.r *= 1.0 + 0.03 * warm;
  col.b *= 1.0 - 0.03 * warm;
  outColor = vec4(col * uAlpha, uAlpha);
}`;

/** Planes (3.3): a 32 x 1 strip so scroll velocity can flex the image like a thin board. */
export const PLANE_VERT = `#version 300 es
in vec2 aPos;
uniform vec2 uRes;
uniform vec4 uRect;
uniform float uRot;
uniform float uBend;
out vec2 vUv;
void main() {
  vUv = aPos;
  vec2 local = (aPos - 0.5) * uRect.zw;
  local.y += sin(aPos.x * 3.14159265) * uBend;
  float c = cos(uRot), s = sin(uRot);
  local = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
  vec2 clip = (uRect.xy + local) / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

export const PLANE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexSize;
uniform vec4 uRect;
uniform vec2 uFocal;
uniform vec2 uMouse;
uniform float uHover;
uniform float uReveal;
uniform vec2 uSeed;
uniform float uTimeOfDay;
uniform float uGrain;
uniform float uDpr;
in vec2 vUv;
out vec4 outColor;
${NOISE}
vec2 cover(vec2 uv) {
  float rp = uRect.z / uRect.w, ri = uTexSize.x / uTexSize.y;
  vec2 s = rp > ri ? vec2(1.0, ri / rp) : vec2(rp / ri, 1.0);
  return uv * s + (1.0 - s) * uFocal;
}
void main() {
  vec2 uv = vUv;
  vec2 aspect = vec2(uRect.z / uRect.w, 1.0);
  // Liquid lens: a radial ring (radius 0.22, strength 0.035) with 0.6 px chromatic offset.
  vec2 m = (uMouse - (uRect.xy - uRect.zw * 0.5)) / uRect.zw;
  vec2 dm = (uv - m) * aspect;
  float dist = length(dm);
  float lens = smoothstep(0.22, 0.0, dist);
  vec2 dir = dist > 1e-4 ? dm / dist : vec2(0.0);
  vec2 disp = dir * lens * (1.0 - lens) * 4.0 * 0.035 * uHover;
  vec2 tuv = cover(uv - disp / aspect);
  vec2 ca = dir * (0.6 * uDpr / uRect.zw) * uHover * step(0.001, lens);
  vec3 col = vec3(texture(uTex, tuv + ca).r, texture(uTex, tuv).g, texture(uTex, tuv - ca).b);
  // Same sun as the page (2.5).
  float warm = clamp((uTimeOfDay - 0.5) * 2.0, -1.0, 1.0);
  col.r *= 1.0 + 0.03 * warm;
  col.b *= 1.0 - 0.03 * warm;
  // Film grain: luminance noise, amplitude 0.035, new at 24 fps, overlay blend.
  float n = (hash(floor(gl_FragCoord.xy) + uGrain * 17.31) - 0.5) * 2.0 * 0.035;
  col += 2.0 * n * min(col, 1.0 - col);
  // Vignette: 0 at 55 % radius to 0.18 at the corners.
  float vr = length(uv - 0.5) / 0.70711;
  col *= 1.0 - smoothstep(0.55, 1.0, vr) * 0.18;
  // End-grain reveal: 12 rings growing from a seeded point.
  vec2 sd = (uv - uSeed) * aspect;
  float maxR = max(max(length((vec2(0.0) - uSeed) * aspect), length((vec2(1.0, 0.0) - uSeed) * aspect)),
                   max(length((vec2(0.0, 1.0) - uSeed) * aspect), length((vec2(1.0) - uSeed) * aspect)));
  float rings = length(sd) / maxR * 12.0 + (fbm(uv * 5.0 + uSeed * 9.0) - 0.5) * 0.9;
  float alpha = smoothstep(0.0, 0.55, uReveal * 13.2 - rings);
  outColor = vec4(col * alpha, alpha);
}`;
