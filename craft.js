import * as THREE from 'three';
import { cloneModel } from './models.js';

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

export function createOps(scene, cv, opts = {}) {
  const low = !!opts.low;
  const models = opts.models || {};
  const jets = [];
  const pool = [];
  const park = [];
  const crew = [];
  const steam = steamSystem(scene, low ? 36 : 110);

  const heli = makeHeli({ models });
  heli.position.copy(cv.pad.position);
  heli.position.y = cv.deckY + ground(heli, 1.15);
  heli.visible = false;
  scene.add(heli);

  const colors = [0xe8c84a, 0x3dbe6a, 0xe8e8e8, 0xd4483a, 0x3aa0e8];
  const crewHome = [];
  for (let i = 0; i < (low ? 8 : 16); i++) {
    const c = makeCrew(colors[i % colors.length], { models });
    const hx = (i % 2 ? 14 : -14) + (i % 5) * 1.2;
    const hz = -40 + i * 9;
    c.position.set(hx, cv.deckY + 0.05, hz);
    c.userData.home = new THREE.Vector3(hx, cv.deckY + 0.05, hz);
    c.userData.goal = c.userData.home.clone();
    c.userData.phase = Math.random() * 20;
    scene.add(c);
    crew.push(c);
    crewHome.push(c);
  }

  const tractor = makeTractor({ models });
  tractor.position.set(18, cv.deckY, 40);
  tractor.rotation.y = Math.PI;
  scene.add(tractor);
  const truck = makeFireTruck({ models });
  truck.position.set(18, cv.deckY, -28);
  truck.rotation.y = -0.2;
  scene.add(truck);

  function allocJet() {
    let j = pool.pop();
    if (!j) {
      j = { obj: makeJet({ models }), mode: 'idle' };
      scene.add(j.obj);
    }
    j.obj.visible = true;
    j.alive = true;
    jets.push(j);
    return j;
  }
  function freeJet(j) {
    j.alive = false;
    j.obj.visible = false;
    if (j.obj.userData.flame) j.obj.userData.flame.material.opacity = 0;
    if (j.obj.userData.nozzle) j.obj.userData.nozzle.material.emissiveIntensity = 0.2;
    const ix = jets.indexOf(j);
    if (ix >= 0) jets.splice(ix, 1);
    pool.push(j);
  }

  function setHangarPark(n) {
    while (park.length < n) {
      const p = makeJet({ folded: true, models });
      p.scale.setScalar(0.92);
      cv.parkRoot.add(p);
      park.push(p);
    }
    park.forEach((p, i) => {
      p.visible = i < n;
      const row = i % 2, col = Math.floor(i / 2);
      p.position.set(row * 3.4 - 1.4, ground(p, 0.7), -16 + col * 10);
      p.rotation.set(0, (row ? 1 : -1) * 0.08, 0);
    });
  }
  setHangarPark(4);

  const deckPark = [];
  const spots = [
    [16, 48], [16, 62], [16, 34], [-16, 50], [14, -40], [14, -54],
  ];
  spots.forEach(([x, z], i) => {
    if (low && i > 3) return;
    const p = makeJet({ folded: true, models });
    p.position.set(x, cv.deckY + ground(p, 1.05), z);
    p.rotation.y = Math.PI;
    scene.add(p);
    deckPark.push(p);
  });

  const elevJets = cv.elevators.map((e) => {
    const j = makeJet({ models });
    j.visible = false;
    scene.add(j);
    return { j, e, on: false };
  });

  const seen = new Set();
  let inkBusy = false, heliOn = 0;

  function launchFromCat(id, model) {
    const cat = cv.cats[id % cv.cats.length];
    const j = allocJet();
    j.mode = 'cat';
    j.t = 0;
    j.model = model;
    j.cat = cat;
    j.obj.position.set(cat.x, cv.deckY + ground(j.obj, 1.0), cat.z0 + 4);
    j.obj.rotation.set(0, 0, 0);
    if (j.obj.userData.nozzle) j.obj.userData.nozzle.material.emissiveIntensity = 2.4;
    if (j.obj.userData.flame) j.obj.userData.flame.material.opacity = 0.85;
    if (j.obj.userData.gear) j.obj.userData.gear.visible = true;
    crew.forEach((c, i) => {
      if (i > 7) return;
      const side = i % 2 ? 1 : -1;
      c.userData.goal.set(cat.x + side * (4 + (i % 3)), cv.deckY + 0.05, cat.z0 + 2 + i * 1.4);
    });
    steam.burst(new THREE.Vector3(cat.x, cv.deckY + 0.6, cat.z0 + 6), 18, 1.2);
    return j;
  }

  function recoverLanding(model) {
    const j = allocJet();
    j.mode = 'land';
    j.t = 0;
    j.model = model;
    const ang = THREE.MathUtils.degToRad(-9);
    j.obj.position.set(-6 + Math.tan(ang) * (-40), cv.deckY + 28, -220);
    j.obj.rotation.set(0.18, ang, 0);
    if (j.obj.userData.gear) j.obj.userData.gear.visible = true;
    if (j.obj.userData.flame) j.obj.userData.flame.material.opacity = 0;
    return j;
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
    setHangarPark(bOnline ? 5 : 2);

    for (const ev of events) {
      const id = ev.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (ev.terminal === 'C' || ev.model === 'INKLING' || ev.model === 'INKLING-2' || ev.model === 'LLM') launchFromCat(0, ev.model || 'INKLING');
      else if (ev.terminal === 'D' && (ev.model || '').indexOf('BONSAI') < 0) recoverLanding(ev.model || 'Z-IMAGE');
      else if (ev.terminal === 'E') launchFromCat(1, ev.model || 'TRELLIS.2');
      else if (ev.terminal === 'D') recoverLanding(ev.model);
    }
    if (seen.size > 200) {
      const keep = new Set(events.map((e) => e.id));
      for (const k of seen) if (!keep.has(k)) seen.delete(k);
    }

    if (ink.busy && !inkBusy) launchFromCat(1, 'INKLING-2');
    inkBusy = !!ink.busy;

    if (z.current && z.queue_running > 0 && !jets.some((j) => j.mode === 'land')) {
      recoverLanding(z.current.model || 'Z-IMAGE');
    }

    heliOn = q.busy ? 1 : 0;

    const running = !!(c3.current && (c3.queue_running || 0) > 0);
    const which = running ? (Math.abs(hash(c3.current.prompt_id || c3.current.model || 'e')) % 3) : -1;
    cv.elevators.forEach((e, i) => {
      const up = running && i === which;
      e.target = up ? e.yHangar + (e.yDeck - e.yHangar) * 0.98 : e.yDeck;
    });
    elevJets.forEach((ej, i) => {
      const up = running && i === which;
      ej.on = up;
      ej.j.visible = up;
    });

    return {
      hangarOpen: bOnline,
      radarOn: st.upstream !== 'down',
      elevatorY: cv.elevators.map((e) => e.target),
      jbdUp: cv.cats.map((_, i) => jets.some((j) => j.mode === 'cat' && j.cat === cv.cats[i] && j.t < 1.2)),
    };
  }

  function hash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return h;
  }

  function update(dt, t) {
    steam.update(dt);
    const wantVis = heliOn > 0;
    if (wantVis) heli.visible = true;
    if (heli.visible) {
      heli.userData.rotor.rotation.y += dt * (wantVis ? 28 : 6);
      heli.userData.tailRotor.rotation.x += dt * (wantVis ? 40 : 8);
      const hover = wantVis ? 2.4 + Math.sin(t * 1.6) * 0.35 : 1.15;
      heli.position.y = THREE.MathUtils.damp(heli.position.y, cv.deckY + hover, 2.2, dt);
      if (wantVis) {
        heli.position.x = cv.pad.position.x + Math.sin(t * 0.25) * 6;
        heli.position.z = cv.pad.position.z + Math.cos(t * 0.25) * 6;
      }
      if (!wantVis && heli.position.y < cv.deckY + 1.3) {
        heli.userData.rotor.rotation.y += dt * 2;
        if (Math.abs(heli.userData.rotor.rotation.y % (Math.PI * 2)) < 0.2) heli.visible = false;
      }
    }

    // crew wander between homes and goals
    crew.forEach((c, i) => {
      c.userData.phase += dt;
      if (c.userData.phase > 6 + (i % 5)) {
        c.userData.phase = 0;
        if (Math.random() < 0.4) c.userData.goal.copy(c.userData.home);
        else c.userData.goal.set(
          c.userData.home.x + (Math.random() - 0.5) * 16,
          cv.deckY + 0.05,
          c.userData.home.z + (Math.random() - 0.5) * 20,
        );
      }
      const g = c.userData.goal;
      const dx = g.x - c.position.x, dz = g.z - c.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.15) {
        c.position.x += (dx / d) * dt * 2.2;
        c.position.z += (dz / d) * dt * 2.2;
        c.position.y = cv.deckY + 0.05 + Math.abs(Math.sin(t * 10 + i)) * 0.04;
        c.rotation.y = Math.atan2(dx, dz);
      }
    });

    // tractor patrol
    tractor.position.z = 36 + Math.sin(t * 0.15) * 18;
    tractor.rotation.y = Math.sin(t * 0.15) > 0 ? 0 : Math.PI;

    elevJets.forEach((ej) => {
      if (!ej.on) return;
      ej.j.position.set(ej.e.plat.position.x, ej.e.plat.position.y + ground(ej.j, 1.05), ej.e.plat.position.z);
      ej.j.rotation.set(0, Math.PI / 2, 0);
    });

    for (let i = jets.length - 1; i >= 0; i--) {
      const j = jets[i];
      j.t += dt;
      if (j.mode === 'cat') {
        const u = Math.min(1, j.t / 2.1);
        const z = THREE.MathUtils.lerp(j.cat.z0 + 4, j.cat.z1 + 8, u * u);
        j.obj.position.x = j.cat.x;
        j.obj.position.z = z;
        j.obj.position.y = cv.deckY + ground(j.obj, 1.0) + (u > 0.72 ? Math.pow((u - 0.72) / 0.28, 2) * 18 : 0);
        j.obj.rotation.x = u > 0.72 ? -0.28 * ((u - 0.72) / 0.28) : 0;
        if (j.obj.userData.flame) {
          j.obj.userData.flame.material.opacity = 0.5 + Math.random() * 0.5;
          j.obj.userData.flame.scale.set(1, 1 + u * 1.6, 1);
        }
        if (j.obj.userData.gear && u > 0.55) j.obj.userData.gear.visible = false;
        if (u < 0.85 && Math.random() < 0.5) steam.burst(j.obj.position.clone().setY(cv.deckY + 0.4), 2, 0.8);
        if (j.t > 2.1) { j.mode = 'fly'; j.t = 0; }
      } else if (j.mode === 'fly') {
        const fwd = new THREE.Vector3(0, 0, 1).applyEuler(j.obj.rotation);
        j.obj.position.addScaledVector(fwd, dt * (70 + j.t * 18));
        j.obj.position.y += dt * 16;
        j.obj.rotation.x = THREE.MathUtils.damp(j.obj.rotation.x, -0.12, 2, dt);
        if (j.obj.userData.flame) j.obj.userData.flame.material.opacity = 0.35 + Math.random() * 0.3;
        if (j.t > 6 || j.obj.position.length() > 900) freeJet(j);
      } else if (j.mode === 'land') {
        const ang = THREE.MathUtils.degToRad(-9);
        const u = Math.min(1, j.t / 5.5);
        const z = THREE.MathUtils.lerp(-220, -70, u);
        const x = -6 + (z + 40) * Math.tan(ang);
        const yG = ground(j.obj, 1.0);
        const yAir = THREE.MathUtils.lerp(28, yG, Math.min(1, u / 0.72));
        j.obj.position.set(x, cv.deckY + (u < 0.72 ? yAir : yG), z);
        j.obj.rotation.set(u < 0.72 ? 0.14 * (1 - u / 0.72) : 0, ang, 0);
        if (j.obj.userData.gear) j.obj.userData.gear.visible = true;
        if (u >= 0.72 && u < 0.74) steam.burst(j.obj.position, 12, 0.6);
        if (u > 0.72) {
          const r = (u - 0.72) / 0.28;
          j.obj.position.z = THREE.MathUtils.lerp(-70, -40, r);
        }
        if (j.t > 6.2) freeJet(j);
      }
    }
  }

  return { applyState, update, launchFromCat, recoverLanding, heli };
}
