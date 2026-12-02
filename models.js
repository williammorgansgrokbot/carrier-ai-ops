import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Scene scale is ~1 unit = 1 m on the hull; aircraft are slightly under real size
// so the deck reads busy without crowding.
const SPECS = {
  jet: { file: 'jet', targetLength: 12.0, rot: [0, 0, 0], jet: true, gearCut: 0.2 },
  jetFolded: { file: 'jet-folded', targetLength: 11.5, rot: [0, -Math.PI / 2, 0], jet: true },
  heli: { file: 'heli', targetLength: 11.0, rot: [0, 0, 0], rotor: true, rotorCut: 0.835, tailKeep: 0.12 },
  tractor: { file: 'tractor', targetLength: 3.6, rot: [0, 0, 0] },
  truck: { file: 'truck', targetLength: 6.2, rot: [0, 0, 0] },
  crew: { file: 'crew', targetHeight: 1.78, rot: [0, 0, 0] },
  radar: { file: 'radar', targetHeight: 3.6, rot: [0, 0, 0] },
};

function urlFor(spec, low) {
  return `models/${spec.file}${low ? '-low' : ''}.glb`;
}

function loadOne(loader, url) {
  return new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
}

function tuneMaterials(root, opts = {}) {
  root.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.map) { mat.map.colorSpace = THREE.SRGBColorSpace; mat.map.anisotropy = 4; }
      mat.envMapIntensity = opts.env ?? 1.0;
      mat.metalness = opts.metal ?? 0.3;
      mat.roughness = opts.rough ?? 0.52;
      mat.side = THREE.FrontSide;
    }
  });
}

// Build an index that drops triangles matching `drop(ax,ay,az,bx,by,bz,cx,cy,cz)`
// evaluated in wrap space. Returns a geometry sharing the original attributes.
function filteredGeometry(mesh, drop) {
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const m = mesh.matrixWorld;
  const P = new Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); P[i] = [v.x, v.y, v.z]; }
  const src = g.index ? g.index.array : null;
  const n = src ? src.length : pos.count;
  const keep = [];
  for (let t = 0; t < n; t += 3) {
    const a = src ? src[t] : t, b = src ? src[t + 1] : t + 1, c = src ? src[t + 2] : t + 2;
    if (!drop(P[a], P[b], P[c])) keep.push(a, b, c);
  }
  const ng = new THREE.BufferGeometry();
  for (const k in g.attributes) ng.setAttribute(k, g.attributes[k]);
  ng.setIndex(keep);
  ng.boundingBox = g.boundingBox; ng.boundingSphere = g.boundingSphere;
  if (!ng.boundingSphere) ng.computeBoundingSphere();
  return { geo: ng, dropped: n / 3 - keep.length / 3 };
}

function fit(scene, spec) {
  const wrap = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(scene);
  if (spec.rot) inner.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
  wrap.add(inner);
  wrap.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(wrap);
  const size = box.getSize(new THREE.Vector3());
  let scale = 1;
  if (spec.targetHeight && size.y > 1e-5) scale = spec.targetHeight / size.y;
  else if (spec.targetLength) scale = spec.targetLength / Math.max(size.x, size.z, 1e-5);
  inner.scale.setScalar(scale);
  wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.x -= c.x;
  inner.position.z -= c.z;
  inner.position.y -= box.min.y;
  wrap.updateMatrixWorld(true);
  tuneMaterials(wrap, spec.jet ? { metal: 0.38, rough: 0.46, env: 1.1 } : {});
  box = new THREE.Box3().setFromObject(wrap);
  const fsize = box.getSize(new THREE.Vector3());
  wrap.userData.size = fsize;
  wrap.userData.box = box.clone();
  wrap.userData.ground = 0.0;
  wrap.userData.fromGltf = true;

  if (spec.gearCut) {
    // Jet gear is the thin geometry below the belly. Keep a gear-up variant.
    const cut = box.min.y + fsize.y * spec.gearCut;
    wrap.traverse((m) => {
      if (!m.isMesh) return;
      const r = filteredGeometry(m, (a, b, c2) => Math.max(a[1], b[1], c2[1]) < cut);
      m.userData.geoDown = m.geometry;
      m.userData.geoUp = r.geo;
    });
  }
  if (spec.rotorCut) {
    // Remove the baked main rotor so only the animated rotor shows.
    const cut = box.min.y + fsize.y * spec.rotorCut;
    const tailZ = box.min.z + fsize.z * spec.tailKeep;
    wrap.traverse((m) => {
      if (!m.isMesh) return;
      const r = filteredGeometry(m, (a, b, c2) =>
        Math.min(a[1], b[1], c2[1]) > cut && Math.min(a[2], b[2], c2[2]) > tailZ);
      m.geometry = r.geo;
    });
    addRotor(wrap, fsize, cut);
  }
  if (spec.jet) addJetParts(wrap, box);
  return wrap;
}

