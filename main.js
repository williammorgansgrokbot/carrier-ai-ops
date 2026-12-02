import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildOcean } from './ocean.js';
import { buildCarrier, updateCarrier } from './ship.js';
import { createOps } from './craft.js';
import { loadModels } from './models.js';

const Q = new URLSearchParams(location.search);
const PUBLIC = !!window.__CARRIER_PUBLIC || /\.github\.io$/i.test(location.hostname);
const DEMO = PUBLIC || Q.get('demo') === '1';
const LOW = Q.get('q') === 'low' || (matchMedia('(pointer:coarse)').matches && devicePixelRatio > 2 && innerWidth < 900);
const NIGHT = Q.get('night') === '1';
const DUSK = Q.get('dusk') === '1' && !NIGHT;
const TOD = NIGHT ? 'night' : DUSK ? 'dusk' : 'day';

const bootMsg = document.getElementById('boot-msg');
const say = (m) => { bootMsg.textContent = m; };

const coarse = matchMedia('(pointer:coarse)').matches;
const MOBILE = innerWidth <= 900;
const pr = Math.min(devicePixelRatio || 1, LOW ? 1 : (coarse ? 1.25 : 1.5));
document.body.dataset.tod = TOD;
if (DUSK) document.body.classList.add('dusk');
if (NIGHT) document.body.classList.add('night');

