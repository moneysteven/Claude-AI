/* Aurévia bottle — three.js r128 model shared by the site and the product renders.
   Modelled on the real 2 fl oz (60 ml) Boston-round dropper bottle: clear glass, golden oil, glass pipette,
   gold collar and white bulb, with the Aurévia label as a full wrap around the body. */
(function (global) {
  'use strict';

  function lathe(THREE, pts, seg) {
    return new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 96);
  }

  /** Gold-foil look for the printed label: metalness / roughness maps built from the artwork itself
      (gold printing → metallic and glossy, black → glossy laminate). r128 reads metalness from B, roughness from G. */
  function foilMaps(THREE, img) {
    var w = Math.min(1024, img.width), h = Math.round(w * img.height / img.width);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h), p = d.data;
    for (var i = 0; i < p.length; i += 4) {
      var r = p[i], gg = p[i + 1], b = p[i + 2];
      var gold = Math.max(0, Math.min(1, (r - b - 30) / 120)) * Math.max(0, Math.min(1, (r - 60) / 140));
      p[i] = 0; p[i + 1] = Math.round((0.34 - gold * 0.18) * 255); p[i + 2] = Math.round(gold * 0.85 * 255); p[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    var t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.offset.x = 0.5;
    return t;
  }

  /** Build the bottle. Units: body radius 1, overall height ~5.9. Origin at the base centre.
      opts.labelUrl: the 2:1 wrap artwork; opts.onReady: called once the label has loaded. */
  function createBottle(THREE, opts) {
    opts = opts || {};
    var seg = opts.lite ? 56 : 112;
    var group = new THREE.Group();
    var R = 1.0, BODY = 3.45;

    // clear glass, fresnel opacity: nearly invisible face-on, bright edges
    var glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.08,
      clearcoat: 1, clearcoatRoughness: 0.02, reflectivity: 0.6, envMapIntensity: 1.5, side: THREE.FrontSide, depthWrite: false });
    glassMat.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>',
        ' float agS = 1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);\n gl_FragColor.a = clamp(0.04 + pow(agS, 2.4) * 0.8 + gl_FragColor.a * 0.6, 0.0, 0.9);\n#include <tonemapping_fragment>');
    };
    var shellPts = [[0, 0], [R * 0.9, 0], [R * 0.985, 0.05], [R, 0.18], [R, BODY], [R * 0.985, BODY + 0.17], [R * 0.92, BODY + 0.33],
      [R * 0.78, BODY + 0.46], [R * 0.6, BODY + 0.54], [R * 0.46, BODY + 0.6], [R * 0.43, BODY + 0.66], [R * 0.43, BODY + 0.9]];
    var shell = new THREE.Mesh(lathe(THREE, shellPts, seg), glassMat); shell.renderOrder = 3; group.add(shell);

    // golden oil, filled into the shoulder
    var oilMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1200, emissive: 0xCFB23A, emissiveIntensity: 1.0, roughness: 0.06, metalness: 0,
      clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.97, envMapIntensity: 0.9 });
    oilMat.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n float agF = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);\n totalEmissiveRadiance *= mix(0.5, 1.06, pow(agF, 0.6));');
    };
    oilMat.toneMapped = false; oilMat.emissive.convertSRGBToLinear();
    var oilTop = BODY + 0.47;
    var oilPts = [[0, 0.06], [R * 0.9, 0.06], [R * 0.955, 0.2], [R * 0.955, BODY], [R * 0.94, BODY + 0.16], [R * 0.87, BODY + 0.3], [R * 0.74, oilTop], [0, oilTop]];
    var oil = new THREE.Mesh(lathe(THREE, oilPts, seg), oilMat); oil.renderOrder = 1; group.add(oil);

    // glass pipette (visible through the neck and shoulder)
    var pipe = new THREE.Mesh(lathe(THREE, [[0, 0.32], [0.035, 0.36], [0.075, 0.7], [0.08, BODY + 1.0]], 24), glassMat.clone());
    pipe.renderOrder = 2; group.add(pipe);

    // label wrap: full circumference, height = half the circumference (the artwork is 2:1)
    var labelH = Math.PI * R * 1.01, labelY = 0.2;
    var labelMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.18, envMapIntensity: 1.05 });
    var label = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.006, R * 1.006, labelH, seg, 1, true), labelMat);
    label.position.y = labelY + labelH / 2; label.renderOrder = 4; group.add(label);
    if (opts.labelUrl) {
      new THREE.TextureLoader().load(opts.labelUrl, function (tex) {
        tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping; tex.offset.x = 0.5; // artwork centre faces front (+z)
        labelMat.map = tex;
        var fm = foilMaps(THREE, tex.image); labelMat.metalnessMap = fm; labelMat.roughnessMap = fm; labelMat.metalness = 1; labelMat.roughness = 1;
        if (opts.metalEnv) labelMat.envMap = opts.metalEnv;
        labelMat.needsUpdate = true;
        if (opts.onReady) opts.onReady();
      }, undefined, function () { labelMat.color.set(0x111111); if (opts.onReady) opts.onReady(); });
    } else { labelMat.color.set(0x111111); }

    // gold collar
    var goldMat = new THREE.MeshPhysicalMaterial({ color: 0xD8A862, metalness: 1, roughness: 0.14, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.5 });
    if (opts.metalEnv) goldMat.envMap = opts.metalEnv;
    goldMat.color.convertSRGBToLinear();
    var cY = BODY + 0.62;
    var collar = new THREE.Mesh(lathe(THREE, [[0.45, cY], [0.6, cY + 0.01], [0.62, cY + 0.04], [0.62, cY + 0.58], [0.6, cY + 0.62], [0.42, cY + 0.64], [0.3, cY + 0.64]], seg), goldMat);
    group.add(collar);

    // white rubber bulb
    var bulbMat = new THREE.MeshPhysicalMaterial({ color: 0xF7F4EE, roughness: 0.38, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.3, envMapIntensity: 0.8 });
    var bY = cY + 0.64;
    var bulb = new THREE.Mesh(lathe(THREE, [[0.31, bY - 0.02], [0.34, bY + 0.04], [0.34, bY + 0.12], [0.3, bY + 0.2], [0.33, bY + 0.34], [0.36, bY + 0.6],
      [0.365, bY + 0.95], [0.34, bY + 1.1], [0.27, bY + 1.2], [0.15, bY + 1.26], [0, bY + 1.28]], seg), bulbMat);
    group.add(bulb);

    group.userData = { height: bY + 1.28, radius: R, materials: { shell: glassMat, oil: oilMat, label: labelMat, gold: goldMat, bulb: bulbMat } };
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

  global.AureviaBottle = { createBottle: createBottle, studioEnv: studioEnv };
})(typeof window !== 'undefined' ? window : this);
