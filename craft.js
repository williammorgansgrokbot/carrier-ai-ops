import * as THREE from 'three';
import { cloneModel, setGear } from './models.js';

function ground(obj, fallback = 1.05) {
  return (obj && obj.userData && obj.userData.ground != null) ? obj.userData.ground : fallback;
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: opts.r ?? 0.42, metalness: opts.m ?? 0.38,
    emissive: opts.e ?? 0x000000, emissiveIntensity: opts.ei ?? 0,
    envMapIntensity: opts.env ?? 1.0,
  });
}

export function makeJet(opts = {}) {
  const folded = !!opts.folded;
  const models = opts.models || {};
  const key = folded ? 'jetFolded' : 'jet';
  if (models[key]) return cloneModel(models[key]);
  const g = new THREE.Group();
  const bodyMat = mat(0x5a6268, { r: 0.38, m: 0.42, env: 1.1 });
  const wingMat = mat(0x4c545a, { r: 0.4, m: 0.35 });
  const dark = mat(0x16181c, { r: 0.5, m: 0.3 });

  // fuselage (slightly flatter)
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 6.1, 6, 14), bodyMat);
  body.rotation.z = Math.PI / 2;
  body.rotation.y = Math.PI / 2;
  body.scale.set(1, 0.82, 1);
  body.castShadow = true;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.8, 12), mat(0x3e454c, { m: 0.5, r: 0.3 }));
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 4.05;
  g.add(nose);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 3.8), bodyMat);
  spine.position.set(0, 0.42, 0.2);
  g.add(spine);

  const mkWing = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.5, -0.04, 0.2);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.09, 2.15), wingMat);
    wing.position.set(side * 1.8, 0, 0);
    wing.castShadow = true;
    pivot.add(wing);
    const lex = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 1.5), wingMat);
    lex.position.set(side * 0.6, 0.02, 0.9);
    pivot.add(lex);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 1.05), wingMat);
    tip.position.set(side * 3.4, 0.18, -0.15);
    tip.rotation.z = side * 0.4;
    pivot.add(tip);
    if (folded) pivot.rotation.z = side * 1.48;
    return pivot;
  };
  g.add(mkWing(1), mkWing(-1));

  // twin tails
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.55, 1.2), mat(0x555c62));
    fin.position.set(s * 0.7, 0.95, -2.55);
    fin.rotation.z = s * -0.18;
    g.add(fin);
  }
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.07, 0.85), wingMat);
  stab.position.set(0, 0.16, -2.7);
  g.add(stab);

  // intakes with dark interiors
  for (const s of [-1, 1]) {
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 1.85, 10, 1, true), mat(0x3a3e44, { r: 0.35, m: 0.4 }));
    lip.rotation.x = Math.PI / 2;
    lip.position.set(s * 0.62, -0.28, 0.85);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.26, 10), dark);
    inner.position.set(s * 0.62, -0.28, 1.75);
    g.add(lip, inner);
  }

  // canopy with reflective glass
  const glass = new THREE.MeshStandardMaterial({
    color: 0x08141c, roughness: 0.06, metalness: 0.85,
    envMapIntensity: 2.0, emissive: 0x102838, emissiveIntensity: 0.2,
  });
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10, 0, Math.PI * 2, 0, Math.PI / 1.7), glass);
  canopy.position.set(0, 0.42, 1.85);
  canopy.scale.set(0.95, 0.62, 1.45);
  g.add(canopy);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 6, 14), mat(0x222));
  frame.position.set(0, 0.42, 1.85);
  frame.rotation.x = 0.15;
  frame.scale.set(0.95, 0.55, 1.2);
  g.add(frame);

  // landing gear
  const gear = new THREE.Group();
  const mkLeg = (x, z) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.55, 6), dark);
    leg.position.set(x, -0.55, z);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 5, 8), dark);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(x, -0.82, z);
    gear.add(leg, wheel);
  };
  mkLeg(0, 2.1); mkLeg(-0.55, -0.5); mkLeg(0.55, -0.5);
  g.add(gear);
  if (folded) gear.visible = true;

  // nozzles + afterburner
  const nozzleMat = mat(0x1a1a1c, { e: 0x331100, ei: 0.2 });
  for (const s of [-0.28, 0.28]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.55, 10), nozzleMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(s, -0.08, -3.45);
    g.add(nozzle);
  }
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffcc66, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 8), flameMat);
  flame.rotation.x = Math.PI / 2;
  flame.position.set(0, -0.08, -4.4);
  g.add(flame);

  g.userData.nozzle = { material: nozzleMat };
  g.userData.flame = flame;
  g.userData.gear = gear;
  return g;
}

