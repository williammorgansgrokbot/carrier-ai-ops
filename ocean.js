import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

// Wave math is evaluated in the fragment shader for analytic normals (no faceted grid).
// Vertex shader only applies the larger waves so the silhouette moves.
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
  float wl[6]; wl[0]=52.0; wl[1]=31.0; wl[2]=18.5; wl[3]=10.0; wl[4]=6.4; wl[5]=22.0;
  float st[6]; st[0]=0.12; st[1]=0.10; st[2]=0.08; st[3]=0.055; st[4]=0.04; st[5]=0.07;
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
  uniform vec3 uSky;
  uniform vec3 uFog;
  uniform float uNight;
  uniform float uDusk;
  uniform float uTime;
  uniform vec3 uShip;
  varying vec3 vWorld;
  varying vec2 vXZ;
  ${WAVE_GLSL}

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    float h; vec3 n; float peak;
    waves(vXZ, uTime, h, n, peak);
    // high-frequency ripples — fragment only, keeps the surface smooth even on a coarse mesh
    float t = uTime;
    vec2 r1 = vXZ * vec2(0.37, 0.51) + vec2(t * 0.35, -t * 0.22);
    vec2 r2 = vXZ * vec2(-0.62, 0.29) - vec2(t * 0.18, t * 0.41);
    n = normalize(n + vec3(
      0.08 * sin(r1.x + sin(r1.y)),
      0.0,
      0.08 * sin(r2.y + sin(r2.x))
    ));

    vec3 v = normalize(cameraPosition - vWorld);
    vec3 l = normalize(uSun);
    float ndv = max(dot(n, v), 0.0);
    float fres = pow(1.0 - ndv, 4.2);
    float depth = clamp(0.45 + h * 0.22, 0.0, 1.0);
    vec3 water = mix(uDeep, uShallow, depth);
    vec3 col = mix(water, uSky, fres * mix(mix(0.78, 0.42, uDusk), 0.55, uNight));

    // sun / moon glint
    vec3 rdir = reflect(-l, n);
    float spec = pow(max(dot(rdir, v), 0.0), mix(280.0, 140.0, uNight));
    vec3 glint = mix(vec3(1.0, 0.96, 0.86), vec3(0.75, 0.82, 0.95), uNight);
    col += glint * spec * mix(1.55, 0.7, uNight);
    if (uDusk > 0.5) col += vec3(1.0, 0.55, 0.25) * spec * 0.55;

    // whitecaps on steep peaks
    float caps = smoothstep(0.28, 0.48, peak) * (1.0 - uNight * 0.55);
    col = mix(col, vec3(0.92, 0.95, 0.97), caps * 0.45);

    // Kelvin-ish wake, bow wave, side foam — no separate white slab
    float along = vXZ.y - uShip.z;
    float side = vXZ.x - uShip.x;
    float abside = abs(side);
    float hullMask = 1.0 - (step(-158.0, along) * step(along, 172.0) * (1.0 - smoothstep(19.0, 27.0, abside)));
    // trailing wake: two arms ~19° plus a fading center
    float aft = smoothstep(30.0, -10.0, along) * smoothstep(-420.0, -60.0, along);
    float arm = min(
      abs(abside - 0.34 * max(0.0, -along + 10.0)),
      abs(abside - 0.08 * max(0.0, -along))
    );
    float arms = (1.0 - smoothstep(1.8, 11.0, arm)) * aft;
    float center = (1.0 - smoothstep(2.0, 12.0, abside)) * aft * 0.28;
    float wake = (arms * 0.75 + center) * hullMask;
    wake *= 0.82 + 0.18 * sin(along * 0.09 - t * 1.5);
    // bow wave V
    float bowZ = along - 170.0;
    float bowArm = abs(abside - 0.55 * max(bowZ, 0.0));
    float bow = exp(-pow(bowZ / 16.0, 2.0)) * (1.0 - smoothstep(1.5, 14.0, bowArm));
    bow += exp(-pow(bowZ / 10.0, 2.0)) * (1.0 - smoothstep(0.0, 22.0, abside)) * 0.35;
    // thin side foam along the waterline
    float sideFoam = step(-155.0, along) * step(along, 168.0)
      * (1.0 - smoothstep(20.0, 21.5, abside)) * (1.0 - smoothstep(27.0, 21.0, abside))
      * (0.7 + 0.3 * sin(along * 0.4 + t * 2.0));
    float foam = clamp(wake * 0.7 + bow * 0.95 + sideFoam * 0.65, 0.0, 1.0) * hullMask;
    vec3 foamCol = mix(vec3(0.88, 0.93, 0.95), vec3(0.55, 0.62, 0.68), uNight);
    col = mix(col, foamCol, foam);

    float dist = length(cameraPosition.xz - vWorld.xz);
    float fog = 1.0 - exp(-dist * mix(0.00038, 0.00055, uNight));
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
      // moon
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

