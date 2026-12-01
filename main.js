import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildOcean } from './ocean.js';
import { buildCarrier, updateCarrier } from './ship.js';
import { createOps } from './craft.js';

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
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.4, 6000);
// 3/4 view from aft-starboard, ship filling the frame
camera.position.set(102, 42, -118);

say('CHARTING SEAS…');
const ocean = buildOcean(renderer, scene, { night: NIGHT, dusk: DUSK, low: LOW });

say('BUILDING THE SHIP…');
const cv = buildCarrier(scene, { night: NIGHT, dusk: DUSK, low: LOW });

say('STATIONING AIR WING…');
const ops = createOps(scene, cv, { night: NIGHT, dusk: DUSK, low: LOW });

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = 1.42;
controls.minDistance = 22;
controls.maxDistance = 900;
controls.target.set(4, 15, 12);
controls.dampingFactor = 0.08;
controls.enablePan = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

let cinematic = true, userHold = 0, focus = null, camAng = 0.55;
controls.addEventListener('start', () => { userHold = 24; });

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
for (const k of Object.keys(AREA)) {
  const div = document.createElement('div');
  div.className = 'holo';
  div.style.setProperty('--hc', AREA[k].color);
  div.innerHTML = `<div class="hd"><span class="k">T-${k} ${AREA[k].title}</span><span class="st" data-st>--</span></div>
    <div class="nm">${AREA[k].name}</div>
    <div class="body" data-body></div>
    <div class="mini" data-mini></div>`;
  labelsEl.appendChild(div);
  div.onclick = () => flyTo(k);
  const o = { position: cv.focus[k].clone(), sx: null, sy: null, visible: true };
  panels[k] = { div, o };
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
    body += kv('LLM', ink.online ? (ink.busy ? 'GENERATING' : 'READY') : 'OFFLINE');
    body += kv('DECODE', tok(ink.decode_tok_s) + ' tok/s');
    body += kv('PREFILL', tok(ink.prefill_tok_s) + ' tok/s');
    body += kv('CONTEXT', ink.ctx_limit ? `${Math.round(ink.ctx_tokens || 0)}/${ink.ctx_limit}` : '—');
    body += bar(ink.ctx_limit ? 100 * (ink.ctx_tokens || 0) / ink.ctx_limit : 0);
  } else if (k === 'D') {
    const z = S.zimage || {}, q = S.qwen4b || {};
    const g = (M.gpus || [])[0] || {};
    body += kv('IMAGE', z.online ? ((z.queue_running || 0) > 0 ? 'RECOVERING' : 'READY') : 'OFFLINE');
    body += kv('QUEUE', `${z.queue_running || 0} run / ${z.queue_pending || 0} pend`);
    body += kv('LLM', q.online ? (q.busy ? 'HELO ALOFT' : 'READY') : 'OFFLINE');
    body += kv('GPU', `${pct(g.util_pct)} · ${g.temp_c != null ? Math.round(g.temp_c) + '°C' : '—'}`);
    body += bar(g.util_pct);
  } else if (k === 'E') {
    const c3 = S.comfy3d || {};
    const g = (M.gpus || [])[0] || {};
    body += kv('3D', c3.online ? ((c3.queue_running || 0) > 0 ? 'LIFTING' : 'READY') : 'OFFLINE');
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
  const code = { 'TRELLIS.2': 'TR', 'HUNYUAN3D': 'HY', 'IMAGE': 'IM', 'LLM': 'LM', '3D': '3D' }[d.model] || 'AI';
  return `${d.terminal}${code} ${String(d.id).replace(/[^a-z0-9]/gi, '').slice(-4).toUpperCase()}`;
}
function dest(model) {
  return ({ 'TRELLIS.2': 'ELEVATOR → LAUNCH', 'HUNYUAN3D': 'ELEVATOR → LAUNCH', 'IMAGE': 'TRAP → WIRE', 'LLM': 'CAT SHOT', '3D': 'ELEVATOR → LAUNCH' })[model] || model || 'SORTIE';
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
  // Public / github.io builds stay in demo and never touch a private network.
  if (PUBLIC || DEMO || /\.github\.io$/i.test(location.hostname)) {
    applyState(demoState());
    return;
  }
  const t0 = performance.now();
  try {
    const r = await fetch('/api/state', { cache: 'no-store' });
    if (!r.ok) throw new Error('state ' + r.status);
    const st = await r.json();
    linkMs = Math.round(performance.now() - t0);
    lastState = st;
    applyState(st);
  } catch (e) {
    // Unreachable API → demo, not a live private endpoint.
    linkMs = null;
    applyState(demoState());
    document.getElementById('f-link').textContent = 'DEMO';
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
  const dCur = job('d', 'D', 'IMAGE', 9, 5.5, 0);
  const cCur = job('c', 'C', 'LLM', 28, 17, 5);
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
      qwen4b: { online: true, busy: bBusy, in_flight: bBusy ? 1 : 0, slots: 1, models: ['llm'], model: 'llm' },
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

// screen-space holos
const _v = new THREE.Vector3();
function layoutPanels(dt) {
  const items = [];
  for (const k in panels) {
    const P = panels[k];
    _v.copy(cv.focus[k]).project(camera);
    const on = P.o.visible && _v.z < 1 && Math.abs(_v.x) < 1.35 && Math.abs(_v.y) < 1.35;
    P.div.style.display = on ? 'block' : 'none';
    if (!on) continue;
    const x = (_v.x + 1) / 2 * innerWidth, y = (1 - _v.y) / 2 * innerHeight;
    items.push({ P, x, y, w: P.div.offsetWidth || 220, h: P.div.offsetHeight || 64 });
  }
  items.sort((a, b) => b.y - a.y);
  const placed = [];
  for (const it of items) {
    let left = it.x - it.w / 2, top = it.y - it.h - 28;
    left = Math.max(8, Math.min(innerWidth - it.w - 8, left));
    for (let guard = 0; guard < 8; guard++) {
      const hit = placed.find((r) => left < r.l + r.w + 6 && left + it.w + 6 > r.l && top < r.t + r.h + 6 && top + it.h + 6 > r.t);
      if (!hit) break;
      top = hit.t - it.h - 8;
    }
    const topMin = 8 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0) + (MOBILE ? 62 : 78);
    top = Math.max(topMin, top);
    placed.push({ l: left, t: top, w: it.w, h: it.h });
    const P = it.P, a = 1 - Math.exp(-dt * 10);
    P.o.sx = P.o.sx == null ? left : P.o.sx + (left - P.o.sx) * a;
    P.o.sy = P.o.sy == null ? top : P.o.sy + (top - P.o.sy) * a;
    P.div.style.left = P.o.sx.toFixed(1) + 'px';
    P.div.style.top = P.o.sy.toFixed(1) + 'px';
  }
}

let composer = null;
if (!LOW) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight),
    NIGHT ? 0.38 : DUSK ? 0.22 : 0.10,
    NIGHT ? 0.55 : DUSK ? 0.4 : 0.28,
    NIGHT ? 0.45 : DUSK ? 0.7 : 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}

