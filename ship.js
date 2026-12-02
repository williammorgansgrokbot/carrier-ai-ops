import * as THREE from 'three';

export const DECK_Y = 18.4;
export const HANGAR_Y = 8.2;
export const LEN = 328;
export const BEAM = 64;

const _v = new THREE.Vector3();

function noiseFill(g, w, h, amp) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amp;
    d[i] = clamp255(d[i] + n);
    d[i + 1] = clamp255(d[i + 1] + n * 0.92);
    d[i + 2] = clamp255(d[i + 2] + n * 0.85);
  }
  g.putImageData(img, 0, 0);
}
function clamp255(v) { return Math.max(0, Math.min(255, v)); }

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d') };
}

function texFrom(c, opts = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.colorSpace ?? THREE.SRGBColorSpace;
  t.anisotropy = opts.aniso ?? 8;
  t.wrapS = t.wrapT = opts.wrap ?? THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

export function makeDeckMaps(low) {
  const w = low ? 1024 : 2048;
  const h = low ? 2048 : 4096;
  const { c, g } = canvas(w, h);
  const { c: nc, g: ng } = canvas(w, h);
  const { c: rc, g: rg } = canvas(w, h);

  // non-skid base
  g.fillStyle = '#3a3d42';
  g.fillRect(0, 0, w, h);
  // fine grit
  const grit = g.getImageData(0, 0, w, h);
  const gd = grit.data;
  for (let i = 0; i < gd.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    const panel = (((Math.floor((i / 4) % w / 28) + Math.floor((i / 4 / w) / 40)) % 3) === 0) ? -6 : 0;
    gd[i] = clamp255(58 + n + panel);
    gd[i + 1] = clamp255(61 + n * 0.9 + panel);
    gd[i + 2] = clamp255(66 + n * 0.8 + panel);
  }
  g.putImageData(grit, 0, 0);

  // worn patches, oil stains, tire marks
  for (let i = 0; i < 120; i++) {
    g.fillStyle = `rgba(${40 + Math.random() * 50},${42 + Math.random() * 40},${46 + Math.random() * 30},${0.05 + Math.random() * 0.12})`;
    g.fillRect(Math.random() * w, Math.random() * h, 16 + Math.random() * 110, 24 + Math.random() * 180);
  }
  for (let i = 0; i < 28; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const rad = 18 + Math.random() * 70;
    const grd = g.createRadialGradient(x, y, 2, x, y, rad);
    grd.addColorStop(0, 'rgba(12,10,8,0.45)');
    grd.addColorStop(1, 'rgba(12,10,8,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }

  const xOf = (x) => ((x + BEAM / 2) / BEAM) * w;
  const zOf = (z) => ((z + LEN / 2) / LEN) * h;
  const line = (x1, z1, x2, z2, color, width) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(xOf(x1), zOf(z1)); g.lineTo(xOf(x2), zOf(z2)); g.stroke();
  };

  const ang = -9 * Math.PI / 180;
  const landX = (z) => -6 + (z + 40) * Math.tan(ang);

  // rubber burnout on landing area
  for (let i = 0; i < 90; i++) {
    const z = -128 + Math.random() * 175;
    const x = landX(z) + (Math.random() - 0.5) * 18;
    g.strokeStyle = `rgba(8,8,10,${0.1 + Math.random() * 0.22})`;
    g.lineWidth = 2 + Math.random() * 7;
    g.beginPath();
    g.moveTo(xOf(x), zOf(z));
    g.lineTo(xOf(x + (Math.random() - 0.5) * 1.6), zOf(z + 16 + Math.random() * 36));
    g.stroke();
  }

  // landing centerline + edges
  g.strokeStyle = 'rgba(236,236,228,0.95)';
  g.lineWidth = Math.max(3, w * 0.0036);
  g.beginPath();
  for (let z = -138, first = true; z <= 58; z += 2) {
    const x = landX(z);
    if (first) { g.moveTo(xOf(x), zOf(z)); first = false; } else g.lineTo(xOf(x), zOf(z));
  }
  g.stroke();
  g.setLineDash([20, 14]);
  g.lineWidth = Math.max(2, w * 0.0024);
  g.strokeStyle = 'rgba(236,236,228,0.75)';
  for (const off of [-11.5, 11.5]) {
    g.beginPath();
    for (let z = -138, first = true; z <= 58; z += 2) {
      const x = landX(z) + off;
      if (first) { g.moveTo(xOf(x), zOf(z)); first = false; } else g.lineTo(xOf(x), zOf(z));
    }
    g.stroke();
  }
  g.setLineDash([]);

  // drop bar / meatball lineup lights painted
  g.fillStyle = 'rgba(236,236,228,0.85)';
  for (let z = -130; z < 40; z += 16) {
    const x = landX(z);
    g.beginPath();
    g.moveTo(xOf(x - 3.2), zOf(z));
    g.lineTo(xOf(x), zOf(z + 4.2));
    g.lineTo(xOf(x + 3.2), zOf(z));
    g.closePath(); g.fill();
  }

  // catapult tracks
  for (const x of [-12, 8]) {
    line(x, 68, x, 160, 'rgba(18,18,20,0.92)', Math.max(7, w * 0.009));
    line(x - 1.15, 68, x - 1.15, 160, 'rgba(200,200,188,0.4)', 2);
    line(x + 1.15, 68, x + 1.15, 160, 'rgba(200,200,188,0.4)', 2);
    g.fillStyle = 'rgba(28,30,34,0.95)';
    g.fillRect(xOf(x - 1.6), zOf(76), (3.2 / BEAM) * w, (5 / LEN) * h);
  }
  // waist cat
  line(-18, -8, -3, 72, 'rgba(18,18,20,0.85)', Math.max(6, w * 0.0075));

  // foul lines
  g.setLineDash([18, 11]);
  g.strokeStyle = 'rgba(232,80,36,0.88)';
  g.lineWidth = 3;
  g.strokeRect(xOf(-30.6), zOf(-152), (61.2 / BEAM) * w, (310 / LEN) * h);
  g.setLineDash([]);

  g.setLineDash([16, 10]);
  g.strokeStyle = 'rgba(236,236,224,0.8)';
  g.lineWidth = Math.max(3, w * 0.003);
  g.beginPath();
  g.moveTo(xOf(-27.5), zOf(-148)); g.lineTo(xOf(-27.5), zOf(158));
  g.moveTo(xOf(27.5), zOf(-148)); g.lineTo(xOf(27.5), zOf(158));
  g.stroke();
  g.setLineDash([]);

  // parking boxes
  g.strokeStyle = 'rgba(230,210,80,0.72)';
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) g.strokeRect(xOf(14), zOf(36 + i * 14), (8 / BEAM) * w, (10 / LEN) * h);
  for (let i = 0; i < 4; i++) g.strokeRect(xOf(13), zOf(-36 - i * 14), (8 / BEAM) * w, (10 / LEN) * h);

  // island stain
  g.fillStyle = 'rgba(16,16,18,0.32)';
  g.fillRect(xOf(14), zOf(-48), (16 / BEAM) * w, (48 / LEN) * h);

  // pad circle
  g.strokeStyle = 'rgba(230,224,200,0.8)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(xOf(16), zOf(-72), (7.6 / BEAM) * w, 0, Math.PI * 2);
  g.stroke();

  // normal + roughness maps
  ng.fillStyle = '#8080ff';
  ng.fillRect(0, 0, w, h);
  rg.fillStyle = '#c6c6c6';
  rg.fillRect(0, 0, w, h);
  // non-skid bump
  const ni = ng.getImageData(0, 0, w, h);
  const ri = rg.getImageData(0, 0, w, h);
  const nd = ni.data, rd = ri.data;
  for (let i = 0; i < nd.length; i += 4) {
    const n = Math.random();
    nd[i] = clamp255(128 + (n - 0.5) * 36);
    nd[i + 1] = clamp255(128 + (Math.random() - 0.5) * 36);
    nd[i + 2] = 255;
    rd[i] = rd[i + 1] = rd[i + 2] = clamp255(150 + n * 70);
  }
  ng.putImageData(ni, 0, 0);
  rg.putImageData(ri, 0, 0);

  const map = texFrom(c, { aniso: low ? 4 : 8 });
  const normalMap = texFrom(nc, { colorSpace: THREE.NoColorSpace, aniso: low ? 4 : 8 });
  const roughnessMap = texFrom(rc, { colorSpace: THREE.NoColorSpace, aniso: low ? 4 : 8 });
  return { map, normalMap, roughnessMap };
}

export function makeHullMaps(low) {
  const w = low ? 512 : 1024, h = low ? 1024 : 2048;
  const { c, g } = canvas(w, h);
  const { c: nc, g: ng } = canvas(w, h);
  g.fillStyle = '#4c545c';
  g.fillRect(0, 0, w, h);
  // vertical rust / grime streaks (u = length, v = height)
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * w;
    const grd = g.createLinearGradient(x, 0, x, h);
    grd.addColorStop(0, 'rgba(80,60,40,0)');
    grd.addColorStop(0.3, `rgba(${90 + Math.random() * 40},${50 + Math.random() * 20},${30},${0.08 + Math.random() * 0.18})`);
    grd.addColorStop(1, `rgba(60,35,20,${0.15 + Math.random() * 0.2})`);
    g.fillStyle = grd;
    g.fillRect(x, 0, 1 + Math.random() * 3.5, h);
  }
  // panel lines
  g.strokeStyle = 'rgba(20,22,26,0.28)';
  g.lineWidth = 1;
  for (let y = 0; y < h; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let x = 0; x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  noiseFill(g, w, h, 14);

  ng.fillStyle = '#8080ff';
  ng.fillRect(0, 0, w, h);
  ng.strokeStyle = 'rgba(40,40,80,0.55)';
  ng.lineWidth = 2;
  for (let y = 0; y < h; y += 36) { ng.beginPath(); ng.moveTo(0, y); ng.lineTo(w, y); ng.stroke(); }
  for (let x = 0; x < w; x += 48) { ng.beginPath(); ng.moveTo(x, 0); ng.lineTo(x, h); ng.stroke(); }

  const map = texFrom(c, { wrap: THREE.RepeatWrapping, aniso: low ? 4 : 8 });
  map.repeat.set(2, 1);
  const normalMap = texFrom(nc, { colorSpace: THREE.NoColorSpace, wrap: THREE.RepeatWrapping, aniso: low ? 4 : 8 });
  normalMap.repeat.set(2, 1);
  return { map, normalMap };
}

function halfSection(s, t) {
  // t: 0 keel center -> 1 sheer. Returns {x, y}
  const keel = s.keel, sy = s.sy;
  const y = keel + (sy - keel) * t;
  // beam curve: narrow keel, full at waterline (~y=0), slight tumblehome then flare to sheer
  const yN = (y - keel) / Math.max(0.001, sy - keel);
  let beam;
  if (yN < 0.12) beam = THREE.MathUtils.lerp(0.15 + s.bulb * 2.2, s.wl * 0.72, yN / 0.12);
  else if (yN < 0.38) beam = THREE.MathUtils.lerp(s.wl * 0.72, s.wl, (yN - 0.12) / 0.26);
  else if (yN < 0.72) beam = THREE.MathUtils.lerp(s.wl, s.mid, (yN - 0.38) / 0.34);
  else beam = THREE.MathUtils.lerp(s.mid, s.sh, (yN - 0.72) / 0.28);
  // bulbous bow: inflate lower section and push it a little fuller
  if (s.bulb > 0 && yN < 0.45) {
    const b = Math.sin((yN / 0.45) * Math.PI) * s.bulb;
    beam += b * 3.4;
  }
  return { x: beam, y };
}

function interpStation(a, b, u) {
  const k = (n) => a[n] + (b[n] - a[n]) * u;
  return { z: k('z'), keel: k('keel'), wl: k('wl'), mid: k('mid'), sh: k('sh'), sy: k('sy'), bulb: k('bulb') };
}

function loftHull(low) {
  const key = [
    { z: -166.5, keel: -8.8, wl: 15.8, mid: 17.4, sh: 18.4, sy: 17.9, bulb: 0 },
    { z: -158, keel: -10.6, wl: 17.0, mid: 18.5, sh: 19.0, sy: 17.98, bulb: 0 },
    { z: -130, keel: -11.4, wl: 18.0, mid: 19.3, sh: 19.6, sy: 18.08, bulb: 0 },
    { z: -90, keel: -11.6, wl: 18.6, mid: 19.7, sh: 19.9, sy: 18.12, bulb: 0 },
    { z: -40, keel: -11.7, wl: 18.8, mid: 19.9, sh: 20.1, sy: 18.16, bulb: 0 },
    { z: 10, keel: -11.6, wl: 18.7, mid: 19.8, sh: 20.0, sy: 18.16, bulb: 0 },
    { z: 55, keel: -11.4, wl: 18.2, mid: 19.3, sh: 19.6, sy: 18.22, bulb: 0 },
    { z: 95, keel: -11.0, wl: 16.8, mid: 18.1, sh: 18.8, sy: 18.28, bulb: 0 },
    { z: 125, keel: -10.2, wl: 15.2, mid: 16.8, sh: 22.2, sy: 18.38, bulb: 0.08 },
    { z: 146, keel: -8.8, wl: 11.6, mid: 13.6, sh: 18.8, sy: 18.48, bulb: 0.3 },
    { z: 158, keel: -7.0, wl: 7.8, mid: 9.6, sh: 14.6, sy: 18.32, bulb: 0.75 },
    { z: 166, keel: -5.4, wl: 5.0, mid: 6.6, sh: 9.6, sy: 17.7, bulb: 1.05 },
    { z: 171, keel: -6.6, wl: 3.6, mid: 2.4, sh: 0.9, sy: 15.8, bulb: 1.05 },
    { z: 175.5, keel: -4.8, wl: 2.2, mid: 1.0, sh: 0.3, sy: 8.4, bulb: 0.9 },
    { z: 178.8, keel: -2.0, wl: 0.7, mid: 0.55, sh: 0.18, sy: 2.8, bulb: 0.35 },
  ];
  const steps = low ? 10 : 14;
  const nSeg = low ? 18 : 28;
  // densify stations
  const stations = [];
  for (let i = 0; i < key.length - 1; i++) {
    const div = i >= key.length - 5 ? Math.max(2, Math.round(nSeg / 8)) : Math.max(1, Math.round(nSeg / 12));
    for (let d = 0; d < div; d++) stations.push(interpStation(key[i], key[i + 1], d / div));
  }
  stations.push(key[key.length - 1]);

  const rings = stations.map((s) => {
    const pts = [];
    // keel center, then starboard up to sheer, then port sheer back down (no duplicate keel)
    const keelP = halfSection(s, 0);
    pts.push(new THREE.Vector3(0, keelP.y, s.z));
    for (let i = 1; i <= steps; i++) {
      const p = halfSection(s, i / steps);
      pts.push(new THREE.Vector3(p.x, p.y, s.z));
    }
    for (let i = steps; i >= 1; i--) {
      const p = halfSection(s, i / steps);
      pts.push(new THREE.Vector3(-p.x, p.y, s.z));
    }
    return pts;
  });

  const pos = [], nrm = [], uv = [], col = [], idx = [];
  const z0 = stations[0].z, z1 = stations[stations.length - 1].z, span = z1 - z0;
  const push = (v, u, vv, y) => {
    pos.push(v.x, v.y, v.z);
    uv.push(u, vv);
    // vertex color: antifoul / boot / topside
    let r = 0.30, g = 0.33, b = 0.37;
    if (y < -0.15) { r = 0.18; g = 0.10; b = 0.07; }
    else if (y < 1.15) { r = 0.08; g = 0.08; b = 0.09; }
    else if (y < 2.0) { r = 0.22; g = 0.24; b = 0.26; }
    col.push(r, g, b);
  };

  const count = rings[0].length;
  for (let r = 0; r < rings.length - 1; r++) {
    const a = rings[r], b = rings[r + 1];
    const ua = (stations[r].z - z0) / span, ub = (stations[r + 1].z - z0) / span;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const base = pos.length / 3;
      const va = i / count, vb = j / count;
      push(a[i], ua, va, a[i].y);
      push(a[j], ua, vb, a[j].y);
      push(b[i], ub, va, b[i].y);
      push(b[j], ub, vb, b[j].y);
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }
  // transom cap (first ring, closed fan from centroid)
  const first = rings[0];
  const c0 = new THREE.Vector3();
  first.forEach((p) => c0.add(p));
  c0.multiplyScalar(1 / first.length);
  const uA = 0;
  for (let i = 0; i < first.length; i++) {
    const j = (i + 1) % first.length;
    const base = pos.length / 3;
    push(c0, uA, 0.5, c0.y);
    push(first[j], uA, j / first.length, first[j].y);
    push(first[i], uA, i / first.length, first[i].y);
    idx.push(base, base + 1, base + 2);
  }
  // stem cap (last ring)
  const last = rings[rings.length - 1];
  const c1 = new THREE.Vector3();
  last.forEach((p) => c1.add(p));
  c1.multiplyScalar(1 / last.length);
  for (let i = 0; i < last.length; i++) {
    const j = (i + 1) % last.length;
    const base = pos.length / 3;
    push(c1, 1, 0.5, c1.y);
    push(last[i], 1, i / last.length, last[i].y);
    push(last[j], 1, j / last.length, last[j].y);
    idx.push(base, base + 1, base + 2);
  }
  // close the open sheer? rings already go sheer-to-sheer around the bottom,
  // they do not include a top deck face. Add a sheer cap so the volume is closed
  // (deck will sit on top, slightly overlapping).
  const sheerI = steps; // starboard sheer index
  const sheerJ = steps + 1; // first port sheer (next after sb sheer)... 
  // ring layout: 0 = keel sb (x~0), 1..steps = up to sb sheer, steps+1 .. count-1 = port down to near keel
  // Port sheer is index `steps + 0`? After sb sheer (i=steps), we start i=steps-1 port. So port sheer is the first port point = index steps+0? 
  // i from steps-1 down to 1: first pushed is i=steps-1 (just below sheer) — WAIT I skipped sheer duplicate.
  // I did: sb 0..steps inclusive (steps = sheer sb). Then port i=steps-1 down to 1 (NOT port sheer!).
  // That's a bug — port sheer is missing, we go from sb sheer to just-below-port-sheer.
  // Fix in the ring builder above... I'll fix here if needed.
  // Actually looking at the loop: after sb sheer (t=1), we start at t=(steps-1)/steps which is just below sheer on port. There's a gap at port sheer AND we never add a top cap between sheers.
  // I'll add a top strip between sb sheer (index steps) and a synthetic port sheer, plus I should include port sheer in the ring.
  // Since this function is already generating, I'll add port sheer into rings by regenerating — the source above will be corrected.

  // close the top at the sheer so the hull is a watertight solid (deck overlaps this face)
  const si = steps;           // starboard sheer
  const pi = steps + 1;       // port sheer
  for (let r = 0; r < rings.length - 1; r++) {
    const a = rings[r], b = rings[r + 1];
    const ua = (stations[r].z - z0) / span, ub = (stations[r + 1].z - z0) / span;
    const base = pos.length / 3;
    // colour the cap as upper hull grey (not boot-top) even where the stem sheer dips low
    push(a[si], ua, 1, 18);
    push(a[pi], ua, 1, 18);
    push(b[si], ub, 1, 18);
    push(b[pi], ub, 1, 18);
    idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.2,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.ei ?? 0,
    envMapIntensity: opts.env ?? 1.0,
    vertexColors: !!opts.vc,
    map: opts.map || null,
    normalMap: opts.normalMap || null,
    roughnessMap: opts.roughnessMap || null,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}

function mesh(geo, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = o.receiveShadow = true;
  return o;
}

function box(m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  return mesh(new THREE.BoxGeometry(sx, sy, sz), m, x, y, z, rx, ry, rz);
}

const UP_Y = new THREE.Vector3(0, 1, 0);

const ELEV = [
  { id: 0, x: 28.5, z: 78, w: 15, l: 17, side: 1 },
  { id: 1, x: -28.5, z: 8, w: 15, l: 17, side: -1 },
  { id: 2, x: 28.5, z: -88, w: 15, l: 17, side: 1 },
];

function buildDeckShape() {
  // Carrier flight-deck plan, notches for deck-edge elevators. CCW in (x, z).
  // Starboard notches around E0 (z=78) and E2 (z=-88); port notch around E1 (z=8).
  const pts = [
    [-28.0, -164],
    [-33.0, -148],
    [-35.0, -110],
    [-35.5, -60],
    [-34.5, -20],
    // port elevator notch: true cut-out, the platform rides outside the slab
    [-34.55, 8 - 8.35],
    [-21.1, 8 - 8.35],
    [-21.1, 8 + 8.35],
    [-34.55, 8 + 8.35],
    [-34.5, 30],
    [-35.0, 55],
    [-30.0, 95],
    [-24.0, 128],
    [-16.5, 154],
    [-8.0, 167],
    [0.0, 171.5],
    [9.5, 168],
    [17.5, 156],
    [23.5, 138],
    [26.5, 112],
    [27.5, 94],
    // starboard fwd elevator notch
    [27.45, 78 + 8.35],
    [21.1, 78 + 8.35],
    [21.1, 78 - 8.35],
    [27.6, 78 - 8.35],
    [28.0, 50],
    [31.0, 18],
    [33.0, -20],
    [33.0, -50],
    [32.0, -70],
    // starboard aft elevator
    [31.6, -88 + 8.35],
    [21.1, -88 + 8.35],
    [21.1, -88 - 8.35],
    [31.4, -88 - 8.35],
    [31.0, -110],
    [30.0, -140],
    [25.5, -164],
  ];
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

const DECK_PTS_PORT = [[-164, -28.0], [-148, -33.0], [-110, -35.0], [-60, -35.5], [-20, -34.5], [30, -34.5], [55, -35.0], [95, -30.0], [128, -24.0], [154, -16.5], [167, -8]];
const DECK_PTS_STBD = [[-164, 25.5], [-140, 30.0], [-110, 31.0], [-70, 32.0], [-50, 33.0], [-20, 33.0], [18, 31.0], [50, 28.0], [94, 27.5], [112, 26.5], [138, 23.5], [156, 17.5], [168, 9.5]];
function deckEdge(side, z) {
  const k = side < 0 ? DECK_PTS_PORT : DECK_PTS_STBD;
  if (z <= k[0][0]) return k[0][1];
  for (let i = 0; i < k.length - 1; i++) {
    if (z <= k[i + 1][0]) return k[i][1] + (k[i + 1][1] - k[i][1]) * (z - k[i][0]) / (k[i + 1][0] - k[i][0]);
  }
  return k[k.length - 1][1];
}

function inNotch(side, z0, z1) {
  const r = side > 0 ? [[69.0, 87.0], [-97.0, -79.0]] : [[-1.0, 17.0]];
  return r.some(([a, b]) => z1 > a && z0 < b);
}

function addRailing(parent, matRail, matPost, from, to, y, height = 0.85, spacing = 2.2, out = 0) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.5) return;
  const nx = -dz / len, nz = dx / len;
  const bar = box(matRail,
    (from.x + to.x) / 2 + nx * out, y + height, (from.z + to.z) / 2 + nz * out,
    0.05, 0.05, len);
  bar.rotation.y = Math.atan2(dx, dz);
  parent.add(bar);
  const mid = box(matRail,
    (from.x + to.x) / 2 + nx * out, y + height * 0.5, (from.z + to.z) / 2 + nz * out,
    0.04, 0.04, len);
  mid.rotation.y = Math.atan2(dx, dz);
  parent.add(mid);
}

// ---- v5 island: tapered, chamfered superstructure with mast, yards, arrays ----
function octRing(a, b, c, cx, cz, y) {
  return [
    [cx + a, cz - b + c], [cx + a, cz + b - c], [cx + a - c, cz + b], [cx - a + c, cz + b],
    [cx - a, cz + b - c], [cx - a, cz - b + c], [cx - a + c, cz - b], [cx + a - c, cz - b],
  ].map(([x, z]) => new THREE.Vector3(x, y, z));
}

function prismGeo(r0, r1, caps = true) {
  const P = [], U = [];
  const n = r0.length;
  const c0 = new THREE.Vector3(), c1 = new THREE.Vector3();
  r0.forEach((p) => c0.add(p)); c0.divideScalar(n);
  r1.forEach((p) => c1.add(p)); c1.divideScalar(n);
  const tri = (a, b, c, ua, ub, uc, wantOut) => {
    const e1 = new THREE.Vector3().subVectors(b, a), e2 = new THREE.Vector3().subVectors(c, a);
    const nn = new THREE.Vector3().crossVectors(e1, e2);
    if (nn.dot(wantOut) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { P.push(p.x, p.y, p.z); U.push(u[0], u[1]); }
  };
  let per = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const b0 = r0[i], b1 = r0[j], t0 = r1[i], t1 = r1[j];
    const len = b0.distanceTo(b1);
    const mid = new THREE.Vector3().addVectors(b0, b1).add(t0).add(t1).multiplyScalar(0.25);
    const cm = new THREE.Vector3().addVectors(c0, c1).multiplyScalar(0.5);
    const out = new THREE.Vector3(mid.x - cm.x, 0, mid.z - cm.z);
    const s = 1 / 5;
    const ub0 = [per * s, b0.y * s], ub1 = [(per + len) * s, b1.y * s];
    const ut0 = [per * s, t0.y * s], ut1 = [(per + len) * s, t1.y * s];
    tri(b0, b1, t1, ub0, ub1, ut1, out);
    tri(b0, t1, t0, ub0, ut1, ut0, out);
    per += len;
  }
  if (caps) {
    const up = new THREE.Vector3(0, 1, 0), dn = new THREE.Vector3(0, -1, 0);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri(c1, r1[i], r1[j], [c1.x / 5, c1.z / 5], [r1[i].x / 5, r1[i].z / 5], [r1[j].x / 5, r1[j].z / 5], up);
      tri(c0, r0[i], r0[j], [c0.x / 5, c0.z / 5], [r0[i].x / 5, r0[i].z / 5], [r0[j].x / 5, r0[j].z / 5], dn);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals();
  return g;
}

// Tapered chamfered block. Returns mesh + rings.
function taper(m, o) {
  const cx = o.cx || 0, cz = o.cz || 0;
  const r0 = octRing(o.a0, o.b0, o.c0, cx, cz, o.y);
  const r1 = octRing(o.a1, o.b1, o.c1, cx + (o.dx || 0), cz + (o.dz || 0), o.y + o.h);
  const me = new THREE.Mesh(prismGeo(r0, r1), m);
  me.castShadow = me.receiveShadow = true;
  return { mesh: me, r0, r1 };
}

// place a thin box on face i of a tapered block at fraction u along the edge and hf of height
function onFace(blk, i, u, hf, w, hgt, m, depth = 0.08, push = 0.03) {
  const n = blk.r0.length, j = (i + 1) % n;
  const b = new THREE.Vector3().lerpVectors(blk.r0[i], blk.r0[j], u);
  const t = new THREE.Vector3().lerpVectors(blk.r1[i], blk.r1[j], u);
  const p = new THREE.Vector3().lerpVectors(b, t, hf);
  const edge = new THREE.Vector3().subVectors(blk.r0[j], blk.r0[i]).normalize();
  const upv = new THREE.Vector3().subVectors(t, b).normalize();
  const nrm = new THREE.Vector3().crossVectors(upv, edge).normalize();
  // ensure outward
  const cen = new THREE.Vector3(); blk.r0.forEach((q) => cen.add(q)); cen.divideScalar(n);
  if (nrm.dot(new THREE.Vector3(p.x - cen.x, 0, p.z - cen.z)) < 0) nrm.negate();
  const xAxis = new THREE.Vector3().crossVectors(upv, nrm).normalize();
  const basis = new THREE.Matrix4().makeBasis(xAxis, upv, nrm);
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, depth), m);
  me.quaternion.setFromRotationMatrix(basis);
  me.position.copy(p).addScaledVector(nrm, push);
  me.castShadow = false; me.receiveShadow = true;
  return me;
}