const renderer = new THREE.WebGLRenderer({ antialias: !LOW, powerPreference: 'high-performance', alpha: false });
renderer.setPixelRatio(pr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = NIGHT ? 1.08 : DUSK ? 1.0 : 0.94;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('scene').appendChild(renderer.domElement);
const labelsEl = document.getElementById('labels');

const scene = new THREE.Scene();
const baseFov = () => (innerWidth / innerHeight < 0.8 ? 64 : 46);
const camera = new THREE.PerspectiveCamera(baseFov(), innerWidth / innerHeight, 0.4, 6000);
// 3/4 view from aft-starboard, ship filling the frame
camera.position.set(102, 42, -118);

say('CHARTING SEAS…');
const ocean = buildOcean(renderer, scene, { night: NIGHT, dusk: DUSK, low: LOW });

let cv, ops;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = 1.62;
controls.minPolarAngle = 0.04;
controls.minDistance = 8;
controls.maxDistance = 900;
controls.target.set(4, 15, 12);
controls.dampingFactor = 0.08;
controls.enablePan = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

const SHOTS = {
  island: { pos: [62, 46, -70], tgt: [18, 34, -16] },
  deck: { pos: [10, 32, -48], tgt: [0, 18.6, 10] },
  bow: { pos: [22, 12, 232], tgt: [0, 9, 155] },
  stern: { pos: [28, 14, -236], tgt: [0, 10, -150] },
  low: { pos: [90, 5.5, -30], tgt: [0, 10, 10] },
  top: { pos: [8, 310, 20], tgt: [0, 0, 10] },
  underside: { pos: [-40, 8.5, 40], tgt: [-28, 16, 20] },
  jets: { pos: [36, 24, 22], tgt: [16, 19.2, 52] },
  closeup: { pos: [36, 30, -40], tgt: [19, 29, -16] },
  land: { pos: [-84, 30, -236], tgt: [0, 24, -176] },
  trap: { pos: [-36, 30, -30], tgt: [-4, 19, -76] },
  cat: { pos: [34, 25, 118], tgt: [8, 19.5, 80] },
  taxi: { pos: [14, 36, -86], tgt: [-22, 18.5, -18] },
  pad: { pos: [44, 30, -104], tgt: [16, 23, -72] },
  elev0: { pos: [64, 24, 50], tgt: [24, 12, 78] },
  elev1: { pos: [-64, 17, 36], tgt: [-24, 12, 4] },
};
const SHOT = Q.get('shot');
if (SHOT && SHOTS[SHOT]) {
  camera.position.set(...SHOTS[SHOT].pos);
  controls.target.set(...SHOTS[SHOT].tgt);
}

const TOUR = [
  { dur: 9, pos: [102, 42, -118], tgt: [4, 15, 12] },
  { dur: 7, pos: [-52, 26, -150], tgt: [-6, 19, -96] },
  { dur: 8, pos: [28, 11, 228], tgt: [0, 10, 155] },
  { dur: 8, pos: [48, 36, -55], tgt: [20, 26, -18] },
  { dur: 8, pos: [8, 26, -20], tgt: [-6, 18.5, -40] },
  { dur: 7, pos: [36, 14, -220], tgt: [0, 11, -150] },
  { dur: 8, pos: [110, 8, 20], tgt: [0, 10, 20] },
];

let cinematic = true, userHold = 0, focus = null, camAng = 0.55, tourT = 0;
controls.addEventListener('start', () => { userHold = 24; });
if (SHOT) cinematic = false;

function flyTo(key) {
  focus = key === 'overview' ? null : key;
  document.querySelectorAll('#nav button[data-go]').forEach((b) => b.classList.toggle('on', b.dataset.go === key));
}

document.querySelectorAll('#nav button[data-go]').forEach((b) => { b.onclick = () => flyTo(b.dataset.go); });
document.getElementById('cine').onclick = (e) => { cinematic = !cinematic; e.target.classList.toggle('on', cinematic); };
if (DEMO) {
  document.getElementById('demo-badge').style.display = 'block';
  const d = document.getElementById('demo');
  d.textContent = 'LIVE';
  const qs = [];
  if (NIGHT) qs.push('night=1');
  if (DUSK) qs.push('dusk=1');
  if (LOW) qs.push('q=low');
  d.href = location.pathname + (qs.length ? '?' + qs.join('&') : '');
  if (PUBLIC) d.style.display = 'none';
}

// ------------------------------------------------------------------ HUD panels
const AREA = {
  A: { title: 'ISLAND / BRIDGE', name: 'Hub', color: '#5ee8d8' },
  B: { title: 'HANGAR BAY', name: 'Workstation B', color: '#7ab8ff' },
  C: { title: 'BOW CATAPULTS', name: 'Workstation C · LLM', color: '#ffb020' },
  D: { title: 'LANDING AREA', name: 'Workstation D · Image / LLM', color: '#c79bff' },
  E: { title: 'AIRCRAFT ELEVATORS', name: 'Workstation E · 3D', color: '#5dff9a' },
};
const panels = {};
let leadersSvg = null;
function initPanels() {
  leadersSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leadersSvg.setAttribute('id', 'leaders');
  leadersSvg.setAttribute('aria-hidden', 'true');
  labelsEl.appendChild(leadersSvg);
  for (const k of Object.keys(AREA)) {
    const div = document.createElement('div');
    div.className = 'holo docked compact';
    div.dataset.k = k;
    div.style.setProperty('--hc', AREA[k].color);
    div.innerHTML = `<div class="hd"><span class="k">T-${k} ${AREA[k].title}</span><span class="st" data-st>--</span></div>
      <div class="nm">${AREA[k].name}</div>
      <div class="body" data-body></div>
      <div class="mini" data-mini></div>`;
    labelsEl.appendChild(div);
    div.onclick = () => flyTo(k);
    const o = { position: cv.focus[k].clone(), sx: null, sy: null, visible: true, pin: false };
    panels[k] = { div, o };
  }
}

function GB(n) { return n == null ? 'n/a' : (n / (1024 ** 3)).toFixed(1); }
function pct(n) { return n == null ? 'n/a' : Math.round(n) + '%'; }
function tok(n) { return n == null ? '—' : (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n.toFixed(1)); }

function bar(v) {
  const x = v == null ? 0 : Math.max(0, Math.min(100, v));
  return `<div class="bar"><i style="width:${x}%"></i></div>`;
}
function kv(l, v) { return `<div class="kv"><span>${l}</span><b>${v}</b></div>`; }

function renderPanel(k, st) {
  const M = (st.machines || {})[k] || {};
  const S = st.sources || {};
  const P = panels[k];
  const online = k === 'A' ? (st.upstream !== 'down' && M.online !== false) : M.online === true || (k === 'C' && (S.inkling || {}).online === true);
  const busy = (M.services || []).some((s) => s.busy) ||
    (k === 'C' && (S.inkling || {}).busy) ||
    (k === 'D' && ((S.zimage || {}).queue_running > 0 || (S.qwen4b || {}).busy)) ||
    (k === 'E' && (S.comfy3d || {}).queue_running > 0);
  P.div.classList.toggle('off', !online);
  P.div.classList.toggle('busy', !!busy && online);
  P.div.querySelector('[data-st]').textContent = !online ? 'DOWN' : busy ? 'BUSY' : 'ON STATION';
  let body = '';
  if (k === 'A') {
    body += kv('CPU', pct(M.cpu_pct)) + bar(M.cpu_pct);
    body += kv('RAM', M.ram_total ? `${GB(M.ram_used)}/${GB(M.ram_total)} GB` : 'n/a');
    body += bar(M.ram_total ? (100 * M.ram_used / M.ram_total) : 0);
    body += kv('LOAD', M.load != null ? Number(M.load).toFixed(2) : 'n/a');
  } else if (k === 'B') {
    const r = M.reachability || {};
    body += kv('REACHABLE', online ? 'YES' : 'NO');
    body += kv('PING', r.ping ? 'UP' : r.ping === false ? 'DOWN' : '—');
    body += kv('SSH', r.ssh ? 'UP' : r.ssh === false ? 'DOWN' : '—');
    body += kv('HANGAR', online ? 'DOORS OPEN' : 'SECURED');
    if (M.note) body += `<div class="kv"><span>${M.note.slice(0, 80)}</span><b></b></div>`;
  } else if (k === 'C') {
    const ink = S.inkling || {};
    body += kv('INKLING', ink.online ? (ink.busy ? 'GENERATING' : 'READY') : 'OFFLINE');
    body += kv('DECODE', tok(ink.decode_tok_s) + ' tok/s');
    body += kv('PREFILL', tok(ink.prefill_tok_s) + ' tok/s');
    body += kv('CONTEXT', ink.ctx_limit ? `${Math.round(ink.ctx_tokens || 0)}/${ink.ctx_limit}` : '—');
    body += bar(ink.ctx_limit ? 100 * (ink.ctx_tokens || 0) / ink.ctx_limit : 0);
  } else if (k === 'D') {
    const z = S.zimage || {}, q = S.qwen4b || {};
    const g = (M.gpus || [])[0] || {};
    body += kv('Z-IMAGE', z.online ? ((z.queue_running || 0) > 0 ? 'RECOVERING' : 'READY') : 'OFFLINE');
    body += kv('QUEUE', `${z.queue_running || 0} run / ${z.queue_pending || 0} pend`);
    body += kv('BONSAI', q.online ? (q.busy ? 'HELO ALOFT' : 'READY') : 'OFFLINE');
    body += kv('GPU', `${pct(g.util_pct)} · ${g.temp_c != null ? Math.round(g.temp_c) + '°C' : '—'}`);
    body += bar(g.util_pct);
  } else if (k === 'E') {
    const c3 = S.comfy3d || {};
    const g = (M.gpus || [])[0] || {};
    body += kv('COMFY3D', c3.online ? ((c3.queue_running || 0) > 0 ? 'LIFTING' : 'READY') : 'OFFLINE');
    body += kv('JOB', c3.current && c3.current.model ? c3.current.model : (c3.last_job && c3.last_job.model) || '—');
    body += kv('GPU', `${pct(g.util_pct)} · ${g.temp_c != null ? Math.round(g.temp_c) + '°C' : '—'}`);
    body += bar(g.util_pct);
    body += kv('VRAM', g.vram_total ? `${GB(g.vram_used)}/${GB(g.vram_total)} GB` : 'n/a');
    body += bar(g.vram_total ? 100 * (g.vram_used || 0) / g.vram_total : 0);
  }
  P.div.querySelector('[data-body]').innerHTML = body;
  let mini = !online ? 'DOWN' : (busy ? 'BUSY' : 'ON STATION');
  if (k === 'A') mini += ` · CPU ${pct(M.cpu_pct)} · RAM ${M.ram_total ? GB(M.ram_used) + '/' + GB(M.ram_total) : 'n/a'} GB`;
  else if (k === 'B') mini += online ? ' · HANGAR OPEN' : ' · HANGAR SECURED';
  else if (k === 'C') {
    const ink = S.inkling || {};
    mini += ` · ${tok(ink.decode_tok_s)} tok/s · ctx ${ink.ctx_limit ? Math.round((ink.ctx_tokens || 0) / 1000) + 'k' : '—'}`;
  } else if (k === 'D') {
    const z = S.zimage || {}, q = S.qwen4b || {}, g = (M.gpus || [])[0] || {};
    mini += ` · Z ${z.online ? ((z.queue_running || 0) ? 'TRAP' : 'RDY') : 'OFF'} · BN ${q.busy ? 'ALOFT' : (q.online ? 'RDY' : 'OFF')}`;
  } else if (k === 'E') {
    const g = (M.gpus || [])[0] || {};
    mini += ` · GPU ${pct(g.util_pct)} · ${g.temp_c != null ? Math.round(g.temp_c) + '°C' : '—'}`;
  }
  P.div.querySelector('[data-mini]').textContent = mini;
}


const tzFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hour12: false });
const clkFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const dateFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: '2-digit', timeZoneName: 'short' });