export function makeHeli(opts = {}) {
  const models = opts.models || {};
  if (models.heli) return cloneModel(models.heli);
  const g = new THREE.Group();
  const bodyMat = mat(0x4e5854, { r: 0.45, m: 0.3 });
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 3.5, 6, 12), bodyMat);
  fus.rotation.z = Math.PI / 2;
  fus.rotation.y = Math.PI / 2;
  fus.castShadow = true;
  g.add(fus);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.95, 2.3), mat(0x3a4440));
  cabin.position.set(0, 0.32, 0.15);
  g.add(cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.58, 0.75),
    mat(0x0a1a22, { r: 0.08, m: 0.8, e: 0x113344, ei: 0.14, env: 1.8 }));
  glass.position.set(0, 0.55, 1.2);
  g.add(glass);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 3.5), bodyMat);
  tail.position.z = -2.85;
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.7), mat(0x44504c));
  fin.position.set(0, 0.58, -4.4);
  g.add(fin);

  const rotor = new THREE.Group();
  rotor.position.y = 1.2;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.7, 8), mat(0x333));
  mast.position.y = -0.2;
  rotor.add(mast);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 10), mat(0x222));
  rotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.045, 0.28), mat(0x222428, { r: 0.4, m: 0.2 }));
    blade.position.x = 0;
    blade.rotation.y = i * Math.PI / 2;
    blade.geometry.translate(5.1, 0, 0);
    rotor.add(blade);
  }
  g.add(rotor);

  const tr = new THREE.Group();
  tr.position.set(0.12, 0.72, -4.45);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.7, 0.16), mat(0x2a2a2c));
  tr.add(tb);
  g.add(tr);

  const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.5, 6), mat(0x222));
  skid.rotation.x = Math.PI / 2;
  const s1 = skid.clone(); s1.position.set(-0.7, -0.78, 0);
  const s2 = skid.clone(); s2.position.set(0.7, -0.78, 0);
  g.add(s1, s2);
  g.userData.rotor = rotor;
  g.userData.tailRotor = tr;
  return g;
}

export function makeCrew(color, opts = {}) {
  const models = opts.models || {};
  if (models.crew) return cloneModel(models.crew);
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.52, 4, 6), mat(color, { r: 0.72, m: 0.05 }));
  body.position.y = 0.68;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mat(0xc4a07a, { r: 0.7, m: 0 }));
  head.position.y = 1.14;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8), mat(color));
  hat.position.y = 1.26;
  // arms
  const armM = mat(color, { r: 0.7, m: 0.05 });
  const a1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.32, 3, 5), armM);
  a1.position.set(0.22, 0.7, 0); a1.rotation.z = 0.15;
  const a2 = a1.clone(); a2.position.x = -0.22; a2.rotation.z = -0.15;
  g.add(body, head, hat, a1, a2);
  return g;
}

function makeTractor(opts = {}) {
  if (opts.models && opts.models.tractor) return cloneModel(opts.models.tractor);
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 2.6), mat(0xc8a020, { r: 0.5, m: 0.15 }));
  body.position.y = 0.55;
  body.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 1.0), mat(0x3a3e42));
  cab.position.set(0, 1.15, -0.4);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.4, 0.08), mat(0x081018, { r: 0.1, m: 0.7 }));
  glass.position.set(0, 1.2, 0.12);
  g.add(body, cab, glass);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10), mat(0x1a1a1c));
  wheel.rotation.z = Math.PI / 2;
  for (const [x, z] of [[-0.7, 0.85], [0.7, 0.85], [-0.7, -0.85], [0.7, -0.85]]) {
    const w = wheel.clone(); w.position.set(x, 0.28, z); g.add(w);
  }
  return g;
}

function makeFireTruck(opts = {}) {
  if (opts.models && opts.models.truck) return cloneModel(opts.models.truck);
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 4.2), mat(0xc02828, { r: 0.48, m: 0.12 }));
  body.position.y = 0.85;
  body.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, 1.4), mat(0xb02020));
  cab.position.set(0, 1.7, 1.2);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.08), mat(0x081018, { r: 0.1, m: 0.7 }));
  glass.position.set(0, 1.8, 1.9);
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.3), mat(0x222, { e: 0xff2222, ei: 0.7 }));
  lightBar.position.set(0, 2.28, 1.2);
  g.add(body, cab, glass, lightBar);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10), mat(0x1a1a1c));
  wheel.rotation.z = Math.PI / 2;
  for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) {
    const w = wheel.clone(); w.position.set(x, 0.32, z); g.add(w);
  }
  return g;
}

