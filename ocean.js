import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const WAVE_GLSL = /* glsl */`
const int NW = 6;
void waves(vec2 xz, float t, out float h, out vec3 n, out float peak) {
  vec2 dirs[6];
  dirs[0] = normalize(vec2(1.0, 0.20));
  dirs[1] = normalize(vec2(0.52, 0.85));
  dirs[2] = normalize(vec2(-0.38, 0.92));
  dirs[3] = normalize(vec2(0.90, -0.42));
  dirs[4] = normalize(vec2(-0.84, 0.54));
  dirs[5] = normalize(vec2(0.18, -0.98));
  float wl[6]; wl[0]=56.0; wl[1]=33.0; wl[2]=19.0; wl[3]=11.0; wl[4]=6.6; wl[5]=24.0;
  float st[6]; st[0]=0.13; st[1]=0.105; st[2]=0.082; st[3]=0.058; st[4]=0.042; st[5]=0.074;
  float sp[6]; sp[0]=1.02; sp[1]=1.18; sp[2]=1.35; sp[3]=1.62; sp[4]=1.85; sp[5]=1.12;
  h = 0.0; peak = 0.0;
  vec3 dpx = vec3(1.0, 0.0, 0.0);
  vec3 dpz = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < NW; i++) {
    float k = 6.28318530718 / wl[i];
    float a = st[i] / k;
    float c = sqrt(9.8 / k);
    float f = k * dot(dirs[i], xz) - c * sp[i] * t;
    float s = sin(f), co = cos(f);
    h += a * s;
    float wa = k * a;
    dpx += vec3(-dirs[i].x * dirs[i].x * wa * s, dirs[i].x * wa * co, -dirs[i].x * dirs[i].y * wa * s);
    dpz += vec3(-dirs[i].x * dirs[i].y * wa * s, dirs[i].y * wa * co, -dirs[i].y * dirs[i].y * wa * s);
    peak += max(0.0, co) * st[i];
  }
  n = normalize(cross(dpz, dpx));
}
`;