function flight(d) {
  const code = { 'TRELLIS.2': 'TR', 'HUNYUAN3D': 'HY', 'Z-IMAGE': 'ZI', 'INKLING-2': 'IK', 'INKLING': 'IK', 'BONSAI-2.5-27B': 'BN' }[d.model] || 'AI';
  return `${d.terminal}${code} ${String(d.id).replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase()}`;
}
function dest(model) {
  return ({ 'TRELLIS.2': 'ELEVATOR → LAUNCH', 'HUNYUAN3D': 'ELEVATOR → LAUNCH', 'Z-IMAGE': 'TRAP → WIRE', 'INKLING-2': 'CAT SHOT', 'INKLING': 'CAT SHOT' })[model] || model || 'SORTIE';
}
function renderBoard(st) {
  const rows = (st.departures || []).slice().reverse().slice(0, 6);
  document.getElementById('rows').innerHTML = rows.map((d) => {
    const spot = d.terminal + (1 + (parseInt(String(d.id).replace(/[^0-9a-f]/gi, '').slice(-2) || '0', 16) % 8));
    const status = d.status === 'DEPARTED' ? `LAUNCHED ${d.dur ? d.dur.toFixed(0) + 's' : ''}` : d.status;
    const cls = d.status === 'DEPARTED' ? 'st-LAUNCHED' : `st-${d.status}`;
    return `<div class="row"><span><span class="flap">${tzFmt.format(new Date((d.end || d.t) * 1000))}</span></span><span><span class="flap">${flight(d)}</span></span><span>${dest(d.model)}</span><span>${spot}</span><span class="${cls}">${status}</span></div>`;
  }).join('') || '<div class="row"><span>—</span><span>NO RECENT</span><span>WAITING FOR SORTIES</span><span>—</span><span>—</span></div>';
}
function renderTop(st) {
  const S = st.sources || {};
  const active = ['comfy3d', 'zimage'].reduce((a, k) => a + ((S[k] || {}).queue_running || 0), 0) + ((S.inkling || {}).busy ? 1 : 0) + ((S.qwen4b || {}).busy ? 1 : 0);
  const queue = ['comfy3d', 'zimage'].reduce((a, k) => a + ((S[k] || {}).queue_pending || 0), 0);
  document.getElementById('f-active').textContent = active;
  document.getElementById('f-queue').textContent = queue;
  document.getElementById('f-dep').textContent = (st.departures || []).filter((d) => d.status === 'DEPARTED').length;
  document.getElementById('f-link').textContent = DEMO ? 'DEMO' : (st.upstream === 'down' ? 'LOST' : (linkMs != null ? linkMs + 'ms' : '--'));
  const MS = st.machines || {};
  const line = (k) => {
    const m = MS[k] || {};
    const on = k === 'A' ? st.upstream !== 'down' : m.online === true;
    return `T-${k} ${AREA[k].title.split(' ')[0]} · ${on ? 'UP' : 'DOWN'}`;
  };
  const ti = document.getElementById('tick-inner');
  const txt = [line('A'), line('B'), line('C'), line('D'), line('E'), NIGHT ? 'NIGHT OPS' : DUSK ? 'DUSK OPS' : 'DAY OPS', 'SEA STATE 2 · GENERIC HULL · NO INSIGNIA'].join('   ◆   ');
  if (ti.dataset.t !== txt) { ti.dataset.t = txt; ti.textContent = txt + '   ◆   ' + txt; }
}

