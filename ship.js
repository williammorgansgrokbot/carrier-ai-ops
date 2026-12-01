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
    { z: 171, keel: -6.6, wl: 4.0, mid: 3.4, sh: 2.4, sy: 11.2, bulb: 1.05 },
    { z: 175.5, keel: -4.8, wl: 2.6, mid: 2.0, sh: 0.7, sy: 6.8, bulb: 0.9 },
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
    push(a[si], ua, 1, a[si].y);
    push(a[pi], ua, 1, a[pi].y);
    push(b[si], ub, 1, b[si].y);
    push(b[pi], ub, 1, b[pi].y);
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
    // port elevator notch (outboard is -x)
    [-33.0, 8 - 8.7],
    [-36.6, 8 - 8.7],
    [-36.6, 8 + 8.7],
    [-33.0, 8 + 8.7],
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
    [27.2, 78 + 8.7],
    [36.4, 78 + 8.7],
    [36.4, 78 - 8.7],
    [27.2, 78 - 8.7],
    [28.0, 50],
    [31.0, 18],
    [33.0, -20],
    [33.0, -50],
    [32.0, -70],
    // starboard aft elevator
    [27.2, -88 + 8.7],
    [36.4, -88 + 8.7],
    [36.4, -88 - 8.7],
    [27.2, -88 - 8.7],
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