const WATER_VERT = /* glsl */`
  uniform float uTime;
  varying vec3 vWorld;
  varying vec2 vXZ;
  ${WAVE_GLSL}
  void main() {
    vec3 w0 = (modelMatrix * vec4(position, 1.0)).xyz;
    float h; vec3 n; float peak;
    waves(w0.xz, uTime, h, n, peak);
    vec3 p = w0 + vec3(0.0, h, 0.0);
    vWorld = p;
    vXZ = w0.xz;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const WATER_FRAG = /* glsl */`
  uniform vec3 uSun;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFog;
  uniform float uNight;
  uniform float uDusk;
  uniform float uTime;
  uniform vec3 uShip;
  varying vec3 vWorld;
  varying vec2 vXZ;
  ${WAVE_GLSL}

  vec3 skyCol(vec3 d) {
    float up = d.y;
    if (uNight > 0.5) {
      vec3 zen = vec3(0.015, 0.03, 0.07);
      vec3 hor = vec3(0.04, 0.055, 0.10);
      vec3 col = mix(hor, zen, smoothstep(-0.05, 0.55, up));
      vec3 md = normalize(uSun);
      float mdn = max(dot(d, md), 0.0);
      col += vec3(0.75, 0.82, 0.95) * pow(mdn, 80.0) * 0.55;
      return col;
    } else if (uDusk > 0.5) {
      vec3 zen = vec3(0.12, 0.16, 0.38);
      vec3 mid = vec3(0.55, 0.28, 0.32);
      vec3 hor = vec3(0.92, 0.48, 0.22);
      vec3 col = mix(hor, mix(mid, zen, smoothstep(0.15, 0.7, up)), smoothstep(-0.05, 0.7, up));
      col += vec3(1.0, 0.7, 0.35) * pow(max(dot(d, normalize(uSun)), 0.0), 14.0) * 0.55;
      return col;
    }
    vec3 zen = vec3(0.18, 0.42, 0.78);
    vec3 hor = vec3(0.55, 0.74, 0.90);
    vec3 col = mix(hor, zen, smoothstep(-0.02, 0.65, up));
    col += vec3(1.0, 0.97, 0.9) * pow(max(dot(d, normalize(uSun)), 0.0), 80.0) * 0.65;
    return col;
  }

  void main() {
    float h; vec3 n; float peak;
    waves(vXZ, uTime, h, n, peak);
    float t = uTime;
    vec2 r1 = vXZ * vec2(0.37, 0.51) + vec2(t * 0.35, -t * 0.22);
    vec2 r2 = vXZ * vec2(-0.62, 0.29) - vec2(t * 0.18, t * 0.41);
    n = normalize(n + vec3(0.07 * sin(r1.x + sin(r1.y)), 0.0, 0.07 * sin(r2.y + sin(r2.x))));

    vec3 v = normalize(cameraPosition - vWorld);
    vec3 l = normalize(uSun);
    float ndv = max(dot(n, v), 0.0);
    float fres = pow(1.0 - ndv, 4.0);
    float depth = clamp(0.45 + h * 0.22, 0.0, 1.0);
    vec3 water = mix(uDeep, uShallow, depth);
    if (uDusk > 0.5) water = mix(water, vec3(0.06, 0.22, 0.28), 0.35);
    // subsurface-tinted crests (backlit)
    float ss = pow(max(dot(-l, v), 0.0), 2.0) * smoothstep(0.05, 0.35, peak);
    water = mix(water, mix(vec3(0.12, 0.45, 0.48), vec3(0.06, 0.16, 0.22), uNight), ss * 0.55);

    vec3 rdir = reflect(-v, n);
    vec3 refl = skyCol(rdir);
    vec3 col = mix(water, refl, fres * mix(mix(0.82, 0.22, uDusk), 0.58, uNight));

    vec3 specR = reflect(-l, n);
    float spec = pow(max(dot(specR, v), 0.0), mix(420.0, 160.0, uNight));
    vec3 glint = mix(vec3(1.0, 0.96, 0.86), vec3(0.75, 0.82, 0.95), uNight);
    col += glint * spec * mix(1.7, 0.75, uNight);
    if (uDusk > 0.5) col += vec3(1.0, 0.55, 0.25) * spec * 0.5;

    float caps = smoothstep(0.28, 0.5, peak) * (1.0 - uNight * 0.55);
    col = mix(col, vec3(0.92, 0.95, 0.97), caps * 0.42);

    float along = vXZ.y - uShip.z;
    float side = vXZ.x - uShip.x;
    float abside = abs(side);
    float hullMask = 1.0 - (step(-166.0, along) * step(along, 176.0) * (1.0 - smoothstep(18.0, 27.0, abside)));
    float aft = smoothstep(30.0, -10.0, along) * smoothstep(-480.0, -60.0, along);
    float arm = min(abs(abside - 0.34 * max(0.0, -along + 10.0)), abs(abside - 0.08 * max(0.0, -along)));
    float arms = (1.0 - smoothstep(1.8, 11.0, arm)) * aft;
    float center = (1.0 - smoothstep(2.0, 12.0, abside)) * aft * 0.28;
    float wake = (arms * 0.75 + center) * hullMask;
    wake *= 0.82 + 0.18 * sin(along * 0.09 - t * 1.5);
    float bowZ = along - 172.0;
    float bowArm = abs(abside - 0.55 * max(bowZ, 0.0));
    float bow = exp(-pow(bowZ / 16.0, 2.0)) * (1.0 - smoothstep(1.5, 14.0, bowArm));
    bow += exp(-pow(bowZ / 10.0, 2.0)) * (1.0 - smoothstep(0.0, 22.0, abside)) * 0.35;
    float sideFoam = step(-160.0, along) * step(along, 172.0)
      * (1.0 - smoothstep(18.5, 20.4, abside)) * (1.0 - smoothstep(27.0, 21.0, abside))
      * (0.7 + 0.3 * sin(along * 0.4 + t * 2.0));
    float foam = clamp(wake * 0.7 + bow * 0.95 + sideFoam * 0.7, 0.0, 1.0) * hullMask;
    vec3 foamCol = mix(vec3(0.88, 0.93, 0.95), vec3(0.55, 0.62, 0.68), uNight);
    col = mix(col, foamCol, foam);

    float dist = length(cameraPosition.xz - vWorld.xz);
    float fog = 1.0 - exp(-dist * mix(0.00034, 0.00052, uNight));
    col = mix(col, uFog, fog);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vDir = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */`
  uniform vec3 uSun;
  uniform float uNight;
  uniform float uDusk;
  varying vec3 vDir;
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  void main() {
    vec3 d = normalize(vDir);
    float up = d.y;
    vec3 col;
    if (uNight > 0.5) {
      vec3 zen = vec3(0.015, 0.03, 0.07);
      vec3 hor = vec3(0.04, 0.055, 0.10);
      col = mix(hor, zen, smoothstep(-0.05, 0.55, up));
      float h = hash(floor(d * 280.0));
      float star = step(0.9964, h) * smoothstep(0.05, 0.25, up);
      star *= 0.55 + 0.45 * hash(floor(d * 280.0) + 7.13);
      col += vec3(0.85, 0.9, 1.0) * star;
      vec3 md = normalize(uSun);
      float mdn = max(dot(d, md), 0.0);
      col += vec3(0.75, 0.82, 0.95) * pow(mdn, 900.0) * 1.8;
      col += vec3(0.35, 0.42, 0.6) * pow(mdn, 28.0) * 0.55;
    } else if (uDusk > 0.5) {
      vec3 zen = vec3(0.12, 0.16, 0.38);
      vec3 mid = vec3(0.55, 0.28, 0.32);
      vec3 hor = vec3(0.92, 0.48, 0.22);
      float g = smoothstep(-0.05, 0.7, up);
      col = mix(hor, mix(mid, zen, smoothstep(0.15, 0.7, up)), g);
      vec3 sd = normalize(uSun);
      col += vec3(1.0, 0.7, 0.35) * pow(max(dot(d, sd), 0.0), 12.0) * 0.65;
      col += vec3(1.0, 0.85, 0.55) * pow(max(dot(d, sd), 0.0), 180.0);
    } else {
      vec3 zen = vec3(0.18, 0.42, 0.76);
      vec3 hor = vec3(0.55, 0.74, 0.90);
      col = mix(hor, zen, smoothstep(-0.02, 0.65, up));
      vec3 sd = normalize(uSun);
      col += vec3(1.0, 0.95, 0.8) * pow(max(dot(d, sd), 0.0), 8.0) * 0.25;
      col += vec3(1.0, 0.97, 0.9) * pow(max(dot(d, sd), 0.0), 400.0) * 1.4;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

function makeCloudTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 14; i++) {
    const x = 40 + Math.random() * 176, y = 80 + Math.random() * 96;
    const r = 28 + Math.random() * 48;
    const grd = g.createRadialGradient(x, y, 4, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.72)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeEscort() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(7, 4.2, 42),
    new THREE.MeshStandardMaterial({ color: 0x4a545c, roughness: 0.55, metalness: 0.2 }),
  );
  hull.position.y = 0.4;
  const bow = new THREE.Mesh(
    new THREE.ConeGeometry(3.6, 10, 4),
    hull.material,
  );
  bow.rotation.x = -Math.PI / 2;
  bow.position.set(0, 0.4, 25);
  const superS = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 5.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x5a646c, roughness: 0.5, metalness: 0.18 }),
  );
  superS.position.set(0, 4.8, -2);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8, 6), hull.material);
  mast.position.set(0, 10, -2);
  g.add(hull, bow, superS, mast);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return g;
}

function buildEnv(renderer, sun, night, dusk) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sky = new Sky();
  sky.scale.setScalar(100);
  const u = sky.material.uniforms;
  u.turbidity.value = night ? 1.2 : dusk ? 7.5 : 2.2;
  u.rayleigh.value = night ? 0.2 : dusk ? 2.4 : 1.05;
  u.mieCoefficient.value = night ? 0.002 : dusk ? 0.008 : 0.004;
  u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(sun);
  const tmp = new THREE.Scene();
  tmp.add(sky);
  if (night) tmp.background = new THREE.Color(0x050812);
  const tex = pmrem.fromScene(tmp, 0, 0.1, 200).texture;
  sky.removeFromParent();
  pmrem.dispose();
  return tex;
}

export function buildOcean(renderer, scene, opts = {}) {
  const night = !!opts.night;
  const dusk = !!opts.dusk && !night;
  const low = !!opts.low;

  const sun = new THREE.Vector3();
  if (night) sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(20));
  else if (dusk) sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(86), THREE.MathUtils.degToRad(200));
  else sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(70), THREE.MathUtils.degToRad(160));

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2400, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: {
        uSun: { value: sun.clone() },
        uNight: { value: night ? 1 : 0 },
        uDusk: { value: dusk ? 1 : 0 },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  dome.frustumCulled = false;
  scene.add(dome);

  let envMap = null;
  try { envMap = buildEnv(renderer, sun, night, dusk); scene.environment = envMap; }
  catch (e) { console.warn('env map skipped', e); }
  scene.environmentIntensity = night ? 0.35 : dusk ? 0.7 : 1.0;

  const fogCol = night ? 0x050812 : dusk ? 0x3a3848 : 0x6a90a4;
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, night ? 0.00085 : dusk ? 0.0005 : 0.00038);

  const hemi = new THREE.HemisphereLight(
    night ? 0x1a2838 : dusk ? 0xffc8a0 : 0xd8ecff,
    night ? 0x03050a : dusk ? 0x1a0c0c : 0x163028,
    night ? 0.22 : dusk ? 0.45 : 0.7,
  );
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(
    night ? 0xc8d4ee : dusk ? 0xffb078 : 0xfff3d6,
    night ? 0.5 : dusk ? 1.25 : 2.15,
  );
  dir.position.copy(sun).multiplyScalar(650);
  dir.castShadow = !low;
  dir.target.position.set(0, 8, 0);
  scene.add(dir.target);
  if (dir.castShadow) {
    dir.shadow.mapSize.set(low ? 1024 : 4096, low ? 1024 : 4096);
    const s = 200;
    dir.shadow.camera.left = dir.shadow.camera.bottom = -s;
    dir.shadow.camera.right = dir.shadow.camera.top = s;
    dir.shadow.camera.near = 40;
    dir.shadow.camera.far = 1400;
    dir.shadow.bias = -0.0002;
    dir.shadow.normalBias = 0.04;
  }
  scene.add(dir);
  const fill = new THREE.DirectionalLight(night ? 0x152030 : dusk ? 0x4060a0 : 0x7aa0c0, night ? 0.1 : 0.28);
  fill.position.set(-220, 90, -140);
  scene.add(fill);

  const segs = low ? 80 : 240;
  const geo = new THREE.PlaneGeometry(3200, 3200, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: sun.clone().normalize() },
      uDeep: { value: new THREE.Color(night ? 0x02060d : dusk ? 0x081e2c : 0x04303c) },
      uShallow: { value: new THREE.Color(night ? 0x0a1c28 : dusk ? 0x14505a : 0x0c5a68) },
      uFog: { value: new THREE.Color(fogCol) },
      uNight: { value: night ? 1 : 0 },
      uDusk: { value: dusk ? 1 : 0 },
      uShip: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.y = 0;
  scene.add(water);

  // moving cloud layer
  const clouds = [];
  if (!low) {
    const ct = makeCloudTex();
    const cm = new THREE.MeshBasicMaterial({
      map: ct, transparent: true, depthWrite: false,
      opacity: night ? 0.15 : dusk ? 0.35 : 0.45,
      color: night ? 0x8899bb : dusk ? 0xffd0b0 : 0xffffff,
      side: THREE.DoubleSide, fog: true,
    });
    const nCloud = 5;
    for (let i = 0; i < nCloud; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(620 + Math.random() * 400, 220 + Math.random() * 140), cm);
      m.rotation.x = -Math.PI / 2;
      m.position.set((Math.random() - 0.5) * 2000, 280 + Math.random() * 90, (Math.random() - 0.5) * 2000);
      m.renderOrder = -1;
      scene.add(m);
      clouds.push({ m, v: 4 + Math.random() * 6 });
    }
  }

  // escort ships on the horizon
  const escorts = [];
  const escortSlots = [[420, -80], [-380, 260], [280, 520]];
  escortSlots.forEach(([x, z], i) => {
    if (low && i > 0) return;
    const e = makeEscort();
    e.position.set(x, 0, z);
    e.rotation.y = Math.atan2(-x, -z) + (i - 1) * 0.2;
    e.scale.setScalar(1.15);
    scene.add(e);
    escorts.push({ e, x, z, heading: e.rotation.y });
  });

  // bow spray particles
  const spray = [];
  if (!low) {
    const sg = new THREE.SphereGeometry(0.35, 5, 5);
    const sm = new THREE.MeshBasicMaterial({ color: 0xe8eef2, transparent: true, opacity: 0.35, depthWrite: false });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(sg, sm.clone());
      m.visible = false;
      scene.add(m);
      spray.push({ m, life: 1, v: new THREE.Vector3() });
    }
  }
  let sprayI = 0;

  const _c = new THREE.Vector3();
  return {
    dir, sun, water, night, dusk, envMap, dome,
    update(t, camera) {
      mat.uniforms.uTime.value = t;
      clouds.forEach((c) => {
        c.m.position.x += c.v * 0.016;
        if (c.m.position.x > 1100) c.m.position.x = -1100;
      });
      escorts.forEach((es, i) => {
        es.e.position.x += Math.sin(es.heading) * 0.08;
        es.e.position.z += Math.cos(es.heading) * 0.08;
        es.e.position.y = Math.sin(t * 0.7 + i) * 0.25;
        es.e.rotation.z = Math.sin(t * 0.6 + i) * 0.02;
      });
      // camera-following shadow frustum
      if (dir.castShadow && camera) {
        _c.set(0, 8, 0);
        if (camera) {
          // aim at a point ahead of the camera toward the look origin, clamped near the ship
          _c.copy(camera.position);
          _c.y = 8;
          _c.x = THREE.MathUtils.clamp(_c.x * 0.15, -80, 80);
          _c.z = THREE.MathUtils.clamp(_c.z * 0.15, -120, 120);
        }
        dir.position.copy(_c).addScaledVector(sun, 500);
        dir.target.position.copy(_c);
        dir.target.updateMatrixWorld();
      }
      // bow spray
      if (spray.length && Math.random() < 0.6) {
        for (let k = 0; k < 2; k++) {
          const p = spray[sprayI++ % spray.length];
          const side = k ? 1 : -1;
          p.m.visible = true;
          p.m.position.set(side * (14 + Math.random() * 6), 1.2 + Math.random(), 172 + Math.random() * 6);
          p.life = 0;
          p.v.set(side * (2 + Math.random() * 4), 3 + Math.random() * 4, 2 + Math.random() * 3);
          p.m.material.opacity = 0.4;
          p.m.scale.setScalar(0.7);
        }
      }
      for (const p of spray) {
        if (!p.m.visible) continue;
        p.life += 0.016;
        p.m.position.addScaledVector(p.v, 0.016);
        p.v.y -= 0.08;
        p.m.scale.setScalar(0.7 + p.life * 3);
        p.m.material.opacity = 0.4 * Math.max(0, 1 - p.life / 0.9);
        if (p.life > 0.9) p.m.visible = false;
      }
    },
  };
}