function addJetParts(g, box) {
  const L = box.max.z - box.min.z;
  const H = box.max.y - box.min.y;
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb860, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const flame = new THREE.Group();
  flame.name = 'abFlame';
  for (const s of [-0.38, 0.38]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.6, 10, 1, true), flameMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(s, H * 0.42, box.min.z - 1.2);
    cone.castShadow = false;
    flame.add(cone);
  }
  flame.userData.mat = flameMat;
  g.add(flame);
  g.userData.flame = flame;

  // tailhook: pivot under the tail, swings down for the approach
  const hook = new THREE.Group();
  hook.name = 'tailHook';
  hook.position.set(0, H * 0.3, box.min.z + L * 0.16);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.5 }));
  bar.position.z = -1.2;
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xd8c04a, roughness: 0.5, metalness: 0.3 }));
  tip.position.z = -2.4;
  hook.add(bar, tip);
  hook.visible = false;
  g.add(hook);
  g.userData.hook = hook;
  g.userData.hookLen = 2.4;
}

function addRotor(g, size, hubY) {
  const rotor = new THREE.Group();
  rotor.name = 'spinRotor';
  rotor.position.set(0, hubY + 0.15, 0);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.5, metalness: 0.25 });
  const span = Math.max(size.x, size.z) * 0.5;
  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(span, 0.05, 0.32), bladeMat);
    b.geometry.translate(span * 0.5, 0, 0);
    b.rotation.y = i * Math.PI / 2;
    b.castShadow = true;
    blades.add(b);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.4, 12), bladeMat);
  const discMat = new THREE.MeshBasicMaterial({ color: 0x2a2d31, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(span, 40), discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  rotor.add(blades, hub, disc);
  rotor.userData = { blades, disc, discMat, bladeMat };
  g.add(rotor);
  g.userData.rotor = rotor;
  const tail = new THREE.Group();
  tail.name = 'spinTail';
  g.add(tail);
  g.userData.tailRotor = tail;
}

export function setGear(obj, down) {
  if (!obj || obj.userData.gearDown === down) return;
  obj.userData.gearDown = down;
  obj.traverse((m) => {
    if (m.isMesh && m.userData.geoDown) m.geometry = down ? m.userData.geoDown : m.userData.geoUp;
  });
  if (obj.userData.gear) obj.userData.gear.visible = down;
}

export function cloneModel(template) {
  if (!template) return null;
  const g = template.clone(true);
  g.userData = { ...template.userData };
  const flame = g.getObjectByName('abFlame');
  if (flame) {
    const m = flame.children[0].material.clone();
    flame.children.forEach((c) => { c.material = m; });
    flame.userData = { mat: m };
    g.userData.flame = flame;
  }
  const hook = g.getObjectByName('tailHook');
  if (hook) g.userData.hook = hook;
  if (template.userData.rotor) {
    const r = g.getObjectByName('spinRotor');
    const blades = r.children[0], disc = r.children[2];
    disc.material = disc.material.clone();
    r.userData = { blades, disc, discMat: disc.material };
    g.userData.rotor = r;
    g.userData.tailRotor = g.getObjectByName('spinTail') || new THREE.Group();
  }
  g.userData.gearDown = true;
  g.userData.fromGltf = true;
  return g;
}

export async function loadModels(low = false) {
  const loader = new GLTFLoader();
  const out = {};
  const keys = Object.keys(SPECS);
  const results = await Promise.allSettled(keys.map((k) => loadOne(loader, urlFor(SPECS[k], low))));
  keys.forEach((k, i) => {
    const r = results[i];
    if (r.status !== 'fulfilled') { console.warn('GLB load failed', k, r.reason); return; }
    try { out[k] = fit(r.value.scene, SPECS[k]); } catch (e) { console.warn('GLB fit failed', k, e); }
  });
  return out;
}
