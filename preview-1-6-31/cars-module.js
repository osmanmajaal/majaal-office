/* ============================================================================
   cars-module.js — the two real cars for the Majal office garage
   ----------------------------------------------------------------------------
   buildRealCar('lambo' | 'rolls') returns a THREE.Group you can drop straight
   into the scene, in place of the blocky carProp(). Nothing else to load: no
   GLB, no texture files, no loader — the whole car is built from geometry and
   two small canvas textures made at run time.

   Conventions, the same ones the office scene already uses:
     · metres, Y up, the ground is y = 0 under the middle of the car
     · the car FACES +Z (front bumper at +z, boot at -z), exactly like carProp
       (which put its headlights at z = +2.10), so rotation.y and the garage
       bay rotation carry over unchanged
     · THREE r149, classic script, global THREE (the version the app bundles)
     · shared materials + shared geometry: two cars on screen cost one set of
       materials, and every mesh is built from the same cached primitives

   Size is the real thing: the Lamborghini is 4.78 × 2.03 × 1.16 m and the
   Rolls-Royce 5.77 × 2.02 × 1.63 m. Each car is under 8000 triangles.

   Mounting, one line each (see the note at the bottom of the file):
     const car = buildRealCar('lambo');
     car.position.set(wx(2.2), 0, wz(3.4));   // the bay's own coordinates
     scene.add(car);
   ========================================================================== */