function steamSystem(scene, max = 80) {
  const geo = new THREE.SphereGeometry(0.35, 6, 6);
  const matS = new THREE.MeshBasicMaterial({ color: 0xe8eef2, transparent: true, opacity: 0.35, depthWrite: false });
  const items = [];
  for (let i = 0; i < max; i++) {
    const m = new THREE.Mesh(geo, matS.clone());
    m.visible = false;
    scene.add(m);
    items.push({ m, life: 0, max: 1, v: new THREE.Vector3() });
  }
  let i = 0;
  return {
    burst(pos, n = 10, strong = 1) {
      for (let k = 0; k < n; k++) {
        const p = items[i++ % items.length];
        p.m.visible = true;
        p.m.position.copy(pos);
        p.m.position.x += (Math.random() - 0.5) * 1.2;
        p.m.position.y += Math.random() * 0.4;
        p.life = 0;
        p.max = 0.6 + Math.random() * 0.7;
        p.v.set((Math.random() - 0.5) * 2, 3.5 * strong + Math.random() * 2, (Math.random() - 0.5) * 2);
        p.m.scale.setScalar(0.6);
        p.m.material.opacity = 0.4;
      }
    },
    update(dt) {
      for (const p of items) {
        if (!p.m.visible) continue;
        p.life += dt;
        p.m.position.addScaledVector(p.v, dt);
        p.v.y += dt * 0.8;
        p.v.multiplyScalar(1 - dt * 0.8);
        const t = p.life / p.max;
        p.m.scale.setScalar(0.6 + t * 2.2);
        p.m.material.opacity = 0.4 * (1 - t);
        if (t >= 1) p.m.visible = false;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// v5 deck operations: everything lives in the ship's frame (cv.root) so it
// rocks with the hull. Landings: glide slope -> touchdown -> wire trap ->
// rollback -> taxi -> port elevator down. Launches: elevator up -> taxi ->
// JBD + tension -> catapult stroke -> climb-out with gear retraction.
// ---------------------------------------------------------------------------
const ANG = THREE.MathUtils.degToRad(-9);
const TAN = Math.tan(ANG), COS = Math.cos(ANG), SIN = Math.sin(ANG);
const landX = (z) => -6 + (z + 40) * TAN;
const GS = Math.tan(THREE.MathUtils.degToRad(3.5));
const V_APP = 48;          // approach speed (u/s)
const HOOK_BEHIND = 6.1;   // hook tip distance behind the jet origin
const TRAP_DIST = 24;      // rollout distance after engaging the wire
const smooth = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const angDamp = (a, b, k, dt) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-k * dt));
};

function setFlame(obj, v, len = 1) {
  const f = obj.userData.flame;
  if (!f) return;
  const m = (f.userData && f.userData.mat) || f.material;
  if (m) m.opacity = v;
  f.visible = v > 0.01;
  f.children.forEach((c) => c.scale.set(1, len, 1));
  if (obj.userData.nozzle) obj.userData.nozzle.material.emissiveIntensity = 0.2 + v * 2.2;
}
function setHook(obj, down) {
  const h = obj.userData.hook;
  if (!h) return;
  h.visible = true;
  h.userData.want = down ? -0.55 : 0;
}
function gear(obj, down) {
  if (obj.userData.fromGltf) setGear(obj, down);
  else if (obj.userData.gear) obj.userData.gear.visible = down;
}
function hookTip(obj, out) {
  // hook tip in ship frame (approx, from yaw/pitch)
  const yaw = obj.rotation.y, p = obj.rotation.x;
  const back = HOOK_BEHIND;
  out.set(obj.position.x - Math.sin(yaw) * back * Math.cos(p),
    obj.position.y + 0.15 + Math.sin(p) * back, obj.position.z - Math.cos(yaw) * back * Math.cos(p));
  return out;
}

function makePath(pts) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
  return { curve, len: curve.getLength() };
}
function samplePath(path, s, outPos) {
  const u = clamp01(s / path.len);
  path.curve.getPointAt(u, outPos);
  const tg = path.curve.getTangentAt(Math.min(0.999, Math.max(0.001, u)));
  return Math.atan2(tg.x, tg.z);
}