function buildIsland(night, low, mats, models) {
  const { isle, dark, steel, accent, winMat, radarLit } = mats;
  const island = new THREE.Group();
  island.position.set(20.5, DECK_Y, -18);
  // TRELLIS island was too shardy for close-ups; keep procedural island + AI radar.

  // 010 / deckhouse base with slight setbacks
  island.add(box(isle, 0, 2.1, 0, 15.4, 4.2, 30.5));
  island.add(box(isle, -0.4, 5.4, -1.2, 13.6, 2.6, 24.0));
  // 02-03
  island.add(box(isle, -0.2, 8.4, -2.0, 12.0, 3.6, 18.5));
  // bridge deck
  island.add(box(isle, -0.2, 11.8, 1.6, 13.2, 3.2, 10.2));
  // bridge wings
  island.add(box(isle, -8.6, 11.7, 1.8, 5.2, 1.7, 4.4));
  island.add(box(isle, 8.6, 11.7, 1.8, 5.2, 1.7, 4.4));
  // pri-fly (cantilevered aft, looks at landing area)
  const pri = box(isle, -2.6, 14.6, -6.4, 8.4, 2.4, 7.2);
  island.add(pri);
  // stack
  island.add(box(dark, 0.8, 16.6, -5.8, 5.6, 9.2, 7.2));
  island.add(box(dark, 0.8, 21.4, -5.8, 6.2, 0.5, 8.0));
  // exhaust openings
  const heat = mat(0x1a1010, { roughness: 0.7, metalness: 0.1, emissive: 0x331100, ei: night ? 0.35 : 0.12 });
  island.add(mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.4, 10), heat, -0.4, 21.75, -4.6));
  island.add(mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.4, 10), heat, 2.0, 21.75, -6.6));

  // window bands
  const addWins = (n, x, y, z0, dz, sx, sy, sz, axis = 'z') => {
    for (let i = 0; i < n; i++) {
      const w = box(winMat, axis === 'z' ? x : x, y, axis === 'z' ? z0 + i * dz : z0, sx, sy, sz);
      island.add(w);
    }
  };
  // bridge front (port-facing) and sides
  for (let i = 0; i < 8; i++) {
    island.add(box(winMat, -6.7, 11.85, -2.2 + i * 1.15, 0.12, 1.25, 1.0));
    island.add(box(winMat, 6.55, 11.85, -2.2 + i * 1.15, 0.12, 1.25, 1.0));
  }
  for (let i = 0; i < 6; i++) {
    island.add(box(winMat, -9.8 + i * 1.15, 11.75, 4.05, 1.0, 1.05, 0.12));
    island.add(box(winMat, 9.8 - i * 1.15, 11.75, 4.05, 1.0, 1.05, 0.12));
  }
  // lower rows
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      island.add(box(winMat, -6.9, 3.4 + row * 2.15, -10 + i * 2.6, 0.1, 0.95, 1.15));
      island.add(box(winMat, 6.7, 3.4 + row * 2.15, -10 + i * 2.6, 0.1, 0.95, 1.15));
    }
  }
  // pri-fly glass
  for (let i = 0; i < 5; i++) {
    island.add(box(winMat, -6.0 + i * 1.5, 14.65, -10.05, 1.3, 1.35, 0.1));
  }
  island.add(box(winMat, -6.85, 14.65, -6.4, 0.1, 1.35, 6.4));

  // mast + yardarms + antenna farm
  island.add(mesh(new THREE.CylinderGeometry(0.22, 0.38, 18, 8), steel, 0, 23.2, -1.0));
  island.add(box(steel, 0, 28.2, -1.0, 11.5, 0.12, 0.12));
  island.add(box(steel, 0, 30.4, -1.0, 8.0, 0.1, 0.1));
  island.add(box(steel, 0, 26.2, -1.0, 0.1, 0.1, 5.5));
  if (!low) {
    for (let i = 0; i < 7; i++) {
      const ax = -4.5 + i * 1.5;
      island.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2 + (i % 3) * 0.7, 5), steel, ax, 29.6, -1.0));
    }
    for (let i = 0; i < 4; i++) {
      const d = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 10), accent, -3 + i * 2, 28.4, -1.0, Math.PI / 2, 0, 0);
      island.add(d);
    }
  }
  // flag / light mast
  island.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 6.5, 6), steel, 0.0, 26.5, 3.6));
  const lamp = mat(0xfff2c8, { roughness: 0.3, metalness: 0.2, emissive: 0xffe8a0, ei: night ? 1.6 : 0.1 });
  island.add(mesh(new THREE.SphereGeometry(0.16, 8, 8), lamp, 0.0, 29.7, 3.6));

  // radars (AI array when available)
  const radar = new THREE.Group();
  radar.position.set(0, 31.6, -1);
  island.add(radar);
  if (models && models.radar) {
    const r1 = models.radar.clone(true);
    r1.scale.setScalar(0.72);
    radar.add(r1);
  } else {
    const arm = mesh(new THREE.BoxGeometry(9.2, 0.16, 0.7), radarLit, 0, 0, 0);
    radar.add(arm);
    const dish = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.22, 18), accent, 0, 1.2, 0, Math.PI / 2, 0, 0);
    radar.add(dish);
    radar.add(mesh(new THREE.TorusGeometry(1.65, 0.05, 6, 18), steel, 0, 1.2, 0, Math.PI / 2, 0, 0));
  }

  const radar2 = new THREE.Group();
  radar2.position.set(0, 34.4, -1);
  island.add(radar2);
  radar2.add(mesh(new THREE.BoxGeometry(6.6, 0.12, 0.45), radarLit, 0, 0, 0));
  radar2.add(mesh(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), accent, 0, 0.7, 0));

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
    roughness: night ? 0.32 : 0.78,
    metalness: night ? 0.18 : 0.06,
    envMapIntensity: night ? 1.35 : 0.7,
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
    // shuttle
    root.add(box(steel, x, DECK_Y + 0.32, z0 + 8, 2.4, 0.28, 3.6));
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
    cats.push({ x, z0, z1, jbd });
  }

  // arresting wires + sheaves
  const wires = [];
  const wireMat = mat(0xc9c4b8, { metalness: 0.75, roughness: 0.22, env: 1.3 });
  const landingAngle = THREE.MathUtils.degToRad(-9);
  for (let i = 0; i < 4; i++) {
    const z = -108 + i * 14;
    const x = -8 + (z + 40) * Math.tan(landingAngle);
    const m = mesh(new THREE.CylinderGeometry(0.055, 0.055, 28, 8), wireMat, x, DECK_Y + 0.22, z, 0, landingAngle, Math.PI / 2);
    root.add(m);
    wires.push(m);
    // sheaves at both ends
    for (const side of [-13.5, 13.5]) {
      const sx = x + Math.cos(landingAngle) * side;
      const sz = z + Math.sin(landingAngle) * side;
      const sh = mesh(new THREE.TorusGeometry(0.38, 0.1, 6, 12), steel, sx, DECK_Y + 0.28, sz, Math.PI / 2, landingAngle, 0);
      root.add(sh);
      root.add(box(dark, sx, DECK_Y + 0.05, sz, 0.7, 0.5, 0.9, 0, landingAngle, 0));
    }
  }

  // elevators — platforms in the notches, closed shaft on the inboard sides
  const elevators = ELEV.map((e) => {
    const g = new THREE.Group();
    g.position.set(e.x, DECK_Y, e.z);
    root.add(g);
    const plat = box(steel, 0, 0, 0, e.w - 0.5, 0.5, e.l - 0.5);
    g.add(plat);
    const ox = e.side * (e.w / 2 - 0.2);
    g.add(box(railMat, ox, 0.55, 0, 0.08, 0.7, e.l - 0.8));
    // shaft walls (inboard + fwd/aft) stay with the ship, not the platform
    const wallH = DECK_Y - HANGAR_Y;
    const midY = (DECK_Y + HANGAR_Y) / 2;
    const inx = e.x - e.side * (e.w / 2);
    const wall = box(dark, inx, midY - 0.2, e.z, 0.4, wallH, e.l);
    root.add(wall);
    root.add(box(dark, e.x - e.side * 0.4, midY - 0.2, e.z - e.l / 2, e.w - 0.4, wallH, 0.4));
    root.add(box(dark, e.x - e.side * 0.4, midY - 0.2, e.z + e.l / 2, e.w - 0.4, wallH, 0.4));
    // well floor
    root.add(box(dark, e.x - e.side * 0.2, HANGAR_Y - 0.15, e.z, e.w - 0.6, 0.3, e.l - 0.6));
    return { ...e, plat: g, yDeck: DECK_Y, yHangar: HANGAR_Y, target: DECK_Y, y: DECK_Y };
  });

  // hangar bay — recessed port mid, interior volume inside the hull
  const hangar = new THREE.Group();
  hangar.position.set(-18.6, 9.4, 6);
  root.add(hangar);
  // interior room (open on outboard -x)
  const cavity = box(mat(0x121014, { roughness: 0.9, metalness: 0.05 }), 3.2, 0, 0, 14, 10.2, 48);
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
      const fl = new THREE.SpotLight(0xffe8c0, 4.2, 90, 0.55, 0.45, 1.05);
      fl.position.set(x, 19, z);
      fl.target.position.set(tx, 0, tz);
      island.add(fl, fl.target);
      // visible cone (very soft)
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(16, 42, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide }),
      );
      cone.position.set(x, 0, z + 18);
      cone.rotation.x = Math.PI;
      island.add(cone);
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
    const edge = 32.6 - Math.max(0, (Math.abs(z) - 140) * 0.15);
    mkLight(whiteBulb, edge, z, z % 21 === 0);
    mkLight(whiteBulb, -edge, z, false);
  }
  for (let z = -130; z <= 50; z += 6) mkLight(greenBulb, -6 + (z + 40) * Math.tan(landingAngle), z, false);

  // life-raft canisters + davits along edges
  for (let z = -120; z < 120; z += 20) {
    const r = mesh(new THREE.CylinderGeometry(0.52, 0.52, 2.15, 8), orange, 32.2, DECK_Y + 0.7, z, 0, 0, Math.PI / 2);
    root.add(r);
    root.add(mesh(new THREE.CylinderGeometry(0.52, 0.52, 2.15, 8), orange, -32.2, DECK_Y + 0.7, z + 8, 0, 0, Math.PI / 2));
  }

  // catwalks under deck edges (closed undersides) + railings
  for (const side of [-1, 1]) {
    const x = side * 31.6;
    const walk = box(walkMat, x, DECK_Y - 1.25, 4, 1.7, 0.2, 292);
    root.add(walk);
    // closed outer fascia so the walk isn't a thin sliver
    root.add(box(walkMat, x + side * 0.85, DECK_Y - 1.0, 4, 0.12, 0.7, 292));
    addRailing(root, railMat, steel, { x: x + side * 0.7, z: -140 }, { x: x + side * 0.7, z: 148 }, DECK_Y - 1.15, 0.75, 2.4, 0);
  }

  // safety nets (landing area port + bow)
  const netMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e32, roughness: 0.7, metalness: 0.15,
    wireframe: false, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
  });
  const netGeo = new THREE.PlaneGeometry(2.4, 48, 4, 16);
  // punch a grid look via wireframe overlay
  const netWire = new THREE.MeshBasicMaterial({ color: 0x8a9094, wireframe: true, transparent: true, opacity: 0.55 });
  for (const [x, z, ry, sx, sz] of [
    [-34.5, -50, 0.45, 2.6, 70],
    [34.5, 20, -0.45, 2.6, 50],
  ]) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz, 3, 10), netMat);
    n.position.set(x, DECK_Y - 0.6, z);
    n.rotation.z = x < 0 ? 0.7 : -0.7;
    root.add(n);
    const w = new THREE.Mesh(n.geometry, netWire);
    w.position.copy(n.position); w.rotation.copy(n.rotation);
    root.add(w);
  }

  // tie-down points (instanced)
  const tieGeo = new THREE.BoxGeometry(0.28, 0.06, 0.28);
  const tieMat = mat(0x2a2c30, { roughness: 0.4, metalness: 0.5 });
  const tieDummy = new THREE.Object3D();
  const tiePos = [];
  for (let z = -140; z < 150; z += 8) {
    for (const x of [-24, -16, 10, 18, 24]) {
      if (Math.abs(x - 20) < 8 && z > -46 && z < 8) continue;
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
  crane.position.set(-18, DECK_Y, -140);
  crane.add(box(steel, 0, 2.1, 0, 3.2, 4.2, 3.2));
  const boom = box(steel, 0, 6.6, 6.5, 0.38, 0.38, 18.5, -0.48, 0, 0);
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

  // ladders on island face
  if (!low) {
    for (let i = 0; i < 8; i++) {
      island.add(box(steel, -7.6, 0.4 + i * 0.7, 14.6, 0.7, 0.08, 0.28));
    }
  }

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

  cv.hangarTarget = flags.hangarOpen ? 1 : 0;
  cv.hangarOpen = THREE.MathUtils.damp(cv.hangarOpen, cv.hangarTarget, 3.2, dt);
  const o = cv.hangarOpen;
  cv.doorA.position.z = -12.0 - o * 12.5;
  cv.doorB.position.z = 12.0 + o * 12.5;
  cv.hangarLight.intensity = o * (cv.night ? 7.5 : 3.6);
  if (cv.hangarLight.userData.extras) {
    cv.hangarLight.userData.extras.forEach((p) => { p.intensity = o * (cv.night ? 3.2 : 0); });
  }

  if (flags.elevatorY) {
    cv.elevators.forEach((e, i) => {
      const tgt = flags.elevatorY[i] != null ? flags.elevatorY[i] : e.yDeck;
      e.y = THREE.MathUtils.damp(e.y, tgt, 2.4, dt);
      e.plat.position.y = e.y;
    });
  }

  cv.wires.forEach((w, i) => {
    w.position.y = cv.deckY + 0.22 + Math.sin(t * 4 + i) * 0.012;
  });
  if (flags.jbdUp) {
    cv.cats.forEach((c, i) => {
      const up = flags.jbdUp[i] ? 1.12 : 0;
      c.jbd.rotation.x = THREE.MathUtils.damp(c.jbd.rotation.x, up, 5, dt);
    });
  }
}
