/* The floating objects: pencil, ruler, globe and an open book. */
import * as T from '../../vendor/three.js';

const gloss = (color, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: 1, clearcoatRoughness: .08, ...extra });
const lathe = (points, mat, seg = 48) => new T.Mesh(new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), seg), mat);
const canvas = (w, h, draw) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

function pencil() {
  const g = new T.Group();
  const hex = new T.Shape();
  for (let i = 0; i < 6; i++) hex[i ? 'lineTo' : 'moveTo'](.058 * Math.cos(i * Math.PI / 3), .058 * Math.sin(i * Math.PI / 3));
  hex.closePath();
  const body = new T.Mesh(new T.ExtrudeGeometry(hex, { depth: .92, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 4 }), gloss('#F2B21B'));
  body.rotation.x = -Math.PI / 2;
  body.position.y = -.46;
  const wood = new T.Mesh(new T.ConeGeometry(.0625, .2, 48), new T.MeshStandardMaterial({ color: '#E9C79A', roughness: .7 }));
  wood.position.y = -.566; wood.rotation.x = Math.PI;
  const lead = new T.Mesh(new T.ConeGeometry(.0205, .066, 32), gloss('#2A2A33', { roughness: .4 }));
  lead.position.y = -.634; lead.rotation.x = Math.PI;
  const metal = lathe([[0, .468], [.064, .468], [.064, .49], [.058, .497], [.064, .504], [.058, .511], [.064, .518], [.064, .56], [0, .56]], new T.MeshStandardMaterial({ color: '#D9DDE2', metalness: 1, roughness: .22 }));
  const rubber = lathe([[0, .555], [.057, .555], [.057, .63], [.05, .652], [.034, .664], [0, .667]], gloss('#EE8E9C', { roughness: .6, clearcoat: .35 }));
  g.add(body, wood, lead, metal, rubber);
  return g;
}

function ruler() {
  const tex = canvas(1024, 160, (x, w, h) => {
    x.fillStyle = '#74C2A0'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#3B1140';
    x.font = '800 44px "Baloo 2"'; x.textAlign = 'center';
    for (let i = 0; i <= 150; i++) {
      const px = 32 + i * 6.4;
      x.fillRect(px - 1, 0, 2, i % 10 ? (i % 5 ? 26 : 38) : 54);
      if (i % 10 === 0) x.fillText(i / 10, px, 104);
    }
    x.font = '700 24px "Baloo 2"'; x.textAlign = 'left'; x.fillText('cm', 24, 142);
  });
  const g = new T.Group();
  const plate = new T.Mesh(new T.RoundedBoxGeometry(1.3, .2, .028, 5, .012), gloss('#74C2A0'));
  const face = new T.Mesh(new T.PlaneGeometry(1.27, .182), gloss('#fff', { map: tex }));
  face.position.z = .0147;
  const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -.0147;
  g.add(plate, face, back);
  return g;
}

function globe(map) {
  const g = new T.Group(), spin = new T.Group();
  const ball = new T.Mesh(new T.SphereGeometry(.36, 64, 48), gloss('#fff', { map, roughness: .42, clearcoatRoughness: .16 }));
  spin.add(ball);
  spin.rotation.z = -.41; // the real tilt of the Earth
  const brass = new T.MeshStandardMaterial({ color: '#D8A84E', metalness: 1, roughness: .2 });
  const arc = new T.Mesh(new T.TorusGeometry(.415, .014, 16, 80, Math.PI * 1.06), brass);
  arc.rotation.z = -Math.PI / 2 - .41 - .1;
  const pins = [1, -1].map((s) => { const m = new T.Mesh(new T.CylinderGeometry(.012, .012, .07, 16), brass); m.position.y = s * .385; return m; });
  spin.add(...pins);
  const stand = lathe([[0, -.6], [.2, -.6], [.205, -.585], [.19, -.565], [.07, -.545], [.03, -.52], [.024, -.41], [0, -.41]], new T.MeshPhysicalMaterial({ color: '#8A4C93', metalness: .92, roughness: .24, clearcoat: .6, clearcoatRoughness: .1 }));
  g.add(spin, arc, stand);
  g.userData.ball = ball;
  return g;
}

