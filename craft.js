import * as THREE from 'three';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: opts.r ?? 0.45, metalness: opts.m ?? 0.35,
    emissive: opts.e ?? 0x000000, emissiveIntensity: opts.ei ?? 0,
  });
}

export function makeJet(opts = {}) {
  const folded = !!opts.folded;
  const g = new THREE.Group();
  const bodyMat = mat(0x5a6166);
  const wingMat = mat(0x4e555b);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 5.6, 6, 12), bodyMat);
  body.rotation.z = Math.PI / 2;
  body.rotation.y = Math.PI / 2;
  body.castShadow = true;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.65, 10), mat(0x454c52, { m: 0.45 }));
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 3.7;
  g.add(nose);
  // split wings so parked jets can fold
  const mkWing = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.55, -0.08, 0.15);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 2.0), wingMat);
    wing.position.set(side * 1.7, 0, 0);
    wing.castShadow = true;
    pivot.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.1), wingMat);
    tip.position.set(side * 3.25, 0.15, -0.1);
    tip.rotation.z = side * 0.35;
    pivot.add(tip);
    if (folded) pivot.rotation.z = side * 1.45;
    return pivot;
  };
  g.add(mkWing(1), mkWing(-1));
  const lex = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.8), wingMat);
  lex.position.set(0, 0.02, 1.4);
  g.add(lex);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 0.8), wingMat);
  stab.position.set(0, 0.12, -2.55);
  g.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.65, 1.15), mat(0x585e64));
  fin.position.set(0, 1.0, -2.4);
  g.add(fin);
  const intakeL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.7, 8), mat(0x2a2c30));
  intakeL.rotation.x = Math.PI / 2;
  intakeL.position.set(-0.62, -0.28, 0.7);
  const intakeR = intakeL.clone(); intakeR.position.x = 0.62;
  g.add(intakeL, intakeR);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x08141e, { r: 0.1, m: 0.75, e: 0x113344, ei: 0.18 }));
  canopy.position.set(0, 0.4, 1.6);
  canopy.scale.set(1, 0.7, 1.3);
  g.add(canopy);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.55, 10), mat(0x1a1a1c, { e: 0x331100, ei: 0.25 }));
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = -3.2;
  g.add(nozzle);
  g.userData.nozzle = nozzle;
  return g;
}

export function makeHeli() {
  const g = new THREE.Group();
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 3.4, 6, 12), mat(0x4e5854));
  fus.rotation.z = Math.PI / 2;
  fus.rotation.y = Math.PI / 2;
  fus.castShadow = true;
  g.add(fus);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 2.2), mat(0x3a4440));
  cabin.position.set(0, 0.35, 0.2);
  g.add(cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 0.7), mat(0x0a1a22, { r: 0.15, m: 0.7, e: 0x113344, ei: 0.12 }));
  glass.position.set(0, 0.55, 1.15);
  g.add(glass);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 3.4), mat(0x4e5854));
  tail.position.z = -2.8;
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.7), mat(0x44504c));
  fin.position.set(0, 0.55, -4.3);
  g.add(fin);
  const rotor = new THREE.Group();
  rotor.position.y = 1.15;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 8), mat(0x333));
  mast.position.y = -0.2;
  rotor.add(mast);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.05, 0.32), mat(0x2a2a2c));
  rotor.add(blade);
  const blade2 = blade.clone();
  blade2.rotation.y = Math.PI / 2;
  rotor.add(blade2);
  g.add(rotor);
  const tr = new THREE.Group();
  tr.position.set(0.15, 0.7, -4.35);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.18), mat(0x2a2a2c));
  tr.add(tb);
  g.add(tr);
  const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6), mat(0x222));
  skid.rotation.x = Math.PI / 2;
  const s1 = skid.clone(); s1.position.set(-0.7, -0.75, 0);
  const s2 = skid.clone(); s2.position.set(0.7, -0.75, 0);
  g.add(s1, s2);
  g.userData.rotor = rotor;
  g.userData.tailRotor = tr;
  return g;
}

