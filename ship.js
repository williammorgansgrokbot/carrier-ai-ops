import * as THREE from 'three';

const DECK_Y = 18.4;
const HANGAR_Y = 8.2;
const LEN = 328;
const BEAM = 64;

function noiseFill(g, w, h, alpha) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * alpha;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.9));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.8));
  }
  g.putImageData(img, 0, 0);
}

function makeDeckTexture(low) {
  const w = low ? 1024 : 2048;
  const h = low ? 2048 : 4096;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#3c4046';
  g.fillRect(0, 0, w, h);
  // worn panels
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    g.fillStyle = `rgba(${50 + Math.random() * 40},${52 + Math.random() * 38},${58 + Math.random() * 30},${0.08 + Math.random() * 0.12})`;
    g.fillRect(x, y, 20 + Math.random() * 90, 30 + Math.random() * 140);
  }
  noiseFill(g, w, h, 18);

  const xOf = (x) => ((x + BEAM / 2) / BEAM) * w;
  const zOf = (z) => ((z + LEN / 2) / LEN) * h;
  const line = (x1, z1, x2, z2, color, width) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(xOf(x1), zOf(z1)); g.lineTo(xOf(x2), zOf(z2)); g.stroke();
  };
  const rect = (x, z, bw, bl, color) => {
    g.fillStyle = color;
    g.fillRect(xOf(x - bw / 2), zOf(z - bl / 2), (bw / BEAM) * w, (bl / LEN) * h);
  };

  // landing area centerline (angled ~9°)
  const ang = -9 * Math.PI / 180;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const l0z = -130, l1z = 40;
  for (let i = 0; i < 28; i++) {
    const t0 = i / 28, t1 = (i + 0.55) / 28;
    const z0 = l0z + (l1z - l0z) * t0, z1 = l0z + (l1z - l0z) * t1;
    const x0 = -8 + (z0 + 40) * sa / ca * 0.15 - 6;
    const x1 = -8 + (z1 + 40) * sa / ca * 0.15 - 6;
    // simpler: rotate around mid landing
  }
  // angled centerline by sampling
  g.strokeStyle = 'rgba(235,235,230,0.92)';
  g.lineWidth = Math.max(3, w * 0.0035);
  g.beginPath();
  let started = false;
  for (let z = -135; z <= 55; z += 3) {
    const x = -6 + (z + 40) * Math.tan(ang);
    if (!started) { g.moveTo(xOf(x), zOf(z)); started = true; }
    else g.lineTo(xOf(x), zOf(z));
  }
  g.stroke();
  // dashed edges of landing lane
  g.setLineDash([18, 14]);
  g.lineWidth = Math.max(2, w * 0.0022);
  g.strokeStyle = 'rgba(240,240,230,0.7)';
  for (const off of [-11, 11]) {
    g.beginPath(); started = false;
    for (let z = -135; z <= 55; z += 3) {
      const x = -6 + (z + 40) * Math.tan(ang) + off;
      if (!started) { g.moveTo(xOf(x), zOf(z)); started = true; }
      else g.lineTo(xOf(x), zOf(z));
    }
    g.stroke();
  }
  g.setLineDash([]);

  // rubber streaks on landing area
  for (let i = 0; i < 40; i++) {
    const z = -120 + Math.random() * 150;
    const x = -6 + (z + 40) * Math.tan(ang) + (Math.random() - 0.5) * 16;
    g.strokeStyle = `rgba(10,10,12,${0.08 + Math.random() * 0.14})`;
    g.lineWidth = 2 + Math.random() * 5;
    g.beginPath();
    g.moveTo(xOf(x), zOf(z));
    g.lineTo(xOf(x + (Math.random() - 0.5) * 2), zOf(z + 18 + Math.random() * 28));
    g.stroke();
  }

  // bow catapult tracks (two)
  for (const x of [-12, 8]) {
    line(x, 70, x, 158, 'rgba(20,20,22,0.85)', Math.max(6, w * 0.008));
    line(x - 1.1, 70, x - 1.1, 158, 'rgba(200,200,190,0.35)', 1.5);
    line(x + 1.1, 70, x + 1.1, 158, 'rgba(200,200,190,0.35)', 1.5);
    // shuttle
    rect(x, 78, 3.2, 4.5, 'rgba(30,32,36,0.95)');
  }
  // waist catapult on angle
  {
    const x0 = -18, z0 = -10, x1 = -4, z1 = 70;
    line(x0, z0, x1, z1, 'rgba(20,20,22,0.8)', Math.max(5, w * 0.007));
  }

  // elevator outlines
  const elevs = [
    { x: 24, z: 78, bw: 14, bl: 16 },
    { x: -24, z: 8, bw: 14, bl: 16 },
    { x: 24, z: -88, bw: 14, bl: 16 },
  ];
  g.strokeStyle = 'rgba(230,230,220,0.7)';
  g.lineWidth = 2;
  for (const e of elevs) {
    g.strokeRect(xOf(e.x - e.bw / 2), zOf(e.z - e.bl / 2), (e.bw / BEAM) * w, (e.bl / LEN) * h);
    g.fillStyle = 'rgba(28,30,34,0.45)';
    g.fillRect(xOf(e.x - e.bw / 2), zOf(e.z - e.bl / 2), (e.bw / BEAM) * w, (e.bl / LEN) * h);
  }

  // generic dashed deck edge
  g.setLineDash([12, 10]);
  g.strokeStyle = 'rgba(220,80,40,0.85)';
  g.lineWidth = 3;
  g.strokeRect(xOf(-30.5), zOf(-150), (61 / BEAM) * w, (305 / LEN) * h);
  g.setLineDash([]);

  // parking boxes (generic rectangles, no numbers)
  g.strokeStyle = 'rgba(230,210,80,0.7)';
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const z = 40 + i * 14;
    g.strokeRect(xOf(14), zOf(z), (8 / BEAM) * w, (10 / LEN) * h);
  }
  // foul line (dashed, no numerals)
  g.setLineDash([16, 10]);
  g.strokeStyle = 'rgba(235,235,220,0.85)';
  g.lineWidth = Math.max(3, w * 0.003);
  g.beginPath();
  g.moveTo(xOf(-28), zOf(-140));
  g.lineTo(xOf(-28), zOf(155));
  g.moveTo(xOf(28), zOf(-140));
  g.lineTo(xOf(28), zOf(155));
  g.stroke();
  g.setLineDash([]);
  // landing box chevrons (generic, no ID)
  g.fillStyle = 'rgba(235,235,225,0.55)';
  for (let z = -120; z < 40; z += 18) {
    const x = -6 + (z + 40) * Math.tan(ang);
    g.beginPath();
    g.moveTo(xOf(x - 3), zOf(z));
    g.lineTo(xOf(x), zOf(z + 4));
    g.lineTo(xOf(x + 3), zOf(z));
    g.closePath();
    g.fill();
  }

  // island shadow stain
  g.fillStyle = 'rgba(20,20,22,0.28)';
  g.fillRect(xOf(16), zOf(-55), (14 / BEAM) * w, (52 / LEN) * h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function loftHull() {
  const stations = [
    { z: -160, k: 0.6, w: 13.5, d: 16.5, y: DECK_Y - 0.2 },
    { z: -150, k: 0.25, w: 16, d: 18.5, y: DECK_Y - 0.15 },
    { z: -110, k: 0.15, w: 18, d: 20, y: DECK_Y },
    { z: -50, k: 0.12, w: 19.2, d: 21, y: DECK_Y },
    { z: 20, k: 0.12, w: 19.4, d: 21.2, y: DECK_Y },
    { z: 80, k: 0.16, w: 18, d: 20.2, y: DECK_Y + 0.1 },
    { z: 120, k: 0.28, w: 13.5, d: 17, y: DECK_Y + 0.25 },
    { z: 148, k: 0.7, w: 8, d: 12, y: DECK_Y + 0.5 },
    { z: 164, k: 1.6, w: 3.2, d: 6.5, y: DECK_Y + 0.2 },
    { z: 176, k: 3.4, w: 0.15, d: 0.4, y: 12.5 },
  ];
  const rings = [];
  for (const s of stations) {
    const pts = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 keel -> 1 deck
      const y = s.k + (s.y - s.k) * t;
      let half;
      if (t < 0.18) half = THREE.MathUtils.lerp(0.35, s.w, t / 0.18);
      else if (t < 0.72) half = THREE.MathUtils.lerp(s.w, s.d * 0.92, (t - 0.18) / 0.54);
      else half = THREE.MathUtils.lerp(s.d * 0.92, s.d, (t - 0.72) / 0.28);
      // flare near bow
      if (s.z > 130 && t > 0.7) half += (s.z - 130) * 0.04;
      pts.push(new THREE.Vector3(half, y, s.z));
    }
    rings.push(pts);
  }
  const pos = [], nrm = [], idx = [];
  const pushV = (v) => { pos.push(v.x, v.y, v.z); };
  for (let r = 0; r < rings.length - 1; r++) {
    const a = rings[r], b = rings[r + 1];
    for (let i = 0; i < a.length - 1; i++) {
      const base = pos.length / 3;
      // starboard
      pushV(a[i]); pushV(a[i + 1]); pushV(b[i]); pushV(b[i + 1]);
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      // port (mirror x)
      const p = pos.length / 3;
      const mir = (v) => new THREE.Vector3(-v.x, v.y, v.z);
      pushV(mir(a[i])); pushV(mir(b[i])); pushV(mir(a[i + 1])); pushV(mir(b[i + 1]));
      idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    }
  }
  // transom
  const first = rings[0];
  for (let i = 0; i < first.length - 1; i++) {
    const base = pos.length / 3;
    const L0 = new THREE.Vector3(-first[i].x, first[i].y, first[i].z);
    const L1 = new THREE.Vector3(-first[i + 1].x, first[i + 1].y, first[i + 1].z);
    pushV(first[i]); pushV(L0); pushV(first[i + 1]); pushV(L1);
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: opts.roughness ?? 0.62, metalness: opts.metalness ?? 0.18,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 0,
    flatShading: !!opts.flat, envMapIntensity: 0.8,
  });
}