function edgeLen(r, i) { return r[i].distanceTo(r[(i + 1) % r.length]); }

// railing (posts + 2 rails) around a ring, optionally skipping edges
function ringRail(parent, ring, m, skip = [], h = 1.0, low = false) {
  const n = ring.length;
  const posts = [];
  for (let i = 0; i < n; i++) {
    if (skip.includes(i)) continue;
    const a = ring[i], b = ring[(i + 1) % n];
    const len = a.distanceTo(b);
    const ang = Math.atan2(b.x - a.x, b.z - a.z);
    for (const hh of low ? [h] : [h, h * 0.5]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), m);
      r.position.set((a.x + b.x) / 2, a.y + hh, (a.z + b.z) / 2);
      r.rotation.y = ang;
      parent.add(r);
    }
    const k = Math.max(1, Math.round(len / 1.4));
    for (let s = 0; s < k; s++) posts.push(new THREE.Vector3().lerpVectors(a, b, s / k));
  }
  if (!posts.length) return;
  const pg = new THREE.BoxGeometry(0.05, h, 0.05);
  const im = new THREE.InstancedMesh(pg, m, posts.length);
  const d = new THREE.Object3D();
  posts.forEach((p, i) => { d.position.set(p.x, p.y + h / 2, p.z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.castShadow = false;
  parent.add(im);
}

function strut(parent, m, a, b, r = 0.08, seg = 5) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  me.position.copy(a).addScaledVector(dir, 0.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  me.castShadow = true;
  parent.add(me);
  return me;
}

function buildIsland(night, low, mats, models) {
  const { isle, dark, steel, accent, winMat, radarLit } = mats;
  const island = new THREE.Group();
  island.position.set(20.5, DECK_Y, -18);
  const rail = mat(0x9aa0a6, { roughness: 0.35, metalness: 0.5 });
  const ledgeMat = mat(0x5d646b, { roughness: 0.6, metalness: 0.25 });
  const arrayMat = mat(0x30353b, { roughness: 0.42, metalness: 0.4, env: 1.2 });
  const frameMat = mat(0x80878e, { roughness: 0.4, metalness: 0.4 });
  const doorMat = mat(0x3c4147, { roughness: 0.5, metalness: 0.3 });
  const dome = mat(0xe4e6e2, { roughness: 0.38, metalness: 0.05, env: 0.9 });
  const add = (b) => { island.add(b.mesh); return b; };
  const ledge = (a, b, c, cz, y, skip = []) => {
    const L = add(taper(ledgeMat, { a0: a, b0: b, c0: c, a1: a, b1: b, c1: c, cz, y: y - 0.22, h: 0.22 }));
    ringRail(island, L.r1, rail, skip, 1.0, low);
    return L;
  };

  // level 0 deckhouse
  const L0 = add(taper(isle, { a0: 7.5, b0: 15.0, c0: 3.2, a1: 7.0, b1: 14.2, c1: 3.0, y: 0, h: 4.6 }));
  ledge(7.85, 14.9, 3.4, 0, 4.6);
  // level 1
  const L1 = add(taper(isle, { a0: 6.7, b0: 13.2, c0: 2.8, a1: 6.2, b1: 12.2, c1: 2.5, cz: -0.6, y: 4.6, h: 3.8 }));
  ledge(7.0, 13.1, 3.0, -0.6, 8.4);
  // level 2
  const L2 = add(taper(isle, { a0: 5.9, b0: 11.0, c0: 2.4, a1: 5.3, b1: 10.0, c1: 2.1, cz: -1.0, y: 8.4, h: 3.4 }));
  // core under the bridge / pri-fly so nothing floats
  add(taper(isle, { a0: 4.2, b0: 6.4, c0: 1.4, a1: 4.0, b1: 6.2, c1: 1.3, cz: -1.2, y: 11.8, h: 2.7 }));

  // navigation bridge (fore), glass band flares outward
  const bz = 2.8;
  add(taper(isle, { a0: 6.2, b0: 4.6, c0: 1.7, a1: 6.3, b1: 4.7, c1: 1.75, cz: bz, y: 11.8, h: 0.6 }));
  const glass = add(taper(winMat, { a0: 6.3, b0: 4.7, c0: 1.75, a1: 6.8, b1: 5.1, c1: 1.9, cz: bz, y: 12.4, h: 1.5 }));
  const roofB = add(taper(isle, { a0: 6.9, b0: 5.2, c0: 1.95, a1: 6.5, b1: 4.85, c1: 1.8, cz: bz, y: 13.9, h: 0.6 }));
  // pri-fly (aft, cantilevered to port toward the landing area)
  const px = -2.2, pz = -6.4;
  add(taper(isle, { a0: 4.0, b0: 3.4, c0: 1.3, a1: 4.1, b1: 3.5, c1: 1.35, cx: px, cz: pz, y: 11.8, h: 0.8 }));
  const glassP = add(taper(winMat, { a0: 4.1, b0: 3.5, c0: 1.35, a1: 4.6, b1: 3.9, c1: 1.5, cx: px, cz: pz, y: 12.6, h: 1.6 }));
  add(taper(isle, { a0: 4.7, b0: 4.0, c0: 1.55, a1: 4.35, b1: 3.7, c1: 1.4, cx: px, cz: pz, y: 14.2, h: 0.5 }));
  // mullions on both glass bands
  if (!low) {
    const mull = [];
    for (const g of [glass, glassP]) {
      for (let i = 0; i < 8; i++) {
        const L = edgeLen(g.r0, i);
        const k = Math.max(1, Math.round(L / 1.25));
        for (let s = 0; s <= k; s++) mull.push([g, i, s / k]);
      }
    }
    mull.forEach(([g, i, u]) => island.add(onFace(g, i, u, 0.5, 0.07, 1.62, dark, 0.07, 0.03)));
  }
  // bridge wings with railings
  for (const s of [-1, 1]) {
    const w = box(ledgeMat, s * 8.1, 12.3, bz + 1.6, 2.6, 0.22, 2.8);
    island.add(w);
    const r = octRing(1.3, 1.4, 0.3, s * 8.1, bz + 1.6, 12.41);
    ringRail(island, r, rail, [s > 0 ? 4 : 0], 1.0, low);
    island.add(box(steel, s * 8.1, 11.4, bz + 1.6, 0.18, 1.8, 0.18, 0, 0, s * 0.5));
  }
  // flat ledge on bridge roof
  ringRail(island, roofB.r1.map((p) => p.clone()), rail, [], 0.8, true);

  // mast house with four planar array faces
  const L4 = add(taper(isle, { a0: 4.6, b0: 4.6, c0: 1.4, a1: 3.4, b1: 3.4, c1: 1.0, cz: -0.5, y: 14.5, h: 4.6 }));
  for (const i of [0, 2, 4, 6]) {
    island.add(onFace(L4, i, 0.5, 0.5, 2.85, 3.05, frameMat, 0.12, 0.04));
    island.add(onFace(L4, i, 0.5, 0.5, 2.55, 2.75, arrayMat, 0.1, 0.1));
  }
  // stack (aft, starboard)
  const stack = add(taper(isle, { a0: 1.7, b0: 2.4, c0: 0.7, a1: 1.35, b1: 1.95, c1: 0.5, cx: 4.3, cz: -9.6, y: 8.4, h: 8.4, dz: -0.5 }));
  const cap = add(taper(dark, { a0: 1.4, b0: 2.0, c0: 0.52, a1: 1.3, b1: 1.85, c1: 0.48, cx: 4.3, cz: -10.1, y: 16.8, h: 0.9 }));
  const heat = mat(0x1a1010, { roughness: 0.7, metalness: 0.1, emissive: 0x331100, ei: night ? 0.35 : 0.12 });
  island.add(mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.5, 10), heat, 3.9, 17.75, -10.7));
  island.add(mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 10), heat, 4.7, 17.75, -9.5));
  ringRail(island, stack.r1, steel, [], 0.35, true);

  // windows: rows on sloped faces
  const winRow = (blk, i, hf, w, h, gap) => {
    const L = edgeLen(blk.r0, i);
    const k = Math.floor((L - 1.2) / gap);
    for (let s = 0; s < k; s++) {
      const u = (0.6 + gap * (s + 0.5)) / L + (L - 1.2 - k * gap) / (2 * L);
      island.add(onFace(blk, i, u, hf, w, h, winMat, 0.06, 0.04));
    }
  };
  winRow(L0, 0, 0.66, 0.9, 0.75, 2.2); winRow(L0, 4, 0.66, 0.9, 0.75, 2.2);
  winRow(L1, 0, 0.58, 0.9, 0.75, 2.0); winRow(L1, 4, 0.58, 0.9, 0.75, 2.0);
  winRow(L2, 0, 0.55, 0.85, 0.7, 1.8); winRow(L2, 4, 0.55, 0.85, 0.7, 1.8);
  winRow(L1, 2, 0.58, 0.9, 0.75, 2.0); winRow(L2, 2, 0.55, 0.85, 0.7, 1.8);
  winRow(L0, 2, 0.66, 0.9, 0.75, 2.2); winRow(L0, 6, 0.66, 0.9, 0.75, 2.2);
  // doors at deck level + hull numbers-free signage panels
  for (const [i, u] of [[4, 0.3], [4, 0.72], [2, 0.5], [6, 0.4], [0, 0.5]]) {
    island.add(onFace(L0, i, u, 0.24, 1.05, 2.0, doorMat, 0.1, 0.05));
  }
  // vents, boxes and lockers on ledges
  if (!low) {
    for (const [x, y, z, sx, sy, sz] of [
      [6.4, 5.0, 6, 0.9, 0.7, 1.4], [6.4, 5.0, -8, 0.9, 0.7, 1.8], [-6.1, 5.0, -10, 0.9, 0.8, 1.2],
      [-6.0, 8.8, 4, 0.7, 0.6, 1.0], [5.6, 8.8, -6, 0.8, 0.6, 1.6], [0, 12.1, -10.6, 2.2, 0.6, 0.8],
    ]) island.add(box(accent, x, y, z, sx, sy, sz));
    // vertical ladders between ledges (port side)
    for (const [x, y0, y1, z] of [[-7.6, 0.2, 4.4, 11.0], [-6.8, 4.8, 8.2, -9.0], [6.9, 0.2, 4.4, -11.5]]) {
      island.add(box(steel, x, (y0 + y1) / 2, z - 0.25, 0.06, y1 - y0, 0.06));
      island.add(box(steel, x, (y0 + y1) / 2, z + 0.25, 0.06, y1 - y0, 0.06));
      for (let y = y0 + 0.3; y < y1; y += 0.35) island.add(box(steel, x, y, z, 0.05, 0.04, 0.5));
    }
    // life rings
    const ringMat = mat(0xd8562a, { roughness: 0.5 });
    for (const [x, y, z] of [[-7.9, 5.4, 6], [7.9, 5.4, -4], [-7.2, 9.2, -2]]) {
      island.add(mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 12), ringMat, x, y, z, 0, Math.PI / 2, 0));
    }
  }
  // radomes on bridge and pri-fly roofs
  for (const [x, y, z, r] of [[-4.9, 14.5, bz + 3.4, 0.75], [4.9, 14.5, bz + 3.4, 0.75], [-5.3, 14.7, pz - 2.4, 0.6]]) {
    island.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.6, 8), steel, x, y + 0.3, z));
    island.add(mesh(new THREE.SphereGeometry(r, 16, 12), dome, x, y + 0.6 + r * 0.8, z));
  }

  // lattice mast from the mast house roof
  const my = 19.1, mz = -0.5;
  const topY = 27.2;
  const legsB = [[2.2, 2.2], [-2.2, 2.2], [-2.2, -2.2], [2.2, -2.2]];
  const legsT = legsB.map(([x, z]) => [x * 0.28, z * 0.28]);
  const legPt = (k, f) => new THREE.Vector3(
    legsB[k][0] + (legsT[k][0] - legsB[k][0]) * f, my + (topY - my) * f, mz + legsB[k][1] + (legsT[k][1] - legsB[k][1]) * f);
  for (let k = 0; k < 4; k++) {
    strut(island, steel, legPt(k, 0), legPt(k, 1), 0.13, 6);
    const k2 = (k + 1) % 4;
    for (const [f0, f1] of [[0, 0.5], [0.5, 1]]) {
      strut(island, steel, legPt(k, f0), legPt(k2, f1), 0.05, 4);
      if (!low) strut(island, steel, legPt(k2, f0), legPt(k, f1), 0.05, 4);
    }
    for (const f of [0.5, 1]) strut(island, steel, legPt(k, f), legPt(k2, f), 0.06, 4);
  }
  // platform with railing at the lattice top
  const plat = octRing(1.7, 1.7, 0.55, 0, mz, topY);
  island.add(new THREE.Mesh(prismGeo(octRing(1.7, 1.7, 0.55, 0, mz, topY - 0.14), plat), ledgeMat));
  ringRail(island, plat, rail, [], 0.8, true);
  // pole
  strut(island, steel, new THREE.Vector3(0, topY, mz), new THREE.Vector3(0, 33.0, mz), 0.2, 8);
  // yards
  const yard = (y, half) => {
    island.add(box(steel, 0, y, mz, half * 2, 0.14, 0.14));
    strut(island, steel, new THREE.Vector3(-half * 0.7, y, mz), new THREE.Vector3(-0.2, y + 1.3, mz), 0.04, 4);
    strut(island, steel, new THREE.Vector3(half * 0.7, y, mz), new THREE.Vector3(0.2, y + 1.3, mz), 0.04, 4);
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) {
        const x = s * (half * (0.3 + i * 0.22));
        const L = 1.2 + (i % 2) * 0.8;
        island.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, L, 5), steel, x, y - L / 2, mz));
        if (i === 3 && !low) island.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), dome, x, y - L, mz));
      }
    }
  };
  yard(24.6, 5.2);
  yard(29.6, 3.6);
  // whips on the pole top and ledges
  island.add(mesh(new THREE.CylinderGeometry(0.02, 0.04, 4.2, 5), steel, 0, 35.4 + 2.1, mz));
  if (!low) {
    for (const [x, z, h] of [[6.6, 9, 5], [-6.6, 9, 4.2], [5.8, -11, 4.6]]) {
      island.add(mesh(new THREE.CylinderGeometry(0.02, 0.045, h, 5), steel, x, 4.6 + h / 2, z));
    }
  }
  const lamp = mat(0xfff2c8, { roughness: 0.3, metalness: 0.2, emissive: 0xffe8a0, ei: night ? 1.6 : 0.1 });
  island.add(mesh(new THREE.SphereGeometry(0.16, 8, 8), lamp, 0, 39.6, mz));
  const redLamp = mat(0xff3020, { roughness: 0.3, emissive: 0xff2010, ei: night ? 2.0 : 0.2 });
  island.add(mesh(new THREE.SphereGeometry(0.13, 8, 8), redLamp, -5.2, 24.7, mz));
  island.add(mesh(new THREE.SphereGeometry(0.13, 8, 8), redLamp, 5.2, 24.7, mz));

  // main rotating radar on the pole top
  const radar = new THREE.Group();
  radar.position.set(0, 33.0, mz);
  island.add(radar);
  if (models && models.radar) {
    const r1 = models.radar.clone(true);
    r1.scale.setScalar(0.62);
    radar.add(r1);
  } else {
    radar.add(mesh(new THREE.BoxGeometry(7.2, 0.14, 0.6), radarLit, 0, 0.8, 0));
    radar.add(mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.8, 8), steel, 0, 0.4, 0));
  }
  // secondary radar on a forward platform arm
  island.add(box(ledgeMat, 0, topY - 0.05, mz + 2.4, 1.2, 0.12, 1.6));
  const radar2 = new THREE.Group();
  radar2.position.set(0, topY + 0.6, mz + 2.6);
  island.add(radar2);
  radar2.add(mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.6, 8), steel, 0, -0.3, 0));
  radar2.add(mesh(new THREE.BoxGeometry(3.4, 0.38, 0.12), radarLit, 0, 0.2, 0));
  radar2.add(mesh(new THREE.BoxGeometry(3.5, 0.06, 0.4), steel, 0, 0.0, -0.1));

  return { island, radar, radar2 };
}