function applyState(st) {
  const flags = ops.applyState(st);
  flags.radarOn = st.upstream !== 'down' && !DEMO ? flags.radarOn : (DEMO || st.upstream !== 'down');
  if (DEMO) flags.radarOn = true;
  if (st.upstream === 'down' && !DEMO) flags.radarOn = false;
  lastFlags = flags;
  for (const k in panels) renderPanel(k, st);
  renderBoard(st);
  renderTop(st);
}

let linkMs = null;
let lastFlags = { hangarOpen: false, radarOn: true, elevatorY: null, jbdUp: [false, false] };
let lastState = { sources: {}, machines: {}, departures: [], events: [], upstream: 'ok' };

async function poll() {
  if (DEMO) { applyState(demoState()); return; }
  const t0 = performance.now();
  try {
    const r = await fetch('/api/state', { cache: 'no-store' });
    const st = await r.json();
    linkMs = Math.round(performance.now() - t0);
    lastState = st;
    applyState(st);
  } catch (e) {
    linkMs = null;
    lastState = { upstream: 'down', sources: {}, machines: {}, departures: [], events: [] };
    applyState(lastState);
    document.getElementById('f-link').textContent = 'LOST';
  }
}

// ------------------------------------------------------------------ demo simulator
const demo = { t0: Date.now() / 1000, deps: [], events: [], cur: {} };
function demoState() {
  const now = Date.now() / 1000, el = now - demo.t0;
  const job = (key, term, model, period, dur, offset) => {
    const ph = (el + offset) % period, cyc = Math.floor((el + offset) / period);
    const id = `${key}-${cyc}-${((cyc * 2654435761) >>> 0).toString(16)}`;
    const running = ph < dur;
    if (running && !demo.cur[key + cyc]) {
      demo.cur[key + cyc] = 1;
      demo.deps.push({ id, terminal: term, model, t: now - ph, status: 'TAXIING' });
    }
    if (!running && demo.cur[key + cyc] === 1) {
      demo.cur[key + cyc] = 2;
      const d = demo.deps.find((x) => x.id === id);
      if (d) { d.status = 'DEPARTED'; d.dur = dur; d.end = now; }
      demo.events.push({ id, terminal: term, t: now, model });
    }
    return running ? { prompt_id: id, model, start: now - ph, elapsed: ph, expected: dur, progress: Math.min(0.97, ph / dur) } : null;
  };
  const r = (a, b) => a + Math.random() * (b - a);
  const eCur = job('e', 'E', el % 120 < 60 ? 'TRELLIS.2' : 'HUNYUAN3D', 34, 26, 2);
  const dCur = job('d', 'D', 'Z-IMAGE', 9, 5.5, 0);
  const cCur = job('c', 'C', 'INKLING-2', 28, 17, 5);
  const bBusy = (el % 40) < 14;
  const deps = demo.deps.slice(-14), events = demo.events.slice(-30);
  const macA = { total: 25769803776, used: r(10, 14) * 2 ** 30 };
  return {
    now, upstream: 'ok',
    sources: {
      comfy3d: { online: true, host: 'demo', queue_running: eCur ? 1 : 0, queue_pending: eCur && el % 60 < 30 ? 1 : 0, current: eCur,
        last_job: deps.filter((d) => d.terminal === 'E' && d.end).slice(-1)[0] },
      zimage: { online: true, queue_running: dCur ? 1 : 0, queue_pending: 0, current: dCur,
        last_job: deps.filter((d) => d.terminal === 'D' && d.end).slice(-1)[0] },
      inkling: { online: true, busy: !!cCur, in_flight: cCur ? 1 : 0, decode_tok_s: r(20, 23), prefill_tok_s: r(30000, 46000),
        ctx_tokens: 148000 + (el % 100) * 200, ctx_limit: 262144, requests: 388 + demo.events.filter((e) => e.terminal === 'C').length },
      qwen4b: { online: true, busy: bBusy, in_flight: bBusy ? 1 : 0, slots: 1, models: ['bonsai-2.5-27b'], model: 'bonsai-2.5-27b' },
      dsh: { online: false }, ollama: { online: null },
    },
    machines: {
      A: { terminal: 'A', hostname: 'Hub', role: 'Hub', online: true, cpu_pct: r(18, 42), ram_used: macA.used, ram_total: macA.total, load: r(1, 2.4), ncpu: 10,
        services: [{ name: 'hub', online: true }] },
      B: { terminal: 'B', hostname: 'Workstation B', online: true, reachability: { ping: true, ssh: true, agent: false }, services: [], note: 'Reachable · hangar open' },
      C: { terminal: 'C', hostname: 'Workstation C', online: true,
        services: [{ name: 'LLM', online: true, busy: !!cCur }], gpus: [{ name: 'GPU' }] },
      D: { terminal: 'D', hostname: 'Workstation D', online: true, ram_total: 50401153024, ram_used: r(18, 24) * 2 ** 30,
        gpus: [{ name: 'GPU', util_pct: dCur ? r(91, 99) : r(0, 4), temp_c: dCur ? 72 : 44, vram_used: 7 * 2 ** 30, vram_total: 8.5 * 2 ** 30 }],
        services: [{ name: 'IMAGE', busy: !!dCur }, { name: 'LLM', busy: bBusy }] },
      E: { terminal: 'E', hostname: 'Workstation E', online: true, ram_total: 67315859456, ram_used: r(28, 36) * 2 ** 30,
        gpus: [{ name: 'GPU', util_pct: eCur ? r(91, 99) : r(0, 12), temp_c: eCur ? 70 : 42, vram_used: eCur ? 10 * 2 ** 30 : 2 * 2 ** 30, vram_total: 16 * 2 ** 30 }],
        services: [{ name: '3D', busy: !!eCur }] },
    },
    departures: deps, events,
  };
}