function page(seed) {
  return canvas(420, 560, (x, w, h) => {
    x.fillStyle = '#FFFAEC'; x.fillRect(0, 0, w, h);
    // Paper fibres, and shade falling into the fold
    let r = seed * 7919 + 1;
    const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '150,120,80'},${rnd() * .13})`; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 9, 1); }
    x.fillStyle = ['#C8372D', '#3E8FC2', '#5EAD7D', '#511B57'][seed % 4];
    x.fillRect(46, 50, 210, 24);
    x.fillStyle = '#B9BAC0';
    for (let i = 0; i < 7; i++) x.fillRect(46, 108 + i * 28, 328 - ((i * 53 + seed * 31) % 90), 9);
    x.fillStyle = ['#FCE0A0', '#CDE8F6', '#D4EFE8', '#F6D6DE'][seed % 4];
    x.beginPath(); x.roundRect(46, 330, 328, 180, 18); x.fill();
    x.fillStyle = ['#5EAD7D', '#F2B21B', '#C8372D', '#3E8FC2'][seed % 4];
    if (seed % 3 === 0) { x.beginPath(); x.arc(140, 420, 50, 0, 7); x.fill(); x.fillRect(230, 372, 96, 96); }
    else if (seed % 3 === 1) { x.beginPath(); x.moveTo(140, 366); x.lineTo(200, 470); x.lineTo(80, 470); x.fill(); x.beginPath(); x.arc(280, 420, 48, 0, 7); x.fill(); }
    else for (let i = 0; i < 4; i++) x.fillRect(84 + i * 66, 470 - (i + 1) * 24, 44, (i + 1) * 24);
  });
}

/* Pages are flat strips bent along a curve; two of them keep turning. */
const PW = .42, PH = .56, SEG = 24;
function bend(geo, turn, lift) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = (i % (SEG + 1)) / SEG, v = Math.floor(i / (SEG + 1)) ? -1 : 1;
    const curl = Math.sin(turn * Math.PI) * .75;
    const a = Math.PI * turn + curl * (u - .5) * -1;
    // Walk along the page a little at a time so its length never changes.
    let x = 0, z = 0;
    for (let k = 0; k < 6; k++) { const ang = Math.PI * turn - curl * ((k + .5) / 6 * u - .5); x += Math.cos(ang) * u * PW / 6; z += Math.sin(ang) * u * PW / 6; }
    const belly = Math.sin(Math.min(1, u * 1.25) * Math.PI) * .032 * (1 - Math.sin(turn * Math.PI));
    pos.setXYZ(i, x, v * PH / 2, Math.max(z, 0) + belly + lift + a * 0);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}
function book() {
  const g = new T.Group();
  const cover = gloss('#C8372D', { roughness: .4 });
  for (const s of [1, -1]) {
    const c = new T.Mesh(new T.RoundedBoxGeometry(.455, .6, .018, 4, .008), cover);
    c.position.set(s * .23, 0, -.022);
    const block = new T.Mesh(new T.RoundedBoxGeometry(.42, .56, .026, 3, .006), new T.MeshStandardMaterial({ color: '#F4EAD2', roughness: .85 }));
    block.position.set(s * .214, 0, 0);
    g.add(c, block);
  }
  const spine = new T.Mesh(new T.CylinderGeometry(.03, .03, .6, 24, 1, false, 0, Math.PI), cover);
  spine.rotation.y = Math.PI / 2; spine.position.z = -.006; spine.scale.z = .7;
  g.add(spine);
  const sheet = (front, back) => {
    const geo = new T.PlaneGeometry(PW, PH, SEG, 1), grp = new T.Group();
    const a = new T.Mesh(geo, new T.MeshPhysicalMaterial({ map: page(front), roughness: .88, clearcoat: 0 }));
    const tb = page(back); tb.wrapS = T.RepeatWrapping; tb.repeat.x = -1; // reads correctly from behind
    const b = new T.Mesh(geo, new T.MeshPhysicalMaterial({ map: tb, roughness: .88, clearcoat: 0, side: T.BackSide }));
    grp.add(a, b); g.add(grp);
    return geo;
  };
  const right = sheet(1, 2), left = sheet(3, 4), turning = [sheet(5, 6), sheet(7, 8)];
  bend(right, 0, .015); bend(left, 1, .015);
  g.userData.turn = (time) => turning.forEach((geo, i) => {
    const t = ((time * .075 + i * .5) % 1) / .5;
    bend(geo, t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10), .018 + i * .001);
  });
  g.userData.turn(0);
  return g;
}

export const makeProps = (globeMap) => ({ pencil: pencil(), ruler: ruler(), globe: globe(globeMap), book: book() });
/* Resting angle and drift for each object. */
export const POSE = {
  pencil: { turn: [.3, .3, -1.02], spin: [.12, .5, .08], scale: 1 },
  pencilPhone: { turn: [.2, .2, -1.3], spin: [.08, .22, .07] },
  ruler: { turn: [-.35, .42, .32], spin: [.22, .3, .1], scale: .95 },
  globe: { turn: [.16, 0, .06], spin: [.05, .1, .06], scale: 1 },
  book: { turn: [-.72, .22, .1], spin: [.1, .18, .08], scale: 1.12 },
};