function box(g, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function buildCarrier(scene, opts = {}) {
  const low = !!opts.low;
  const night = !!opts.night;
  const root = new THREE.Group();
  root.name = 'carrier';
  scene.add(root);

  const hullMat = mat(0x4a5158, { roughness: 0.55, metalness: 0.28 });
  const antifoul = mat(0x2a1a14, { roughness: 0.85, metalness: 0.05 });
  const deckMat = new THREE.MeshStandardMaterial({
    map: makeDeckTexture(low),
    roughness: 0.82, metalness: 0.08, color: 0xffffff,
  });
  const steel = mat(0x5a6168, { roughness: 0.45, metalness: 0.35 });
  const dark = mat(0x1c1e22, { roughness: 0.5, metalness: 0.2 });
  const accent = mat(0x6a7178, { roughness: 0.4, metalness: 0.3 });

  const hull = new THREE.Mesh(loftHull(), hullMat);
  hull.castShadow = hull.receiveShadow = true;
  root.add(hull);

  // antifoul is painted in the hull loft; no extra slab

  // main flight deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(BEAM, 0.7, LEN), deckMat);
  deck.position.set(0, DECK_Y, 4);
  deck.castShadow = deck.receiveShadow = true;
  root.add(deck);

  // angled landing deck extension (port)
  const ang = new THREE.Mesh(new THREE.BoxGeometry(28, 0.65, 200), deckMat);
  ang.position.set(-22, DECK_Y - 0.02, -35);
  ang.rotation.y = THREE.MathUtils.degToRad(-9);
  ang.castShadow = ang.receiveShadow = true;
  root.add(ang);

  // bow flare deck
  const bowDeck = new THREE.Mesh(new THREE.BoxGeometry(36, 0.6, 36), deckMat);
  bowDeck.position.set(-2, DECK_Y + 0.05, 150);
  bowDeck.castShadow = bowDeck.receiveShadow = true;
  root.add(bowDeck);

  // catapult troughs (3D rails)
  const catMats = dark;
  const cats = [];
  for (const [x, z0, z1] of [[-12, 70, 160], [8, 70, 160]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, z1 - z0), catMats);
    rail.position.set(x - 1.15, DECK_Y + 0.45, (z0 + z1) / 2);
    const rail2 = rail.clone(); rail2.position.x = x + 1.15;
    root.add(rail, rail2);
    const jbd = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.28, 6.2), steel);
    jbd.position.set(x, DECK_Y + 0.45, z0 - 1.4);
    jbd.castShadow = true;
    root.add(jbd);
    cats.push({ x, z0, z1, jbd });
  }

  // arresting wires
  const wires = [];
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xc9c4b8, metalness: 0.7, roughness: 0.28 });
  const landingAngle = THREE.MathUtils.degToRad(-9);
  for (let i = 0; i < 4; i++) {
    const z = -108 + i * 14;
    const geo = new THREE.CylinderGeometry(0.06, 0.06, 28, 6);
    const m = new THREE.Mesh(geo, wireMat);
    m.rotation.z = Math.PI / 2;
    m.rotation.y = landingAngle;
    const x = -8 + (z + 40) * Math.tan(landingAngle);
    m.position.set(x, DECK_Y + 0.55, z);
    root.add(m);
    wires.push(m);
  }

  // elevators
  const elevData = [
    { id: 0, x: 28.5, z: 78, w: 15, l: 17 },
    { id: 1, x: -28.5, z: 8, w: 15, l: 17 },
    { id: 2, x: 28.5, z: -88, w: 15, l: 17 },
  ];
  const elevators = elevData.map((e) => {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(e.w - 0.4, 0.45, e.l - 0.4), steel);
    plat.position.set(e.x, DECK_Y, e.z);
    plat.castShadow = plat.receiveShadow = true;
    root.add(plat);
    // shaft well shadow
    const well = new THREE.Mesh(new THREE.BoxGeometry(e.w, DECK_Y - HANGAR_Y, e.l), dark);
    well.position.set(e.x, (DECK_Y + HANGAR_Y) / 2 - 0.4, e.z);
    well.castShadow = true;
    root.add(well);
    return { ...e, plat, yDeck: DECK_Y, yHangar: HANGAR_Y, target: DECK_Y, y: DECK_Y };
  });

  // hangar bay (port mid)
  const hangar = new THREE.Group();
  hangar.position.set(-20.6, 9.2, 6);
  root.add(hangar);
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(10, 9.4, 46), mat(0x16141a, { roughness: 0.9 }));
  cavity.position.set(2.2, 0, 0);
  hangar.add(cavity);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.25, 46), mat(0x2a2c30));
  floor.position.set(2.2, -4.6, 0);
  hangar.add(floor);
  const hangarLight = new THREE.PointLight(0xffc070, 0, 28);
  hangarLight.position.set(1.5, 3.2, 0);
  hangar.add(hangarLight);
  // sliding doors
  const doorMat = mat(0x3a3e44, { roughness: 0.5, metalness: 0.25 });
  const doorGeo = new THREE.BoxGeometry(0.45, 8.6, 22);
  const doorA = new THREE.Mesh(doorGeo, doorMat);
  const doorB = new THREE.Mesh(doorGeo, doorMat);
  doorA.position.set(-5.1, 0, -11.2);
  doorB.position.set(-5.1, 0, 11.2);
  hangar.add(doorA, doorB);
  // parked placeholders added by craft.js via hangar.parkRoot
  const parkRoot = new THREE.Group();
  parkRoot.position.set(1.6, -4.35, 0);
  hangar.add(parkRoot);

  // island / bridge (starboard, mid-aft) — Terminal A
  const island = new THREE.Group();
  island.position.set(20.5, DECK_Y, -18);
  root.add(island);
  const isleMat = mat(0x6a7076, { roughness: 0.48, metalness: 0.22 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(14, 6.5, 28), isleMat);
  base.position.y = 3.25;
  base.castShadow = true;
  island.add(base);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.2, 18), isleMat);
  mid.position.set(-0.4, 8.4, -2);
  mid.castShadow = true;
  island.add(mid);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(12.5, 3.4, 8.5), isleMat);
  bridge.position.set(-0.2, 12.5, 2.2);
  bridge.castShadow = true;
  island.add(bridge);
  // windows
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x0a1218, roughness: 0.15, metalness: 0.6,
    emissive: night ? 0xffd9a0 : 0x0a1218, emissiveIntensity: night ? 0.7 : 0.05,
  });
  for (let i = 0; i < 7; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.15, 1.15), winMat);
    w.position.set(-6.4, 12.55, -1.6 + i * 1.25);
    island.add(w);
    const w2 = w.clone();
    w2.position.set(6.15, 12.55, -1.6 + i * 1.25);
    island.add(w2);
  }
  // stack
  const stack = new THREE.Mesh(new THREE.BoxGeometry(5.5, 8.5, 7.5), mat(0x3e444a, { roughness: 0.55 }));
  stack.position.set(0.6, 16.2, -6.5);
  stack.castShadow = true;
  island.add(stack);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.6, 8.2), dark);
  cap.position.set(0.6, 20.6, -6.5);
  island.add(cap);
  // mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 16, 8), steel);
  mast.position.set(0, 22, -1);
  island.add(mast);
  const yard = new THREE.Mesh(new THREE.BoxGeometry(10, 0.15, 0.15), steel);
  yard.position.set(0, 26.5, -1);
  island.add(yard);
  // spinning air-search radar (horizontal bar)
  const radar = new THREE.Group();
  radar.position.set(0, 28.4, -1);
  island.add(radar);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.18, 0.7), mat(0x888e94, { metalness: 0.45 }));
  radar.add(arm);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.25, 16), accent);
  dish.rotation.x = Math.PI / 2;
  dish.position.set(0, 1.15, 0);
  radar.add(dish);
  const dishRim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.06, 6, 20), steel);
  dishRim.rotation.x = Math.PI / 2;
  dishRim.position.set(0, 1.15, 0);
  radar.add(dishRim);
  const radarLit = new THREE.MeshStandardMaterial({
    color: 0x9aa2a8, metalness: 0.4, roughness: 0.35,
    emissive: 0x44ffcc, emissiveIntensity: 0.35,
  });
  arm.material = radarLit;
  // nav lights on island
  const navRed = new THREE.PointLight(0xff3030, night ? 1.6 : 0, 18);
  navRed.position.set(7.2, 10, 4);
  island.add(navRed);
  const navW = new THREE.PointLight(0xfff4d0, night ? 2.2 : 0, 24);
  navW.position.set(0, 14, 6);
  island.add(navW);

  // bridge wings
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.6, 3.2), isleMat);
  wingL.position.set(-7.5, 12.4, 2.2);
  wingL.castShadow = true;
  island.add(wingL);
  const wingR = wingL.clone();
  wingR.position.x = 7.5;
  island.add(wingR);
  for (let i = 0; i < 5; i++) {
    const ww = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.12), winMat);
    ww.position.set(-9.6 + i * 1.15, 12.45, 3.85);
    island.add(ww);
  }
  // extra window rows on mid and base
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const ww = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.9), winMat);
      ww.position.set(-5.85, 6.8 + row * 2.2, -8 + i * 2.4);
      island.add(ww);
      const ww2 = ww.clone();
      ww2.position.x = 5.7;
      island.add(ww2);
    }
  }
  // second radar array (higher, slower)
  const radar2 = new THREE.Group();
  radar2.position.set(0, 31.2, -1);
  island.add(radar2);
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 0.5), radarLit);
  radar2.add(bar2);
  const dish2 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), accent);
  dish2.position.set(0, 0.7, 0);
  radar2.add(dish2);

  // island floodlights (night)
  const floods = [];
  if (night && !low) {
    for (const [x, z] of [[-6, 8], [6, 8], [0, -12]]) {
      const fl = new THREE.SpotLight(0xffe8c0, 3.2, 70, 0.55, 0.4, 1.1);
      fl.position.set(x, 18, z);
      fl.target.position.set(x * 0.3, 0, z + 10);
      island.add(fl, fl.target);
      floods.push(fl);
    }
  }

  // helicopter pad (aft of island, starboard)
  const pad = new THREE.Group();
  pad.position.set(16, DECK_Y + 0.4, -72);
  root.add(pad);
  const padMesh = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.28, 32), mat(0x2c3036));
  pad.add(padMesh);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.08, 8, 36), mat(0xe8e2c8, { roughness: 0.4 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.18;
  pad.add(ring);

  // deck-edge lights (night)
  const lights = [];
  const bulbGeo = new THREE.SphereGeometry(0.13, 8, 8);
  const mkLight = (color, x, z, intense) => {
    const m = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: night ? 1.8 : 0.05, roughness: 0.4,
    }));
    m.position.set(x, DECK_Y + 0.55, z);
    root.add(m);
    if (night && !low && intense) {
      const p = new THREE.PointLight(color, 0.5, 16);
      p.position.set(x, DECK_Y + 1.2, z);
      root.add(p);
    }
    lights.push(m);
  };
  for (let z = -150; z <= 160; z += 8) {
    mkLight(0xf2f0e6, 31.2, z, z % 24 === 0);
    mkLight(0xf2f0e6, -31.2, z, false);
  }
  // landing centerline lamps
  for (let z = -130; z <= 50; z += 6) {
    const x = -6 + (z + 40) * Math.tan(THREE.MathUtils.degToRad(-9));
    mkLight(0xc8ff9a, x, z, false);
  }

  // life raft canisters along edge
  const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.2, 8), mat(0xc85a2a, { roughness: 0.5 }));
  raft.rotation.z = Math.PI / 2;
  for (let z = -120; z < 120; z += 22) {
    const r = raft.clone();
    r.position.set(31.6, DECK_Y + 0.9, z);
    root.add(r);
    const r2 = raft.clone();
    r2.position.set(-31.6, DECK_Y + 0.9, z + 8);
    root.add(r2);
  }

  // crane aft
  const crane = new THREE.Group();
  crane.position.set(-18, DECK_Y, -140);
  const cbase = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 3), steel);
  cbase.position.y = 2;
  crane.add(cbase);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 18), steel);
  boom.position.set(0, 6.5, 6);
  boom.rotation.x = -0.5;
  crane.add(boom);
  root.add(crane);

  // anchors / hail
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.8), dark);
  shirt.position.set(8, 6, 168);
  root.add(shirt);

  // sponsons / sponsors along the hull sides
  const sponMat = mat(0x4a5158, { roughness: 0.55, metalness: 0.25 });
  for (const [x, z, l] of [[-22, 40, 36], [22, 50, 28], [-22, -70, 32], [22, -110, 24]]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.2, l), sponMat);
    sp.position.set(x, 7.4, z);
    sp.castShadow = true;
    root.add(sp);
  }

  // catwalks along both deck edges
  const walkMat = mat(0x3a3e44, { roughness: 0.6, metalness: 0.2 });
  const railMat = mat(0x8a9096, { roughness: 0.35, metalness: 0.4 });
  for (const x of [-32.4, 32.4]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 300), walkMat);
    walk.position.set(x, DECK_Y - 1.15, 4);
    walk.castShadow = true;
    root.add(walk);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 300), railMat);
    rail.position.set(x + (x > 0 ? 0.65 : -0.65), DECK_Y - 0.7, 4);
    root.add(rail);
  }

  // hull nav lights: red port, green starboard
  const navBulb = (color, x, y, z, lit) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: lit ? 2.4 : 0.15, roughness: 0.3,
    }));
    m.position.set(x, y, z);
    root.add(m);
    if (lit && !low) {
      const p = new THREE.PointLight(color, 1.8, 28);
      p.position.set(x, y, z);
      root.add(p);
    }
  };
  const dusk = !!opts.dusk;
  const litNight = night || dusk;
  navBulb(0xff2a2a, -21.5, 11.5, 165, litNight); // port bow
  navBulb(0x2aff6a, 21.5, 11.5, 165, litNight);  // starboard bow
  navBulb(0xfff4e0, 0, 14, -160, litNight);      // stern white

  const focus = {

    A: new THREE.Vector3(20.5, DECK_Y + 10, -18),
    B: new THREE.Vector3(-24, 8, 6),
    C: new THREE.Vector3(0, DECK_Y + 2, 130),
    D: new THREE.Vector3(-12, DECK_Y + 2, -80),
    E: new THREE.Vector3(24, DECK_Y + 2, 78),
    overview: new THREE.Vector3(0, DECK_Y, 10),
  };

  return {
    root, island, radar, radar2, radarLit, winMat,
    hangar, doorA, doorB, hangarLight, parkRoot,
    elevators, cats, wires, pad, deckY: DECK_Y, hangarY: HANGAR_Y,
    focus, navRed, navW, night,
    hangarOpen: 0, hangarTarget: 0,
    radarOn: true,
  };
}

