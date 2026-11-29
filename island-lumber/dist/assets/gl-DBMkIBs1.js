import{a as e,d as t,l as n,m as r,n as i,p as a,s as o,t as s}from"./main-BwIMJ-ud.js";var c=`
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
}`,l=`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,u=`#version 300 es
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
${c}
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
}`,d=`#version 300 es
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
}`,f=`#version 300 es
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
${c}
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
}`,p=32;function m(e,t,n){let r=(t,n)=>{let r=e.createShader(t);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(r)||`shader`);return r},i=e.createProgram();if(e.attachShader(i,r(e.VERTEX_SHADER,t)),e.attachShader(i,r(e.FRAGMENT_SHADER,n)),e.bindAttribLocation(i,0,`aPos`),e.linkProgram(i),!e.getProgramParameter(i,e.LINK_STATUS))throw Error(e.getProgramInfoLog(i)||`link`);let a=new Map;return{p:i,u:t=>(a.has(t)||a.set(t,e.getUniformLocation(i,t)),a.get(t))}}function h(e){let t=e.probe||s(e.forced);if(!t||t.gl.isContextLost())return null;let{canvas:n,gl:i}=t;n.className=`gl-canvas`,n.setAttribute(`aria-hidden`,`true`);let o,c;try{o=m(i,l,u),c=m(i,d,f)}catch(e){return console.warn(`[gl] shaders`,e),null}document.body.prepend(n);let h=e.touch?1.25:1.75,g=1,_=0,v=0,y=i.createVertexArray(),b=i.createVertexArray();i.bindVertexArray(b);let x=new Float32Array(132);for(let e=0;e<=p;e++)x.set([e/p,0,e/p,1],e*4);i.bindBuffer(i.ARRAY_BUFFER,i.createBuffer()),i.bufferData(i.ARRAY_BUFFER,x,i.STATIC_DRAW),i.enableVertexAttribArray(0),i.vertexAttribPointer(0,2,i.FLOAT,!1,0,0),i.bindVertexArray(null),i.enable(i.BLEND),i.blendFunc(i.ONE,i.ONE_MINUS_SRC_ALPHA);function S(){g=Math.min(window.devicePixelRatio||1,h),_=innerWidth,v=innerHeight,n.width=Math.round(_*g),n.height=Math.round(v*g),n.style.width=`${_}px`,n.style.height=`${v}px`,i.viewport(0,0,n.width,n.height);for(let e of E)j(e);F=!0}let C={on:!1,alpha:1,zoom:1.12,scroll:0,time:0,pith:[.68,.58],hoverRing:-1,ripples:Array.from({length:8},()=>[0,0,-10,0]),rippleIndex:0,speed:1};function w(e,t,n){let r=C.ripples[C.rippleIndex++%8];r[0]=e/_,r[1]=t/v,r[2]=n,r[3]=1,F=!0}function T(t){let r=C;i.useProgram(o.p),i.bindVertexArray(y),i.uniform2f(o.u(`uRes`),n.width,n.height),i.uniform1f(o.u(`uTime`),r.time),i.uniform2f(o.u(`uPith`),r.pith[0],r.pith[1]),i.uniform1f(o.u(`uZoom`),r.zoom),i.uniform1f(o.u(`uScroll`),r.scroll),i.uniform1f(o.u(`uVel`),Math.max(-30,Math.min(30,e.state().velocity))),i.uniform4fv(o.u(`uRipple`),r.ripples.flat()),i.uniform1f(o.u(`uNow`),t),i.uniform1f(o.u(`uHoverRing`),r.hoverRing),i.uniform1f(o.u(`uTimeOfDay`),e.state().timeOfDay),i.uniform1f(o.u(`uAlpha`),r.alpha),i.drawArrays(i.TRIANGLES,0,3)}let E=[],D=new IntersectionObserver(e=>{for(let t of e){let e=E.find(e=>e.frame===t.target);e&&(e.visible=t.isIntersecting,t.isIntersecting&&!e.revealed&&t.intersectionRatio>.12&&(e.revealed=!0,r.to(e,{reveal:1,duration:1.4,ease:`power2.out`,onUpdate:()=>{F=!0}})),F=!0)}},{rootMargin:`15% 15% 15% 15%`,threshold:[0,.12,.3]}),O=new ResizeObserver(()=>{for(let e of E)j(e);F=!0});function k(e){let t=Math.sin(e*12.9898+4.1414)*43758.5453,n=Math.sin(e*78.233+1.7)*12543.1;return[t-Math.floor(t),n-Math.floor(n)]}function A(t,n){let a=t.closest(`.frame`)||t.parentElement,o=(t.style.objectPosition||`50% 50%`).split(/\s+/).map(e=>parseFloat(e)/100),s={img:t,frame:a,tex:null,texW:1,texH:1,focal:[o[0]??.5,o[1]??.5],live:!!a.closest(`[data-gl-live]`),host:a.closest(`[data-gl-transform]`),doc:{x:0,y:0,w:0,h:0},visible:!1,revealed:!1,reveal:0,hover:0,seed:k(n+1)};E.push(s),D.observe(a),O.observe(a);let c=()=>{if(!t.naturalWidth)return;let e=i.createTexture();i.bindTexture(i.TEXTURE_2D,e),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),i.texImage2D(i.TEXTURE_2D,0,i.RGBA,i.RGBA,i.UNSIGNED_BYTE,t),i.generateMipmap(i.TEXTURE_2D),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR_MIPMAP_LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MAG_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE),s.tex=e,s.texW=t.naturalWidth,s.texH=t.naturalHeight,F=!0};t.complete&&t.naturalWidth?t.decode().then(c,c):t.addEventListener(`load`,()=>t.decode().then(c,c),{once:!0}),e.hover&&(a.addEventListener(`pointerenter`,()=>r.to(s,{hover:1,duration:.6,ease:`power2.out`,onUpdate:()=>{F=!0}})),a.addEventListener(`pointerleave`,()=>r.to(s,{hover:0,duration:.6,ease:`power2.out`,onUpdate:()=>{F=!0}}))),j(s)}function j(e){let t=e.frame.getBoundingClientRect(),n=window.scrollY,r=window.scrollX;e.doc={x:t.left+r+t.width/2,y:t.top+n+t.height/2,w:e.frame.offsetWidth,h:e.frame.offsetHeight}}function M(e,t){if(e.host){let t=e.frame.getBoundingClientRect(),n=Number(r.getProperty(e.host,`scale`))||1;return{cx:t.left+t.width/2,cy:t.top+t.height/2,w:e.frame.offsetWidth*n,h:e.frame.offsetHeight*n,rot:(Number(r.getProperty(e.host,`rotation`))||0)*Math.PI/180}}if(e.live){let t=e.frame.getBoundingClientRect();return{cx:t.left+t.width/2,cy:t.top+t.height/2,w:t.width,h:t.height,rot:0}}return{cx:e.doc.x-window.scrollX,cy:e.doc.y-t,w:e.doc.w,h:e.doc.h,rot:0}}let N={x:-9999,y:-9999};e.hover&&addEventListener(`pointermove`,e=>{N.x=e.clientX,N.y=e.clientY,E.some(e=>e.hover>0)&&(F=!0)},{passive:!0});function P(e,t,n,r){i.useProgram(c.p),i.bindVertexArray(b),i.uniform2f(c.u(`uRes`),_,v),i.uniform1f(c.u(`uTimeOfDay`),r),i.uniform1f(c.u(`uGrain`),t),i.uniform1f(c.u(`uDpr`),g),i.uniform2f(c.u(`uMouse`),N.x,N.y),i.uniform1i(c.u(`uTex`),0),i.activeTexture(i.TEXTURE0);for(let t of E){if(!t.visible||!t.tex||t.reveal<=.001)continue;let r=M(t,e);if(r.cy+r.h<-100||r.cy-r.h>v+100)continue;let a=Math.max(-1,Math.min(1,n/40))*.12*Math.min(r.h,640)*.45;i.bindTexture(i.TEXTURE_2D,t.tex),i.uniform4f(c.u(`uRect`),r.cx,r.cy,r.w,r.h),i.uniform1f(c.u(`uRot`),r.rot),i.uniform1f(c.u(`uBend`),a),i.uniform2f(c.u(`uTexSize`),t.texW,t.texH),i.uniform2f(c.u(`uFocal`),t.focal[0],t.focal[1]),i.uniform1f(c.u(`uHover`),t.hover),i.uniform1f(c.u(`uReveal`),t.reveal),i.uniform2f(c.u(`uSeed`),t.seed[0],t.seed[1]),i.drawArrays(i.TRIANGLE_STRIP,0,66)}}let F=!0,I=0,L=-1,R=!0,z=-1;function B(t){if(!R)return;let n=e.state(),r=Math.abs(n.velocity)>.02||n.y!==z;z=n.y;let a=E.some(e=>e.visible&&e.tex&&e.reveal>.001),o=Math.floor(t*24);!C.on&&!a?I!==-1&&(i.clearColor(0,0,0,0),i.clear(i.COLOR_BUFFER_BIT),I=-1):(F||r||E.some(e=>e.hover>.001&&e.visible)||o!==L)&&(L=o,F=!1,I=t,i.clearColor(0,0,0,0),i.clear(i.COLOR_BUFFER_BIT),C.on&&C.alpha>.001&&T(t),a&&P(n.y,o,n.velocity,n.timeOfDay))}n.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),V.onLost?.()}),addEventListener(`resize`,S),a.addEventListener(`refresh`,()=>{for(let e of E)j(e);F=!0}),S();let V={canvas:n,rings:C,addRipple:w,planes:E,add:A,frame:B,invalidate(){F=!0},size:()=>({W:_,H:v}),destroy(){R=!1,D.disconnect(),O.disconnect(),removeEventListener(`resize`,S),i.getExtension(`WEBGL_lose_context`)?.loseContext(),n.remove()}};return V}var g=null,_=e=>g?.frame(e);function v(a=null){if(g||!(n.full||n.touch))return g;try{g=h({touch:!!n.touch,hover:!!n.full,forced:!!n.forced,probe:a,state:()=>({y:e.y,velocity:e.velocity,timeOfDay:i.timeOfDay})})}catch(e){console.warn(`[gl]`,e),g=null}return g?(o(`img[data-gl]`).forEach((e,t)=>g.add(e,t)),t.classList.add(`gl-on`),r.ticker.add(_),g.onLost=()=>y(),g):(t.classList.add(`gl-failed`),null)}function y(){g&&(r.ticker.remove(_),g.destroy(),g=null,t.classList.remove(`gl-on`),t.classList.add(`gl-failed`))}var b=()=>g;export{b as getGL,v as startGL,y as stopGL};