function tickClock() {
  const d = new Date();
  document.getElementById('clk').textContent = clkFmt.format(d);
  document.getElementById('clkd').textContent = dateFmt.format(d).toUpperCase();
}
setInterval(tickClock, 1000); tickClock();

// Edge-docked holos with leader lines so cards never sit on the ship.
const _v = new THREE.Vector3();
function layoutPanels(dt) {
  if (!cv || !leadersSvg) return;
  const safeT = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0;
  const safeL = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-l')) || 0;
  const safeR = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-r')) || 0;
  const safeB = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-b')) || 0;
  const topMin = 8 + safeT + (MOBILE ? 84 : 76);
  const botMax = innerHeight - (MOBILE ? 128 : 86) - safeB;
  const marginL = 10 + safeL;
  const marginR = 10 + safeR;
  const leftItems = [];
  const rightItems = [];
  const segs = [];
  if (MOBILE) {
    // compact two-column chip grid under the header, no leader lines
    const keys = Object.keys(panels);
    const gap = 6;
    const colW = Math.floor((innerWidth - marginL - marginR - gap) / 2);
    let row = 0, col = 0, rowH = 0, y = topMin;
    keys.forEach((k) => {
      const P = panels[k];
      P.div.style.display = 'block';
      P.div.style.width = colW + 'px';
      P.div.style.maxWidth = colW + 'px';
      const h = P.div.offsetHeight || 34;
      P.div.style.left = (col ? marginL + colW + gap : marginL) + 'px';
      P.div.style.top = y + 'px';
      rowH = Math.max(rowH, h);
      col++;
      if (col > 1) { col = 0; row++; y += rowH + gap; rowH = 0; }
    });
    leadersSvg.innerHTML = '';
    return;
  }
  for (const k in panels) {
    const P = panels[k];
    _v.copy(cv.focus[k]).project(camera);
    const on = P.o.visible && _v.z < 1 && Math.abs(_v.x) < 1.6 && Math.abs(_v.y) < 1.6;
    P.div.style.display = on ? 'block' : 'none';
    if (!on) continue;
    const x = (_v.x + 1) / 2 * innerWidth;
    const y = (1 - _v.y) / 2 * innerHeight;
    const inView = Math.abs(_v.x) < 0.98 && Math.abs(_v.y) < 0.98;
    (x < innerWidth * 0.5 ? leftItems : rightItems).push({ P, x, y, k, inView });
  }
  function placeSide(items, leftSide) {
    items.sort((a, b) => a.y - b.y);
    const placed = [];
    for (const it of items) {
      const w = it.P.div.offsetWidth || (MOBILE ? 150 : 176);
      const h = it.P.div.offsetHeight || 48;
      let top = Math.max(topMin, Math.min(botMax - h, it.y - h / 2));
      if (placed.length) {
        const prev = placed[placed.length - 1];
        if (top < prev.t + prev.h + 8) top = prev.t + prev.h + 8;
      }
      if (top + h > botMax) top = Math.max(topMin, botMax - h);
      const left = leftSide ? marginL : innerWidth - marginR - w;
      placed.push({ l: left, t: top, w, h });
      const P = it.P, a = 1 - Math.exp(-dt * 10);
      P.o.sx = P.o.sx == null ? left : P.o.sx + (left - P.o.sx) * a;
      P.o.sy = P.o.sy == null ? top : P.o.sy + (top - P.o.sy) * a;
      P.div.style.left = P.o.sx.toFixed(1) + 'px';
      P.div.style.top = P.o.sy.toFixed(1) + 'px';
      const x0 = leftSide ? P.o.sx + w : P.o.sx;
      const y0 = P.o.sy + h / 2;
      const x1 = Math.max(marginL, Math.min(innerWidth - marginR, it.x));
      const y1 = Math.max(topMin, Math.min(botMax, it.y));
      const mid = leftSide ? x0 + 18 : x0 - 18;
      if (it.inView) segs.push({ color: AREA[it.k].color, x0, y0, mid, x1, y1 });
    }
  }
  placeSide(leftItems, true);
  placeSide(rightItems, false);
  let html = '';
  for (const s of segs) {
    html += `<path d="M${s.x0.toFixed(1)},${s.y0.toFixed(1)} H${s.mid.toFixed(1)} L${s.x1.toFixed(1)},${s.y1.toFixed(1)}" fill="none" stroke="${s.color}" stroke-opacity="0.42" stroke-width="1" stroke-dasharray="3 3"/>`;
    html += `<circle cx="${s.x1.toFixed(1)}" cy="${s.y1.toFixed(1)}" r="2.2" fill="none" stroke="${s.color}" stroke-opacity="0.85" stroke-width="1.2"/>`;
  }
  leadersSvg.innerHTML = html;
}

