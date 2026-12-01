/* Aligrowth bottle — three.js r128 model shared by the site and the product renders.
   Shape follows the brand's applicator bottle: tall round bottle, golden oil, cream label band,
   white ribbed twist cap with a pointed applicator nozzle. */
(function (global) {
  'use strict';

  function labelTexture(THREE, opts) {
    opts = opts || {};
    var W = 2048, H = 1024;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    // cream paper
    var grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#F4ECE2'); grd.addColorStop(1, '#EADCCB');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // soft sand arch behind the logotype (front of the bottle = horizontal centre)
    var cx = W * 0.5;
    g.fillStyle = 'rgba(217,200,180,.55)';
    g.beginPath();
    g.moveTo(cx - 300, H); g.lineTo(cx - 300, 360); g.arc(cx, 360, 300, Math.PI, 0); g.lineTo(cx + 300, H); g.closePath(); g.fill();
    // champagne hairlines
    g.strokeStyle = 'rgba(200,176,138,.9)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 26); g.lineTo(W, 26); g.moveTo(0, H - 26); g.lineTo(W, H - 26); g.stroke();
    g.lineWidth = 2;
    g.beginPath(); g.arc(cx, 360, 322, Math.PI, 0); g.stroke();
    // logotype ALI + growth
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var sans = opts.sans || '"Hanken Grotesk", Arial, sans-serif';
    var serif = opts.serif || '"Bodoni Moda", Didot, Georgia, serif';
    g.fillStyle = '#3B2A20';
    g.font = '800 132px ' + sans;
    var aliW = g.measureText('ALI').width;
    g.font = 'italic 400 132px ' + serif;
    var grW = g.measureText('growth').width;
    var total = aliW + grW + 8, x0 = cx - total / 2;
    g.textAlign = 'left';
    g.font = '800 132px ' + sans; g.fillText('ALI', x0, 500);
    g.fillStyle = '#6E5646'; g.font = 'italic 400 132px ' + serif; g.fillText('growth', x0 + aliW + 8, 500);
    g.textAlign = 'center';
    // product line
    g.fillStyle = '#3B2A20';
    g.font = '600 40px ' + sans;
    if (g.letterSpacing !== undefined) g.letterSpacing = '10px';
    g.fillText('HAIR & SCALP OIL', cx, 620);
    if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
    g.fillStyle = '#6E5646'; g.font = 'italic 400 36px ' + serif;
    g.fillText('for longer, stronger-looking hair', cx, 690);
    // small mark on the back side
    g.fillStyle = 'rgba(59,42,32,.55)'; g.font = '600 34px ' + sans;
    g.fillText('ALIGROWTH', W * 0.02 + 140, 520); g.fillText('ALIGROWTH', W - 140, 520);
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8; tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping; tex.offset.x = 0.5; // u=0 is the front (+z): bring the canvas centre (logotype) there
    return tex;
  }

  function lathe(THREE, pts, seg) {
    return new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 96);
  }

  /** Build the bottle. Units: bottle body radius 1, total height ~ 7.4. Origin at the base centre. */
  function createBottle(THREE, opts) {
    opts = opts || {};
    var seg = opts.lite ? 48 : 96;
    var group = new THREE.Group();
    var R = 1.0, H = 4.9; // body radius and shoulder start

    // glass / PET shell — clear, very glossy
    var shellPts = [[0, 0], [R * 0.86, 0], [R * 0.97, 0.04], [R, 0.16], [R, H], [R * 0.98, H + 0.28], [R * 0.86, H + 0.62],
      [R * 0.6, H + 0.9], [R * 0.47, H + 1.02], [R * 0.45, H + 1.12], [R * 0.45, H + 1.3]];
    var shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaf2, metalness: 0, roughness: 0.03, transmission: 0,
      transparent: true, opacity: 0.07, clearcoat: 1, clearcoatRoughness: 0.02,
      reflectivity: 0.6, envMapIntensity: 1.4, side: THREE.FrontSide, depthWrite: false
    });
    // fresnel opacity: nearly clear face-on, visible plastic edges at grazing angles
    shellMat.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>',
        ' float agS = 1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);\n gl_FragColor.a = clamp(0.05 + pow(agS, 2.2) * 0.85 + gl_FragColor.a * 0.6, 0.0, 0.92);\n#include <tonemapping_fragment>');
    };
    var shell = new THREE.Mesh(lathe(THREE, shellPts, seg), shellMat);
    shell.renderOrder = 3;
    group.add(shell);

    // oil inside (filled to the shoulder)
    var oilTop = H + 0.5;
    var oilPts = [[0, 0.05], [R * 0.9, 0.05], [R * 0.955, 0.18], [R * 0.955, H], [R * 0.93, H + 0.3], [R * 0.8, oilTop], [0, oilTop]];
    var oilMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a0a00, emissive: 0xD29127, emissiveIntensity: 1.0, roughness: 0.06, metalness: 0,
      clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.97, envMapIntensity: 0.9
    });
    // darker amber toward the silhouette edges, bright honey in the middle (fake depth through the liquid)
    oilMat.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n float agF = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);\n totalEmissiveRadiance *= mix(0.5, 1.06, pow(agF, 0.6));');
    };
    oilMat.toneMapped = false;
    oilMat.emissive.convertSRGBToLinear(); // r128 treats hex colours as linear; we picked this one in sRGB
    var oil = new THREE.Mesh(lathe(THREE, oilPts, seg), oilMat);
    oil.renderOrder = 1;
    group.add(oil);

    // label band
    var labelH = 3.05, labelY = 0.62;
    var labelMat = new THREE.MeshStandardMaterial({ map: labelTexture(THREE, opts), roughness: 0.55, metalness: 0, envMapIntensity: 0.55 });
    var label = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.008, R * 1.008, labelH, seg, 1, true), labelMat);
    label.position.y = labelY + labelH / 2;
    label.renderOrder = 4;
    group.add(label);

    // cap: ribbed base, shoulder, nozzle, tip
    var capMat = new THREE.MeshPhysicalMaterial({ color: 0xFBF8F4, roughness: 0.32, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.8 });
    var capY = H + 1.12;
    var capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.62, seg), capMat);
    capBase.position.y = capY + 0.31; group.add(capBase);
    // ribs
    var ribs = opts.lite ? 24 : 40, ribGeo = new THREE.BoxGeometry(0.05, 0.56, 0.05);
    for (var i = 0; i < ribs; i++) {
      var a = i / ribs * Math.PI * 2, rib = new THREE.Mesh(ribGeo, capMat);
      rib.position.set(Math.cos(a) * 0.565, capY + 0.31, Math.sin(a) * 0.565); rib.rotation.y = -a; group.add(rib);
    }
    var capTopPts = [[0.56, 0], [0.56, 0.06], [0.5, 0.16], [0.34, 0.26], [0.3, 0.32], [0.3, 0.42]];
    var capTop = new THREE.Mesh(lathe(THREE, capTopPts, seg), capMat);
    capTop.position.y = capY + 0.62; group.add(capTop);
    var nozzlePts = [[0.3, 0], [0.27, 0.1], [0.2, 0.55], [0.13, 1.05], [0.09, 1.22], [0.05, 1.3], [0, 1.32]];
    var nozzle = new THREE.Mesh(lathe(THREE, nozzlePts, seg), capMat);
    nozzle.position.y = capY + 1.04; group.add(nozzle);

    group.userData = { height: capY + 1.04 + 1.32, radius: R, materials: { shell: shellMat, oil: oilMat, label: labelMat, cap: capMat } };
    return group;
  }

  /** Neutral studio environment (warm, soft boxes) for reflections. */
  function studioEnv(THREE, renderer, opts) {
    var dark = opts && opts.dark;
    var scene = new THREE.Scene();
    var room = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: dark ? 0x6a5444 : 0xbfb2a4, side: THREE.BackSide }));
    scene.add(room);
    function box(w, h, x, y, z, c, ry) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); if (ry) m.rotation.z = ry; scene.add(m);
    }
    box(3.4, 6, -4.6, 1, 1.8, 0xfff3e2);   // big key softbox left
    box(1.2, 7, 4.7, 0.5, -0.5, 0xffffff); // strip right
    box(6, 1.2, 0, 4.8, 0, 0xf4e9da);      // top
    box(2.5, 2.5, 1.5, 0.5, 4.8, 0xd9c8b4); // front fill
    box(6, 6, 0, -4.9, 0, 0x6e5646);       // floor bounce (mocha)
    if (dark) { box(0.7, 8, -1.6, 0, 4.8, 0xfff6ea); box(0.35, 8, 2.4, 0, 4.8, 0xf4e9da); box(8, 0.5, 0, 2.2, 4.8, 0xd9c8b4); }
    var pm = new THREE.PMREMGenerator(renderer);
    var env = pm.fromScene(scene, 0.03).texture;
    pm.dispose();
    return env;
  }

  global.AligrowthBottle = { createBottle: createBottle, studioEnv: studioEnv, labelTexture: labelTexture };
})(typeof window !== 'undefined' ? window : this);