export function createOps(scene, cv, opts = {}) {
  const low = !!opts.low;
  const models = opts.models || {};
  const host = cv.root;
  const DY = cv.deckY;
  const jets = [];
  const pool = [];
  const park = [];
  const crew = [];
  const steam = steamSystem(host, low ? 36 : 110);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const E0 = cv.elevators[0], E1 = cv.elevators[1];
  const CAT = cv.cats[1]; // starboard bow cat (x = 8)

  // ---------------- helicopter (always on the pad, never pops) -------------
  const heli = makeHeli({ models });
  const padP = cv.pad.position;
  heli.position.set(padP.x, DY + ground(heli, 1.15), padP.z);
  heli.rotation.y = -0.35;
  host.add(heli);
  const H = { rpm: 0, lift: 0, yaw: -0.35, ph: 0 };

  // ---------------- crew in safe zones (never in the landing area) ---------
  const homes = [
    [1.0, 84, 0.0], [15.5, 84, -0.6], [16.0, 72, -1.2],      // cat crew / shooter
    [-27, -108, 0.6], [-28.5, -103, 0.9],                     // LSO platform
    [10, -6, -1.6], [11, -20, -1.6], [12, 22, 3.0],           // island side
    [25, 24, 3.4], [26, 40, -2.8], [25, 58, 3.1],             // fwd starboard row
    [20, -118, 0.4], [25, -110, -0.4], [22, -58, 1.6],        // aft starboard
    [-22, 104, 2.6], [-18, 124, -2.4],                        // bow port
  ];
  const colors = [0xe8c84a, 0x3dbe6a, 0xe8e8e8, 0xd4483a, 0x3aa0e8];
  homes.slice(0, low ? 8 : 16).forEach(([x, z, yaw], i) => {
    const c = makeCrew(colors[i % colors.length], { models });
    c.position.set(x, DY + 0.05, z);
    c.rotation.y = yaw;
    c.userData.home = new THREE.Vector3(x, DY + 0.05, z);
    c.userData.goal = c.userData.home.clone();
    c.userData.yaw0 = yaw;
    c.userData.phase = Math.random() * 8;
    host.add(c);
    crew.push(c);
  });

  // ---------------- vehicles -------------------------------------------------
  const tractor = makeTractor({ models });
  host.add(tractor);
  const truck = makeFireTruck({ models });
  truck.position.set(8.5, DY + ground(truck, 0), -24);
  truck.rotation.y = 0.15;
  host.add(truck);

  // ---------------- parked aircraft -----------------------------------------
  function setHangarPark(n) {
    while (park.length < n) {
      const p = makeJet({ folded: true, models });
      p.scale.setScalar(0.9);
      cv.parkRoot.add(p);
      park.push(p);
    }
    park.forEach((p, i) => {
      p.visible = i < n;
      const row = i % 2, col = Math.floor(i / 2);
      p.position.set(row ? 4.6 : -2.4, ground(p, 0.7) * 0.9, col ? 13 : -18);
      p.rotation.set(0, (row ? 1 : -1) * 0.05 + Math.PI, 0);
    });
  }
  setHangarPark(4);
  const deckPark = [];
  [[19, 34], [19, 49], [15, -40], [15, -56]].forEach(([x, z]) => {
    const p = makeJet({ folded: true, models });
    p.position.set(x, DY + ground(p, 1.05), z);
    p.rotation.y = Math.PI;
    host.add(p);
    deckPark.push(p);
  });

  // ---------------- jets pool -------------------------------------------------
  function allocJet() {
    let j = pool.pop();
    if (!j) {
      j = { obj: makeJet({ models }) };
      j.obj.rotation.order = 'YXZ';
      host.add(j.obj);
    }
    Object.assign(j, { mode: 'idle', t: 0, alive: true, wire: null, s: 0, v: 0, doorsOk: false });
    j.obj.visible = false;
    j.obj.rotation.set(0, 0, 0);
    gear(j.obj, true);
    setHook(j.obj, false);
    if (j.obj.userData.hook) j.obj.userData.hook.rotation.x = 0;
    setFlame(j.obj, 0);
    jets.push(j);
    return j;
  }
  function freeJet(j) {
    j.alive = false;
    j.obj.visible = false;
    setFlame(j.obj, 0);
    if (j.wire) { j.wire.pull = null; j.wire = null; }
    const ix = jets.indexOf(j);
    if (ix >= 0) jets.splice(ix, 1);
    pool.push(j);
  }

  // status jets on elevators (3D job indicator) — rise from the hangar, never pop
  const elevJets = cv.elevators.map((e) => {
    const j = makeJet({ folded: true, models });
    j.visible = false;
    host.add(j);
    return { j, e, on: false, u: 0 };
  });

  let pendLand = 0, pendLaunch = 0;
  const seen = new Set();
  let inkBusy = false, heliOn = 0;

  const landBusy = () => jets.some((j) => j.kind === 'land' && (j.mode !== 'taxi' || j.s < j.path.len * 0.4) && j.mode !== 'elev' && j.mode !== 'stowed');
  const launchStaging = () => jets.some((j) => j.kind === 'launch' && ['eDown', 'rollOut', 'eUp', 'taxi', 'hold'].includes(j.mode));
  const catBusy = (self) => jets.some((j) => j !== self && j.kind === 'launch' && (j.mode === 'tension' || (j.mode === 'stroke' && j.obj.position.z < 110)));

  function startLanding(forceWire) {
    const j = allocJet();
    j.kind = 'land';
    j.wire = null;
    const wi = forceWire != null ? forceWire : (Math.random() < 0.6 ? 1 : (Math.random() < 0.5 ? 2 : 0));
    j.wireIx = wi;
    j.zTD = cv.wires[wi].z + 2.1;          // touchdown point of the jet origin
    j.zStart = j.zTD - 300 * COS;
    j.mode = 'approach';
    j.v = V_APP;
    j.obj.position.set(landX(j.zStart), DY + 300 * GS, j.zStart);
    j.obj.visible = true;
    gear(j.obj, true);
    setHook(j.obj, true);
    j.lat = 3.2;
    return j;
  }

  function startLaunch() {
    const j = allocJet();
    j.kind = 'launch';
    j.mode = 'eDown';
    j.t = 0;
    E0.owner = j;
    j.obj.visible = false;
    gear(j.obj, true);
    return j;
  }

  // landing-taxi path from the stop point to the port elevator E1
  function landPath(x, z) {
    return makePath([
      [x, z], [x + SIN * 7, z + COS * 7], [-14, z + 20], [-25.5, -26], [-28.5, -10], [E1.x, E1.z],
    ]);
  }
  // launch-taxi path from E0 (nose -x) around to the cat hold (8, 76) nose +z
  const launchPath = makePath([
    [E0.x, E0.z], [E0.x - 3.5, E0.z], [23.0, 74.5], [18.25, 62.4], [11.6, 65.0], [8.4, 71.0], [CAT.x, 76.5],
  ]);

  // ---------------------------------------------------------------- update --
  function updateJet(j, dt) {
    const o = j.obj;
    j.t += dt;
    const yG = DY + ground(o, 1.0);
    // hook animation
    const hk = o.userData.hook;
    if (hk) {
      hk.rotation.x = THREE.MathUtils.damp(hk.rotation.x, hk.userData.want || 0, 4, dt);
      hk.visible = !!hk.userData.want || hk.rotation.x < -0.03;
    }

    switch (j.mode) {
      case 'approach': {
        const z = o.position.z + j.v * COS * dt;
        const d = Math.max(0, (j.zTD - z) / COS);
        const lat = j.lat * Math.pow(d / 300, 1.6);
        const latV = -1.6 * j.lat * Math.pow(d / 300, 0.6) / 300 * j.v;
        o.position.set(landX(z) + lat * COS, yG + 0.18 + d * GS, z - lat * SIN);
        o.rotation.set(-0.075, ANG, THREE.MathUtils.clamp(-latV * 0.08, -0.25, 0.25));
        setFlame(o, 0.12, 0.6);
        if (z >= j.zTD) {
          o.position.set(landX(j.zTD), yG + 0.18, j.zTD);
          j.mode = 'touch'; j.t = 0;
          steam.burst(tmp.set(o.position.x, DY + 0.3, o.position.z - 2.3), 10, 0.4);
        }
        break;
      }
      case 'touch': {
        // mains on deck; hook skims until it reaches the target wire
        const z = o.position.z + j.v * COS * dt;
        o.position.set(landX(z), yG + 0.18 * (1 - smooth(j.t / 0.35)), z);
        o.rotation.set(-0.075 * (1 - smooth(j.t / 0.35)), ANG, 0);
        setFlame(o, 0.55, 0.9);      // full power on touchdown (bolter insurance)
        const w = cv.wires[j.wireIx];
        if (hookTip(o, tmp).z >= w.z) {
          j.mode = 'trap'; j.t = 0; j.wire = w;
          j.s0 = z; j.T = 2 * TRAP_DIST / j.v; j.a = j.v / j.T;
        }
        break;
      }
      case 'trap': {
        const tt = Math.min(j.t, j.T);
        const s = j.v * tt - 0.5 * j.a * tt * tt;
        const z = j.s0 + s * COS;
        const dip = Math.sin(clamp01(j.t / j.T) * Math.PI) * 0.035;
        o.position.set(landX(z), yG, z);
        o.rotation.set(Math.max(0, dip), ANG, 0);
        setFlame(o, 0.5 * (1 - clamp01(j.t / j.T)), 0.8);
        j.wire.pull = hookTip(o, tmp2).clone().setY(DY + 0.3);
        if (j.t >= j.T) { j.mode = 'rollback'; j.t = 0; j.zStop = z; }
        break;
      }
      case 'rollback': {
        const u = smooth(j.t / 0.9);
        const z = j.zStop - 1.4 * u * COS;
        o.position.set(landX(z), yG, z);
        o.rotation.set(0, ANG, 0);
        setFlame(o, 0);
        j.wire.pull = hookTip(o, tmp2).clone().setY(DY + 0.3);
        if (j.t > 0.9) {
          setHook(o, false);
          j.wire.pull = null; j.wire = null;
          j.mode = 'hold'; j.t = 0;
        }
        break;
      }
      case 'hold': {
        if (j.t > 0.7) {
          j.path = landPath(o.position.x, o.position.z);
          j.mode = 'taxi'; j.t = 0; j.s = 0; j.v = 0;
        }
        break;
      }
      case 'taxi': {
        const p = j.path;
        const remain = p.len - j.s;
        let vmax = Math.min(7.5, 0.35 + remain * 1.1);
        // wait short of the elevator if it is busy
        const E = j.kind === 'land' ? E1 : null;
        if (E && E.owner && E.owner !== j && remain < 16) vmax = 0;
        if (E && remain < 30 && (!E.owner || E.owner === j)) cv.forceHangarOpen = true;
        if (j.kind === 'launch' && remain < 1.5) vmax = Math.min(vmax, remain * 1.5);
        j.v = THREE.MathUtils.damp(j.v, vmax, 2.2, dt);
        j.s = Math.min(p.len, j.s + j.v * dt);
        const yaw = samplePath(p, j.s, tmp);
        o.position.set(tmp.x, yG, tmp.z);
        o.rotation.set(0, j.t < 0.05 ? o.rotation.y : angDamp(o.rotation.y, yaw, 7, dt), 0);
        setFlame(o, 0);
        if (remain < 0.02) {
          j.v = 0;
          o.rotation.y = yaw;
          if (j.kind === 'land') {
            if (!E1.owner) { E1.owner = j; j.mode = 'elev'; j.t = 0; }
          } else { j.mode = 'hold2'; j.t = 0; }
        }
        break;
      }
      case 'elev': {
        // E1 descends to the hangar deck, the jet turns inboard and rolls into the
        // bay through the open doors, then the elevator returns empty.
        const plat = E1.plat.position;
        if (!j.doorsOk) {
          cv.forceHangarOpen = true;
          if (cv.hangarOpen < 0.95) { j.t = 0; o.position.y = plat.y + ground(o, 1.0); break; }
          j.doorsOk = true;
          jets.filter((k) => k !== j && k.mode === 'stowed').forEach((k) => freeJet(k));
        }
        if (j.t < 4.5) E1.overrideY = DY - (DY - cv.hangarY) * smooth(j.t / 4.5);
        else {
          E1.overrideY = cv.hangarY;
          o.rotation.y = THREE.MathUtils.lerp(0, Math.PI / 2, smooth((j.t - 4.6) / 1.8));
          const u = smooth((j.t - 5.6) / 4.4);
          o.position.x = E1.x + 13.5 * u;
          o.position.z = E1.z - 0.5 * smooth((j.t - 4.6) / 1.8);
          if (j.t > 10.2) { j.mode = 'stowed'; j.t = 0; }
        }
        o.position.y = plat.y + ground(o, 1.0);
        break;
      }
      case 'stowed': {
        if (j.t < 4.5) {
          E1.overrideY = cv.hangarY + (DY - cv.hangarY) * smooth(j.t / 4.5);
        } else if (E1.owner === j) {
          E1.overrideY = null; E1.owner = null; E1.y = DY;
          cv.forceHangarOpen = false;
        }
        o.position.y = cv.hangarY + ground(o, 1.0);
        break;
      }
      // ---- launch ----
      case 'eDown': {
        if (j.t < 4) E0.overrideY = DY - (DY - cv.hangarY) * smooth(j.t / 4);
        else { E0.overrideY = cv.hangarY; j.mode = 'rollOut'; j.t = 0; }
        break;
      }
      case 'rollOut': {
        const u = smooth(j.t / 3.2);
        o.visible = true;
        o.position.set(E0.x - 13 + 13 * u, cv.hangarY + ground(o, 1.0), E0.z);
        o.rotation.set(0, -Math.PI / 2, 0);
        if (j.t > 3.4) { j.mode = 'eUp'; j.t = 0; }
        break;
      }
      case 'eUp': {
        const u = smooth(j.t / 4.5);
        E0.overrideY = cv.hangarY + (DY - cv.hangarY) * u;
        o.position.y = E0.overrideY + ground(o, 1.0);
        if (j.t > 4.7) {
          E0.overrideY = null; E0.y = DY;
          j.mode = 'taxi'; j.t = 0; j.s = 0; j.v = 0; j.path = launchPath;
        }
        break;
      }
      case 'hold2': {
        if (E0.owner === j && j.s > 10) E0.owner = null;
        if (!catBusy(j)) { j.mode = 'tension'; j.t = 0; }
        break;
      }
      case 'tension': {
        if (E0.owner === j) E0.owner = null;
        CAT.jbdWant = 1;
        CAT.shuttleZ = THREE.MathUtils.lerp(CAT.shuttle.position.z, o.position.z + 2.6, 1 - Math.exp(-6 * dt));
        o.position.set(CAT.x, yG - 0.12 * smooth(j.t / 0.8), o.position.z);  // nose strut kneels into tension
        o.rotation.set(0.012 * smooth(j.t / 0.8), 0, 0);
        setFlame(o, Math.min(1, j.t / 0.7) * (0.82 + Math.random() * 0.18), 1.0 + 0.6 * smooth(j.t / 0.7));
        if (Math.random() < 0.25 && !low) steam.burst(tmp.set(CAT.x, DY + 0.2, o.position.z + 6), 1, 0.4);
        if (j.t > 2.4) {
          j.mode = 'stroke'; j.t = 0; j.z0 = o.position.z;
          const D = CAT.z1 + 4 - j.z0;
          j.T = 2.1; j.a = 2 * D / (j.T * j.T);
          steam.burst(tmp.set(CAT.x, DY + 0.4, j.z0 + 4), 14, 1.1);
        }
        break;
      }
      case 'stroke': {
        const tt = Math.min(j.t, j.T);
        const z = j.z0 + 0.5 * j.a * tt * tt;
        o.position.set(CAT.x, yG - 0.12 * (1 - smooth(j.t / 0.25)), z);
        o.rotation.set(0, 0, 0);
        CAT.shuttleZ = Math.min(CAT.z1 - 1, z + 2.6);
        setFlame(o, 0.85 + Math.random() * 0.15, 1.7);
        if (j.t > 0.5) CAT.jbdWant = 0;
        if (Math.random() < 0.6) steam.burst(tmp.set(CAT.x, DY + 0.25, z - 4), 2, 0.7);
        if (j.t >= j.T) {
          j.mode = 'fly'; j.t = 0; j.v = j.a * j.T; j.vy = 0;
          CAT.shuttleZ = null;
        }
        break;
      }
      case 'fly': {
        j.v += dt * 9;
        const climb = THREE.MathUtils.lerp(-1.5, 15, smooth((j.t - 0.25) / 1.8));
        o.position.y += climb * dt;
        o.rotation.x = THREE.MathUtils.damp(o.rotation.x, -0.17, 1.8, dt);
        const turn = smooth((j.t - 2.6) / 2.0);
        o.rotation.y += turn * 0.12 * dt;
        o.rotation.z = THREE.MathUtils.damp(o.rotation.z, -0.32 * turn, 2, dt);
        o.position.x += Math.sin(o.rotation.y) * j.v * dt;
        o.position.z += Math.cos(o.rotation.y) * j.v * dt;
        setFlame(o, 0.7 + Math.random() * 0.2, 1.5);
        if (j.t > 0.9 && o.userData.gearDown) gear(o, false);
        if (j.t > 8) freeJet(j);
        break;
      }
      default: break;
    }
  }

  function update(dt, t) {
    steam.update(dt);

    // schedule
    if (pendLand > 0 && !landBusy()) { pendLand--; startLanding(); }
    if (pendLaunch > 0 && !launchStaging() && !E0.owner) { pendLaunch--; startLaunch(); }

    for (let i = jets.length - 1; i >= 0; i--) updateJet(jets[i], dt);

    // helicopter: spool, lift, gentle orbit, settle, spool down
    const want = heliOn > 0;
    const rpmT = want ? 30 : (H.lift > 0.02 ? 30 : 0);
    H.rpm = THREE.MathUtils.damp(H.rpm, rpmT, want ? 0.7 : 0.45, dt);
    const liftT = want && H.rpm > 24 ? 1 : 0;
    H.lift = THREE.MathUtils.damp(H.lift, liftT, 0.8, dt);
    if (H.lift < 0.002 && !want) H.lift = 0;
    H.ph += dt * 0.22 * H.lift;
    const r = 3.2 * H.lift;
    heli.position.set(padP.x + Math.sin(H.ph) * r, DY + ground(heli, 1.15) + H.lift * (5.5 + Math.sin(t * 1.3) * 0.25), padP.z + (Math.cos(H.ph) - 1) * r * 0.6);
    H.yaw = THREE.MathUtils.damp(H.yaw, -0.35 + Math.sin(H.ph * 0.7) * 0.4 * H.lift, 1.2, dt);
    heli.rotation.set(-0.04 * H.lift, H.yaw, Math.sin(H.ph) * 0.03 * H.lift);
    const rot = heli.userData.rotor;
    if (rot) {
      rot.rotation.y += dt * H.rpm;
      const ud = rot.userData || {};
      if (ud.discMat) {
        const f = clamp01((H.rpm - 12) / 14);
        ud.discMat.opacity = f * 0.4;
        if (ud.disc) ud.disc.visible = f > 0.01;
      }
    }
    if (heli.userData.tailRotor) heli.userData.tailRotor.rotation.x += dt * H.rpm * 1.4;

    // crew: small idle wander around their safe home spots
    crew.forEach((c, i) => {
      const u = c.userData;
      u.phase += dt;
      if (u.phase > 5 + (i % 4)) {
        u.phase = 0;
        if (Math.random() < 0.5) u.goal.copy(u.home);
        else u.goal.set(u.home.x + (Math.random() - 0.5) * 2.4, u.home.y, u.home.z + (Math.random() - 0.5) * 2.4);
      }
      const dx = u.goal.x - c.position.x, dz = u.goal.z - c.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.08) {
        const sp = Math.min(1.3, d * 2);
        c.position.x += (dx / d) * dt * sp;
        c.position.z += (dz / d) * dt * sp;
        c.position.y = DY + 0.05 + Math.abs(Math.sin(t * 9 + i)) * 0.03;
        c.rotation.y = angDamp(c.rotation.y, Math.atan2(dx, dz), 6, dt);
      } else {
        c.position.y = DY + 0.05;
        c.rotation.y = angDamp(c.rotation.y, u.yaw0, 1.5, dt);
      }
    });

    // tractor: smooth slow loop starboard-forward of the island (clear of parked jets)
    const ta = t * 0.11;
    tractor.position.set(20 + Math.cos(ta) * 4.2, DY + ground(tractor, 0), 12 + Math.sin(ta) * 3.0);
    tractor.rotation.y = Math.atan2(-Math.sin(ta) * 4.2, Math.cos(ta) * 3.0);

    // status jet (3D job indicator) on the aft starboard elevator:
    // platform drops empty, rises with the jet, lowers it again when the job ends.
    elevJets.forEach((ej) => {
      const e = ej.e;
      const Hy = cv.hangarY;
      const want = ej.on;
      if (!ej.st) ej.st = 'idle';
      if (ej.st === 'idle') {
        ej.j.visible = false;
        if (want && !e.owner) { e.owner = ej; ej.st = 'dropping'; ej.k = 0; }
        return;
      }
      ej.k += dt;
      let y = DY;
      let xOff = 0.6;
      if (ej.st === 'dropping') {
        y = DY - (DY - Hy) * smooth(ej.k / 4);
        if (ej.k >= 4) { ej.st = want ? 'rollin' : 'returning'; ej.k = 0; }
      } else if (ej.st === 'rollin') {
        y = Hy; xOff = 0.6 + 12 * (1 - smooth(ej.k / 3.2));
        if (ej.k >= 3.4) { ej.st = 'rising'; ej.k = 0; }
      } else if (ej.st === 'rising') {
        y = Hy + (DY - Hy) * smooth(ej.k / 4.5);
        if (ej.k >= 4.5) { ej.st = 'up'; ej.k = 0; }
      } else if (ej.st === 'up') {
        y = DY;
        if (!want) { ej.st = 'lowering'; ej.k = 0; }
      } else if (ej.st === 'lowering') {
        y = DY - (DY - Hy) * smooth(ej.k / 4.5);
        if (ej.k >= 4.5) { ej.st = 'rollout'; ej.k = 0; }
      } else if (ej.st === 'rollout') {
        y = Hy; xOff = 0.6 + 12 * smooth(ej.k / 3.2);
        if (ej.k >= 3.4) { ej.st = 'returning'; ej.k = 0; }
      } else if (ej.st === 'returning') {
        y = Hy + (DY - Hy) * smooth(ej.k / 4);
        if (ej.k >= 4) {
          ej.st = 'idle'; e.overrideY = null; e.owner = null; e.y = DY; ej.j.visible = false;
          return;
        }
      }
      e.overrideY = y;
      ej.j.visible = ['rollin', 'rising', 'up', 'lowering', 'rollout'].includes(ej.st);
      ej.j.position.set(e.x - e.side * xOff, y + ground(ej.j, 1.05), e.z);
      ej.j.rotation.set(0, e.side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    });
  }

  function applyState(st) {
    const S = st.sources || {};
    const M = st.machines || {};
    const events = st.events || [];
    const ink = S.inkling || {};
    const z = S.zimage || {};
    const q = S.qwen4b || {};
    const c3 = S.comfy3d || {};

    const bOnline = (M.B || {}).online === true;
    setHangarPark(bOnline ? 4 : 2);

    for (const ev of events) {
      const id = ev.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (ev.terminal === 'C' || ev.model === 'INKLING' || ev.model === 'INKLING-2' || ev.model === 'LLM') launch();
      else if (ev.terminal === 'D' && (ev.model || '').indexOf('BONSAI') < 0) land();
      else if (ev.terminal === 'E') launch();
      else if (ev.terminal === 'D') land();
    }
    if (seen.size > 200) {
      const keep = new Set(events.map((e) => e.id));
      for (const k of seen) if (!keep.has(k)) seen.delete(k);
    }
    if (ink.busy && !inkBusy) launch();
    inkBusy = !!ink.busy;
    if (z.current && z.queue_running > 0 && !jets.some((j) => j.kind === 'land' && j.mode !== 'stowed') && pendLand === 0) land();

    heliOn = q.busy ? 1 : 0;

    const running = !!(c3.current && (c3.queue_running || 0) > 0);
    // E0 serves launches and E1 recoveries, so the 3D-job indicator uses E2
    elevJets.forEach((ej, i) => { ej.on = running && i === 2; });

    return {
      hangarOpen: bOnline,
      radarOn: st.upstream !== 'down',
      elevatorY: null,
      jbdUp: null,
    };
  }
  function land() { if (pendLand < 2) pendLand++; }
  function launch() { if (pendLaunch < 2) pendLaunch++; }

  function hash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return h;
  }

  // debug / screenshot helpers
  function forceLand() { return startLanding(1); }

  return {
    applyState, update, heli, jets,
    launchFromCat: () => launch(), recoverLanding: () => land(),
    forceLand, forceLaunch: () => startLaunch(),
  };
}