export function updateCarrier(cv, dt, t, flags) {
  const radarOn = flags.radarOn !== false;
  cv.radarOn = radarOn;
  if (radarOn) {
    cv.radar.rotation.y += dt * 1.15;
    if (cv.radar2) cv.radar2.rotation.y -= dt * 0.72;
  }
  // gentle sea motion
  cv.root.rotation.z = Math.sin(t * 0.37) * 0.014;
  cv.root.rotation.x = Math.sin(t * 0.26 + 0.8) * 0.01;
  const ei = radarOn ? (cv.night ? 0.85 : 0.35) : 0.0;
  cv.radarLit.emissiveIntensity = THREE.MathUtils.damp(cv.radarLit.emissiveIntensity, ei, 6, dt);
  cv.radarLit.emissive.set(radarOn ? 0x44ffcc : 0x220000);
  cv.radarLit.color.set(radarOn ? 0x9aa2a8 : 0x221111);

  cv.hangarTarget = flags.hangarOpen ? 1 : 0;
  cv.hangarOpen = THREE.MathUtils.damp(cv.hangarOpen, cv.hangarTarget, 3.2, dt);
  const o = cv.hangarOpen;
  cv.doorA.position.z = -11.2 - o * 12;
  cv.doorB.position.z = 11.2 + o * 12;
  cv.hangarLight.intensity = o * (cv.night ? 6.5 : 3.2);

  if (flags.elevatorY) {
    cv.elevators.forEach((e, i) => {
      const tgt = flags.elevatorY[i] != null ? flags.elevatorY[i] : e.yDeck;
      e.y = THREE.MathUtils.damp(e.y, tgt, 2.4, dt);
      e.plat.position.y = e.y;
    });
  }

  // subtle wire tension bounce
  cv.wires.forEach((w, i) => {
    w.position.y = cv.deckY + 0.55 + Math.sin(t * 4 + i) * 0.015;
  });
  if (flags.jbdUp) {
    cv.cats.forEach((c, i) => {
      const up = flags.jbdUp[i] ? 1.05 : 0;
      c.jbd.rotation.x = THREE.MathUtils.damp(c.jbd.rotation.x, up, 5, dt);
    });
  }
}
