import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SPECS = {
  jet: {
    file: 'jet',
    // Nose is already +Z, Y up. Procedural jet is ~8.5 long.
    targetLength: 9.2,
    rot: [0, 0, 0],
    flame: true,
  },
  jetFolded: {
    file: 'jet-folded',
    // Nose is +X; yaw -90° so nose points +Z.
    targetLength: 9.0,
    rot: [0, -Math.PI / 2, 0],
    flame: true,
  },
  heli: {
    file: 'heli',
    targetLength: 10.2,
    rot: [0, 0, 0],
    rotor: true,
  },
  tractor: {
    file: 'tractor',
    targetLength: 3.2,
    rot: [0, 0, 0],
  },
  truck: {
    file: 'truck',
    targetLength: 5.0,
    rot: [0, 0, 0],
  },
  crew: {
    file: 'crew',
    targetHeight: 1.78,
    rot: [0, 0, 0],
  },
  radar: {
    file: 'radar',
    targetHeight: 3.6,
    rot: [0, 0, 0],
  },
};

function urlFor(spec, low) {
  const base = `models/${spec.file}`;
  return low ? `${base}-low.glb` : `${base}.glb`;
}

function loadOne(loader, url) {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
}

function enableShadows(root) {
  root.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.envMapIntensity = 1.15;
      if (mat.metalness != null) mat.metalness = Math.min(0.55, Math.max(0.18, mat.metalness || 0.28));
      if (mat.roughness != null) mat.roughness = Math.min(0.85, Math.max(0.28, mat.roughness || 0.45));
    }
  });
}

function fit(scene, spec) {
  const wrap = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(scene);
  if (spec.rot) inner.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
  wrap.add(inner);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  const size = box.getSize(new THREE.Vector3());
  let scale = 1;
  if (spec.targetHeight && size.y > 1e-5) scale = spec.targetHeight / size.y;
  else if (spec.targetLength) {
    const len = Math.max(size.x, size.z);
    if (len > 1e-5) scale = spec.targetLength / len;
  }
  // Bake scale into the inner group so wrap stays identity. Callers set wrap.position
  // to a deck point and expect the mesh to stand on y=0 in wrap space.
  inner.scale.setScalar(scale);
  wrap.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(wrap);
  const c = box2.getCenter(new THREE.Vector3());
  inner.position.x -= c.x;
  inner.position.z -= c.z;
  inner.position.y -= box2.min.y;
  wrap.position.set(0, 0, 0);
  wrap.scale.set(1, 1, 1);
  wrap.updateMatrixWorld(true);
  enableShadows(wrap);
  wrap.userData.ground = 0.02;
  wrap.userData.fromGltf = true;
  const finalBox = new THREE.Box3().setFromObject(wrap);
  wrap.userData.size = finalBox.getSize(new THREE.Vector3());
  wrap.userData.box = finalBox.clone();
  if (spec.flame) addFlame(wrap);
  if (spec.rotor) addRotor(wrap);
  return wrap;
}

function addFlame(g) {
  const box = new THREE.Box3().setFromObject(g);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffcc66, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.9, 8), flameMat);
  flame.rotation.x = Math.PI / 2;
  flame.position.set(0, Math.max(0.4, box.max.y * 0.28), box.min.z - 0.15);
  flame.castShadow = false;
  flame.name = 'abFlame';
  g.add(flame);
  g.userData.flame = flame;
  const gear = new THREE.Group();
  gear.name = 'gearDummy';
  g.add(gear);
  g.userData.gear = gear;
}

function addRotor(g) {
  const box = new THREE.Box3().setFromObject(g);
  const size = box.getSize(new THREE.Vector3());
  const rotor = new THREE.Group();
  rotor.position.y = size.y * 0.84;
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20, roughness: 0.45, metalness: 0.2, transparent: true, opacity: 0.72,
  });
  const span = Math.max(size.x, size.z) * 1.08;
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(span, 0.035, 0.22), bladeMat);
    blade.geometry.translate(span * 0.5, 0, 0);
    blade.rotation.y = i * Math.PI / 2;
    blade.castShadow = false;
    rotor.add(blade);
  }
  rotor.name = 'spinRotor';
  g.add(rotor);
  g.userData.rotor = rotor;

  const tail = new THREE.Group();
  tail.name = 'spinTail';
  tail.position.set(size.x * 0.08, size.y * 0.5, box.min.z + 0.15);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 0.14), bladeMat);
  tail.add(tb);
  g.add(tail);
  g.userData.tailRotor = tail;
}

export function cloneModel(template) {
  if (!template) return null;
  const g = template.clone(true);
  g.userData = { ...template.userData };
  const flame = g.getObjectByName('abFlame');
  if (flame) {
    flame.material = flame.material.clone();
    g.userData.flame = flame;
  }
  g.userData.gear = g.getObjectByName('gearDummy') || new THREE.Group();
  if (template.userData.rotor) {
    g.userData.rotor = g.getObjectByName('spinRotor');
    g.userData.tailRotor = g.getObjectByName('spinTail') || new THREE.Group();
  }
  g.userData.ground = template.userData.ground ?? 0.02;
  g.userData.fromGltf = true;
  return g;
}

export async function loadModels(low = false) {
  const loader = new GLTFLoader();
  const out = {};
  const keys = Object.keys(SPECS);
  const results = await Promise.allSettled(keys.map((k) => loadOne(loader, urlFor(SPECS[k], low))));
  for (let i = 0; i < keys.length; i++) {
    const r = results[i];
    if (r.status !== 'fulfilled') {
      console.warn('GLB load failed', keys[i], r.reason);
      continue;
    }
    try {
      out[keys[i]] = fit(r.value.scene, SPECS[keys[i]]);
    } catch (e) {
      console.warn('GLB fit failed', keys[i], e);
    }
  }
  return out;
}