function updateCamera(t, dt) {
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
  const base = new THREE.Vector3(102, 42, -118);
  const want = base.clone().add(new THREE.Vector3(Math.sin(t * 0.11) * 12, Math.sin(t * 0.09) * 4, Math.cos(t * 0.11) * 9));
  camera.position.lerp(want, 1 - Math.exp(-dt * 0.7));
  controls.target.lerp(new THREE.Vector3(4, 15, 12), 1 - Math.exp(-dt * 0.9));
}

const clock = new THREE.Clock();
let tAcc = 0, pollT = 0, frames = 0;
window.__carrier = { ready: false, frames: 0, night: NIGHT, dusk: DUSK, tod: TOD, public: PUBLIC };

function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  tAcc += dt; pollT -= dt;
  if (pollT <= 0) { pollT = DEMO ? 1.0 : 1.5; poll(); }
  ocean.update(tAcc);
  updateCarrier(cv, dt, tAcc, lastFlags);
  ops.update(dt, tAcc);
  updateCamera(tAcc, dt);
  controls.update();
  const hasFocus = !!(focus && focus !== 'overview');
  for (const k in panels) {
    const d = camera.position.distanceTo(cv.focus[k]);
    const full = !MOBILE && (focus === k || d < 140);
    panels[k].div.classList.toggle('compact', !full);
    panels[k].div.classList.toggle('chip', MOBILE);
    panels[k].o.visible = !focus || focus === k;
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
requestAnimationFrame(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
});