export function buildOcean(renderer, scene, opts = {}) {
  const night = !!opts.night;
  const dusk = !!opts.dusk && !night;
  const low = !!opts.low;
  const tod = night ? 'night' : dusk ? 'dusk' : 'day';

  const sun = new THREE.Vector3();
  if (night) sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(20));
  else if (dusk) sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(86), THREE.MathUtils.degToRad(200));
  else sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(70), THREE.MathUtils.degToRad(160));

  // Custom dome: reliable day gradient, dusk color, and a real night sky.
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

  // Optional physical sky for day/dusk fill (hidden at night — it washes the scene)
  let physSky = null;
  if (!night && !low) {
    physSky = new Sky();
    physSky.scale.setScalar(4000);
    const u = physSky.material.uniforms;
    u.turbidity.value = dusk ? 8 : 2.4;
    u.rayleigh.value = dusk ? 2.2 : 1.0;
    u.mieCoefficient.value = dusk ? 0.01 : 0.005;
    u.mieDirectionalG.value = 0.8;
    u.sunPosition.value.copy(sun);
    physSky.material.transparent = true;
    physSky.material.opacity = dusk ? 0.45 : 0.35;
    physSky.material.depthWrite = false;
    scene.add(physSky);
  }

  const fogCol = night ? 0x050812 : dusk ? 0x3a3848 : 0x6a90a4;
  scene.background = new THREE.Color(fogCol);
  scene.fog = new THREE.FogExp2(fogCol, night ? 0.0009 : dusk ? 0.00055 : 0.00042);

  const hemi = new THREE.HemisphereLight(
    night ? 0x1a2838 : dusk ? 0xffc8a0 : 0xd8ecff,
    night ? 0x03050a : dusk ? 0x1a0c0c : 0x163028,
    night ? 0.22 : dusk ? 0.45 : 0.7,
  );
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(
    night ? 0xc8d4ee : dusk ? 0xffb078 : 0xfff3d6,
    night ? 0.45 : dusk ? 1.15 : 2.0,
  );
  dir.position.copy(sun).multiplyScalar(650);
  dir.castShadow = !low;
  if (dir.castShadow) {
    dir.shadow.mapSize.set(2048, 2048);
    const s = 260;
    dir.shadow.camera.left = dir.shadow.camera.bottom = -s;
    dir.shadow.camera.right = dir.shadow.camera.top = s;
    dir.shadow.camera.near = 80;
    dir.shadow.camera.far = 1400;
    dir.shadow.bias = -0.00025;
  }
  scene.add(dir);
  const fill = new THREE.DirectionalLight(night ? 0x152030 : dusk ? 0x4060a0 : 0x7aa0c0, night ? 0.1 : 0.25);
  fill.position.set(-220, 90, -140);
  scene.add(fill);

  const segs = low ? 96 : 220;
  const geo = new THREE.PlaneGeometry(3200, 3200, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSun: { value: sun.clone().normalize() },
      uDeep: { value: new THREE.Color(night ? 0x02060d : dusk ? 0x081e2c : 0x04303c) },
      uShallow: { value: new THREE.Color(night ? 0x0a1c28 : dusk ? 0x14505a : 0x0c5a68) },
      uSky: { value: new THREE.Color(night ? 0x101828 : dusk ? 0x6a6870 : 0x7aa3b8) },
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

  return {
    dir, sun, water, night, dusk, tod, dome,
    update(t) {
      mat.uniforms.uTime.value = t;
    },
  };
}