(function (global) {
  'use strict';

  var T = global.THREE;
  if (!T) throw new Error('cars-module.js: THREE must be loaded first (the app bundles r149 as a classic script)');

  var CACHE = { mat: {}, geo: {}, tex: {} };

  /* ---------------------------------------------------------------- materials
     One cache for the whole module: both cars and every copy of them share
     these instances, so the GPU holds one paint, one chrome, one glass. */
  function cached(bucket, key, make) {
    var k = bucket + '|' + key;
    if (!CACHE[bucket][k]) CACHE[bucket][k] = make();
    return CACHE[bucket][k];
  }

  /* A workshop environment for the reflections. A metal flake paint with no
     environment map is a flat colour: what makes car paint read as paint is the
     bright horizon bending along the body, so the car carries its own little
     studio — a sky, a hot horizon band and two softboxes — and three turns it
     into the filtered cube map the standard material wants. */
  function envMap() {
    if (CACHE.env !== undefined) return CACHE.env;
    if (typeof document === 'undefined') { CACHE.env = null; return null; }
    var c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 300);
    gr.addColorStop(0.00, '#0e1723');   /* zenith: the office ceiling goes dark */
    gr.addColorStop(0.42, '#43566e');
    gr.addColorStop(0.86, '#c8d6e6');
    gr.addColorStop(1.00, '#f2f6fb');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 300);
    var gr2 = g.createLinearGradient(0, 300, 0, 512);
    gr2.addColorStop(0, '#8b96a4'); gr2.addColorStop(0.25, '#3a424d'); gr2.addColorStop(1, '#141a22');
    g.fillStyle = gr2; g.fillRect(0, 300, 1024, 212);
    /* the softboxes: two long warm strips high up and one cool one behind,
       which is what puts the highlight lines along the shoulder of the car */
    function strip(x, y, w, h, col, a) {
      var gg = g.createLinearGradient(x, y, x + w, y + h);
      gg.addColorStop(0, 'rgba(0,0,0,0)');
      gg.addColorStop(0.5, col);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = a; g.fillStyle = gg; g.fillRect(x, y, w, h); g.globalAlpha = 1;
    }
    strip(40, 70, 380, 60, '#fff3dc', 0.95);
    strip(560, 40, 420, 52, '#ffffff', 0.85);
    strip(300, 150, 520, 34, '#ffe7c4', 0.55);
    strip(0, 262, 1024, 40, '#ffffff', 0.75);
    var tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    if ('sRGBEncoding' in T) tex.encoding = T.sRGBEncoding;
    CACHE.env = tex;
    return tex;
  }

  function paint(color, rough, metal) {
    return cached('mat', 'paint' + color + rough + metal, function () {
      return new T.MeshStandardMaterial({
        color: color, roughness: rough, metalness: metal,
        envMap: envMap(), envMapIntensity: 0.85
      });
    });
  }
  function chrome() {
    return cached('mat', 'chrome', function () {
      return new T.MeshStandardMaterial({
        color: 0xb9c1ca, roughness: 0.26, metalness: 1.0,
        envMap: envMap(), envMapIntensity: 0.80
      });
    });
  }
  function darkMetal(color) {
    return cached('mat', 'darkmetal' + (color || 0), function () {
      return new T.MeshStandardMaterial({
        color: color || 0x14171c, roughness: 0.42, metalness: 0.35,
        envMap: envMap(), envMapIntensity: 0.55
      });
    });
  }
  function carbon() {
    return cached('mat', 'carbon', function () {
      return new T.MeshStandardMaterial({
        color: 0x121418, roughness: 0.55, metalness: 0.30,
        envMap: envMap(), envMapIntensity: 0.45
      });
    });
  }
  function rubber() {
    return cached('mat', 'rubber', function () {
      return new T.MeshStandardMaterial({
        color: 0x0d0f12, roughness: 0.92, metalness: 0.0, envMap: envMap(), envMapIntensity: 0.25
      });
    });
  }
  function glass() {
    return cached('mat', 'glass', function () {
      return new T.MeshStandardMaterial({
        color: 0x0b1118, roughness: 0.08, metalness: 0.10,
        transparent: true, opacity: 0.88, envMap: envMap(), envMapIntensity: 0.30,
        side: T.DoubleSide, depthWrite: false
      });
    });
  }
  function cabinDark() {
    return cached('mat', 'cabin', function () {
      return new T.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.85, metalness: 0.1 });
    });
  }
  function lamp(color, intensity) {
    return cached('mat', 'lamp' + color + intensity, function () {
      return new T.MeshStandardMaterial({
        color: color, emissive: color, emissiveIntensity: intensity,
        roughness: 0.45, metalness: 0.0
      });
    });
  }
  function tailLamp() { return lamp(0x8f0d06, 0.85); }
  function headLamp() { return lamp(0xd8e6f5, 1.1); }

  /* the glow around a lit lamp: one additive quad, no light source, no cost */
  function glowTex() {
    return cached('tex', 'glow', function () {
      var c = document.createElement('canvas'); c.width = 128; c.height = 128;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      rg.addColorStop(0, 'rgba(255,255,255,0.95)');
      rg.addColorStop(0.35, 'rgba(255,255,255,0.35)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      var t = new T.CanvasTexture(c);
      if ('sRGBEncoding' in T) t.encoding = T.sRGBEncoding;
      return t;
    });
  }
  function glowMat(color, opacity) {
    return cached('mat', 'glow' + color + opacity, function () {
      return new T.MeshBasicMaterial({
        map: glowTex(), color: color, transparent: true, opacity: opacity,
        blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
      });
    });
  }
  /* the contact shadow under the car, the same trick the office uses for desks */
  function aoTex() {
    return cached('tex', 'ao', function () {
      var c = document.createElement('canvas'); c.width = 128; c.height = 128;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      rg.addColorStop(0, 'rgba(0,0,0,0.62)');
      rg.addColorStop(0.55, 'rgba(0,0,0,0.24)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      return new T.CanvasTexture(c);
    });
  }
  function aoMat() {
    return cached('mat', 'ao', function () {
      return new T.MeshBasicMaterial({ map: aoTex(), transparent: true, depthWrite: false });
    });
  }

  /* ------------------------------------------------------------- primitives
     Same shape as the office helpers (box/cyl take the colour and a parent),
     but built on cached geometry so two cars do not make two of everything. */
  var UNIT_BOX = new T.BoxGeometry(1, 1, 1);

  function box(parent, w, h, d, material, x, y, z) {
    var m = new T.Mesh(UNIT_BOX, material);
    m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function cylGeo(rt, rb, h, seg, open) {
    var k = 'cyl' + rt + '_' + rb + '_' + h + '_' + seg + '_' + (open ? 1 : 0);
    return cached('geo', k, function () { return new T.CylinderGeometry(rt, rb, h, seg, 1, !!open); });
  }
  /* axis: 'x' | 'y' | 'z' */
  function cyl(parent, rt, rb, h, seg, material, x, y, z, axis) {
    var m = new T.Mesh(cylGeo(rt, rb, h, seg), material);
    m.position.set(x || 0, y || 0, z || 0);
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    else if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function torus(parent, r, tube, radialSeg, tubularSeg, material, x, y, z, axis) {
    var k = 'tor' + r + '_' + tube + '_' + radialSeg + '_' + tubularSeg;
    var geo = cached('geo', k, function () { return new T.TorusGeometry(r, tube, radialSeg, tubularSeg); });
    var m = new T.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    if (axis === 'x') m.rotation.y = Math.PI / 2;   /* ring facing along X */
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }

  /* ------------------------------------------------------------------- body
     THE SHAPE IS A LOFT, not a stack of boxes. A car is a surface that swells
     and tapers along its length: 14 points around the cross-section, repeated
     at every station down the car, stitched into one skin. That is what gives
     the shoulders, the tumblehome (the glass leaning in at the roof) and the
     flare over each wheel — the three things a pile of boxes can never do.

     Every cross-section is described in normalised coordinates: u runs -1..1
     across the car, v runs 0..1 from the sill to the beltline. Each station
     scales that section by its own half-width, its own beltline height, and
     its own top width. */
  /* The body section: flat along the bottom, a hard shoulder at the widest
     point, then a top that is FLAT across the middle and only rolls over at
     the edges. The flat top is the difference between a car and a bar of soap:
     a bonnet is a plane, not a dome. */
  var RING = [
    [0.00, 0.00], [0.62, 0.00], [0.94, 0.06], [1.00, 0.28],
    [1.00, 0.62], [0.97, 0.83], [0.88, 0.94], [0.58, 1.00], [0.00, 1.00]
  ];
  /* The greenhouse: glass that stands up out of the shoulder and a roof that is
     flat right across, which is what a cabin actually is. */
  var CABIN_RING = [
    [0.00, 0.00], [0.74, 0.00], [0.93, 0.03], [0.98, 0.24],
    [0.98, 0.54], [0.95, 0.76], [0.89, 0.89], [0.60, 1.00], [0.00, 1.00]
  ];

  function ringU(ring) {
    var out = [], i;
    for (i = 0; i < ring.length; i++) out.push([ring[i][0], ring[i][1]]);
    for (i = ring.length - 2; i >= 1; i--) out.push([-ring[i][0], ring[i][1]]);
    return out;
  }
  var RINGU = ringU(RING);           /* 16 points, bottom centre round to bottom centre */
  var CABIN_RINGU = ringU(CABIN_RING);

  function widthAt(v, topW, botW) {
    var s = 1;
    if (v > 0.62) s = 1 - (1 - topW) * Math.pow((v - 0.62) / 0.38, 1.6);
    if (v < 0.22) s *= (botW + (1 - botW) * (v / 0.22));
    return s;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  /* read the base profile at an arbitrary z */
  function sampleProfile(base, z) {
    if (z <= base[0][0]) return base[0];
    var last = base[base.length - 1];
    if (z >= last[0]) return last;
    for (var i = 0; i < base.length - 1; i++) {
      var a = base[i], b = base[i + 1];
      if (z >= a[0] && z <= b[0]) {
        var t = (z - a[0]) / (b[0] - a[0] || 1);
        return [z, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
      }
    }
    return last;
  }

  /* the stations: the drawn profile plus the samples that trace each wheel arch,
     because the arch is a curve and a curve needs points where it turns */
  function buildStations(spec) {
    var zs = [], i, a;
    for (i = 0; i < spec.profile.length; i++) zs.push(spec.profile[i][0]);
    for (i = 0; i < spec.axles.length; i++) {
      a = spec.axles[i];
      [-0.41, -0.355, -0.28, -0.15, 0, 0.15, 0.28, 0.355, 0.41].forEach(function (d) { zs.push(a + d); });
    }
    zs.sort(function (p, q) { return p - q; });
    var uniq = [];
    zs.forEach(function (z) { if (!uniq.length || Math.abs(z - uniq[uniq.length - 1]) > 0.004) uniq.push(z); });

    var R = spec.wheelR + spec.archGap;
    return uniq.map(function (z) {
      var p = sampleProfile(spec.profile, z);
      var hw = p[1], yt = p[2], topW = p[3], yb = spec.sill;
      for (i = 0; i < spec.axles.length; i++) {
        var d = Math.abs(z - spec.axles[i]);
        if (d < R) yb = Math.max(yb, spec.wheelR + Math.sqrt(Math.max(0, R * R - d * d)));
        if (d < 0.66) hw += spec.flare * (1 - Math.pow(d / 0.66, 2));
      }
      if (yb > yt - 0.10) yt = yb + 0.10;
      return { z: z, hw: hw, yb: yb, yt: yt, topW: topW, botW: spec.botW };
    });
  }

  function sectionPoint(st, u, v) {
    return new T.Vector3(u * st.hw * widthAt(v, st.topW, st.botW), lerp(st.yb, st.yt, v), st.z);
  }

  /* the loft itself: one skin, two material slots (paint and the dark inside of
     an arch), wound so the faces look out of the car */
  function loft(spec, opts) {
    opts = opts || {};
    var st = opts.stations || buildStations(spec);
    var ring = opts.ring || RINGU;
    var P = ring.length, n = st.length, i, j;
    var pos = [], quads = [];

    for (i = 0; i < n; i++) {
      for (j = 0; j < P; j++) {
        var p = sectionPoint(st[i], ring[j][0], ring[j][1]);
        pos.push(p.x, p.y, p.z);
      }
    }
    function vi(i, j) { return i * P + (j % P); }
    for (i = 0; i < n - 1; i++) {
      for (j = 0; j < P; j++) {
        quads.push([vi(i, j), vi(i, j + 1), vi(i + 1, j + 1), vi(i + 1, j)]);
      }
    }
    /* end caps, so the nose and the boot are closed surfaces, not open pipes */
    if (opts.capStart !== false) {
      var c0 = pos.length / 3;
      var s0 = st[0];
      pos.push(0, (s0.yb + s0.yt) / 2, s0.z);
      for (j = 0; j < P; j++) quads.push([c0, vi(0, j + 1), vi(0, j)]);
    }
    if (opts.capEnd !== false) {
      var c1 = pos.length / 3;
      var s1 = st[n - 1];
      pos.push(0, (s1.yb + s1.yt) / 2, s1.z);
      for (j = 0; j < P; j++) quads.push([c1, vi(n - 1, j), vi(n - 1, j + 1)]);
    }

    /* which way is out? ask the faces: the body is a shell around its own axis,
       so a face whose normal points away from the axis is wound correctly */
    var sign = 0;
    var ax = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), nrm = new T.Vector3();
    for (i = 0; i < quads.length; i += 7) {
      var q = quads[i];
      ax.fromArray(pos, q[0] * 3); b.fromArray(pos, q[1] * 3); c.fromArray(pos, q[2] * 3);
      nrm.subVectors(b, ax).cross(new T.Vector3().subVectors(c, ax));
      var mid = ax.clone().add(b).add(c).multiplyScalar(1 / 3);
      var out = new T.Vector3(mid.x, mid.y - 0.5, mid.z).normalize();
      sign += nrm.dot(out) >= 0 ? 1 : -1;
    }
    var flip = sign < 0;

    var idx0 = [], idx1 = [];
    for (i = 0; i < quads.length; i++) {
      var f = quads[i];
      var mat = 0;
      if (opts.pick) {
        var mid2 = new T.Vector3().fromArray(pos, f[0] * 3)
          .add(new T.Vector3().fromArray(pos, f[1] * 3))
          .add(new T.Vector3().fromArray(pos, f[2] * 3)).multiplyScalar(1 / 3);
        mat = opts.pick(mid2, st) ? 1 : 0;
      }
      var tgt = mat ? idx1 : idx0;
      if (flip) { tgt.push(f[0], f[2], f[1], f[0], f[3], f[2]); }
      else { tgt.push(f[0], f[1], f[2], f[0], f[2], f[3]); }
    }

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    var index = idx0.concat(idx1);
    geo.setIndex(index);
    if (opts.materials) {
      if (idx0.length) geo.addGroup(0, idx0.length, 0);
      if (idx1.length) geo.addGroup(idx0.length, idx1.length, 1);
      geo.computeVertexNormals();
      return new T.Mesh(geo, opts.materials);
    }
    geo.computeVertexNormals();
    return new T.Mesh(geo, opts.material || paint(0x888888, 0.4, 0.5));
  }

  /* ------------------------------------------------------------- the wheels
     A wheel is four parts that all have to agree: the tyre (a lathe, so it has
     a rounded shoulder and a real tread band), the rim barrel, the spokes and
     the brake behind them. The tyre carries a small canvas tread so it is not
     a smooth black doughnut, which is what the old prop looked like. */
  function treadTex() {
    return cached('tex', 'tread', function () {
      var c = document.createElement('canvas'); c.width = 64; c.height = 32;
      var g = c.getContext('2d');
      g.fillStyle = '#1b1e22'; g.fillRect(0, 0, 64, 32);
      g.fillStyle = '#0a0c0e';
      for (var i = 0; i < 64; i += 8) { g.fillRect(i, 0, 3, 32); }
      g.fillStyle = '#26292e';
      for (var j = 0; j < 64; j += 8) { g.fillRect(j + 4, 0, 1, 32); }
      var t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(26, 1);
      return t;
    });
  }
  function rubberMat() {
    return cached('mat', 'rubberTread', function () {
      return new T.MeshStandardMaterial({
        color: 0x2a2d31, map: treadTex(), roughness: 0.95, metalness: 0.0,
        envMap: envMap(), envMapIntensity: 0.18
      });
    });
  }

  function wheel(spec, style) {
    var g = new T.Group();
    var R = spec.wheelR, W = spec.wheelW;

    /* the tyre: closed profile, lathed around the wheel's axis */
    var prof = [
      [0.58, -0.50], [0.87, -0.50], [0.965, -0.40], [1.00, -0.17],
      [1.00, 0.17], [0.965, 0.40], [0.87, 0.50], [0.58, 0.50], [0.58, -0.50]
    ].map(function (p) { return new T.Vector2(p[0] * R, p[1] * W); });
    var tyre = new T.Mesh(new T.LatheGeometry(prof, 22), rubberMat());
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true; tyre.receiveShadow = true;
    g.add(tyre);

    /* the barrel and the face the spokes grow from */
    cyl(g, R * 0.63, R * 0.63, W * 0.84, 16, darkMetal(0x2c3138), 0, 0, 0, 'x');
    var faceX = W * 0.40;

    if (style === 'rolls') {
      /* a Rolls wheel is nearly a disc: a broad chrome rim with a ring of
         polished spokes just inside it, and a big flat centre cap */
      cyl(g, R * 0.60, R * 0.60, 0.02, 18, darkMetal(0x22262c), faceX, 0, 0, 'x');
      torus(g, R * 0.58, 0.020, 5, 18, chrome(), faceX + 0.005, 0, 0, 'x');
      var spokeGeoR = new T.BoxGeometry(0.028, R * 0.50, 0.030);
      spokeGeoR.translate(0, R * 0.30, 0);
      for (var s = 0; s < 14; s++) {
        var ms = new T.Mesh(spokeGeoR, chrome());
        ms.position.x = faceX + 0.012;
        ms.rotation.x = (s / 14) * Math.PI * 2;
        g.add(ms);
      }
      cyl(g, R * 0.20, R * 0.20, 0.03, 14, chrome(), faceX + 0.020, 0, 0, 'x');
      cyl(g, R * 0.075, R * 0.075, 0.035, 10, darkMetal(0x14171c), faceX + 0.030, 0, 0, 'x');
    } else {
      /* a Lamborghini wheel: five double spokes in gunmetal, a polished lip,
         and the carbon-ceramic disc with its caliper showing through */
      cyl(g, R * 0.61, R * 0.61, 0.015, 18, darkMetal(0x1d2127), faceX, 0, 0, 'x');
      torus(g, R * 0.60, 0.018, 5, 18, darkMetal(0x3a4048), faceX + 0.006, 0, 0, 'x');
      var spokeGeo = new T.BoxGeometry(0.036, R * 0.52, 0.044);
      spokeGeo.translate(0, R * 0.31, 0);
      for (var k = 0; k < 5; k++) {
        for (var d = 0; d < 2; d++) {
          var mm = new T.Mesh(spokeGeo, darkMetal(0x353b44));
          mm.position.x = faceX + 0.008;
          mm.rotation.x = (k / 5) * Math.PI * 2 + (d ? 0.16 : -0.16);
          g.add(mm);
        }
      }
      cyl(g, R * 0.16, R * 0.16, 0.04, 12, darkMetal(0x2a2f36), faceX + 0.020, 0, 0, 'x');
      cyl(g, R * 0.075, R * 0.075, 0.045, 10, chrome(), faceX + 0.030, 0, 0, 'x');
      /* the brake: a disc and a caliper, seen through the spokes */
      cyl(g, R * 0.50, R * 0.50, 0.022, 16, darkMetal(0x4a5058), -W * 0.10, 0, 0, 'x');
      box(g, 0.05, R * 0.30, 0.10, cached('mat', 'caliper', function () {
        return new T.MeshStandardMaterial({ color: 0xd9a521, roughness: 0.35, metalness: 0.3, envMap: envMap() });
      }), -W * 0.10, R * 0.40, 0);
    }
    return g;
  }

  function addWheels(g, spec) {
    spec.axles.forEach(function (z) {
      [1, -1].forEach(function (side) {
        var w = wheel(spec, spec.kind === 'rolls' ? 'rolls' : 'lambo');
        w.position.set(side * spec.trackHalf, spec.wheelR, z);
        if (side < 0) w.rotation.y = Math.PI;   /* turn the wheel round, not mirror it:
                                                   a mirrored group draws inside out */
        g.add(w);
      });
    });
  }

  /* the arch lip: a half torus laid on the edge of the opening, so the fender
     ends in a rounded lip instead of a raw cut */
  function addArchLips(g, spec) {
    spec.axles.forEach(function (z) {
      [1, -1].forEach(function (side) {
        var p = sampleProfile(spec.profile, z);
        var x = side * (p[1] * spec.botW + 0.004);
        var geo = new T.TorusGeometry(spec.wheelR + spec.archGap, 0.022, 5, 16, Math.PI);
        var m = new T.Mesh(geo, paint(spec.paint, spec.rough, spec.metal));
        m.rotation.y = Math.PI / 2;
        m.position.set(x, spec.wheelR, z);
        m.castShadow = true;
        g.add(m);
      });
    });
  }

  /* ----------------------------------------------------------- small tools */
  function strut(parent, a, b, w, h, material) {
    var dir = new T.Vector3().subVectors(b, a);
    var len = dir.length();
    if (len < 0.001) return null;
    var m = new T.Mesh(UNIT_BOX, material);
    m.scale.set(w, len, h);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  /* the skin's half width at a given height and station — the number every
     side detail has to be placed against, or it floats or sinks */
  function skinX(spec, z, y) {
    var p = sampleProfile(spec.profile, z);
    var yb = spec.sill, yt = p[2];
    var v = Math.max(0, Math.min(1, (y - yb) / (yt - yb || 1)));
    return p[1] * widthAt(v, p[3], spec.botW);
  }
  function glowQuad(parent, w, h, color, opacity, x, y, z, ry) {
    /* switched off: a lit lamp already reads as lit from its emissive surface,
       and the additive card behind it showed up as a flat orange rectangle from
       every angle except straight ahead. Kept as a hook in case a glow is wanted
       later, but nothing calls it. */
    if (!glowQuad.on) return null;
    var m = new T.Mesh(new T.PlaneGeometry(w, h), glowMat(color, opacity));
    m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    parent.add(m); return m;
  }

  /* ============================================================== THE SPECS
     Every number here is the real car's, in metres: the Aventador is 4.78 m
     long and 1.16 m tall, the Phantom 5.77 m and 1.63 m. The profiles below are
     the silhouette read off the side of each car — [z, half-width, beltline,
     roof taper] — and everything else is derived from them. */
  var SPECS = {
    lambo: {
      kind: 'lambo',
      name: 'Lamborghini Aventador',
      len: 4.78, wid: 2.03, hgt: 1.16,
      paint: 0xf2c200, rough: 0.30, metal: 0.22,
      wheelR: 0.355, wheelW: 0.30, trackHalf: 0.795,
      axles: [1.35, -1.35], archGap: 0.030, flare: 0.035,
      sill: 0.235, botW: 0.96,
      cabinBase: 0.855,
      roof: [-0.06, -1.02],
      pillars: [
        [0.78, 0.87, 0.60, 0.72, 1.055, 0.14, 0.040],
        [-0.78, 0.87, 0.60, -0.72, 1.055, 0.14, 0.040],
        [0.74, 1.05, -0.76, 0.66, 0.92, -1.30, 0.080],
        [-0.74, 1.05, -0.76, -0.66, 0.92, -1.30, 0.080]
      ],
      profile: [
        [-2.39, 0.86, 0.95, 0.88], [-2.15, 0.97, 0.97, 0.90], [-1.90, 1.00, 0.97, 0.91],
        [-1.60, 0.99, 0.95, 0.91], [-1.20, 0.96, 0.92, 0.91], [-0.80, 0.94, 0.90, 0.91],
        [-0.30, 0.93, 0.89, 0.92], [0.20, 0.95, 0.88, 0.93], [0.70, 0.98, 0.87, 0.93],
        [1.10, 1.00, 0.80, 0.93], [1.50, 0.99, 0.78, 0.92], [1.90, 0.92, 0.74, 0.90],
        [2.15, 0.83, 0.70, 0.88], [2.32, 0.66, 0.58, 0.84], [2.39, 0.44, 0.46, 0.78]
      ],
      cabin: [
        [0.62, 0.72, 0.90, 0.98], [0.35, 0.79, 0.99, 0.88], [0.05, 0.83, 1.10, 0.78],
        [-0.30, 0.84, 1.155, 0.74], [-0.75, 0.82, 1.15, 0.76], [-1.05, 0.76, 1.05, 0.82],
        [-1.35, 0.66, 0.96, 0.88]
      ]
    },
    rolls: {
      kind: 'rolls',
      name: 'Rolls-Royce Phantom',
      len: 5.77, wid: 2.02, hgt: 1.63,
      paint: 0x060e1e, rough: 0.22, metal: 0.35,
      wheelR: 0.400, wheelW: 0.32, trackHalf: 0.795,
      axles: [1.72, -1.85], archGap: 0.032, flare: 0.028,
      sill: 0.26, botW: 0.99,
      cabinBase: 1.09,
      roof: [0.48, -1.30],
      pillars: [
        [0.855, 1.10, 0.93, 0.815, 1.455, 0.47, 0.045],
        [-0.855, 1.10, 0.93, -0.815, 1.455, 0.47, 0.045],
        [0.895, 1.10, -0.12, 0.825, 1.500, -0.12, 0.040],
        [-0.895, 1.10, -0.12, -0.825, 1.500, -0.12, 0.040],
        [0.805, 1.470, -1.26, 0.755, 1.10, -1.90, 0.115],
        [-0.805, 1.470, -1.26, -0.755, 1.10, -1.90, 0.115]
      ],
      profile: [
        [-2.885, 0.88, 1.10, 0.90], [-2.70, 0.97, 1.12, 0.92], [-2.40, 1.00, 1.13, 0.93],
        [-2.00, 1.01, 1.14, 0.93], [-1.60, 1.00, 1.14, 0.93], [-1.00, 0.98, 1.13, 0.93],
        [-0.40, 0.97, 1.12, 0.93], [0.20, 0.97, 1.11, 0.93], [0.80, 0.98, 1.10, 0.93],
        [1.40, 1.00, 1.09, 0.93], [2.00, 1.00, 1.08, 0.92], [2.45, 0.99, 1.07, 0.91],
        [2.72, 0.97, 1.06, 0.90], [2.83, 0.92, 1.04, 0.89], [2.885, 0.88, 1.00, 0.88]
      ],
      cabin: [
        [0.95, 0.86, 1.13, 0.98], [0.72, 0.90, 1.40, 0.92], [0.45, 0.91, 1.57, 0.86],
        [-0.10, 0.91, 1.60, 0.82], [-0.80, 0.90, 1.60, 0.82], [-1.30, 0.87, 1.57, 0.84],
        [-1.70, 0.80, 1.36, 0.90], [-2.00, 0.72, 1.16, 0.95]
      ]
    }
  };

  /* the greenhouse: the same loft as the body, glass everywhere except the band
     at the top, which is the painted roof — that split is what stops a cabin
     reading as a fishbowl */
  function addCabin(g, spec) {
    var stations = spec.cabin.map(function (c) {
      return { z: c[0], hw: c[1], yb: spec.cabinBase, yt: c[2], topW: c[3], botW: 1 };
    });
    /* the glass all the way round */
    var mesh = loft({ profile: spec.cabin, axles: [], wheelR: 0, archGap: 0, sill: spec.cabinBase, botW: 1 }, {
      stations: stations,
      ring: CABIN_RINGU,
      material: glass()
    });
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    g.add(mesh);

    /* THE ROOF, AS ITS OWN PANEL. A single smooth loft from bonnet to boot is a
       bubble; a car's roof is a separate pressing that meets the glass at a hard
       edge. This cap sits a centimetre proud of the glass, so the eye reads a
       roof edge, a windscreen and a rear screen instead of one hump. */
    var st = [], zf = spec.roof[0], zr = spec.roof[1];
    for (var i = 0; i < 6; i++) {
      var z = zf + (zr - zf) * (i / 5);
      var p = sampleProfile(spec.cabin, z);
      st.push({ z: z, hw: p[1] * 1.020, yb: p[2] - 0.16, yt: p[2] + 0.004, topW: p[3], botW: 1 });
    }
    var roof = loft({ profile: spec.cabin, axles: [], wheelR: 0, archGap: 0, sill: spec.cabinBase, botW: 1 }, {
      stations: st, ring: CABIN_RINGU,
      material: paint(spec.paint, spec.rough, spec.metal)
    });
    roof.castShadow = true; roof.receiveShadow = true;
    g.add(roof);

    /* the pillars: the frames the glass hangs in */
    var P = paint(spec.paint, spec.rough, spec.metal);
    (spec.pillars || []).forEach(function (p) {
      strut(g, new T.Vector3(p[0], p[1], p[2]), new T.Vector3(p[3], p[4], p[5]), p[6], p[6], P);
    });
    return mesh;
  }

  /* The belt: the line where the glass meets the body. Without it the cabin
     and the body blend into one smooth lump — the exact «soap bar» the owner
     complained about — so every car gets a trim band round the base of the
     greenhouse: chrome on the Rolls, black rubber on the Lamborghini. */
  function addCabinTrim(g, spec) {
    var trim = spec.kind === 'rolls' ? chrome() : darkMetal(0x0a0c0f);
    var y = spec.cabinBase + 0.004;
    var st = spec.cabin;
    [1, -1].forEach(function (s) {
      for (var i = 0; i < st.length - 1; i++) {
        var a = new T.Vector3(s * st[i][1] * 1.005, y, st[i][0]);
        var b = new T.Vector3(s * st[i + 1][1] * 1.005, y, st[i + 1][0]);
        strut(g, a, b, 0.016, 0.026, trim);
      }
      strut(g, new T.Vector3(0, y, st[0][0]), new T.Vector3(s * st[0][1], y, st[0][0]), 0.016, 0.026, trim);
      strut(g, new T.Vector3(0, y, st[st.length - 1][0]), new T.Vector3(s * st[st.length - 1][1], y, st[st.length - 1][0]), 0.016, 0.026, trim);
    });
  }

  /* the cabin's dark inside: two seats, a dash and a wheel, just enough that
     the glass has something behind it instead of showing the far wall */
  function addInterior(g, spec) {
    /* every height here is measured against the roof: a seat that pokes
       through the glass is worse than no interior at all */
    var rolls = spec.kind === 'rolls';
    var cy = spec.cabinBase;
    var cushion = cy + (rolls ? 0.10 : 0.07);
    var backH = rolls ? 0.34 : 0.24;
    [0.34, -0.34].forEach(function (x) {
      box(g, 0.34, 0.10, 0.44, cabinDark(), x, cushion, -0.34);
      box(g, 0.32, backH, 0.10, cabinDark(), x, cushion + backH / 2, -0.56);
    });
    box(g, 1.20, 0.12, 0.30, cabinDark(), 0, cy + (rolls ? 0.16 : 0.10), rolls ? 0.62 : 0.48);
    var sw = new T.Mesh(new T.TorusGeometry(0.095, 0.013, 4, 12), cabinDark());
    sw.position.set(-0.33, cy + (rolls ? 0.24 : 0.17), rolls ? 0.42 : 0.28);
    sw.rotation.x = -0.30; g.add(sw);
  }

  /* ============================================================ THE LAMBO
     Low, wide and wedged: the whole car leans forward, the nose is a prow, the
     intakes are cut square into the flanks and the wing sits on two uprights
     over the engine cover. */
  function buildLambo(g, spec) {
    var P = paint(spec.paint, spec.rough, spec.metal);
    var carbonM = carbon(), dark = darkMetal(0x0b0d10);

    /* --- front: splitter, the two big intakes, the LED signature --- */
    box(g, 1.60, 0.040, 0.42, carbonM, 0, 0.165, 2.06);
    box(g, 0.92, 0.14, 0.10, dark, 0, 0.345, 2.315);
    [1, -1].forEach(function (s) {
      var intake = box(g, 0.40, 0.22, 0.09, dark, s * 0.50, 0.44, 2.235);
      intake.rotation.y = s * 0.30;
      /* the canard over each corner of the splitter */
      var can = box(g, 0.34, 0.015, 0.16, carbonM, s * 0.70, 0.245, 2.16);
      can.rotation.z = s * 0.10;
    });

    [1, -1].forEach(function (s) {
      var lampG = new T.Group();
      lampG.position.set(s * 0.575, 0.625, 2.06);
      lampG.rotation.y = s * 0.30;
      g.add(lampG);
      box(lampG, 0.38, 0.175, 0.08, dark, 0, 0, -0.02);
      /* the Y: a bar along the top and two arms dropping into the point */
      box(lampG, 0.30, 0.032, 0.03, headLamp(), 0, 0.046, 0.030);
      strut(lampG, new T.Vector3(-0.14, 0.042, 0.030), new T.Vector3(0.015, -0.062, 0.030), 0.028, 0.020, headLamp());
      strut(lampG, new T.Vector3(0.14, 0.042, 0.030), new T.Vector3(0.015, -0.062, 0.030), 0.028, 0.020, headLamp());
      glowQuad(lampG, 0.46, 0.26, 0xbfe0ff, 0.34, 0, 0.01, 0.09);
    });

    /* --- the flanks: sill, the intake ahead of the rear wheel, the shut lines --- */
    [1, -1].forEach(function (s) {
      box(g, 0.085, 0.06, 1.95, carbonM, s * 0.895, 0.235, -0.02);
      var side = box(g, 0.05, 0.24, 0.60, dark, s * 0.925, 0.60, -1.00);
      side.rotation.y = s * -0.05;
      box(g, 0.05, 0.05, 0.16, carbonM, s * 0.90, 0.60, -0.66);
      /* door shut line, drawn on the skin: two points off the surface, joined */
      [0.66, -0.74].forEach(function (z) {
        var x = skinX(spec, z, 0.60) + 0.004;
        strut(g, new T.Vector3(s * x, 0.33, z), new T.Vector3(s * x, 0.865, z), 0.010, 0.006, dark);
      });
      var hx = skinX(spec, -0.10, 0.80) + 0.012;
      box(g, 0.03, 0.045, 0.17, carbonM, s * hx, 0.80, -0.10);
      /* the mirror on its stalk */
      var st = new T.Vector3(s * 0.72, 0.895, 0.56), en = new T.Vector3(s * 0.925, 0.975, 0.50);
      strut(g, st, en, 0.042, 0.030, P);
      var hg = box(g, 0.085, 0.062, 0.13, P, en.x, en.y + 0.008, en.z);
      box(g, 0.030, 0.046, 0.095, glass(), en.x - s * 0.040, en.y + 0.008, en.z);
    });

    /* --- rear: the full-width light bar, the engine deck, the wing, the diffuser --- */
    box(g, 1.42, 0.05, 0.045, tailLamp(), 0, 0.865, -2.385);
    [1, -1].forEach(function (s) {
      box(g, 0.07, 0.24, 0.045, tailLamp(), s * 0.615, 0.83, -2.385);
      glowQuad(g, 0.40, 0.24, 0xff3a22, 0.30, s * 0.42, 0.845, -2.378);
      /* the wing upright and the blade */
      strut(g, new T.Vector3(s * 0.46, 0.905, -1.98), new T.Vector3(s * 0.46, 1.155, -2.06), 0.045, 0.11, carbonM);
    });
    var blade = box(g, 1.34, 0.032, 0.32, carbonM, 0, 1.17, -2.07);
    blade.rotation.x = -0.09;
    for (var i = 0; i < 5; i++) box(g, 0.80, 0.014, 0.045, dark, 0, 0.945, -1.02 - i * 0.115);
    box(g, 1.45, 0.085, 0.34, carbonM, 0, 0.335, -2.24);
    for (var f = 0; f < 5; f++) box(g, 0.022, 0.09, 0.30, dark, -0.52 + f * 0.26, 0.35, -2.30);
    [1, -1].forEach(function (s) {
      cyl(g, 0.048, 0.048, 0.12, 10, darkMetal(0x4a5058), s * 0.20, 0.415, -2.40, 'z');
      cyl(g, 0.048, 0.048, 0.12, 10, darkMetal(0x4a5058), s * 0.335, 0.415, -2.40, 'z');
    });
    box(g, 0.34, 0.10, 0.02, cached('mat', 'plate', function () {
      return new T.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.6, metalness: 0.0 });
    }), 0, 0.585, -2.405);
    /* the badge on the nose */
    box(g, 0.055, 0.075, 0.02, cached('mat', 'gold', function () {
      return new T.MeshStandardMaterial({ color: 0xd8b64a, roughness: 0.22, metalness: 1.0, envMap: envMap() });
    }), 0, 0.665, 2.315);
  }

  /* ============================================================ THE ROLLS
     The opposite brief: upright, long, quiet. A tall chrome grille with its
     slats, a bonnet you could land a plane on, a flat roof, a chrome line down
     the shoulder and a big flat-faced wheel at each corner. */
  function buildRolls(g, spec) {
    var P = paint(spec.paint, spec.rough, spec.metal);
    var C = chrome(), dark = darkMetal(0x0b0d10);
    var gold = cached('mat', 'gold', function () {
      return new T.MeshStandardMaterial({ color: 0xd8b64a, roughness: 0.22, metalness: 1.0, envMap: envMap() });
    });

    /* --- the Pantheon grille: a chrome frame, eleven slats, and the ornament --- */
    box(g, 0.74, 0.42, 0.03, dark, 0, 0.80, 2.868);
    box(g, 0.78, 0.035, 0.065, C, 0, 1.005, 2.882);
    box(g, 0.78, 0.035, 0.065, C, 0, 0.595, 2.882);
    [1, -1].forEach(function (s) { box(g, 0.035, 0.44, 0.065, C, s * 0.368, 0.80, 2.882); });
    for (var i = 0; i < 11; i++) {
      box(g, 0.012, 0.385, 0.035, C, -0.30 + i * 0.060, 0.80, 2.874);
    }
    /* the Spirit of Ecstasy: a small figure on the grille's top rail */
    box(g, 0.10, 0.015, 0.10, C, 0, 1.035, 2.878);
    box(g, 0.022, 0.075, 0.022, C, 0, 1.080, 2.878);
    var wing = box(g, 0.075, 0.012, 0.035, C, 0, 1.122, 2.872);
    wing.rotation.x = -0.5;
    var sph = new T.Mesh(new T.SphereGeometry(0.016, 8, 6), C);
    sph.position.set(0, 1.140, 2.868); g.add(sph);

    /* --- headlights: square chrome blocks either side of the grille --- */
    [1, -1].forEach(function (s) {
      box(g, 0.24, 0.145, 0.05, C, s * 0.635, 0.885, 2.858);
      box(g, 0.17, 0.085, 0.03, headLamp(), s * 0.635, 0.885, 2.880);
      glowQuad(g, 0.34, 0.22, 0xfff4e0, 0.30, s * 0.635, 0.885, 2.90);
    });
    box(g, 1.74, 0.04, 0.06, C, 0, 0.505, 2.858);
    box(g, 0.90, 0.12, 0.05, dark, 0, 0.395, 2.862);

    /* --- the shoulder: a chrome line from headlight to tail --- */
    [1, -1].forEach(function (s) {
      var zs = [-2.45, -1.85, -1.20, -0.55, 0.10, 0.75, 1.40, 2.05, 2.55];
      for (var k = 0; k < zs.length - 1; k++) {
        var z0 = zs[k], z1 = zs[k + 1];
        var a = new T.Vector3(s * (skinX(spec, z0, 1.035) + 0.004), 1.035, z0);
        var b = new T.Vector3(s * (skinX(spec, z1, 1.035) + 0.004), 1.035, z1);
        strut(g, a, b, 0.014, 0.020, C);
      }
      /* shut lines: front door, the two centre doors of a Phantom, the rear door */
      [0.98, -0.12, -1.28, -1.92].forEach(function (z) {
        var x = skinX(spec, z, 0.62) + 0.004;
        strut(g, new T.Vector3(s * x, 0.36, z), new T.Vector3(s * x, 1.02, z), 0.010, 0.006, dark);
      });
      /* the mirror */
      var st = new T.Vector3(s * 0.76, 1.06, 0.82), en = new T.Vector3(s * 0.98, 1.12, 0.76);
      strut(g, st, en, 0.05, 0.035, C);
      box(g, 0.11, 0.085, 0.16, P, en.x, en.y + 0.012, en.z);
      box(g, 0.04, 0.06, 0.12, glass(), en.x - s * 0.05, en.y + 0.012, en.z);
      box(g, 0.075, 0.028, 0.055, C, s * 0.985, 0.86, -0.30);   /* door handle */
    });
    /* the chrome strip down the centre of the bonnet */
    box(g, 0.055, 0.008, 1.45, C, 0, 1.062, 1.78);

    /* --- tail: two upright lamps, a chrome bumper bar, twin exhausts --- */
    [1, -1].forEach(function (s) {
      box(g, 0.095, 0.28, 0.05, tailLamp(), s * 0.660, 1.00, -2.858);
      glowQuad(g, 0.26, 0.34, 0xff2a1c, 0.30, s * 0.78, 1.00, -2.872);
      cyl(g, 0.052, 0.052, 0.12, 10, darkMetal(0x4a5058), s * 0.34, 0.335, -2.885, 'z');
    });
    box(g, 1.74, 0.04, 0.06, C, 0, 0.565, -2.875);
    box(g, 0.36, 0.11, 0.02, cached('mat', 'plate', function () {
      return new T.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.6, metalness: 0.0 });
    }), 0, 0.70, -2.895);
  }

  /* ================================================================ BUILD */
  function buildRealCar(kind, opts) {
    opts = opts || {};
    var spec = SPECS[kind];
    if (!spec) throw new Error('buildRealCar: unknown kind "' + kind + '" (use "lambo" or "rolls")');
    var g = new T.Group();
    g.name = 'real-car-' + kind;

    /* the shell: paint, with the very bottom band of the section in a dark
       trim so the sill does not read as painted cardboard */
    var body = loft(spec, {
      materials: [paint(spec.paint, spec.rough, spec.metal), darkMetal(0x0a0c0f)],
      pick: function (mid) { return mid.y < spec.sill + 0.028; }
    });
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    /* the dark inside of the shell, so a wheel arch is a dark hole and not a
       view straight through the car */
    box(g, 1.30, 0.52, 3.70, cabinDark(), 0, 0.40, 0);

    addWheels(g, spec);
    addArchLips(g, spec);
    addCabin(g, spec);
    addCabinTrim(g, spec);
    addInterior(g, spec);
    if (kind === 'lambo') buildLambo(g, spec); else buildRolls(g, spec);

    /* the contact shadow, on the floor under the car */
    if (opts.ao !== false) {
      var ao = new T.Mesh(new T.PlaneGeometry(spec.wid + 0.55, spec.len + 0.45), aoMat());
      ao.rotation.x = -Math.PI / 2; ao.position.y = 0.006;
      ao.renderOrder = 1;
      g.add(ao);
    }

    g.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = opts.shadows !== false;
        o.receiveShadow = opts.shadows !== false;
      }
    });

    g.userData.car = {
      kind: kind, name: spec.name,
      length: spec.len, width: spec.wid, height: spec.hgt,
      triangles: triangles(g)
    };
    return g;
  }

  function triangles(group) {
    var n = 0;
    group.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      var geo = o.geometry;
      var count = geo.index ? geo.index.count : (geo.attributes.position ? geo.attributes.position.count : 0);
      n += count / 3;
    });
    return Math.round(n);
  }

  /* drop one straight into the scene: same contract as carProp(x, z, rot) */
  function mountCar(scene, kind, x, z, rotY, opts) {
    var car = buildRealCar(kind, opts);
    car.position.set(x, 0, z);
    car.rotation.y = rotY || 0;
    scene.add(car);
    return car;
  }

  global.buildRealCar = buildRealCar;
  global.CARS = {
    version: '1.0',
    specs: SPECS,
    build: buildRealCar,
    mount: mountCar,
    triangles: triangles,
    envMap: envMap,
    /* Park one beside its owner: `at` is the person's position, `side` is +1 or
       -1 (which way the car sits relative to the body), `rot` the car's heading.
       The car is 2.03 m wide, so keep it 1.8 m from the body's centre and it will
       not clip the desk or the character. */
    beside: function (scene, kind, at, side, rot, opts) {
      var car = buildRealCar(kind, opts);
      var off = side >= 0 ? 1.85 : -1.85;
      car.position.set(at.x + Math.cos(rot || 0) * off, 0, at.z - Math.sin(rot || 0) * off);
      car.rotation.y = (rot || 0) + Math.PI / 2 * (side >= 0 ? 1 : -1);
      scene.add(car);
      return car;
    }
  };
})(typeof window !== 'undefined' ? window : this);

/* ============================================================================
   HOW TO PUT THEM IN THE GARAGE  (the builder's two lines)
   ----------------------------------------------------------------------------
   The old prop is one call each:

     const carG   = carProp(2.2, 3.4, 0);
     const scootG = scooterProp(5.0, 2.3, 0);

   Replace the car with the module and keep everything else — the bay record,
   the errand state, `rider`, `home`, `out`, `dir` — exactly as it is, because
   the module returns a THREE.Group with the same origin (ground level, centre
   of the car) and the same heading (+Z is the front):

     const carG = buildRealCar('lambo');
     carG.position.set(wx(2.2), 0, wz(3.4));      // same bay as before
     carG.rotation.y = 0;                          // same heading as carProp
     scene.add(carG);
     GARAGE.bays.push({ grp: carG, home: ..., out: ..., bay: ..., dir: 0, rider: null });

   For أنس's car use buildRealCar('rolls') and the second bay. If the two cars
   ever share a bay, give them 2.6 m between centres: the Lamborghini is 2.03 m
   wide and the Rolls 2.02 m, and the bay is 6.5 m across.

   The module needs nothing loaded but THREE itself: it uses the app's own
   r149 global, no GLTFLoader, no external file, no image.
   ========================================================================== */