const GRADE = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: LOW ? 0 : 0.045 },
    uVignette: { value: 0.42 },
    uLift: { value: NIGHT ? 0.03 : DUSK ? 0.02 : 0.0 },
    uSat: { value: NIGHT ? 0.92 : DUSK ? 1.08 : 1.04 },
    uWarm: { value: DUSK ? 0.08 : NIGHT ? -0.03 : 0.015 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uGrain,uVignette,uLift,uSat,uWarm;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb + uLift;
      float luma = dot(col, vec3(0.299,0.587,0.114));
      col = mix(vec3(luma), col, uSat);
      col.r += uWarm; col.b -= uWarm * 0.6;
      float g = (hash(vUv * vec2(1920.0,1080.0) + uTime * 60.0) - 0.5) * uGrain;
      col += g;
      float v = dot(vUv - 0.5, vUv - 0.5);
      col *= 1.0 - v * uVignette * 1.6;
      gl_FragColor = vec4(col, c.a);
    }
  `,
};

let composer = null;
let gradePass = null;
if (!LOW) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  try {
    const ssao = new SSAOPass(scene, camera, innerWidth, innerHeight);
    ssao.kernelRadius = 12;
    ssao.minDistance = 0.001;
    ssao.maxDistance = 0.08;
    composer.addPass(ssao);
  } catch (e) { console.warn('SSAO skipped', e); }
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight),
    NIGHT ? 0.42 : DUSK ? 0.24 : 0.12,
    NIGHT ? 0.55 : DUSK ? 0.4 : 0.3,
    NIGHT ? 0.42 : DUSK ? 0.68 : 0.86);
  composer.addPass(bloom);
  gradePass = new ShaderPass(GRADE);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());
}

function updateCamera(t, dt) {
  if (SHOT && SHOTS[SHOT]) return;
  if (userHold > 0) { userHold -= dt; return; }
  if (!cinematic && !focus) return;
  if (focus && cv.focus[focus]) {
    const tgt = cv.focus[focus];
    const wantT = tgt.clone();
    const side = focus === 'B' ? -1 : 1;
    const wantP = new THREE.Vector3(tgt.x + side * 42, tgt.y + 18, tgt.z - 32);
    camera.position.lerp(wantP, 1 - Math.exp(-dt * 1.5));
    controls.target.lerp(wantT, 1 - Math.exp(-dt * 1.7));
    return;
  }
  // cinematic auto-tour
  tourT += dt;
  let acc = 0, idx = 0;
  const total = TOUR.reduce((s, k) => s + k.dur, 0);
  const u = tourT % total;
  for (let i = 0; i < TOUR.length; i++) {
    if (u < acc + TOUR[i].dur) { idx = i; break; }
    acc += TOUR[i].dur;
  }
  const a = TOUR[idx], b = TOUR[(idx + 1) % TOUR.length];
  const k = (u - acc) / a.dur;
  const ease = k * k * (3 - 2 * k);
  const want = new THREE.Vector3(
    a.pos[0] + (b.pos[0] - a.pos[0]) * ease,
    a.pos[1] + (b.pos[1] - a.pos[1]) * ease,
    a.pos[2] + (b.pos[2] - a.pos[2]) * ease,
  );
  const tgt = new THREE.Vector3(
    a.tgt[0] + (b.tgt[0] - a.tgt[0]) * ease,
    a.tgt[1] + (b.tgt[1] - a.tgt[1]) * ease,
    a.tgt[2] + (b.tgt[2] - a.tgt[2]) * ease,
  );
  if (PORTRAIT()) want.sub(tgt).multiplyScalar(1.2).add(tgt);
  camera.position.lerp(want, 1 - Math.exp(-dt * 0.85));
  controls.target.lerp(tgt, 1 - Math.exp(-dt * 0.95));
}
function PORTRAIT() { return innerWidth / innerHeight < 0.8; }

const clock = new THREE.Clock();
let tAcc = 0, pollT = 0, frames = 0;
const STILL = Q.get('still') === '1';
window.__carrier = {
  _cv: () => cv, _ops: () => ops,
  ready: false, frames: 0, night: NIGHT, dusk: DUSK, tod: TOD, public: PUBLIC,
  // deterministic stepping for screenshots / debugging
  advance(sec, step = 1 / 30) {
    for (let s = 0; s < sec; s += step) { tAcc += step; updateCarrier(cv, step, tAcc, lastFlags); ops.update(step, tAcc); }
    return ops.jets.map((j) => j.mode);
  },
  forceLand() { ops.forceLand(); return true; },
  forceLaunch() { ops.forceLaunch(); return true; },
  heli(on) { ops.applyState({ sources: { qwen4b: { busy: !!on } }, machines: {}, events: [] }); return true; },
  jets() { return ops.jets.map((j) => ({ mode: j.mode, p: j.obj.position.toArray().map((v) => +v.toFixed(2)) })); },
};

function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  tAcc += dt; pollT -= dt;
  if (!cv || !ops) { requestAnimationFrame(frame); return; }
  if (pollT <= 0 && !STILL) { pollT = DEMO ? 1.0 : 1.5; poll(); }
  ocean.update(tAcc, camera);
  if (gradePass) gradePass.uniforms.uTime.value = tAcc;
  updateCarrier(cv, dt, tAcc, lastFlags);
  ops.update(dt, tAcc);
  updateCamera(tAcc, dt);
  controls.update();
  const hasFocus = !!(focus && focus !== 'overview');
  for (const k in panels) {
    const d = camera.position.distanceTo(cv.focus[k]);
    const full = !MOBILE && (focus === k || panels[k].o.pin);
    panels[k].div.classList.toggle('compact', !full);
    panels[k].div.classList.toggle('chip', MOBILE && !full);
    panels[k].o.visible = true;
  }
  if (composer) composer.render();
  else renderer.render(scene, camera);
  layoutPanels(dt);
  frames++;
  window.__carrier.frames = frames;
  if (frames === 3) {
    const boot = document.getElementById('boot');
    if (boot) { boot.style.opacity = '0'; boot.style.pointerEvents = 'none'; setTimeout(() => boot.remove(), 1300); }
    window.__carrier.ready = true;
  }
  requestAnimationFrame(frame);
}
async function boot() {
  say('LOADING MODELS…');
  let models = {};
  try {
    models = await loadModels(LOW);
    const n = Object.keys(models).length;
    say(n ? ('MODELS READY · ' + n + ' MESHES') : 'PROCEDURAL FALLBACK');
  } catch (e) {
    console.warn('model load failed, using procedural fallback', e);
    say('PROCEDURAL FALLBACK');
  }
  say('BUILDING THE SHIP…');
  cv = buildCarrier(scene, { night: NIGHT, dusk: DUSK, low: LOW, models });
  say('STATIONING AIR WING…');
  ops = createOps(scene, cv, { night: NIGHT, dusk: DUSK, low: LOW, models });
  initPanels();
  requestAnimationFrame(frame);
}
boot();


addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = baseFov();
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
});