export function makeCrew(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.55, 4, 6), mat(color, { r: 0.7, m: 0.05 }));
  body.position.y = 0.7;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mat(0xc4a07a, { r: 0.7, m: 0 }));
  head.position.y = 1.18;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 8), mat(color));
  hat.position.y = 1.3;
  g.add(body, head, hat);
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
  const jets = [];
  const pool = [];
  const park = [];
  const crew = [];
  const steam = steamSystem(scene, low ? 36 : 90);

  const heli = makeHeli();
  heli.position.copy(cv.pad.position);
  heli.position.y = cv.deckY + 1.15;
  heli.visible = false;
  scene.add(heli);

  const colors = [0xe8c84a, 0x3dbe6a, 0xe8e8e8, 0xd4483a, 0x3aa0e8];
  for (let i = 0; i < (low ? 6 : 10); i++) {
    const c = makeCrew(colors[i % colors.length]);
    c.visible = false;
    scene.add(c);
    crew.push(c);
  }

  function allocJet() {
    let j = pool.pop();
    if (!j) {
      j = { obj: makeJet(), mode: 'idle' };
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
    const ix = jets.indexOf(j);
    if (ix >= 0) jets.splice(ix, 1);
    pool.push(j);
  }

  // parked jets in hangar
  function setHangarPark(n) {
    while (park.length < n) {
      const p = makeJet({ folded: true });
      p.scale.setScalar(0.92);
      cv.parkRoot.add(p);
      park.push(p);
    }
    park.forEach((p, i) => {
      p.visible = i < n;
      const row = i % 2, col = Math.floor(i / 2);
      p.position.set(row * 3.4 - 1.4, 0.55, -16 + col * 10);
      p.rotation.set(0, (row ? 1 : -1) * 0.08, 0);
    });
  }
  setHangarPark(4);

  // parked on deck (sparse)
  const deckPark = [];
  const spots = [
    [16, 48], [16, 62], [16, 34], [-16, 50], [14, -40], [14, -54],
  ];
  spots.forEach(([x, z], i) => {
    if (low && i > 2) return;
    const p = makeJet({ folded: true });
    p.position.set(x, cv.deckY + 0.95, z);
    p.rotation.y = Math.PI;
    scene.add(p);
    deckPark.push(p);
  });

  const elevJets = cv.elevators.map((e) => {
    const j = makeJet();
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
    j.obj.position.set(cat.x, cv.deckY + 0.85, cat.z0 + 4);
    j.obj.rotation.set(0, 0, 0);
    j.obj.userData.nozzle.material.emissiveIntensity = 1.6;
    // crew to stations
    crew.forEach((c, i) => {
      c.visible = true;
      const side = i % 2 ? 1 : -1;
      c.position.set(cat.x + side * (4 + (i % 3)), cv.deckY + 0.05, cat.z0 + 2 + i * 1.4);
    });
    steam.burst(new THREE.Vector3(cat.x, cv.deckY + 0.6, cat.z0 + 6), 16, 1.1);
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

    // hangar park count
    const bOnline = (M.B || {}).online === true;
    setHangarPark(bOnline ? 5 : 2);

    // new events -> sorties
    for (const ev of events) {
      const id = ev.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (ev.terminal === 'C' || ev.model === 'LLM') launchFromCat(0, ev.model || 'LLM');
      else if (ev.terminal === 'D') recoverLanding(ev.model || 'IMAGE');
      else if (ev.terminal === 'E') {
        // elevator already up; launch from bow
        launchFromCat(1, ev.model || 'TRELLIS.2');
      } else if (ev.terminal === 'D') recoverLanding(ev.model);
    }
    if (seen.size > 200) {
      const keep = new Set(events.map((e) => e.id));
      for (const k of seen) if (!keep.has(k)) seen.delete(k);
    }

    // Catapult busy: if just became busy and no event, spool a cat shot
    if (ink.busy && !inkBusy) launchFromCat(1, 'LLM');
    inkBusy = !!ink.busy;

    // Z-Image current job: if running and no active landing, start one
    if (z.current && z.queue_running > 0 && !jets.some((j) => j.mode === 'land')) {
      recoverLanding(z.current.model || 'IMAGE');
    }

    // Helicopter
    heliOn = q.busy ? 1 : 0;

    // Elevators
    const running = !!(c3.current && (c3.queue_running || 0) > 0);
    const which = running ? (Math.abs(hash(c3.current.prompt_id || c3.current.model || 'e') ) % 3) : -1;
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
    // heli
    const wantVis = heliOn > 0;
    if (wantVis) heli.visible = true;
    if (heli.visible) {
      heli.userData.rotor.rotation.y += dt * (wantVis ? 28 : 6);
      heli.userData.tailRotor.rotation.x += dt * (wantVis ? 40 : 8);
      const hover = wantVis ? 2.4 + Math.sin(t * 1.6) * 0.35 : 1.15;
      heli.position.y = THREE.MathUtils.damp(heli.position.y, cv.deckY + hover, 2.2, dt);
      if (!wantVis && heli.position.y < cv.deckY + 1.3) {
        heli.userData.rotor.rotation.y += dt * 2;
        if (Math.abs(heli.userData.rotor.rotation.y % (Math.PI * 2)) < 0.2) heli.visible = false;
      }
    }

    elevJets.forEach((ej) => {
      if (!ej.on) return;
      ej.j.position.set(ej.e.plat.position.x, ej.e.plat.position.y + 0.85, ej.e.plat.position.z);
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
        j.obj.position.y = cv.deckY + 0.85 + (u > 0.72 ? Math.pow((u - 0.72) / 0.28, 2) * 18 : 0);
        j.obj.rotation.x = u > 0.72 ? -0.28 * ((u - 0.72) / 0.28) : 0;
        if (u < 0.85 && Math.random() < 0.5) steam.burst(j.obj.position.clone().setY(cv.deckY + 0.4), 2, 0.8);
        if (j.t > 2.1) {
          j.mode = 'fly';
          j.t = 0;
          crew.forEach((c) => { c.visible = false; });
        }
      } else if (j.mode === 'fly') {
        const fwd = new THREE.Vector3(0, 0, 1).applyEuler(j.obj.rotation);
        j.obj.position.addScaledVector(fwd, dt * (70 + j.t * 18));
        j.obj.position.y += dt * 16;
        j.obj.rotation.x = THREE.MathUtils.damp(j.obj.rotation.x, -0.12, 2, dt);
        if (j.t > 6 || j.obj.position.length() > 900) freeJet(j);
      } else if (j.mode === 'land') {
        const ang = THREE.MathUtils.degToRad(-9);
        const u = Math.min(1, j.t / 5.5);
        const z = THREE.MathUtils.lerp(-220, -70, u);
        const x = -6 + (z + 40) * Math.tan(ang);
        const yAir = THREE.MathUtils.lerp(28, 0.85, Math.min(1, u / 0.72));
        j.obj.position.set(x, cv.deckY + (u < 0.72 ? yAir : 0.85), z);
        j.obj.rotation.set(u < 0.72 ? 0.14 * (1 - u / 0.72) : 0, ang, 0);
        if (u >= 0.72 && u < 0.74) steam.burst(j.obj.position, 12, 0.6);
        if (u > 0.72) {
          // roll out
          const r = (u - 0.72) / 0.28;
          j.obj.position.z = THREE.MathUtils.lerp(-70, -40, r);
        }
        if (j.t > 6.2) freeJet(j);
      }
    }
  }

  return { applyState, update, launchFromCat, recoverLanding, heli };
}