export function buildCarrier(scene, opts = {}) {
  const low = !!opts.low;
  const night = !!opts.night;
  const dusk = !!opts.dusk;
  const models = opts.models || {};
  const root = new THREE.Group();
  root.name = 'carrier';
  scene.add(root);

  const hullMaps = makeHullMaps(low);
  const deckMaps = makeDeckMaps(low);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hullMaps.map,
    normalMap: hullMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.52,
    metalness: 0.18,
    envMapIntensity: 0.95,
    vertexColors: true,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: deckMaps.map,
    normalMap: deckMaps.normalMap,
    roughnessMap: deckMaps.roughnessMap,
    roughness: night ? 0.55 : 0.9,
    metalness: night ? 0.18 : 0.06,
    envMapIntensity: night ? 0.85 : 0.55,
  });
  const steel = mat(0x5c636a, { roughness: 0.4, metalness: 0.42, env: 1.1 });
  const dark = mat(0x1a1c20, { roughness: 0.55, metalness: 0.25 });
  const accent = mat(0x6a7178, { roughness: 0.38, metalness: 0.35 });
  const isleMaps = makeHullMaps(low);
  const isle = new THREE.MeshStandardMaterial({
    color: 0xb0b6bc, map: isleMaps.map, normalMap: isleMaps.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.5, metalness: 0.2, envMapIntensity: 1.0,
  });

  const rust = mat(0x6a4330, { roughness: 0.8, metalness: 0.08 });
  const railMat = mat(0x8a9098, { roughness: 0.35, metalness: 0.45 });
  const walkMat = mat(0x3a3e44, { roughness: 0.62, metalness: 0.18 });
  const orange = mat(0xc85a2a, { roughness: 0.5, metalness: 0.12 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x081018,
    roughness: 0.08,
    metalness: 0.72,
    envMapIntensity: 1.6,
    emissive: night ? 0xffd4a0 : (dusk ? 0xffc080 : 0x0a1218),
    emissiveIntensity: night ? 0.85 : (dusk ? 0.25 : 0.04),
  });
  const radarLit = new THREE.MeshStandardMaterial({
    color: 0x9aa2a8, metalness: 0.45, roughness: 0.32,
    emissive: 0x44ffcc, emissiveIntensity: 0.35, envMapIntensity: 1.2,
  });

  const hull = new THREE.Mesh(loftHull(low), hullMat);
  hull.castShadow = hull.receiveShadow = true;
  root.add(hull);

  // Flight deck: single solid extrusion with elevator notches, closed undersides
  const shape = buildDeckShape();
  const deckGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.22,
    bevelEnabled: !low,
    bevelThickness: 0.08,
    bevelSize: 0.1,
    bevelSegments: 1,
    curveSegments: 1,
  });
  // Shape is (x,z) in XY; extrude +Z. Rotate so +Z becomes -Y (thickness down from top).
  deckGeo.rotateX(Math.PI / 2);
  // After rotateX(PI/2): (x,y,z)->(x,z,-y). Extrude 0..1.22 in +Z becomes 0..-1.22 in Y.
  // We want the TOP at DECK_Y+0.12 and underside below. Translate so z_shape=0 plane is the top.
  deckGeo.translate(0, DECK_Y + 0.12, 0);
  deckGeo.computeVertexNormals();
  // remap UVs from xz to deck texture space
  const uv = deckGeo.attributes.uv;
  const pos = deckGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    uv.setXY(i, (x + BEAM / 2) / BEAM, (z + LEN / 2) / LEN);
  }
  uv.needsUpdate = true;
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.castShadow = deck.receiveShadow = true;
  root.add(deck);

  // Solid gallery under the entire flight-deck overhang so nothing is see-through.
  // Outer = deck plan; inner = hull sheer plan; port-mid hole for the hangar door.
  const sheerKey = [
    [-166, 17.6], [-150, 18.2], [-120, 18.8], [-80, 19.2], [-40, 19.4],
    [10, 19.4], [55, 19.0], [95, 18.2], [125, 22.0], [146, 18.5],
    [158, 14.0], [166, 9.0], [172, 3.5], [176, 0.6],
  ];
  function sheerHalf(z) {
    if (z <= sheerKey[0][0]) return sheerKey[0][1];
    for (let i = 0; i < sheerKey.length - 1; i++) {
      const a = sheerKey[i], b = sheerKey[i + 1];
      if (z <= b[0]) {
        const u = (z - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * u;
      }
    }
    return sheerKey[sheerKey.length - 1][1];
  }
  const shelfShape = buildDeckShape();
  const inner = new THREE.Path();
  const zs = [];
  for (let z = -165; z <= 176; z += 6) zs.push(z);
  inner.moveTo(sheerHalf(zs[0]) - 0.15, zs[0]);
  for (let i = 1; i < zs.length; i++) inner.lineTo(sheerHalf(zs[i]) - 0.15, zs[i]);
  for (let i = zs.length - 1; i >= 0; i--) inner.lineTo(-(sheerHalf(zs[i]) - 0.15), zs[i]);
  inner.closePath();
  shelfShape.holes.push(inner);
  const hangarHole = new THREE.Path();
  // clockwise hole (opposite of outer CCW)
  hangarHole.moveTo(-35.8, -18);
  hangarHole.lineTo(-35.8, 30);
  hangarHole.lineTo(-19.2, 30);
  hangarHole.lineTo(-19.2, -18);
  hangarHole.closePath();
  shelfShape.holes.push(hangarHole);
  const shelfDepth = 6.4;
  const shelfGeo = new THREE.ExtrudeGeometry(shelfShape, {
    depth: shelfDepth, bevelEnabled: false, curveSegments: 1,
  });
  shelfGeo.rotateX(Math.PI / 2);
  // top of shelf tucked under deck underside (deck top is DECK_Y+0.12, thickness 1.22)
  shelfGeo.translate(0, DECK_Y - 1.12, 0);
  const shelfMat = mat(0x4a5158, { roughness: 0.58, metalness: 0.2, env: 0.85 });
  const shelf = new THREE.Mesh(shelfGeo, shelfMat);
  shelf.castShadow = shelf.receiveShadow = true;
  root.add(shelf);

  // catapults + JBDs
  const cats = [];
  for (const [x, z0, z1] of [[-12, 70, 160], [8, 70, 160]]) {
    const rail = box(dark, x - 1.15, DECK_Y + 0.28, (z0 + z1) / 2, 0.22, 0.18, z1 - z0);
    const rail2 = box(dark, x + 1.15, DECK_Y + 0.28, (z0 + z1) / 2, 0.22, 0.18, z1 - z0);
    root.add(rail, rail2);
    // shuttle (animated by the launch sequence)
    const shuttle = box(steel, x, DECK_Y + 0.32, z0 + 6, 1.6, 0.26, 2.6);
    root.add(shuttle);
    root.add(box(dark, x, DECK_Y + 0.135, (z0 + z1) / 2, 0.5, 0.03, z1 - z0));
    // steam vents along the track
    if (!low) {
      for (let z = z0 + 16; z < z1 - 6; z += 14) {
        root.add(box(dark, x, DECK_Y + 0.22, z, 1.4, 0.08, 0.7));
      }
    }
    const jbd = new THREE.Group();
    jbd.position.set(x, DECK_Y + 0.22, z0 - 0.4);
    const plate = box(steel, 0, 0.06, -3.1, 9.4, 0.18, 6.2);
    jbd.add(plate);
    // ribs
    for (const ox of [-3.2, 0, 3.2]) jbd.add(box(dark, ox, 0.16, -3.1, 0.16, 0.28, 6.0));
    root.add(jbd);
    cats.push({ x, z0, z1, jbd, shuttle, shuttleRest: z0 + 6, shuttleZ: null, jbdWant: 0 });
  }

  // arresting wires + sheaves (centered on the painted landing line; stretch into a V on a trap)
  const wires = [];
  const wireMat = mat(0xc9c4b8, { metalness: 0.75, roughness: 0.22, env: 1.3 });
  const landingAngle = THREE.MathUtils.degToRad(-9);
  const wireGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 6);
  const perp = new THREE.Vector3(Math.cos(landingAngle), 0, -Math.sin(landingAngle));
  for (let i = 0; i < 4; i++) {
    const z = -108 + i * 14;
    const x = -6 + (z + 40) * Math.tan(landingAngle);
    const c = new THREE.Vector3(x, DECK_Y + 0.24, z);
    const A = c.clone().addScaledVector(perp, -13.6);
    const B = c.clone().addScaledVector(perp, 13.6);
    const segA = new THREE.Mesh(wireGeo, wireMat);
    const segB = new THREE.Mesh(wireGeo, wireMat);
    segA.castShadow = segB.castShadow = true;
    root.add(segA, segB);
    for (const P of [A, B]) {
      root.add(mesh(new THREE.TorusGeometry(0.38, 0.1, 6, 12), steel, P.x, DECK_Y + 0.28, P.z, Math.PI / 2, 0, 0));
      root.add(box(dark, P.x, DECK_Y + 0.05, P.z, 0.9, 0.5, 0.9, 0, landingAngle, 0));
    }
    // deck-span support bows
    if (!low) {
      for (const f of [-0.33, 0.33]) {
        const q = c.clone().addScaledVector(perp, f * 27.2);
        root.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8, 1, false, 0, Math.PI), dark, q.x, DECK_Y + 0.12, q.z, 0, landingAngle, Math.PI / 2));
      }
    }
    wires.push({ z, c, A, B, segA, segB, pull: null, disp: null });
  }

  // elevators — platforms in the notches, closed shaft on the inboard sides
  const elevMat = mat(0x3a3f45, { roughness: 0.82, metalness: 0.12, env: 0.6 });
  const elevators = ELEV.map((e) => {
    const g = new THREE.Group();
    g.position.set(e.x, DECK_Y, e.z);
    root.add(g);
    const plat = box(elevMat, 0, 0, 0, e.w - 0.5, 0.5, e.l - 0.5);
    plat.position.y = -0.13;
    g.add(plat);
    const ox = e.side * (e.w / 2 - 0.2);
    g.add(box(railMat, ox, 0.55, 0, 0.08, 0.7, e.l - 0.8));
    // deck-edge elevator: the platform rides down the hull side. E0/E2 open into
    // a dark side bay through a hull doorway; E1 opens into the hangar bay.
    const inx = e.x - e.side * (e.w / 2);
    const doorH = 9.4;
    if (e.id !== 1) {
      const bayW = 13;
      const bay = box(mat(0x16171a, { roughness: 0.9, metalness: 0.05, side: THREE.BackSide }),
        inx - e.side * bayW / 2, HANGAR_Y + doorH / 2 - 0.15, e.z, bayW, doorH, e.l - 1.0);
      bay.castShadow = false;
      root.add(bay);
      const door = box(mat(0x0d0e10, { roughness: 0.95, metalness: 0.0 }), e.side * 19.35, HANGAR_Y + doorH / 2 - 0.15, e.z, 1.4, doorH, e.l - 1.0);
      door.castShadow = false;
      root.add(door);
      root.add(box(steel, e.side * 20.1, HANGAR_Y + doorH, e.z, 0.3, 0.3, e.l - 0.6));
      const bl = new THREE.PointLight(0xffd8a0, night ? 1.6 : 0.8, 16);
      bl.position.set(inx - e.side * 6, HANGAR_Y + 6, e.z);
      root.add(bl);
    }
    // vertical guide rails on the hull side
    for (const dz of [-e.l / 2 + 0.3, e.l / 2 - 0.3]) {
      root.add(box(dark, e.side * 20.4, (HANGAR_Y + DECK_Y) / 2 - 0.5, e.z + dz, 0.5, DECK_Y - HANGAR_Y, 0.5));
    }
    return { ...e, plat: g, yDeck: DECK_Y, yHangar: HANGAR_Y, target: DECK_Y, y: DECK_Y };
  });

  // hangar bay — recessed port mid, interior volume inside the hull
  const hangar = new THREE.Group();
  hangar.position.set(-18.6, HANGAR_Y + 4.91, 6);
  root.add(hangar);
  // interior room (open on outboard -x)
  const cavity = box(mat(0x17161a, { roughness: 0.9, metalness: 0.05, side: THREE.BackSide }), 3.2, 0, 0, 14, 10.2, 48);
  cavity.castShadow = false;
  hangar.add(cavity);
  hangar.add(box(mat(0x2a2c30, { roughness: 0.7 }), 3.2, -5.05, 0, 14, 0.28, 48));
  // ceiling beams
  if (!low) {
    for (let z = -20; z <= 20; z += 8) hangar.add(box(dark, 3.2, 4.7, z, 13, 0.3, 0.4));
  }
  const hangarLight = new THREE.PointLight(0xffc070, 0, 36);
  hangarLight.position.set(1.2, 3.4, 0);
  hangar.add(hangarLight);
  if (night) {
    for (const z of [-16, 0, 16]) {
      const pl = new THREE.PointLight(0xffd090, 0, 18);
      pl.position.set(2, 4.2, z);
      hangar.add(pl);
      hangarLight.userData.extras = hangarLight.userData.extras || [];
      hangarLight.userData.extras.push(pl);
    }
  }
  // frame around the opening, flush-ish to hull
  hangar.add(box(steel, -6.9, 5.1, 0, 0.5, 0.5, 49));
  hangar.add(box(steel, -6.9, -5.1, 0, 0.5, 0.5, 49));
  hangar.add(box(steel, -6.9, 0, -24.2, 0.5, 10.4, 0.5));
  hangar.add(box(steel, -6.9, 0, 24.2, 0.5, 10.4, 0.5));
  const doorMat = mat(0x3a3e44, { roughness: 0.48, metalness: 0.28 });
  const doorA = box(doorMat, -6.85, 0, -12.0, 0.42, 9.6, 23.6);
  const doorB = box(doorMat, -6.85, 0, 12.0, 0.42, 9.6, 23.6);
  hangar.add(doorA, doorB);
  const hdoor = box(mat(0x0d0e10, { roughness: 0.95, metalness: 0.0 }), -0.8, 0, 0, 1.4, 9.8, 47.6);
  hdoor.castShadow = false;
  hangar.add(hdoor);
  const parkRoot = new THREE.Group();
  parkRoot.position.set(2.2, -4.85, 0);
  hangar.add(parkRoot);

  const { island, radar, radar2 } = buildIsland(night, low, { isle, dark, steel, accent, winMat, radarLit }, models);
  root.add(island);

  // nav / flood on island
  const navRed = new THREE.PointLight(0xff3030, night ? 1.6 : 0, 18);
  navRed.position.set(7.4, 10, 5);
  island.add(navRed);
  const navW = new THREE.PointLight(0xfff4d0, night ? 2.4 : 0, 26);
  navW.position.set(0, 15, 6);
  island.add(navW);
  if (night && !low) {
    for (const [x, z, tx, tz] of [[-7, 10, -20, 30], [7, 10, 10, 40], [0, -12, -10, -50]]) {
      const fl = new THREE.SpotLight(0xffe8c0, 1.7, 80, 0.5, 0.6, 1.2);
      fl.position.set(x, 19, z);
      fl.target.position.set(tx, 0, tz);
      island.add(fl, fl.target);
    }
  }

  // helicopter pad
  const pad = new THREE.Group();
  pad.position.set(16, DECK_Y + 0.22, -72);
  root.add(pad);
  pad.add(mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.16, 32), mat(0x2c3036, { roughness: 0.7 }), 0, 0, 0));
  const ring = mesh(new THREE.TorusGeometry(7.4, 0.07, 8, 40), mat(0xe8e2c8, { roughness: 0.35, metalness: 0.2 }), 0, 0.1, 0, Math.PI / 2, 0, 0);
  pad.add(ring);

  // deck-edge lights + landing lamps (instanced)
  const bulbGeo = new THREE.SphereGeometry(0.12, 8, 8);
  const whiteBulb = mat(0xf2f0e6, { roughness: 0.35, emissive: 0xf2f0e6, ei: night ? 1.8 : 0.06 });
  const greenBulb = mat(0xc8ff9a, { roughness: 0.35, emissive: 0xc8ff9a, ei: night ? 1.6 : 0.05 });
  const lights = [];
  const mkLight = (material, x, z, intense) => {
    const m = new THREE.Mesh(bulbGeo, material);
    m.position.set(x, DECK_Y + 0.28, z);
    m.castShadow = false;
    root.add(m);
    lights.push(m);
    if (night && !low && intense) {
      const p = new THREE.PointLight(material.color, 0.45, 14);
      p.position.set(x, DECK_Y + 1.1, z);
      root.add(p);
    }
  };
  for (let z = -150; z <= 164; z += 7) {
    if (!inNotch(1, z - 0.5, z + 0.5)) mkLight(whiteBulb, deckEdge(1, z) - 0.45, z, z % 21 === 0);
    if (!inNotch(-1, z - 0.5, z + 0.5)) mkLight(whiteBulb, deckEdge(-1, z) + 0.45, z, false);
  }
  for (let z = -130; z <= 50; z += 6) mkLight(greenBulb, -6 + (z + 40) * Math.tan(landingAngle), z, false);

  // life-raft canisters: small white racks hung on the gallery wall below the deck edge
  {
    const canMat = mat(0xe8e6de, { roughness: 0.45, metalness: 0.08 });
    const bandMat = mat(0x2a2c30, { roughness: 0.5 });
    const canGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.15, 10);
    canGeo.rotateX(Math.PI / 2);
    const spots = [];
    const skip = (side, z) => (side > 0 && (Math.abs(z - 78) < 11 || Math.abs(z + 88) < 11))
      || (side < 0 && z > -22 && z < 34);
    for (const side of [-1, 1]) {
      for (let z = -130; z <= 110; z += 22) {
        const zz = z + (side < 0 ? 9 : 0);
        if (skip(side, zz)) continue;
        spots.push([side, zz]);
      }
    }
    const im = new THREE.InstancedMesh(canGeo, canMat, spots.length * 4);
    const d = new THREE.Object3D();
    let k = 0;
    for (const [side, z] of spots) {
      const ex = deckEdge(side, z);
      const rack = box(bandMat, side * (Math.abs(ex) + 0.18), DECK_Y - 2.6, z, 0.12, 1.5, 2.8);
      root.add(rack);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
        d.position.set(side * (Math.abs(ex) + 0.55), DECK_Y - 2.95 + r * 0.68, z - 0.62 + c * 1.24);
        d.updateMatrix(); im.setMatrixAt(k++, d.matrix);
      }
    }
    im.castShadow = true;
    root.add(im);
  }

  // catwalks under deck edges (closed undersides) + railings
  // follow the real deck edge and stop at the elevator notches
  for (const side of [-1, 1]) {
    const zs = [];
    for (let z = -140; z <= 140; z += 10) zs.push(z);
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i], z1 = zs[i + 1];
      if (inNotch(side, z0, z1)) continue;
      const x0 = side * (Math.abs(deckEdge(side, z0)) - 0.95), x1 = side * (Math.abs(deckEdge(side, z1)) - 0.95);
      const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
      const walk = box(walkMat, (x0 + x1) / 2, DECK_Y - 1.25, (z0 + z1) / 2, 1.7, 0.2, len + 0.05);
      walk.rotation.y = ang;
      root.add(walk);
      const fas = box(walkMat, (x0 + x1) / 2 + side * 0.85, DECK_Y - 1.0, (z0 + z1) / 2, 0.12, 0.7, len + 0.05);
      fas.rotation.y = ang;
      root.add(fas);
    }
  }

  // safety nets: horizontal, just below the port deck edge, angled slightly up outboard
  const netMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e32, roughness: 0.7, metalness: 0.15, transparent: true, opacity: 0.6, side: THREE.DoubleSide,
  });
  const netWire = new THREE.MeshBasicMaterial({ color: 0x8a9094, wireframe: true, transparent: true, opacity: 0.45 });
  for (const [z0, z1] of [[-104, -66], [-62, -24]]) {
    const len = z1 - z0, zc = (z0 + z1) / 2;
    const ex = deckEdge(-1, zc);
    const g = new THREE.PlaneGeometry(2.2, len, 3, Math.round(len / 2));
    g.rotateX(-Math.PI / 2);
    const n = new THREE.Mesh(g, netMat);
    n.position.set(ex - 1.15, DECK_Y - 0.35, zc);
    n.rotation.z = -0.16;
    root.add(n);
    const w = new THREE.Mesh(g, netWire);
    w.position.copy(n.position); w.rotation.copy(n.rotation);
    root.add(w);
    root.add(box(steel, ex - 2.25, DECK_Y - 0.17, zc, 0.08, 0.08, len));
  }

  // tie-down points (instanced)
  const tieGeo = new THREE.BoxGeometry(0.28, 0.06, 0.28);
  const tieMat = mat(0x2a2c30, { roughness: 0.4, metalness: 0.5 });
  const tieDummy = new THREE.Object3D();
  const tiePos = [];
  for (let z = -140; z < 150; z += 8) {
    for (const x of [-24, -16, 10, 18, 24]) {
      if (Math.abs(x - 20) < 8 && z > -46 && z < 8) continue;
      if (Math.abs(x) > 20.6 && inNotch(Math.sign(x), z - 0.3, z + 0.3)) continue;
      tiePos.push([x, DECK_Y + 0.14, z]);
    }
  }
  const ties = new THREE.InstancedMesh(tieGeo, tieMat, tiePos.length);
  ties.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  tiePos.forEach((p, i) => { tieDummy.position.set(p[0], p[1], p[2]); tieDummy.updateMatrix(); ties.setMatrixAt(i, tieDummy.matrix); });
  ties.castShadow = false; ties.receiveShadow = true;
  root.add(ties);

  // Fresnel (IFLOLS-style) landing optics, port aft of landing area
  const fresnel = new THREE.Group();
  fresnel.position.set(-31.5, DECK_Y + 1.6, -96);
  root.add(fresnel);
  fresnel.add(box(dark, 0, 0, 0, 1.1, 4.6, 0.8));
  const lensCols = [0xff2a2a, 0xffc020, 0x40ff60, 0xffc020, 0xff2a2a];
  lensCols.forEach((c, i) => {
    const lm = mat(c, { roughness: 0.25, metalness: 0.2, emissive: c, ei: 0.8 });
    fresnel.add(mesh(new THREE.BoxGeometry(0.7, 0.45, 0.2), lm, 0.5, -1.5 + i * 0.75, 0.35));
  });

  // CIWS / launcher mounts (generic)
  function mount(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(mesh(new THREE.CylinderGeometry(1.15, 1.4, 0.7, 12), steel, 0, 0.35, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.1, 10), dark, 0, 1.15, 0));
    const gun = box(dark, 0, 1.45, 1.3, 0.28, 0.28, 2.6);
    g.add(gun);
    root.add(g);
    return g;
  }
  mount(18, DECK_Y, 118);
  mount(-22, DECK_Y, -138);
  mount(24, 12.5, -150);

  // boat davits + boats under aft sponson
  for (const [x, z] of [[-24, -128], [24, -132]]) {
    const arm = box(steel, x, 10.5, z, 0.25, 0.25, 6.5, 0.7, 0, 0);
    root.add(arm);
    const boat = mesh(new THREE.CapsuleGeometry(0.7, 4.2, 4, 8), orange, x + Math.sign(x) * 2.4, 8.2, z);
    boat.rotation.z = Math.PI / 2; boat.rotation.y = Math.PI / 2;
    root.add(boat);
  }

  // hawse + anchors at the bow
  for (const s of [-1, 1]) {
    const hawse = mesh(new THREE.TorusGeometry(0.7, 0.16, 8, 14), dark, s * 10.5, 8.0, 154, 0, 0.15, s * 0.55);
    root.add(hawse);
    const anchor = box(dark, s * 10.5, 6.0, 155.4, 0.35, 2.4, 1.0, 0.35, 0, 0);
    root.add(anchor);
  }

  const sponMat = mat(0x4a5158, { roughness: 0.55, metalness: 0.22 });

  // crane aft
  const crane = new THREE.Group();
  crane.position.set(25.5, DECK_Y, -126);
  crane.rotation.y = Math.PI;
  const craneMat = mat(0x4f565d, { roughness: 0.5, metalness: 0.3 });
  crane.add(box(craneMat, 0, 1.4, 0, 2.6, 2.8, 2.6));
  crane.add(box(dark, 0, 2.2, 1.31, 1.6, 0.9, 0.06));
  const boom = box(craneMat, 0, 2.2, 5.4, 0.34, 0.34, 9, 0, 0, 0); // stowed flat
  crane.add(boom);
  root.add(crane);

  // hull nav lights
  const navBulb = (color, x, y, z, lit) => {
    const m = mesh(new THREE.SphereGeometry(0.26, 10, 10),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: lit ? 2.5 : 0.15, roughness: 0.28 }),
      x, y, z);
    root.add(m);
    if (lit && !low) {
      const p = new THREE.PointLight(color, 1.7, 26);
      p.position.set(x, y, z);
      root.add(p);
    }
  };
  const litNight = night || dusk;
  navBulb(0xff2a2a, -16.5, 12.2, 164, litNight);
  navBulb(0x2aff6a, 16.5, 12.2, 164, litNight);
  navBulb(0xfff4e0, 0, 13.5, -165, litNight);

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
  cv.root.rotation.z = Math.sin(t * 0.37) * 0.014;
  cv.root.rotation.x = Math.sin(t * 0.26 + 0.8) * 0.01;
  const ei = radarOn ? (cv.night ? 0.85 : 0.35) : 0.0;
  cv.radarLit.emissiveIntensity = THREE.MathUtils.damp(cv.radarLit.emissiveIntensity, ei, 6, dt);
  cv.radarLit.emissive.set(radarOn ? 0x44ffcc : 0x220000);
  cv.radarLit.color.set(radarOn ? 0x9aa2a8 : 0x221111);

  const e1 = cv.elevators[1];
  const e1Low = e1.overrideY != null || e1.y < cv.deckY - 0.05;
  cv.hangarTarget = (flags.hangarOpen || cv.forceHangarOpen || e1Low) ? 1 : 0;
  cv.hangarOpen = THREE.MathUtils.damp(cv.hangarOpen, cv.hangarTarget, 3.2, dt);
  const o = cv.hangarOpen;
  cv.doorA.position.z = -12.0 - o * 12.5;
  cv.doorB.position.z = 12.0 + o * 12.5;
  cv.hangarLight.intensity = o * (cv.night ? 7.5 : 3.6);
  if (cv.hangarLight.userData.extras) {
    cv.hangarLight.userData.extras.forEach((p) => { p.intensity = o * (cv.night ? 3.2 : 0); });
  }

  cv.elevators.forEach((e, i) => {
    if (e.overrideY != null) e.y = e.overrideY;
    else {
      const tgt = flags.elevatorY && flags.elevatorY[i] != null ? flags.elevatorY[i] : e.yDeck;
      e.y = THREE.MathUtils.damp(e.y, tgt, 2.4, dt);
    }
    e.plat.position.y = e.y;
  });

  const tmpM = new THREE.Vector3();
  const seg = (m, a, b) => {
    tmpM.subVectors(b, a);
    const L = tmpM.length();
    m.position.copy(a).addScaledVector(tmpM, 0.5);
    m.quaternion.setFromUnitVectors(UP_Y, tmpM.divideScalar(L || 1));
    m.scale.set(1, L, 1);
  };
  cv.wires.forEach((w, i) => {
    if (w.pull) {
      w.disp = (w.disp || w.c.clone()).copy(w.pull);
    } else if (w.disp) {
      w.disp.lerp(w.c, 1 - Math.exp(-7 * dt));
      if (w.disp.distanceTo(w.c) < 0.05) w.disp = null;
    }
    if (w.disp) {
      seg(w.segA, w.A, w.disp); seg(w.segB, w.disp, w.B);
      w.segB.visible = true;
    } else {
      const c = w.c.clone(); c.y += Math.sin(t * 4 + i) * 0.01;
      seg(w.segA, w.A, w.B);
      w.segB.visible = false;
    }
  });
  cv.cats.forEach((c, i) => {
    const up = (c.jbdWant || (flags.jbdUp && flags.jbdUp[i])) ? 1.12 : 0;
    c.jbd.rotation.x = THREE.MathUtils.damp(c.jbd.rotation.x, up, 4.5, dt);
    if (c.shuttleZ != null) c.shuttle.position.z = c.shuttleZ;
    else c.shuttle.position.z = THREE.MathUtils.damp(c.shuttle.position.z, c.shuttleRest, 1.2, dt);
  });
}
